import Link from "next/link";

export default function Home() {
  return (
    <main className="flex-1 flex flex-col stage-hero">
      <header className="px-6 md:px-12 pt-6 flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl bg-white grid place-items-center text-2xl shadow-lg">
          🧠
        </span>
        <span className="font-display font-semibold text-2xl text-shadow-soft">Brain Build</span>
      </header>

      <div className="flex-1 flex items-center px-6 md:px-12 py-10">
        <div className="w-full max-w-xl">
          <p className="inline-flex items-center gap-2 glass rounded-full px-3 py-1 text-sm font-medium mb-5">
            <span className="w-2 h-2 rounded-full bg-green-400" />
            Live trivia for any crowd
          </p>
          <h1 className="font-display font-semibold text-5xl md:text-7xl leading-[1.05] text-shadow-soft">
            Quick questions.
            <br />
            <span className="text-amber-300">Big laughs.</span>
          </h1>
          <p className="mt-5 text-lg md:text-xl text-white/85 max-w-md text-shadow-soft">
            Everyone plays on their own phone. Answer fast, climb the leaderboard,
            learn something new.
          </p>

          {/* Join straight from here: sends the code to /play, which fills it in. */}
          <form action="/play" className="card mt-8 p-2 flex gap-2 max-w-md">
            <label htmlFor="home-code" className="sr-only">
              Game code
            </label>
            <input
              id="home-code"
              name="code"
              placeholder="Enter game code"
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck="false"
              className="flex-1 min-w-0 h-14 px-4 rounded-[20px] bg-transparent text-xl font-display font-semibold tracking-[0.15em] uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-[#9aa39e] outline-none"
            />
            <button
              type="submit"
              className="btn-primary h-14 px-6 rounded-[20px] font-semibold text-lg whitespace-nowrap"
            >
              Join →
            </button>
          </form>

          <p className="mt-5 text-white/80">
            Running the game?{" "}
            <Link href="/host" className="font-semibold text-white underline underline-offset-4 decoration-white/50 hover:decoration-white">
              Host a game
            </Link>
          </p>
          <p className="mt-2 text-white/80">
            On your own?{" "}
            <Link href="/solo" className="font-semibold text-white underline underline-offset-4 decoration-white/50 hover:decoration-white">
              Play vs computer 🤖
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
