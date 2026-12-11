/**
 * The match's code, loaded in order (Dec 11, docs/decisions/2026-12-11-match-chunk-pieces.md): first the bosses' art that paints its
 * pixels as it loads, each file its own small chunk, then the match's screens (`loadGame`, lazy-game.ts) or solo's code (`loadSolo`,
 * App.tsx). In one chunk all of it ran as one main-thread task: 0.18 s after home showed (0.55 s at 4x CPU) and 0.3 s on a reload into a
 * party's queue (1.6 s at 4x), a frozen tap on a phone and the Nov 17 and Dec 9 flakes. Each piece is now its own short task, so the page
 * draws and answers taps between them. Everything is still in before a match shows.
 *
 * A step resolves to nothing when a file didn't load (stale.ts: Vite's import then gives nothing), and what waits for it doesn't start:
 * the caller's load failed once, as a failed chunk's does (lazy.tsx).
 */

/**
 * The pieces. Every boss's power effects (characters/effects/; a new boss's file is a piece by itself), and the figures that paint
 * the most as they load (each over 10 ms of the trace at 4x CPU; a new figure that paints as much goes here too). The rest of the art
 * stays with the screens. (The effects' shared helpers come first, on their own; the Hidden Boss's effects are on the first load.)
 */
const EFFECTS = import.meta.glob(["./characters/effects/*.ts", "!./characters/effects/common.ts", "!./characters/effects/recluse.ts"]);
const FIGURES = [
  () => import("./characters/boss-blitz.ts"),
  () => import("./characters/folio.ts"),
  () => import("./characters/tiger-bar.ts"),
  () => import("./characters/gingerbread.ts"),
  () => import("./characters/sidekicks/blitz.ts"),
  () => import("./characters/hollow.ts"),
  () => import("./characters/clown.ts"),
  () => import("./characters/grex.ts"),
  () => import("./characters/recluse-ages.ts"),
  () => import("./characters/sidekicks/timber.ts"),
];

/**
 * Whether every piece of art is in. (The shared helpers first: a piece then waits for no file another piece waits for, so each is its own
 * task. Then the rest of the bosses' kits (characters/kits.ts, outside the screens' import cycle), so the screens' own work is short too.
 * The screens and solo ask together: the browser loads and runs each file once.)
 */
async function loadArt(): Promise<boolean> {
  if (!(await import("./characters/effects/common.ts"))) return false;
  const pieces = await Promise.all([...Object.values(EFFECTS), ...FIGURES].map((load) => load()));
  return !pieces.includes(undefined) && !!(await import("./characters/kits.ts"));
}

/** The match's screens (screens/game-screens.ts), once the art is in. */
export async function loadGame() {
  return (await loadArt()) ? import("./screens/game-screens.ts") : undefined;
}

/** Solo's code (solo.ts), once the art is in. (Not after the screens: one that won't load says so in the match, lazy.tsx.) */
export async function loadSolo() {
  return (await loadArt()) ? import("./solo.ts") : undefined;
}
