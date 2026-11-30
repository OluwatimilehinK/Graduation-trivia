"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/lib/supabase";
import {
  QUESTION_DURATION_MS,
  QUESTIONS_PER_GAME,
  getQuestion,
} from "@/lib/questions";

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export default function HostPage() {
  const [game, setGame] = useState(null);
  const [players, setPlayers] = useState([]);
  const [answersForCurrent, setAnswersForCurrent] = useState([]);
  const [error, setError] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const tickRef = useRef(null);
  const busyRef = useRef(false);
  const autoRevealedRef = useRef(-1);
  const gameRef = useRef(null);
  gameRef.current = game;

  // Create game on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const code = makeCode();
      const { data, error } = await supabase
        .from("games")
        .insert({ code, status: "lobby", current_question: -1 })
        .select()
        .single();
      if (cancelled) return;
      if (error) setError(error.message);
      else setGame(data);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Subscribe to players + answers + game updates
  useEffect(() => {
    if (!game) return;

    const channel = supabase
      .channel(`host-${game.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players", filter: `game_id=eq.${game.id}` },
        () => refreshPlayers()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "answers", filter: `game_id=eq.${game.id}` },
        () => refreshAnswers()
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${game.id}` },
        (payload) => setGame(payload.new)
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
        .eq("game_id", game.id)
        .order("score", { ascending: false });
      setPlayers(data || []);
    }
    async function refreshAnswers() {
      const { data } = await supabase
        .from("answers")
        .select("*")
        .eq("game_id", game.id);
      setAnswersForCurrent(data || []);
    }
  }, [game?.id]);

  // Countdown timer for active question
  useEffect(() => {
    if (!game || game.status !== "question" || !game.question_started_at) {
      setTimeLeft(0);
      return;
    }
    const startedAt = new Date(game.question_started_at).getTime();
    const update = () => {
      const remaining = Math.max(
        0,
        QUESTION_DURATION_MS - (Date.now() - startedAt)
      );
      setTimeLeft(remaining);
      if (remaining === 0 && tickRef.current) {
        clearInterval(tickRef.current);
      }
    };
    update();
    tickRef.current = setInterval(update, 200);
    return () => clearInterval(tickRef.current);
  }, [game?.status, game?.question_started_at]);

  // Auto-reveal once time is up or everyone has answered, so players aren't
  // left waiting on the host to click.
  useEffect(() => {
    if (!game || game.status !== "question" || !game.question_started_at) return;
    const qIndex = game.current_question;
    if (autoRevealedRef.current === qIndex) return;
    const timeUp =
      Date.now() - new Date(game.question_started_at).getTime() >= QUESTION_DURATION_MS;
    const answered = answersForCurrent.filter((a) => a.question_index === qIndex).length;
    const everyoneAnswered = players.length > 0 && answered >= players.length;
    if (!timeUp && !everyoneAnswered) return;
    autoRevealedRef.current = qIndex;
    // Short pause so the last answer registers before the reveal.
    setTimeout(() => {
      const g = gameRef.current;
      if (g?.status === "question" && g.current_question === qIndex) nextStep();
    }, 1200);
  }, [game, timeLeft, answersForCurrent, players.length]);

  async function startGame() {
    await advanceTo(0);
  }

  async function nextStep() {
    if (!game || busyRef.current) return;
    busyRef.current = true;
    try {
      if (game.status === "question") {
        await scoreCurrentQuestion();
        await supabase.from("games").update({ status: "reveal" }).eq("id", game.id);
      } else if (game.status === "reveal") {
        const next = game.current_question + 1;
        if (next >= QUESTIONS_PER_GAME) {
          await supabase.from("games").update({ status: "finished" }).eq("id", game.id);
        } else {
          await advanceTo(next);
        }
      }
    } finally {
      busyRef.current = false;
    }
  }

  async function advanceTo(index) {
    await supabase
      .from("games")
      .update({
        status: "question",
        current_question: index,
        question_started_at: new Date().toISOString(),
      })
      .eq("id", game.id);
  }

  async function scoreCurrentQuestion() {
    const q = getQuestion(game);
    if (!q) return;
    const startedAt = new Date(game.question_started_at).getTime();

    // Read this round's answers straight from the database so a just-submitted
    // answer isn't missed because the realtime update hasn't arrived yet.
    const { data: roundAnswers } = await supabase
      .from("answers")
      .select("*")
      .eq("game_id", game.id)
      .eq("question_index", game.current_question);
    if (!roundAnswers?.length) return;

    await Promise.all(
      roundAnswers.map((a) => {
        const elapsed = new Date(a.created_at).getTime() - startedAt;
        const isCorrect = a.answer_index === q.correctIndex;
        const points = isCorrect
          ? Math.max(
              500,
              Math.round(1000 - (Math.min(elapsed, QUESTION_DURATION_MS) / QUESTION_DURATION_MS) * 500)
            )
          : 0;
        return supabase
          .from("answers")
          .update({ is_correct: isCorrect, points })
          .eq("id", a.id);
      })
    );

    // Recompute each affected player's score as the sum of all their answer
    // points. This never relies on a possibly stale score and is safe to run
    // twice (it won't double-count).
    const playerIds = [...new Set(roundAnswers.map((a) => a.player_id))];
    const { data: allAnswers } = await supabase
      .from("answers")
      .select("player_id, points")
      .eq("game_id", game.id)
      .in("player_id", playerIds);
    const totals = Object.fromEntries(playerIds.map((id) => [id, 0]));
    for (const a of allAnswers || []) totals[a.player_id] += a.points || 0;

    await Promise.all(
      playerIds.map((id) =>
        supabase.from("players").update({ score: totals[id] }).eq("id", id)
      )
    );
  }

  if (error) {
    return (
      <main className="flex-1 flex items-center justify-center p-6 bg-red-50">
        <div className="max-w-md text-red-700">
          <h2 className="font-bold text-lg mb-2">Could not create game</h2>
          <p className="text-sm">{error}</p>
        </div>
      </main>
    );
  }

  if (!game) {
    return (
      <main className="flex-1 flex items-center justify-center p-6 bg-indigo-50">
        <p>Setting up the game...</p>
      </main>
    );
  }

  const currentQ = getQuestion(game);
  const answeredCount = answersForCurrent.filter(
    (a) => a.question_index === game.current_question
  ).length;

  return (
    <main className="flex-1 flex flex-col p-6 bg-gradient-to-br from-indigo-600 to-purple-700 text-white">
      <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col gap-6">
        {game.status === "lobby" && (
          <Lobby game={game} players={players} onStart={startGame} />
        )}

        {game.status === "question" && currentQ && (
          <QuestionView
            game={game}
            q={currentQ}
            timeLeft={timeLeft}
            answeredCount={answeredCount}
            playerCount={players.length}
            onNext={nextStep}
          />
        )}

        {game.status === "reveal" && currentQ && (
          <RevealView
            q={currentQ}
            players={players}
            isLast={game.current_question === QUESTIONS_PER_GAME - 1}
            onNext={nextStep}
          />
        )}

        {game.status === "finished" && <FinalView players={players} />}
      </div>
    </main>
  );
}

