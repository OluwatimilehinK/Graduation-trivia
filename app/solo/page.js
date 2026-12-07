"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { beginGame } from "@/lib/useGameDriver";
import { QUESTIONS, QUESTION_COUNT_OPTIONS, QUESTIONS_PER_GAME } from "@/lib/questions";
import { BOT_LEVELS, DEFAULT_BOT_LEVEL, pickBotNames } from "@/lib/bots";

// Same alphabet as the host page: no 0/O or 1/I mix-ups.
function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

const OPPONENT_OPTIONS = [1, 2, 3];

// "Play vs computer": one person against computer players on their own phone.
// It sets up an ordinary game (the player plus bots), starts it, then hands
// over to the normal player screen, which runs the game and the bots.
export default function SoloPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [opponents, setOpponents] = useState(2);
  const [level, setLevel] = useState(DEFAULT_BOT_LEVEL);
  const [numQuestions, setNumQuestions] = useState(QUESTIONS_PER_GAME);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function start(e) {
    e.preventDefault();
    const trimmed = name.trim().slice(0, 20);
    if (!trimmed) {
      setError("Enter your name");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { data: game, error: gameErr } = await supabase
        .from("games")
        .insert({ code: makeCode(), status: "lobby", current_question: -1 })
        .select()
        .single();
      if (gameErr) throw gameErr;

      const { data: rows, error: playersErr } = await supabase
        .from("players")
        .insert([
          { game_id: game.id, name: trimmed },
          ...pickBotNames(opponents).map((botName) => ({ game_id: game.id, name: botName })),
        ])
        .select();
      if (playersErr) throw playersErr;
      const me = rows.find((p) => p.name === trimmed);

      // This phone runs the game (like a host playing along) and the bots.
      sessionStorage.setItem(`player-${game.code}`, me.id);
      sessionStorage.setItem(`host-${game.code}`, game.id);
      sessionStorage.setItem(`count-${game.code}`, String(numQuestions));
      sessionStorage.setItem(`bots-${game.code}`, level);

      const started = await beginGame(game, numQuestions);
      if (started?.error) throw started.error;
      router.push(`/play/${game.code}`);
    } catch (err) {
      setError(err.message || "Couldn't start the game. Try again.");
      setBusy(false);
    }
  }

  const chip = (active) =>
    `h-11 rounded-xl font-semibold transition ${
      active ? "bg-brand text-white shadow-sm" : "text-muted hover:text-ink hover:bg-cream"
    }`;

  return (
    <main className="flex-1 flex flex-col stage-soft">
      <header className="px-6 pt-6">
        <Link href="/" className="inline-flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-white grid place-items-center text-xl shadow-lg">
            🧠
          </span>
          <span className="font-display font-semibold text-xl text-shadow-soft">Brain Build</span>
        </Link>
      </header>
      <div className="flex-1 flex items-center justify-center p-5">
        <form onSubmit={start} className="card w-full max-w-md p-6 sm:p-7 space-y-5">
          <div>
            <h1 className="font-display font-semibold text-3xl">Play vs computer 🤖</h1>
            <p className="text-muted mt-1">No host needed. Take on computer players right now.</p>
          </div>

          <div>
            <label htmlFor="solo-name" className="text-sm font-medium text-muted mb-1.5 block">
              Your name
            </label>
            <input
              id="solo-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="What should we call you?"
              maxLength={20}
              className="field w-full h-14 px-4 rounded-2xl text-lg"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-muted mb-1.5">Computer opponents</legend>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-line">
              {OPPONENT_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={opponents === n}
                  onClick={() => setOpponents(n)}
                  className={chip(opponents === n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-muted mb-1.5">Difficulty</legend>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-line">
              {Object.entries(BOT_LEVELS).map(([key, cfg]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={level === key}
                  onClick={() => setLevel(key)}
                  className={chip(level === key)}
                >
                  {cfg.label}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted mt-1.5">{BOT_LEVELS[level].blurb}</p>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-muted mb-1.5">Questions</legend>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white border border-line">
              {QUESTION_COUNT_OPTIONS.filter((n) => n <= QUESTIONS.length).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={numQuestions === n}
                  onClick={() => setNumQuestions(n)}
                  className={chip(numQuestions === n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-primary w-full h-14 rounded-2xl font-semibold text-lg"
          >
            {busy ? "Starting…" : "Start game →"}
          </button>
        </form>
      </div>
    </main>
  );
}
