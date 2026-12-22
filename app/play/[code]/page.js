"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  QUESTION_DURATION_MS,
  QUESTIONS_PER_GAME,
  clampQuestionCount,
  getQuestion,
  getQuestionCount,
} from "@/lib/questions";
import { useGameDriver } from "@/lib/useGameDriver";
import { HostPauseMenu, PauseButton, PausedOverlay } from "@/app/PauseControls";

export default function PlayPage() {
  const router = useRouter();
  const params = useParams();
  const code = (params.code || "").toString().toUpperCase();

  const [playerId, setPlayerId] = useState(null);
  const [game, setGame] = useState(null);
  const [me, setMe] = useState(null);
  const [myAnswer, setMyAnswer] = useState(null);
  const [revealAnswer, setRevealAnswer] = useState(null);
  const [error, setError] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  // A short, non-blocking message (e.g. "Couldn't send your answer").
  const [notice, setNotice] = useState(null);
  // When this phone started counting down the current question (see below).
  const startRef = useRef({ key: null, at: 0 });
  // True when this browser created the game and is playing along. It then
  // also runs the game for everyone, in auto-play.
  const [isHost, setIsHost] = useState(false);
  const [numQuestions, setNumQuestions] = useState(QUESTIONS_PER_GAME);

  // How hard the computer players are, in "Play vs computer" games.
  const [botLevel, setBotLevel] = useState(undefined);

  const { pause, resume, skipQuestion, restartGame, endGame } = useGameDriver({
    game,
    enabled: isHost,
    autoPlay: true,
    numQuestions,
    botLevel,
  });
  // When this phone saw the current pause begin (to freeze its countdown).
  const pauseRef = useRef(null);

  // Resolve player + initial game from code
  useEffect(() => {
    const stored = sessionStorage.getItem(`player-${code}`);
    if (!stored) {
      router.replace("/play");
      return;
    }
    setPlayerId(stored);
    const savedCount = sessionStorage.getItem(`count-${code}`);
    if (savedCount) setNumQuestions(clampQuestionCount(savedCount));
    setIsHost(Boolean(sessionStorage.getItem(`host-${code}`)));
    setBotLevel(sessionStorage.getItem(`bots-${code}`) || undefined);
    (async () => {
      const { data: g, error: gErr } = await supabase
        .from("games")
        .select("*")
        .eq("code", code)
        .maybeSingle();
      if (gErr) {
        setError(gErr.message);
        return;
      }
      if (!g) {
        setError("Game not found.");
        return;
      }
      setGame(g);
    })();
  }, [code, router]);

  // Subscribe to game updates + my own player record
  useEffect(() => {
    if (!game || !playerId) return;
    const channel = supabase
      .channel(`play-${game.id}-${playerId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${game.id}` },
        (payload) => setGame(payload.new)
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "players", filter: `id=eq.${playerId}` },
        (payload) => setMe(payload.new)
      )
      .subscribe();

    refreshMe();
    return () => {
      supabase.removeChannel(channel);
    };

    async function refreshMe() {
      const { data } = await supabase
        .from("players")
        .select("*")
        .eq("id", playerId)
        .maybeSingle();
      setMe(data);
    }
  }, [game?.id, playerId]);

  // Reset answer state when a new question starts; fetch reveal record on reveal
  useEffect(() => {
    if (!game) return;
    if (game.status === "question") {
      setMyAnswer(null);
      setRevealAnswer(null);
      setNotice(null);
      return;
    }
    if (game.status === "reveal" && playerId && game.current_question >= 0) {
      (async () => {
        const { data } = await supabase
          .from("answers")
          .select("*")
          .eq("player_id", playerId)
          .eq("question_index", game.current_question)
          .maybeSingle();
        setRevealAnswer(data || { skipped: true });
      })();
    }
  }, [game?.current_question, game?.status, playerId]);

  // Countdown (for display only: the host decides when a question closes).
  // It counts from the moment this phone saw the question start, so a phone
  // whose clock is wrong doesn't lose or gain time. Only when the page opens
  // in the middle of a question (e.g. after a refresh) do we use the host's
  // start time, kept within range.
  // While the game is paused the countdown stands still, and on resume it
  // carries on from where it stopped.
  useEffect(() => {
    if (!game || game.status !== "question" || !game.question_started_at) {
      setTimeLeft(0);
      pauseRef.current = null;
      // Back in the lobby (the host restarted): count question 1 afresh.
      if (game?.status === "lobby") startRef.current = { key: "lobby", at: 0 };
      return;
    }
    // Keyed on the question only: resuming moves `question_started_at`
    // forward, which must not restart this phone's countdown.
    const key = String(game.current_question);
    if (startRef.current.key !== key) {
      const firstLook = startRef.current.key === null;
      let elapsed = 0;
      if (firstLook) {
        const until = game.paused_at ? new Date(game.paused_at).getTime() : Date.now();
        const sinceHost = until - new Date(game.question_started_at).getTime();
        if (sinceHost > 0 && sinceHost < QUESTION_DURATION_MS) elapsed = sinceHost;
      }
      startRef.current = { key, at: Date.now() - elapsed };
      pauseRef.current = null;
    }
    if (game.paused_at) {
      if (pauseRef.current === null) pauseRef.current = Date.now();
      setTimeLeft(
        Math.max(0, QUESTION_DURATION_MS - (pauseRef.current - startRef.current.at))
      );
      return;
    }
    if (pauseRef.current !== null) {
      // Just resumed: don't count the paused time.
      startRef.current.at += Date.now() - pauseRef.current;
      pauseRef.current = null;
    }
    const tick = () => {
      setTimeLeft(Math.max(0, QUESTION_DURATION_MS - (Date.now() - startRef.current.at)));
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [game?.status, game?.current_question, game?.question_started_at, game?.paused_at]);

  async function submitAnswer(index) {
    if (myAnswer !== null || !game || game.status !== "question" || game.paused_at) return;
    const row = {
      game_id: game.id,
      player_id: playerId,
      question_index: game.current_question,
      answer_index: index,
      is_correct: false,
      points: 0,
    };
    setMyAnswer(index);
    setNotice(null);
    for (let attempt = 1; attempt <= 3; attempt++) {
      const { error: insErr } = await supabase.from("answers").insert(row);
      // Saved, or already saved (e.g. a retry after a slow connection).
      if (!insErr || insErr.code === "23505") return;
      // The database refused it because the question had already closed.
      if (insErr.code === "42501") {
        setNotice("Too late, that question had already closed.");
        return;
      }
      if (attempt < 3) await new Promise((res) => setTimeout(res, 500 * attempt));
    }
    // Still failing: let them try again rather than pretend it was saved.
    setMyAnswer(null);
    setNotice("Couldn't send your answer. Check your connection and tap again.");
  }

  if (error) {
    return (
      <main className="flex-1 flex items-center justify-center p-6 stage">
        <p className="text-red-200 panel rounded-2xl p-6">{error}</p>
      </main>
    );
  }

  if (!game || !me) {
    return (
      <main className="flex-1 flex items-center justify-center p-6 stage">
        <p>Loading...</p>
      </main>
    );
  }

  const currentQ = getQuestion(game);
  // Progress through the game. The total is known from the questions saved
  // with the game (or, on the host's own phone, from the count they picked).
  const inRound = ["question", "locked", "reveal"].includes(game.status);
  const questionNumber = game.current_question + 1;
  const totalKnown = (Array.isArray(game.questions) && game.questions.length > 0) || isHost;
  const totalQuestions = getQuestionCount(game, numQuestions);
  const paused = Boolean(game.paused_at);

  return (
    <main className="flex-1 flex flex-col p-4 stage-plain">
      <header className="flex justify-between items-center gap-3 mb-4">
        <span className="font-semibold text-lg truncate">{me.name}</span>
        <div className="flex items-center gap-2 shrink-0">
          {isHost && inRound && (
            <PauseButton
              paused={paused}
              disabled={game.status === "locked"}
              pause={pause}
              resume={resume}
            />
          )}
          <span className="font-mono text-xl bg-white/15 px-3 py-1 rounded-full">{me.score} pts</span>
        </div>
      </header>

      {inRound && paused && (
        <PausedOverlay>
          {isHost && (
            <HostPauseMenu
              status={game.status}
              isLast={game.current_question >= totalQuestions - 1}
              resume={resume}
              skipQuestion={skipQuestion}
              restartGame={restartGame}
              endGame={endGame}
            />
          )}
        </PausedOverlay>
      )}

      {inRound && questionNumber > 0 && (
        <div className="mb-4">
          <p className="text-center text-sm font-semibold text-white/85 mb-2">
            Question {questionNumber}
            {totalKnown && <> of {totalQuestions}</>}
          </p>
          {totalKnown && (
            <div
              className="h-2 rounded-full bg-white/15 overflow-hidden"
              role="progressbar"
              aria-label="Game progress"
              aria-valuemin={0}
              aria-valuemax={totalQuestions}
              aria-valuenow={questionNumber}
            >
              <div
                className="h-full rounded-full bg-green-400 transition-[width] duration-500"
                style={{ width: `${Math.min(100, (questionNumber / totalQuestions) * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {notice && (
        <p
          role="alert"
          className="mb-3 rounded-xl bg-amber-100 text-amber-900 px-4 py-2.5 text-sm font-medium text-center"
        >
          {notice}
        </p>
      )}

      {game.status === "lobby" && (
        <div className="flex-1 flex items-center justify-center text-center">
          <div>
            <p className="text-2xl font-semibold mb-2">You're in!</p>
            <p className="text-white/80">Waiting for the host to start the game...</p>
          </div>
        </div>
      )}

      {(game.status === "question" || game.status === "locked") && currentQ && (
        <QuestionAnswer
          q={currentQ}
          timeLeft={game.status === "locked" ? 0 : timeLeft}
          myAnswer={myAnswer}
          onSubmit={submitAnswer}
        />
      )}

      {game.status === "reveal" && (
        <RevealFeedback
          revealAnswer={
            revealAnswer && !revealAnswer.skipped && currentQ
              ? { ...revealAnswer, is_correct: revealAnswer.answer_index === currentQ.correctIndex }
              : revealAnswer
          }
          totalScore={me.score}
        />
      )}

      {game.status === "finished" && (
        <FinalScreen gameId={game.id} me={me} />
      )}
    </main>
  );
}

function FinalScreen({ gameId, me }) {
  const [ranked, setRanked] = useState(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("players")
        .select("id, name, score")
        .eq("game_id", gameId)
        .order("score", { ascending: false });
      if (!data) return;
      // Players with the same score share a rank.
      setRanked(
        data.map((p) => ({
          ...p,
          rank: data.filter((o) => o.score > p.score).length + 1,
        }))
      );
    })();
  }, [gameId, me.score]);

  const mine = ranked?.find((p) => p.id === me.id);
  const rank = mine?.rank ?? null;
  const total = ranked?.length ?? null;
  const top = ranked?.slice(0, 10) ?? [];
  const meOutsideTop = mine && !top.some((p) => p.id === me.id);

  const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : "🧠";

  return (
    <div className="flex-1 flex items-center justify-center text-center">
      <div className="space-y-6 w-full max-w-sm">
        <p className="text-3xl font-bold">Game over!</p>
        <div>
          <p className="text-6xl mb-2">{medal}</p>
          {rank && (
            <p className="text-2xl font-semibold">
              You placed #{rank} of {total}
            </p>
          )}
        </div>
        <div className="pt-6 border-t border-white/20">
          <p className="text-white/70 text-sm uppercase tracking-wide">Final score</p>
          <p className="text-5xl font-bold mt-1">{me.score}</p>
        </div>
        {top.length > 0 && (
          <div className="bg-white/10 rounded-2xl p-4 text-left">
            <h3 className="text-sm uppercase tracking-wide text-white/70 mb-3 text-center">
              Leaderboard
            </h3>
            <ol className="space-y-1.5">
              {top.map((p) => (
                <LeaderRow key={p.id} p={p} isMe={p.id === me.id} />
              ))}
              {meOutsideTop && (
                <>
                  <li className="text-center text-white/70 leading-none">⋯</li>
                  <LeaderRow p={mine} isMe />
                </>
              )}
            </ol>
          </div>
        )}
        <Link
          href="/"
          className="block w-full btn-primary font-display font-semibold text-xl py-4 rounded-2xl"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}

function LeaderRow({ p, isMe }) {
  return (
    <li
      className={`flex justify-between px-3 py-2 rounded-lg ${
        isMe ? "bg-white text-ink font-bold" : "bg-white/10"
      }`}
    >
      <span className="truncate">
        {p.rank}. {p.name}
        {isMe && " (you)"}
      </span>
      <span className="font-mono ml-3">{p.score}</span>
    </li>
  );
}

function RevealFeedback({ revealAnswer, totalScore }) {
  // Still fetching this round's answer: don't flash "No answer" meanwhile.
  if (revealAnswer === null) {
    return (
      <div className="flex-1 flex items-center justify-center text-center">
        <p className="text-xl text-white/80">
          Checking your answer
          <WaitingDots />
        </p>
      </div>
    );
  }

  const noAnswer = revealAnswer.skipped;
  const isCorrect = revealAnswer && revealAnswer.is_correct;
  const points = revealAnswer ? revealAnswer.points || 0 : 0;

  return (
    <div className="flex-1 flex items-center justify-center text-center">
      <div className="space-y-6">
        {noAnswer ? (
          <>
            <p className="text-4xl font-bold text-white/80">⏰ No answer</p>
            <p className="text-xl text-white/70">+0 pts this round</p>
          </>
        ) : isCorrect ? (
          <>
            <p className="text-5xl font-bold text-green-300">✓ Correct!</p>
            <p className="text-2xl">+{points} pts this round</p>
          </>
        ) : (
          <>
            <p className="text-5xl font-bold text-red-300">✗ Wrong</p>
            <p className="text-xl text-white/70">+0 pts this round</p>
          </>
        )}
        <div className="pt-6 border-t border-white/20">
          <p className="text-white/70 text-sm uppercase tracking-wide">Your total</p>
          <p className="text-5xl font-bold mt-1">{totalScore}</p>
        </div>
        <p className="text-white/80 text-sm pt-2">
          Next question coming up
          <WaitingDots />
        </p>
      </div>
    </div>
  );
}

// All options share one neutral style; the letter (A–D) tells them apart.
const OPTION_STYLE = "bg-white/10 border border-white/20 hover:bg-white/15";
const LETTER_BADGE =
  "shrink-0 w-12 h-12 rounded-xl bg-white text-ink grid place-items-center font-display text-2xl font-bold";

function WaitingDots() {
  return (
    <span className="inline-flex gap-1 ml-1 align-middle">
      {[0, 150, 300].map((d) => (
        <span
          key={d}
          className="w-1.5 h-1.5 rounded-full bg-white/80 animate-bounce"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </span>
  );
}

function QuestionAnswer({ q, timeLeft, myAnswer, onSubmit }) {
  const seconds = Math.ceil(timeLeft / 1000);
  const expired = timeLeft === 0;

  if (myAnswer !== null) {
    return (
      <div className="flex-1 flex items-center justify-center text-center">
        <div className="space-y-6 w-full max-w-sm">
          <p className="text-2xl font-semibold">Answer locked in!</p>
          <div>
            <p className="text-white/70 text-sm uppercase tracking-wide mb-2">You picked</p>
            <div className={`${OPTION_STYLE} font-bold text-xl rounded-2xl p-4 flex items-center gap-3 text-left`}>
              <span className={LETTER_BADGE}>{"ABCD"[myAnswer]}</span>
              {q.options[myAnswer]}
            </div>
          </div>
          {seconds > 0 ? (
            <div className="space-y-1">
              <p className="text-white/80">
                Answer revealed in <span className="font-mono font-semibold text-white">{seconds}s</span>
              </p>
              <p className="text-white/60 text-sm">or sooner, once everyone has answered</p>
            </div>
          ) : (
            <p className="text-white/80">
              Waiting for the answer to be revealed
              <WaitingDots />
            </p>
          )}
        </div>
      </div>
    );
  }

  if (expired) {
    return (
      <div className="flex-1 flex items-center justify-center text-center">
        <div className="space-y-3">
          <p className="text-4xl font-bold">⏰ Time's up!</p>
          <p className="text-white/80">
            Hang tight, the answer is coming up
            <WaitingDots />
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col gap-3">
      <p className="text-center text-3xl font-mono">{seconds}</p>
      <p className="text-center text-white/80 text-sm mb-2">{q.q}</p>
      <div className="flex-1 grid grid-cols-2 gap-3">
        {q.options.map((opt, i) => (
          <button
            key={i}
            onClick={() => onSubmit(i)}
            className={`${OPTION_STYLE} font-bold text-xl rounded-2xl p-4 active:scale-95 transition flex flex-col items-center justify-center gap-3`}
          >
            <span className={LETTER_BADGE}>{"ABCD"[i]}</span>
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