function Lobby({ game, players, onStart }) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const joinUrl = `${origin}/play`;
  // Scanning this opens the join page with the code already filled in.
  const qrUrl = `${origin}/play?code=${game.code}`;
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center gap-8">
      <div className="flex flex-col md:flex-row items-center gap-8 md:gap-12">
        <div className="flex flex-col items-center gap-3">
          <div className="bg-white p-4 rounded-2xl shadow-lg">
            <QRCodeSVG value={qrUrl} size={220} level="M" />
          </div>
          <p className="text-indigo-100 font-semibold">Scan to join</p>
        </div>
        <div className="flex flex-col items-center gap-6">
          <div>
            <p className="text-indigo-200 mb-1">or go to</p>
            <p className="text-2xl font-mono font-semibold break-all">{joinUrl}</p>
          </div>
          <div>
            <p className="text-indigo-200 mb-2">and enter code</p>
            <p className="text-6xl md:text-8xl font-bold tracking-widest font-mono bg-white/10 px-8 py-4 rounded-2xl">
              {game.code}
            </p>
          </div>
        </div>
      </div>
      <div>
        <p className="text-2xl mb-3">{players.length} player{players.length === 1 ? "" : "s"} joined</p>
        <div className="flex flex-wrap gap-2 justify-center max-w-2xl">
          {players.map((p) => (
            <span key={p.id} className="bg-white/20 px-3 py-1 rounded-full">
              {p.name}
            </span>
          ))}
        </div>
      </div>
      <button
        onClick={onStart}
        disabled={players.length === 0}
        className="bg-white text-indigo-700 font-bold text-xl px-10 py-4 rounded-2xl shadow-lg hover:scale-[1.02] transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Start game
      </button>
    </div>
  );
}

