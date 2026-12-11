/**
 * The match's code, loaded in order (Dec 11, docs/decisions/2026-12-11-match-chunk-pieces.md): first the bosses' art that paints its
 * pixels as it loads, each file its own small chunk, then the match's screens (`loadGame`, lazy-game.ts) or solo's code (`loadSolo`,
 * App.tsx). In one chunk all of it ran as one main-thread task: 0.18 s after home showed (0.55 s at 4x CPU) and 0.3 s on a reload into a
 * party's queue (1.6 s at 4x), a frozen tap on a phone and the Nov 17 and Dec 9 flakes. Each piece is now its own short task, so the page
 * draws and answers taps between them. Everything is still in before a match shows.
 *
 * A file that didn't load (stale.ts: Vite's import then gives nothing) makes the whole load give nothing: the caller's load failed once,
 * as a failed chunk's does (lazy.tsx).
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
 * `last` (the screens or solo's code) once the art is in. The shared helpers first, on their own: a piece then waits for no file another
 * piece waits for, so each is its own task. Then every piece, the bosses' kits (characters/kits.ts, outside the screens' import cycle) and
 * `last`, asked for at once and in that order, so their files come together as one chunk's did. (Asked one step after another, the later
 * steps queued behind the engines' downloads: a reload into a live match drew its board about 1 s later, Dec 11.) Each still runs as its
 * own task: the browser runs a file once it and everything it imports are in, so each piece runs as it arrives, then the kits and `last`,
 * whose files are the largest and asked last. The screens and solo ask together: the browser loads and runs each file once.
 */
async function afterArt<M>(last: () => Promise<M | undefined>): Promise<M | undefined> {
  if (!(await import("./characters/effects/common.ts"))) return undefined;
  const [pieces, kits, it] = await Promise.all([Promise.all([...Object.values(EFFECTS), ...FIGURES].map((load) => load())), import("./characters/kits.ts"), last()]);
  return !pieces.includes(undefined) && kits ? it : undefined;
}

/** The match's screens (screens/game-screens.ts), once the art is in. */
export const loadGame = () => afterArt(() => import("./screens/game-screens.ts"));

/** Solo's code (solo.ts), once the art is in. (Not after the screens: one that won't load says so in the match, lazy.tsx.) */
export const loadSolo = () => afterArt(() => import("./solo.ts"));
