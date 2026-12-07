"use client";

import { useState } from "react";

// Pause / Resume button for whoever is running the game. `pause` and `resume`
// come from useGameDriver and return an error message, or null when it worked.
export function PauseButton({ paused, disabled, pause, resume, className = "" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const err = await (paused ? resume() : pause());
    if (err) setError(err);
    setBusy(false);
  }

  return (
    <div className={`flex flex-col items-end gap-1 ${className}`}>
      <button
        type="button"
        onClick={toggle}
        disabled={disabled || busy}
        aria-pressed={paused}
        className={`h-10 px-4 rounded-full font-semibold text-sm inline-flex items-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
          paused
            ? "bg-white text-ink hover:bg-white/90"
            : "bg-white/15 border border-white/30 text-white hover:bg-white/25"
        }`}
      >
        <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
        {paused ? "Resume" : "Pause"}
      </button>
      {error && (
        <p role="alert" className="text-xs text-amber-200 max-w-64 text-right">
          {error}
        </p>
      )}
    </div>
  );
}

// Full-screen "Paused" message shown on every screen while the game is paused.
// The host gets their menu (see HostPauseMenu) in place of the waiting text.
export function PausedOverlay({ children }) {
  return (
    <div
      role="status"
      className="fixed inset-0 z-40 grid place-items-center p-6 bg-[#0f2a22]/90 backdrop-blur-sm text-center animate-pop-in overflow-y-auto"
    >
      <div className="space-y-4 w-full max-w-sm">
        <p className="text-6xl" aria-hidden="true">⏸</p>
        <p className="font-display font-semibold text-4xl">Game paused</p>
        {children ? (
          <div className="pt-2">{children}</div>
        ) : (
          <p className="text-white/80">The host will be right back. Hang tight!</p>
        )}
      </div>
    </div>
  );
}

// The host's options while paused. Each action comes from useGameDriver and
// returns an error message, or null when it worked. Restarting and ending
// ask for a second tap first, since they can't be undone.
export function HostPauseMenu({ status, isLast, resume, skipQuestion, restartGame, endGame }) {
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(null); // "restart" | "end" | null
  const [error, setError] = useState(null);

  async function run(name, action) {
    if (busy) return;
    setBusy(name);
    setError(null);
    const err = await action();
    if (err) setError(err);
    setBusy(null);
    setConfirm(null);
  }

  const inReveal = status === "reveal";
  const skipLabel = isLast
    ? "Go to final results"
    : inReveal
      ? "Next question"
      : "Skip this question";
  const skipHint = inReveal || isLast ? null : "No points for this one";

  if (confirm) {
    const restarting = confirm === "restart";
    return (
      <div className="card p-5 text-left space-y-4">
        <div>
          <p className="font-display font-semibold text-xl">
            {restarting ? "Restart the game?" : "End the game now?"}
          </p>
          <p className="text-muted text-sm mt-1">
            {restarting
              ? "Everyone's score goes back to 0 and the game starts again from question 1 with new questions. Players stay in."
              : "The game stops here and everyone sees the final results. Answers already given still count."}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setConfirm(null)}
            disabled={Boolean(busy)}
            className="flex-1 h-11 rounded-xl font-semibold border border-line text-ink hover:bg-cream transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => run(confirm, restarting ? restartGame : endGame)}
            disabled={Boolean(busy)}
            className={`flex-1 h-11 rounded-xl font-semibold text-white transition disabled:opacity-50 ${
              restarting ? "bg-amber-600 hover:bg-amber-700" : "bg-red-600 hover:bg-red-700"
            }`}
          >
            {busy ? "Working…" : restarting ? "Yes, restart" : "Yes, end game"}
          </button>
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  const secondary =
    "w-full h-12 rounded-xl font-semibold bg-white/10 border border-white/25 text-white hover:bg-white/20 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2";

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => run("resume", resume)}
        disabled={Boolean(busy)}
        className="w-full h-14 rounded-xl font-semibold text-lg bg-white text-ink hover:bg-white/90 transition disabled:opacity-50 flex items-center justify-center gap-2"
      >
        <span aria-hidden="true">▶</span>
        {busy === "resume" ? "Resuming…" : "Resume"}
      </button>
      <button
        type="button"
        onClick={() => run("skip", skipQuestion)}
        disabled={Boolean(busy)}
        className={secondary}
      >
        <span aria-hidden="true">⏭</span>
        {busy === "skip" ? "Moving on…" : skipLabel}
        {skipHint && <span className="text-white/60 font-normal text-sm">· {skipHint}</span>}
      </button>
      <button
        type="button"
        onClick={() => setConfirm("restart")}
        disabled={Boolean(busy)}
        className={secondary}
      >
        <span aria-hidden="true">↺</span>
        Restart game
      </button>
      <button
        type="button"
        onClick={() => setConfirm("end")}
        disabled={Boolean(busy)}
        className={`${secondary} text-red-200 border-red-300/40 hover:bg-red-500/20`}
      >
        <span aria-hidden="true">■</span>
        End game now
      </button>
      {error && <p role="alert" className="text-sm text-amber-200 pt-1">{error}</p>}
    </div>
  );
}
