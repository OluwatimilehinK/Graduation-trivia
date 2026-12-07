"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/lib/supabase";
import { useGameDriver } from "@/lib/useGameDriver";
import { HostPauseMenu, PauseButton, PausedOverlay } from "@/app/PauseControls";
import {
  QUESTIONS,
  QUESTIONS_PER_GAME,
  QUESTION_COUNT_OPTIONS,
  REVEAL_DURATION_MS,
  getQuestion,
  getQuestionCount,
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
  // How many questions this game has, picked in the lobby.
  const [numQuestions, setNumQuestions] = useState(QUESTIONS_PER_GAME);
  // True while "Restart game" runs (the game passes through the lobby briefly).
  const [restarting, setRestarting] = useState(false);

  async function handleRestart() {
    setRestarting(true);
    try {
      return await restartGame();
    } finally {
      setRestarting(false);
    }
  }

  const {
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
  } = useGameDriver({
    game,
    autoPlay: autoPlay || hostPlays,
    numQuestions,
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

  // `nameOverride` lets the "play along?" modal pass a name it just collected
  // (state updates from setHostName would not be visible yet).
  async function handleStart(nameOverride) {
    if (!game || starting) return;
    setStarting(true);
    try {
      const name = (nameOverride ?? hostName).trim().slice(0, 20);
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
      // The player screen keeps running the game, so it needs the count too.
      sessionStorage.setItem(`count-${game.code}`, String(numQuestions));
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
      <main className="flex-1 flex items-center justify-center p-6 stage">
        <div className="max-w-md panel rounded-2xl p-6 text-red-200">
          <h2 className="font-bold text-lg mb-2">Something went wrong</h2>
          <p className="text-sm">{error}</p>
        </div>
      </main>
    );
  }

  if (!game) {
    return (
      <main className="flex-1 flex items-center justify-center p-6 stage">
        <p>Setting up the game...</p>
      </main>
    );
  }

  const currentQ = getQuestion(game);
  // The saved game knows its own length once it has started.
  const totalQuestions = getQuestionCount(game, numQuestions);
  const inRound = ["question", "locked", "reveal"].includes(game.status);
  const paused = Boolean(game.paused_at);

  return (
    <main className={`flex-1 flex flex-col p-4 sm:p-5 md:p-8 ${game.status === "lobby" ? "stage-soft" : "stage"}`}>
      <div className="max-w-6xl w-full mx-auto flex-1 flex flex-col gap-6">
        {inRound && (
          <div className="flex justify-end -mb-2">
            {/* Pausing is skipped in the brief moment answers are being marked. */}
            <PauseButton
              paused={paused}
              disabled={game.status === "locked"}
              pause={pause}
              resume={resume}
            />
          </div>
        )}

        {inRound && paused && (
          <PausedOverlay>
            <HostPauseMenu
              status={game.status}
              isLast={game.current_question >= totalQuestions - 1}
              resume={resume}
              skipQuestion={skipQuestion}
              restartGame={handleRestart}
              endGame={endGame}
            />
          </PausedOverlay>
        )}

        {restarting && game.status === "lobby" && (
          <div className="flex-1 flex items-center justify-center text-center">
            <p className="font-display font-semibold text-3xl">↺ Restarting the game…</p>
          </div>
        )}

        {game.status === "lobby" && !restarting && (
          <Lobby
            game={game}
            players={players}
            onStart={handleStart}
            starting={starting}
            hostName={hostName}
            setHostName={setHostName}
            autoPlay={autoPlay}
            setAutoPlay={setAutoPlay}
            numQuestions={numQuestions}
            setNumQuestions={setNumQuestions}
          />
        )}

        {(game.status === "question" || game.status === "locked") && currentQ && (
          <QuestionView
            game={game}
            numQuestions={totalQuestions}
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
            isLast={game.current_question === totalQuestions - 1}
            autoPlay={autoPlay}
            revealKey={`${game.current_question}|${game.paused_at}`}
            onNext={nextStep}
          />
        )}

        {game.status === "finished" && <FinalView players={players} />}
      </div>
    </main>
  );
}

// Avatar colours for player initials (white text passes contrast on each).
const AVATAR_COLORS = ["bg-rose-600", "bg-sky-600", "bg-amber-600", "bg-emerald-600", "bg-violet-600"];

function Avatar({ name, index, size = "w-10 h-10 text-base" }) {
  return (
    <span
      aria-hidden="true"
      className={`${size} rounded-full grid place-items-center text-white font-semibold shrink-0 ${
        AVATAR_COLORS[index % AVATAR_COLORS.length]
      }`}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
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
  numQuestions,
  setNumQuestions,
}) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const host = typeof window !== "undefined" ? window.location.host : "";
  // Scanning this opens the join page with the code already filled in.
  const qrUrl = `${origin}/play?code=${game.code}`;
  const hostPlays = hostName.trim().length > 0;
  // Shown when Start is pressed without a name: play along, or just host?
  const [askName, setAskName] = useState(false);
  // Players come back sorted by score; list them in the order they joined.
  const joined = [...players].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );

  return (
    <div className="flex-1 flex flex-col gap-6">
      {/* Top bar over the video */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <span className="shrink-0 w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-white grid place-items-center text-xl sm:text-2xl shadow-lg">
            🧠
          </span>
          <span className="font-display font-semibold text-xl sm:text-2xl text-shadow-soft whitespace-nowrap">Brain Build</span>
        </div>
        <span className="glass shrink-0 rounded-full pl-3 pr-3.5 sm:pr-4 py-1.5 flex items-center gap-2 text-xs sm:text-sm font-medium whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-live" />
          {players.length === 0 ? (
            <>
              <span className="sm:hidden">Waiting</span>
              <span className="hidden sm:inline">Waiting for players</span>
            </>
          ) : (
            "Lobby open"
          )}
        </span>
      </header>

      {/* The event card: sized to its content so the video shows around it */}
      <div className="flex-1 grid place-items-center">
      <section className="card w-full max-w-5xl flex flex-col overflow-hidden">
        <div className="grid lg:grid-cols-[1.2fr_1fr]">
          {/* How to join */}
          <div className="p-5 sm:p-7 md:p-9 flex flex-col justify-center gap-6 sm:gap-7 min-w-0">
            <div>
              <p className="text-sm font-semibold text-brand uppercase tracking-wider">Join the game</p>
              <h1 className="font-display font-semibold text-2xl sm:text-3xl md:text-4xl mt-1">
                Grab your phone and jump in
              </h1>
            </div>
            <div className="flex flex-col sm:flex-row gap-6 sm:gap-7 items-stretch sm:items-center">
              <div className="flex flex-col items-center gap-2 shrink-0">
                <div className="p-3 rounded-2xl border border-line bg-white w-full max-w-[224px]">
                  <QRCodeSVG
                    value={qrUrl}
                    size={200}
                    level="M"
                    fgColor="#1c2420"
                    style={{ width: "100%", height: "auto", display: "block" }}
                  />
                </div>
                <p className="text-sm text-muted">Scan with your camera</p>
              </div>
              <div className="flex flex-col gap-4 min-w-0">
                <div>
                  <p className="text-sm text-muted mb-1">Or go to</p>
                  <p className="text-xl font-semibold break-all">{host}/play</p>
                </div>
                <div>
                  <p className="text-sm text-muted mb-2">and enter the code</p>
                  <div className="flex gap-1.5" aria-label={`Game code ${game.code.split("").join(" ")}`}>
                    {game.code.split("").map((ch, i) => (
                      <span
                        key={i}
                        className="flex-1 min-w-0 max-w-12 md:max-w-[3.75rem] h-14 sm:h-16 md:h-20 rounded-lg sm:rounded-xl bg-cream border border-line grid place-items-center font-display font-semibold text-3xl sm:text-4xl md:text-[3.25rem]"
                      >
                        {ch}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Players */}
          <div className="p-5 sm:p-7 md:p-9 border-t lg:border-t-0 lg:border-l border-line flex flex-col min-h-48 lg:min-h-80">
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="font-display font-semibold text-2xl">Players</h2>
              <span className="text-muted font-medium">
                {players.length} joined
              </span>
            </div>
            {joined.length === 0 ? (
              <div className="flex-1 rounded-2xl border-2 border-dashed border-line grid place-items-center text-center p-6">
                <div>
                  <p className="text-3xl mb-2">👋</p>
                  <p className="font-medium">No one yet</p>
                  <p className="text-sm text-muted">Names show up here as people join.</p>
                </div>
              </div>
            ) : (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start overflow-y-auto max-h-72">
                {joined.map((p, i) => (
                  <li
                    key={p.id}
                    className="animate-pop-in flex items-center gap-3 rounded-xl bg-cream px-3 py-2.5"
                  >
                    <Avatar name={p.name} index={i} />
                    <span className="font-medium truncate">{p.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Settings + start */}
        <div className="border-t border-line bg-cream/70 px-5 sm:px-7 md:px-9 py-5 flex flex-col lg:flex-row lg:items-end gap-5">
          <div>
            <p className="text-sm font-medium text-muted mb-2">Questions</p>
            <div
              className="inline-flex p-1 rounded-xl bg-white border border-line"
              role="radiogroup"
              aria-label="Number of questions"
            >
              {QUESTION_COUNT_OPTIONS.filter((n) => n <= QUESTIONS.length).map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={numQuestions === n}
                  onClick={() => setNumQuestions(n)}
                  className={`w-12 h-10 rounded-lg font-semibold transition ${
                    numQuestions === n
                      ? "bg-brand text-white shadow-sm"
                      : "text-muted hover:text-ink hover:bg-cream"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <label htmlFor="host-name" className="text-sm font-medium text-muted mb-2 block">
              Play along too? <span className="font-normal">Add your name (optional)</span>
            </label>
            <input
              id="host-name"
              value={hostName}
              onChange={(e) => setHostName(e.target.value)}
              placeholder="Your name"
              maxLength={20}
              className="field w-full h-12 px-4 rounded-xl text-base"
            />
          </div>

          {!hostPlays && (
            <label className="flex items-center gap-2.5 cursor-pointer select-none h-12">
              <button
                type="button"
                role="switch"
                aria-checked={autoPlay}
                onClick={() => setAutoPlay(!autoPlay)}
                className={`relative w-11 h-6 rounded-full transition ${
                  autoPlay ? "bg-brand" : "bg-stone-300"
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    autoPlay ? "translate-x-5" : ""
                  }`}
                />
              </button>
              <span className="font-medium">Auto-play</span>
            </label>
          )}

          <button
            onClick={() => (hostPlays ? onStart() : setAskName(true))}
            disabled={starting}
            className="btn-primary h-12 px-8 rounded-xl font-semibold text-lg whitespace-nowrap"
          >
            {starting ? "Starting…" : hostPlays ? "Start & play →" : "Start game →"}
          </button>
        </div>
      </section>
      </div>

      {askName && (
        <PlayAlongModal
          canHostAlone={players.length > 0}
          starting={starting}
          onClose={() => setAskName(false)}
          onPlay={(name) => {
            setHostName(name);
            onStart(name);
          }}
          onHostAlone={() => onStart("")}
        />
      )}
    </div>
  );
}

// Asks a host who left the name blank whether they meant to play along.
function PlayAlongModal({ canHostAlone, starting, onClose, onPlay, onHostAlone }) {
  const [name, setName] = useState("");
  const trimmed = name.trim();

  // Escape closes the modal (unless the game is already starting).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !starting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, starting]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4 bg-black/60 backdrop-blur-sm animate-pop-in"
      onClick={() => !starting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="play-along-title"
        className="card w-full max-w-md p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-4xl mb-3" aria-hidden="true">🎮</p>
        <h2 id="play-along-title" className="font-display font-semibold text-2xl">
          Want to play along?
        </h2>
        <p className="text-muted mt-2">
          You haven't added your name, so you'll only host this game. Add your
          name to play on this device too, or carry on hosting.
        </p>

        <form
          className="mt-6 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed && !starting) onPlay(trimmed);
          }}
        >
          <label htmlFor="modal-host-name" className="text-sm font-medium text-muted block">
            Your name
          </label>
          <input
            id="modal-host-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Timi"
            maxLength={20}
            className="field w-full h-12 px-4 rounded-xl text-base"
          />
          <button
            type="submit"
            disabled={!trimmed || starting}
            className="btn-primary w-full h-12 rounded-xl font-semibold text-lg"
          >
            {starting ? "Starting…" : "Join & start →"}
          </button>
        </form>

        <div className="mt-3">
          <button
            type="button"
            onClick={onHostAlone}
            disabled={!canHostAlone || starting}
            className="w-full h-12 rounded-xl font-semibold border border-line text-ink hover:bg-cream transition disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            Just host
          </button>
          {!canHostAlone && (
            <p className="text-sm text-muted text-center mt-2">
              No one has joined yet, so add your name to start.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function QuestionView({ game, numQuestions, q, timeLeft, answeredCount, playerCount, onNext }) {
  const seconds = Math.ceil(timeLeft / 1000);
  return (
    <div className="flex-1 flex flex-col gap-6">
      <div className="flex justify-between items-center text-white/80">
        <span>Question {game.current_question + 1} / {numQuestions}</span>
        <span className="font-display font-semibold text-4xl text-sun">{seconds}</span>
        <span>{answeredCount} / {playerCount} answered</span>
      </div>
      <h2 className="text-3xl md:text-5xl font-bold text-center my-8 text-shadow-soft">{q.q}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xl">
        {q.options.map((opt, i) => (
          <div
            key={i}
            className="p-4 rounded-xl font-semibold flex items-center gap-3 bg-white/10 border border-white/20"
          >
            <span className="shrink-0 w-10 h-10 rounded-lg bg-white text-ink grid place-items-center font-display text-xl font-bold">{"ABCD"[i]}</span>
            {opt}
          </div>
        ))}
      </div>
      <button
        onClick={onNext}
        className="mt-auto self-end bg-white text-ink font-bold px-6 py-3 rounded-xl shadow"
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
            className={`p-4 rounded-xl font-semibold flex items-center gap-3 ${
              i === q.correctIndex
                ? "bg-emerald-600 ring-4 ring-white shadow-md"
                : "bg-white/10 text-white/60"
            }`}
          >
            <span className="shrink-0 w-9 h-9 rounded-lg bg-white/25 grid place-items-center font-display text-lg">{"ABCD"[i]}</span>
            <span className="flex-1">{opt}</span>
            {i === q.correctIndex && <span aria-label="correct answer">✓</span>}
          </div>
        ))}
      </div>
      <div className="panel rounded-2xl p-5 mt-4">
        <h3 className="font-display font-semibold text-xl mb-3">Leaderboard</h3>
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
          <span className="text-white/80">
            {isLast ? "Final results" : "Next question"} in {secondsLeft}s
          </span>
        )}
        <button
          onClick={onNext}
          className={autoPlay
            ? "bg-white/15 border border-white/30 text-white font-semibold px-5 py-2 rounded-xl hover:bg-white/25"
            : "bg-white text-ink font-bold px-6 py-3 rounded-xl shadow"}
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
      <h2 className="font-display font-bold text-5xl md:text-6xl text-shadow-soft">Final results</h2>
      <div className="w-full max-w-md space-y-2">
        {ranked.map((p, i) => (
          <div
            key={p.id}
            className={`flex justify-between px-5 py-3 rounded-xl text-lg ${
              i === 0
                ? "bg-yellow-400 text-ink font-bold text-xl"
                : i === 1
                ? "bg-gray-200 text-ink font-semibold"
                : i === 2
                ? "bg-amber-700"
                : "panel"
            }`}
          >
            <span>{i + 1}. {p.name}</span>
            <span className="font-mono">{p.score}</span>
          </div>
        ))}
      </div>
      <p className="text-white/80 mt-6">🏆 Thanks for playing Brain Build! 🏆</p>
      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md mt-2">
        <button
          // Full reload so a fresh game (and code) is created.
          onClick={() => window.location.assign("/host")}
          className="flex-1 btn-primary font-display font-semibold text-lg py-3 rounded-xl"
        >
          Host a new game
        </button>
        <Link
          href="/"
          className="flex-1 panel text-white font-semibold text-lg py-3 rounded-xl hover:bg-white/15 transition"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
