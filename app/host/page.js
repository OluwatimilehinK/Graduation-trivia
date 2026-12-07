"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/lib/supabase";
import { useGameDriver } from "@/lib/useGameDriver";
import {
  QUESTIONS_PER_GAME,
  REVEAL_DURATION_MS,
  getQuestion,
} from "@/lib/questions";

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export default function HostPage() {
  const router = useRouter();
  const [game, setGame] = useState(null);
  const [error, setError] = useState(null);
  // If the host types a name, they play along on this device with the same
  // screens as everyone else, and the game runs itself.
  const [hostName, setHostName] = useState("");
  const [starting, setStarting] = useState(false);
  // Auto-play: reveal and move on by themselves. Always on when the host plays.
  const [autoPlay, setAutoPlay] = useState(true);
  const hostPlays = hostName.trim().length > 0;

  const { players, answeredCount, timeLeft, startGame, nextStep } = useGameDriver({
    game,
    autoPlay: autoPlay || hostPlays,
  });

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

  // Keep the game row up to date.
  useEffect(() => {
    if (!game?.id) return;
    const channel = supabase
      .channel(`host-${game.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${game.id}` },
        (payload) => setGame(payload.new)
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [game?.id]);

  async function handleStart() {
    if (!game || starting) return;
    setStarting(true);
    try {
      const name = hostName.trim().slice(0, 20);
      if (!name) {
        await startGame();
        return;
      }
      // Host plays along: join as a player, then switch to the player screen,
      // which keeps running the game for everyone (see useGameDriver).
      const { data: player, error: playerErr } = await supabase
        .from("players")
        .insert({ game_id: game.id, name })
        .select()
        .single();
      if (playerErr) throw playerErr;
      sessionStorage.setItem(`player-${game.code}`, player.id);
      sessionStorage.setItem(`host-${game.code}`, game.id);
      await startGame();
      router.push(`/play/${game.code}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  }

  if (error) {
    return (
      <main className="flex-1 flex items-center justify-center p-6 bg-red-50">
        <div className="max-w-md text-red-700">
          <h2 className="font-bold text-lg mb-2">Something went wrong</h2>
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

  return (
    <main className="flex-1 flex flex-col p-6 bg-gradient-to-br from-indigo-600 to-purple-700 text-white">
      <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col gap-6">
        {game.status === "lobby" && (
          <Lobby
            game={game}
            players={players}
            onStart={handleStart}
            starting={starting}
            hostName={hostName}
            setHostName={setHostName}
            autoPlay={autoPlay}
            setAutoPlay={setAutoPlay}
          />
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
            autoPlay={autoPlay}
            revealKey={game.current_question}
            onNext={nextStep}
          />
        )}

        {game.status === "finished" && <FinalView players={players} />}
      </div>
    </main>
  );
}

function Lobby({
  game,
  players,
  onStart,
  starting,
  hostName,
  setHostName,
  autoPlay,
  setAutoPlay,
}) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const joinUrl = `${origin}/play`;
  // Scanning this opens the join page with the code already filled in.
  const qrUrl = `${origin}/play?code=${game.code}`;
  const hostPlays = hostName.trim().length > 0;
  const canStart = players.length > 0 || hostPlays;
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

      <div className="w-full max-w-sm bg-white/10 rounded-2xl p-5 space-y-3">
        <p className="font-semibold text-lg">Playing too?</p>
        <input
          value={hostName}
          onChange={(e) => setHostName(e.target.value)}
          placeholder="Your name"
          maxLength={20}
          className="w-full text-xl bg-white text-indigo-900 px-4 py-3 rounded-xl outline-none text-center"
        />
        <p className="text-indigo-100 text-sm">
          {hostPlays
            ? "You'll play on this screen like everyone else. The game runs itself."
            : "Leave blank to just host and show the game on this screen."}
        </p>
        {!hostPlays && (
          <label className="flex items-center justify-center gap-3 cursor-pointer select-none pt-1">
            <button
              type="button"
              role="switch"
              aria-checked={autoPlay}
              onClick={() => setAutoPlay(!autoPlay)}
              className={`relative w-12 h-7 rounded-full transition ${
                autoPlay ? "bg-green-400" : "bg-white/30"
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  autoPlay ? "translate-x-5" : ""
                }`}
              />
            </button>
            <span className="font-semibold">
              Auto-play {autoPlay ? "on" : "off"}
            </span>
          </label>
        )}
      </div>

      <button
        onClick={onStart}
        disabled={!canStart || starting}
        className="bg-white text-indigo-700 font-bold text-xl px-10 py-4 rounded-2xl shadow-lg hover:scale-[1.02] transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {starting ? "Starting..." : hostPlays ? "Start & play" : "Start game"}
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

function RevealView({ q, players, isLast, autoPlay, revealKey, onNext }) {
  const top = [...players].sort((a, b) => b.score - a.score).slice(0, 5);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(REVEAL_DURATION_MS / 1000));

  // Countdown shown during auto-play; restarts for each new reveal.
  useEffect(() => {
    if (!autoPlay) return;
    const endsAt = Date.now() + REVEAL_DURATION_MS;
    const tick = () =>
      setSecondsLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [autoPlay, revealKey]);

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
      <div className="self-end flex items-center gap-4">
        {autoPlay && (
          <span className="text-indigo-100">
            {isLast ? "Final results" : "Next question"} in {secondsLeft}s
          </span>
        )}
        <button
          onClick={onNext}
          className={autoPlay
            ? "bg-white/15 border border-white/30 text-white font-semibold px-5 py-2 rounded-xl hover:bg-white/25"
            : "bg-white text-indigo-700 font-bold px-6 py-3 rounded-xl shadow"}
        >
          {autoPlay ? "Skip" : isLast ? "See final results" : "Next question"}
        </button>
      </div>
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
