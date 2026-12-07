"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  QUESTION_DURATION_MS,
  QUESTIONS_PER_GAME,
  REVEAL_DURATION_MS,
  clampQuestionCount,
  getQuestion,
  getQuestionCount,
  pickQuestionsForGame,
} from "@/lib/questions";
import { DEFAULT_BOT_LEVEL, isBot, planBotAnswer } from "@/lib/bots";

// Runs the game: watches players and answers, scores each round, reveals when
// time is up or everyone has answered, and (with autoPlay) moves on to the next
// question by itself.
//
// Exactly one browser should run this per game: the host. It's used both by
// the host screen (/host) and by the player screen when the host is playing
// along (/play/[code]).
//
// `game` is the latest game row; the caller keeps it up to date.
//
// Each round goes: "question" (answers accepted) -> "locked" (no more answers,
// marking in progress) -> "reveal". The database also refuses answers unless
// the question is open (see supabase-migration-2.sql), so no late answer can
// slip in after marking and show up as wrong.
//
// The host can pause during a question or a reveal (`paused_at` on the game,
// see supabase-migration-3.sql): the timer freezes, answers are refused and
// nothing moves on until they resume.
export function useGameDriver({
  game,
  enabled = true,
  autoPlay = true,
  numQuestions = QUESTIONS_PER_GAME,
  // How well computer players answer (see lib/bots.js), if the game has any.
  botLevel = DEFAULT_BOT_LEVEL,
}) {
  // Once the game has its saved questions, their count is the source of truth.
  const numRef = useRef(numQuestions);
  numRef.current = getQuestionCount(game, clampQuestionCount(numQuestions));
  const [players, setPlayers] = useState([]);
  const [answers, setAnswers] = useState([]);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const [timeLeft, setTimeLeft] = useState(0);
  const busyRef = useRef(false);
  const autoRevealedRef = useRef(-1);
  const gameRef = useRef(game);
  gameRef.current = game;

  // Keep players and answers in sync.
  useEffect(() => {
    if (!enabled || !game?.id) return;
    const gameId = game.id;

    const channel = supabase
      .channel(`driver-${gameId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players", filter: `game_id=eq.${gameId}` },
        () => refreshPlayers()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "answers", filter: `game_id=eq.${gameId}` },
        () => refreshAnswers()
      )
      .subscribe();

    refreshPlayers();
    refreshAnswers();

    return () => {
      supabase.removeChannel(channel);
    };

    async function refreshPlayers() {
      const { data } = await supabase
        .from("players")
        .select("*")
        .eq("game_id", gameId)
        .order("score", { ascending: false });
      setPlayers(data || []);
    }
    async function refreshAnswers() {
      const { data } = await supabase.from("answers").select("*").eq("game_id", gameId);
      setAnswers(data || []);
    }
  }, [enabled, game?.id]);

  // Countdown for the active question. Frozen while the game is paused.
  useEffect(() => {
    if (!game || game.status !== "question" || !game.question_started_at) {
      setTimeLeft(0);
      return;
    }
    const startedAt = new Date(game.question_started_at).getTime();
    if (game.paused_at) {
      const pausedAt = new Date(game.paused_at).getTime();
      setTimeLeft(Math.max(0, QUESTION_DURATION_MS - (pausedAt - startedAt)));
      return;
    }
    let id;
    const update = () => {
      const remaining = Math.max(0, QUESTION_DURATION_MS - (Date.now() - startedAt));
      setTimeLeft(remaining);
      if (remaining === 0) clearInterval(id);
    };
    update();
    id = setInterval(update, 200);
    return () => clearInterval(id);
  }, [game?.status, game?.question_started_at, game?.paused_at]);

  // Reveal once time is up or everyone has answered (never while paused).
  useEffect(() => {
    if (!enabled || !game || game.status !== "question" || !game.question_started_at) return;
    if (game.paused_at) return;
    const qIndex = game.current_question;
    if (autoRevealedRef.current === qIndex) return;
    const timeUp =
      Date.now() - new Date(game.question_started_at).getTime() >= QUESTION_DURATION_MS;
    const answered = answers.filter((a) => a.question_index === qIndex).length;
    const everyoneAnswered = players.length > 0 && answered >= players.length;
    if (!timeUp && !everyoneAnswered) return;
    autoRevealedRef.current = qIndex;
    // Short pause so the last answer registers before the reveal.
    setTimeout(() => {
      const g = gameRef.current;
      if (g?.status !== "question" || g.current_question !== qIndex) return;
      if (g.paused_at) {
        // Paused in that short gap: check again once the game resumes.
        autoRevealedRef.current = -1;
        return;
      }
      nextStep();
    }, 1200);
  }, [enabled, game, timeLeft, answers, players.length]);

  // Computer players: each bot that hasn't answered yet waits a random
  // "thinking" time, then answers. Pausing cancels the waits; on resume each
  // bot gets a fresh wait (within the time left).
  const botIdsKey = players
    .filter(isBot)
    .map((p) => p.id)
    .join(",");
  useEffect(() => {
    if (!enabled || !botIdsKey || !game || game.status !== "question" || game.paused_at) return;
    const q = getQuestion(game);
    if (!q) return;
    const qIndex = game.current_question;
    const gameId = game.id;
    const elapsed = Date.now() - new Date(game.question_started_at).getTime();
    const timeLeftMs = QUESTION_DURATION_MS - elapsed;
    const answeredIds = new Set(
      answersRef.current.filter((a) => a.question_index === qIndex).map((a) => a.player_id)
    );

    const timers = botIdsKey
      .split(",")
      .filter((id) => !answeredIds.has(id))
      .map((botId) => {
        const { delay, answerIndex } = planBotAnswer(q, botLevel);
        // Leave a little margin so the answer lands before the question closes.
        if (delay > timeLeftMs - 500) return null;
        return setTimeout(async () => {
          const g = gameRef.current;
          if (g?.status !== "question" || g.current_question !== qIndex || g.paused_at) return;
          await supabase.from("answers").insert({
            game_id: gameId,
            player_id: botId,
            question_index: qIndex,
            answer_index: answerIndex,
            is_correct: false,
            points: 0,
          });
        }, delay);
      });
    return () => timers.forEach((t) => t && clearTimeout(t));
    // Re-plan only when the question, pause state or set of bots changes.
  }, [enabled, botIdsKey, game?.status, game?.current_question, game?.question_started_at, game?.paused_at, botLevel]);

  // If the host's page reloaded while a question was locked for marking,
  // finish marking it so the game doesn't stall.
  useEffect(() => {
    if (!enabled || game?.status !== "locked") return;
    const qIndex = game.current_question;
    const t = setTimeout(() => {
      const g = gameRef.current;
      if (g?.status === "locked" && g.current_question === qIndex) nextStep();
    }, 3000);
    return () => clearTimeout(t);
  }, [enabled, game?.status, game?.current_question]);

  // Auto-play: after the reveal has been up for a few seconds, move on.
  // Pausing cancels the wait; resuming starts it again from the beginning.
  useEffect(() => {
    if (!enabled || !autoPlay || !game || game.status !== "reveal" || game.paused_at) return;
    const qIndex = game.current_question;
    const t = setTimeout(() => {
      const g = gameRef.current;
      if (g?.status === "reveal" && g.current_question === qIndex && !g.paused_at) nextStep();
    }, REVEAL_DURATION_MS);
    return () => clearTimeout(t);
  }, [enabled, autoPlay, game?.status, game?.current_question, game?.paused_at]);

  // Pause: everything stops where it is (timer, reveal countdown, answers).
  // Returns an error message if it couldn't be saved.
  async function pause() {
    const g = gameRef.current;
    if (!g || g.paused_at || !["question", "reveal"].includes(g.status)) return null;
    const { error } = await supabase
      .from("games")
      .update({ paused_at: new Date().toISOString() })
      .eq("id", g.id);
    return error ? pauseError(error) : null;
  }

  // Resume: the question carries on with the time it had left. Its start time
  // (and the time of any answers already in) moves forward by the length of
  // the pause, so speed points stay fair.
  async function resume() {
    const g = gameRef.current;
    if (!g?.paused_at) return null;
    const pausedFor = Math.max(0, Date.now() - new Date(g.paused_at).getTime());
    const update = { paused_at: null };
    if (g.status === "question" && g.question_started_at) {
      const shift = (iso) => new Date(new Date(iso).getTime() + pausedFor).toISOString();
      update.question_started_at = shift(g.question_started_at);
      const { data: early } = await supabase
        .from("answers")
        .select("id, created_at")
        .eq("game_id", g.id)
        .eq("question_index", g.current_question);
      await Promise.all(
        (early || []).map((a) =>
          supabase.from("answers").update({ created_at: shift(a.created_at) }).eq("id", a.id)
        )
      );
    }
    const { error } = await supabase.from("games").update(update).eq("id", g.id);
    return error ? pauseError(error) : null;
  }

  async function startGame() {
    const g = gameRef.current;
    if (!g) return;
    const questions = pickQuestionsForGame(g.code, numRef.current);
    await advanceTo(g, 0, { questions });
  }

  // --- Host menu while paused. Each returns an error message, or null. ---

  // Move on without marking the current question (in a reveal it is already
  // marked, so this is just "next question").
  async function skipQuestion() {
    const g = gameRef.current;
    if (!g || busyRef.current) return null;
    busyRef.current = true;
    try {
      const next = g.current_question + 1;
      if (next >= numRef.current) {
        return dbError(
          await supabase.from("games").update({ status: "finished", paused_at: null }).eq("id", g.id)
        );
      }
      return dbError(await advanceTo(g, next, { paused_at: null }));
    } finally {
      busyRef.current = false;
    }
  }

  // Start over from question 1 with the same players: scores back to 0 and a
  // fresh set of questions. Everyone briefly sees the lobby so every phone
  // cleanly resets, then the first question starts.
  async function restartGame() {
    const g = gameRef.current;
    if (!g || busyRef.current) return null;
    busyRef.current = true;
    try {
      let err = dbError(
        await supabase
          .from("games")
          .update({ status: "lobby", current_question: -1, paused_at: null })
          .eq("id", g.id)
      );
      if (err) return err;
      err =
        dbError(await supabase.from("answers").delete().eq("game_id", g.id)) ||
        dbError(await supabase.from("players").update({ score: 0 }).eq("game_id", g.id));
      if (err) return err;
      // Realtime doesn't reliably report deletes, so clear our copy directly.
      setAnswers([]);
      autoRevealedRef.current = -1;
      await new Promise((r) => setTimeout(r, 1500));
      const questions = pickQuestionsForGame(`${g.code}-${Date.now()}`, numRef.current);
      return dbError(await advanceTo(g, 0, { questions }));
    } finally {
      busyRef.current = false;
    }
  }

  // Finish now and show the final results. Answers already given to the
  // current question still count.
  async function endGame() {
    const g = gameRef.current;
    if (!g || busyRef.current) return null;
    busyRef.current = true;
    try {
      if (g.status === "question" || g.status === "locked") {
        if (g.status === "question") {
          await supabase.from("games").update({ status: "locked" }).eq("id", g.id);
        }
        await scoreQuestion(g);
      }
      return dbError(
        await supabase.from("games").update({ status: "finished", paused_at: null }).eq("id", g.id)
      );
    } finally {
      busyRef.current = false;
    }
  }

  async function nextStep() {
    const g = gameRef.current;
    if (!g || busyRef.current) return;
    busyRef.current = true;
    try {
      if (g.status === "question" || g.status === "locked") {
        // Close the question first so no answer can arrive during marking.
        if (g.status === "question") {
          await supabase.from("games").update({ status: "locked" }).eq("id", g.id);
        }
        await scoreQuestion(g);
        await supabase.from("games").update({ status: "reveal" }).eq("id", g.id);
      } else if (g.status === "reveal") {
        const next = g.current_question + 1;
        if (next >= numRef.current) {
          await supabase.from("games").update({ status: "finished" }).eq("id", g.id);
        } else {
          await advanceTo(g, next);
        }
      }
    } finally {
      busyRef.current = false;
    }
  }

  const answeredCount = game
    ? answers.filter((a) => a.question_index === game.current_question).length
    : 0;

  return {
    players,
    answeredCount,
    timeLeft,
    startGame,
    nextStep,
    pause,
    resume,
    skipQuestion,
    restartGame,
    endGame,
  };
}

function dbError(result) {
  return result?.error ? result.error.message || "Couldn't update the game." : null;
}

function pauseError(error) {
  // The `paused_at` column is added by supabase-migration-3.sql.
  if (/paused_at/.test(error.message || "")) {
    return "Pausing needs a database update: run supabase-migration-3.sql in Supabase.";
  }
  return error.message || "Couldn't update the game.";
}

// Start a game straight away, outside the hook (used by "Play vs computer",
// which sets up the game and then hands over to the player screen).
export async function beginGame(g, count) {
  const questions = pickQuestionsForGame(g.code, clampQuestionCount(count));
  return advanceTo(g, 0, { questions });
}

async function advanceTo(g, index, extra = {}) {
  const update = {
    status: "question",
    current_question: index,
    question_started_at: new Date().toISOString(),
    ...extra,
  };
  const { error } = await supabase.from("games").update(update).eq("id", g.id);
  if (error && "questions" in extra) {
    // The database doesn't have the `questions` column yet (migration 2 not
    // run). Start anyway; phones fall back to looking questions up themselves.
    console.warn("Couldn't save the game's questions:", error.message);
    delete update.questions;
    return supabase.from("games").update(update).eq("id", g.id);
  }
  return { error };
}

async function scoreQuestion(g) {
  const q = getQuestion(g);
  if (!q) return;
  const startedAt = new Date(g.question_started_at).getTime();

  // Read this round's answers straight from the database so a just-submitted
  // answer isn't missed because the realtime update hasn't arrived yet.
  const { data: roundAnswers } = await supabase
    .from("answers")
    .select("*")
    .eq("game_id", g.id)
    .eq("question_index", g.current_question);
  if (!roundAnswers?.length) return;

  await Promise.all(
    roundAnswers.map((a) => {
      const elapsed = new Date(a.created_at).getTime() - startedAt;
      const isCorrect = a.answer_index === q.correctIndex;
      const points = isCorrect
        ? Math.max(
            500,
            Math.round(
              1000 - (Math.min(elapsed, QUESTION_DURATION_MS) / QUESTION_DURATION_MS) * 500
            )
          )
        : 0;
      return supabase.from("answers").update({ is_correct: isCorrect, points }).eq("id", a.id);
    })
  );

  // Recompute each affected player's score as the sum of all their answer
  // points. Never relies on a possibly stale score and is safe to run twice.
  const playerIds = [...new Set(roundAnswers.map((a) => a.player_id))];
  const { data: allAnswers } = await supabase
    .from("answers")
    .select("player_id, points")
    .eq("game_id", g.id)
    .in("player_id", playerIds);
  const totals = Object.fromEntries(playerIds.map((id) => [id, 0]));
  for (const a of allAnswers || []) totals[a.player_id] += a.points || 0;

  await Promise.all(
    playerIds.map((id) => supabase.from("players").update({ score: totals[id] }).eq("id", id))
  );
}
