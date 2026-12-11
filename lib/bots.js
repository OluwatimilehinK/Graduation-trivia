// Computer players ("bots") for "Play vs computer".
//
// A bot is an ordinary player row whose name starts with BOT_PREFIX. The
// browser running the game (see useGameDriver) answers for them: each bot
// waits a random time, then picks the right answer with some probability.

export const BOT_PREFIX = "🤖 ";

import { QUESTION_DURATION_MS } from "@/lib/questions";

// `min`/`max` are how long a bot thinks, as a share of the question's time
// limit, so bots stay equally tough if the time limit changes.
export const BOT_LEVELS = {
  easy: { label: "Easy", accuracy: 0.45, min: 0.4, max: 0.9, blurb: "Slow and often wrong" },
  medium: { label: "Medium", accuracy: 0.65, min: 0.25, max: 0.7, blurb: "A fair fight" },
  hard: { label: "Hard", accuracy: 0.85, min: 0.15, max: 0.5, blurb: "Fast and sharp" },
};

export const DEFAULT_BOT_LEVEL = "medium";

const BOT_NAMES = ["Byte", "Pixel", "Echo", "Nova", "Sparky", "Chip", "Zuri", "Ada"];

export function isBot(player) {
  return Boolean(player?.name?.startsWith(BOT_PREFIX));
}

export function getBotLevel(level) {
  return BOT_LEVELS[level] || BOT_LEVELS[DEFAULT_BOT_LEVEL];
}

// `count` different bot names, in a random order.
export function pickBotNames(count) {
  const names = [...BOT_NAMES];
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  return names.slice(0, count).map((n) => BOT_PREFIX + n);
}

// How long a bot "thinks" before answering, and which option it picks.
export function planBotAnswer(question, level) {
  const cfg = getBotLevel(level);
  const delay = (cfg.min + Math.random() * (cfg.max - cfg.min)) * QUESTION_DURATION_MS;
  let answerIndex = question.correctIndex;
  if (Math.random() > cfg.accuracy) {
    const wrong = question.options.map((_, i) => i).filter((i) => i !== question.correctIndex);
    answerIndex = wrong[Math.floor(Math.random() * wrong.length)];
  }
  return { delay, answerIndex };
}
