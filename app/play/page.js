"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function JoinPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const codeInputRef = useRef(null);
  const nameInputRef = useRef(null);

  // Prefill the code from a QR link like /play?code=ABC123, then jump to the
  // name field. (Read from window directly so this page can stay static.)
  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get("code");
    const cleaned = (fromLink || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (cleaned) {
      setCode(cleaned);
      nameInputRef.current?.focus();
    } else {
      codeInputRef.current?.focus();
    }
  }, []);

  async function join(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const trimmedCode = code.trim().toUpperCase();
      const trimmedName = name.trim().slice(0, 20);
      if (!trimmedCode || !trimmedName) {
        setError("Enter a code and a name");
        return;
      }
      const { data: game, error: gameErr } = await supabase
        .from("games")
        .select("id, status")
        .eq("code", trimmedCode)
        .maybeSingle();
      if (gameErr) throw gameErr;
      if (!game) {
        setError("Game not found. Check the code.");
        return;
      }
      if (game.status !== "lobby") {
        setError("This game has already started.");
        return;
      }
      const { data: player, error: playerErr } = await supabase
        .from("players")
        .insert({ game_id: game.id, name: trimmedName })
        .select()
        .single();
      if (playerErr) throw playerErr;
      // Persist identity for this game so reloads keep the player.
      sessionStorage.setItem(`player-${trimmedCode}`, player.id);
      router.push(`/play/${trimmedCode}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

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
        <form onSubmit={join} className="card w-full max-w-sm p-7 space-y-5">
          <div>
            <h1 className="font-display font-semibold text-3xl">Join the game</h1>
            <p className="text-muted mt-1">Enter the code on the host&apos;s screen.</p>
          </div>
          <div>
            <label htmlFor="join-code" className="text-sm font-medium text-muted mb-1.5 block">
              Game code
            </label>
            <input
              id="join-code"
              ref={codeInputRef}
              inputMode="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck="false"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABC123"
              maxLength={6}
              className="field w-full h-16 px-4 rounded-2xl text-center text-3xl font-display font-semibold tracking-[0.25em]"
            />
          </div>
          <div>
            <label htmlFor="join-name" className="text-sm font-medium text-muted mb-1.5 block">
              Your name
            </label>
            <input
              id="join-name"
              ref={nameInputRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="What should we call you?"
              maxLength={20}
              className="field w-full h-14 px-4 rounded-2xl text-lg"
            />
          </div>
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
            {busy ? "Joining…" : "Join game →"}
          </button>
        </form>
      </div>
    </main>
  );
}
