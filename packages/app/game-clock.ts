import type { Plugin } from "vite";

/**
 * Which files read the tutorial's clock while one is open (src/game-now.ts): what draws a match, and the match played on the device.
 * Never what talks to the server (sign-in, friends, the live line, an online match's connection), nor home and the queue.
 */
const FOLDERS = /\/src\/(components|screens|board|characters)\/[^/]+\.tsx?$/;
const FILES = /\/src\/(solo|speech|game|godKing|chat|garden-clock|garden-seeds|tiger-show|tower-banter|power-tips|match-challenges|recluse-talk|recluse-phase2)\.tsx?$/;
const NEVER = /\/(SignIn|SignUpPrompt|Friends|GlobalChat|LiveWindow|SearchBar|SearchPuzzle|Home|Queue|Coins)\.tsx$/;

export const readsGameClock = (id: string): boolean => {
  const file = id.split("?")[0]!.replaceAll("\\", "/");
  return (FOLDERS.test(file) || FILES.test(file)) && !NEVER.test(file);
};

/** `Date.now` read as `gameNow` (its import at the file's end, so every line keeps its number). */
export const withGameClock = (code: string, from: string): string =>
  /\bDate\.now\b/.test(code) ? `${code.replace(/\bDate\.now\b/g, "gameNow")}\nimport { gameNow } from ${JSON.stringify(from)};\n` : code;

export function gameClock(gameNow: string): Plugin {
  return {
    name: "game-clock",
    enforce: "pre",
    transform: (code, id) => (readsGameClock(id) && /\bDate\.now\b/.test(code) ? { code: withGameClock(code, gameNow), map: null } : null),
  };
}
