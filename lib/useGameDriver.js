"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  QUESTION_DURATION_MS,
  QUESTIONS_PER_GAME,
  REVEAL_DURATION_MS,
  clampQuestionCount,
  getQuestion,
} from "@/lib/questions";

// Runs the game: watches players and answers, scores each round, reveals when
// time is up or everyone has answered, and (with autoPlay) moves on to the next
// question by itself.
//
// Exactly one browser should run this per game: the host. It's used both by
// the host screen (/host) and by the player screen when the host is playing
// along (/play/[code]).
//
// `game` is the latest game row; the caller keeps it up to date.
export function useGameDriver({
  game,
  enabled = true,
  autoPlay = true,
  numQuestions = QUESTIONS_PER_GAME,
}) {
  const numRef = useRef(numQuestions);
  numRef.current = clampQuestionCount(numQuestions);
  const [players, setPlayers] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const busyRef = useRef(false);
  const autoRevealedRef = useRef(-1);
  const autoAdvancedRef = useRef(-1);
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

  // Countdown for the active question.
  useEffect(() => {
    if (!game || game.status !== "question" || !game.question_started_at) {
      setTimeLeft(0);
      return;
    }
    const startedAt = new Date(game.question_started_at).getTime();
    let id;
    const update = () => {
      const remaining = Math.max(0, QUESTION_DURATION_MS - (Date.now() - startedAt));
      setTimeLeft(remaining);
      if (remaining === 0) clearInterval(id);
    };
    update();
    id = setInterval(update, 200);
    return () => clearInterval(id);
  }, [game?.status, game?.question_started_at]);

  // Reveal once time is up or everyone has answered.
  useEffect(() => {
    if (!enabled || !game || game.status !== "question" || !game.question_started_at) return;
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
      if (g?.status === "question" && g.current_question === qIndex) nextStep();
    }, 1200);
  }, [enabled, game, timeLeft, answers, players.length]);

  // Auto-play: after the reveal has been up for a few seconds, move on.
  useEffect(() => {
    if (!enabled || !autoPlay || !game || game.status !== "reveal") return;
    const qIndex = game.current_question;
    if (autoAdvancedRef.current === qIndex) return;
    autoAdvancedRef.current = qIndex;
    setTimeout(() => {
      const g = gameRef.current;
      if (g?.status === "reveal" && g.current_question === qIndex) nextStep();
    }, REVEAL_DURATION_MS);
  }, [enabled, autoPlay, game?.status, game?.current_question]);

  async function startGame() {
    const g = gameRef.current;
    if (g) await advanceTo(g, 0);
  }

  async function nextStep() {
    const g = gameRef.current;
    if (!g || busyRef.current) return;
    busyRef.current = true;
    try {
      if (g.status === "question") {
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

  return { players, answeredCount, timeLeft, startGame, nextStep };
}

async function advanceTo(g, index) {
  await supabase
    .from("games")
    .update({
      status: "question",
      current_question: index,
      question_started_at: new Date().toISOString(),
    })
    .eq("id", g.id);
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