function QuestionView({ game, q, timeLeft, answeredCount, playerCount, onNext }) {
  const seconds = Math.ceil(timeLeft / 1000);
  return (
    <div className="flex-1 flex flex-col gap-6">
      <div className="flex justify-between items-center text-indigo-100">
        <span>Question {game.current_question + 1} / {QUESTIONS_PER_GAME}</span>
        <span className="font-mono text-2xl">{seconds}s</span>
        <span>{answeredCount} / {playerCount} answered</span>
      </div>
      <h2 className="text-3xl md:text-5xl font-bold text-center my-8">{q.q}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xl">
        {q.options.map((opt, i) => (
          <div
            key={i}
            className={`p-5 rounded-xl font-semibold ${
              ["bg-red-500", "bg-blue-500", "bg-yellow-500", "bg-green-600"][i]
            }`}
          >
            {opt}
          </div>
        ))}
      </div>
      <button
        onClick={onNext}
        className="mt-auto self-end bg-white text-indigo-700 font-bold px-6 py-3 rounded-xl shadow"
      >
        Reveal now
      </button>
    </div>
  );
}

function RevealView({ q, players, isLast, onNext }) {
  const top = [...players].sort((a, b) => b.score - a.score).slice(0, 5);
  return (
    <div className="flex-1 flex flex-col gap-6">
      <h2 className="text-2xl md:text-3xl font-semibold text-center">{q.q}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xl">
        {q.options.map((opt, i) => (
          <div
            key={i}
            className={`p-5 rounded-xl font-semibold ${
              i === q.correctIndex
                ? "bg-green-500 ring-4 ring-white"
                : "bg-white/15 opacity-60"
            }`}
          >
            {opt} {i === q.correctIndex && "✓"}
          </div>
        ))}
      </div>
      <div className="bg-white/10 rounded-2xl p-5 mt-4">
        <h3 className="text-lg font-semibold mb-3">Leaderboard</h3>
        <ol className="space-y-2">
          {top.map((p, i) => (
            <li key={p.id} className="flex justify-between bg-white/10 px-4 py-2 rounded-lg">
              <span>{i + 1}. {p.name}</span>
              <span className="font-mono">{p.score}</span>
            </li>
          ))}
        </ol>
      </div>
      <button
        onClick={onNext}
        className="self-end bg-white text-indigo-700 font-bold px-6 py-3 rounded-xl shadow"
      >
        {isLast ? "See final results" : "Next question"}
      </button>
    </div>
  );
}

function FinalView({ players }) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 text-center">
      <h2 className="text-5xl font-bold">Final results</h2>
      <div className="w-full max-w-md space-y-2">
        {ranked.map((p, i) => (
          <div
            key={p.id}
            className={`flex justify-between px-5 py-3 rounded-xl text-lg ${
              i === 0
                ? "bg-yellow-400 text-indigo-900 font-bold text-xl"
                : i === 1
                ? "bg-gray-200 text-indigo-900 font-semibold"
                : i === 2
                ? "bg-amber-700/80"
                : "bg-white/15"
            }`}
          >
            <span>{i + 1}. {p.name}</span>
            <span className="font-mono">{p.score}</span>
          </div>
        ))}
      </div>
      <p className="text-indigo-100 mt-6">🏆 Thanks for playing Brain Battle! 🏆</p>
      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md mt-2">
        <button
          // Full reload so a fresh game (and code) is created.
          onClick={() => window.location.assign("/host")}
          className="flex-1 bg-white text-indigo-700 font-bold text-lg py-3 rounded-xl shadow-lg hover:scale-[1.02] transition"
        >
          Host a new game
        </button>
        <Link
          href="/"
          className="flex-1 bg-indigo-900/40 border border-white/30 text-white font-semibold text-lg py-3 rounded-xl hover:bg-indigo-900/60 transition"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
