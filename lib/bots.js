// Computer players ("bots") for "Play vs computer".
//
// A bot is an ordinary player row whose name starts with BOT_PREFIX. The
// browser running the game (see useGameDriver) answers for them: each bot
// waits a random time, then picks the right answer with some probability.

export const BOT_PREFIX = "🤖 ";

export const BOT_LEVELS = {
  easy: { label: "Easy", accuracy: 0.45, minMs: 4000, maxMs: 9000, blurb: "Slow and often wrong" },
  medium: { label: "Medium", accuracy: 0.65, minMs: 2500, maxMs: 7000, blurb: "A fair fight" },
  hard: { label: "Hard", accuracy: 0.85, minMs: 1500, maxMs: 5000, blurb: "Fast and sharp" },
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
  const delay = cfg.minMs + Math.random() * (cfg.maxMs - cfg.minMs);
  let answerIndex = question.correctIndex;
  if (Math.random() > cfg.accuracy) {
    const wrong = question.options.map((_, i) => i).filter((i) => i !== question.correctIndex);
    answerIndex = wrong[Math.floor(Math.random() * wrong.length)];
  }
  return { delay, answerIndex };
}
