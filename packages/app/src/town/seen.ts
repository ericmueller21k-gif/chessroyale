/**
 * What the rows let you see (Nov 5, round 4; the brief: "draw only what the rows let you see: the street you're on and the openings at
 * its ends"). From a square, the squares a straight line reaches without crossing a lot (a row's, a home's, a tall block's): the street
 * you stand in, the sidewalks, the fronts on either side, the crossings and what the street or a square opens onto. A lot square is seen
 * when it's the first lot on its line (a front); the ones behind it are under the building or behind the row.
 *
 * Pure (no canvas): render.ts asks for the squares seen from where you stand and from where the camera stands, at the close zoom steps,
 * and leaves out the ground, the props and the boxes nobody could see. Worked out once a square (a few thousand short lines), cached.
 */
import { TOWN_W, colI, rowI, wrapFX, wrapFY } from "./camera.ts";
import { STREET_GROUND, STREET_GROUND_KEY } from "./street.ts";

/** How far a line is followed (squares): past the camera's rim (16) with room for the camera standing behind you. */
export const SEEN_REACH = 20;
const L = STREET_GROUND_KEY.L;
/** A window's side: the reach either way of its middle square. */
const SIDE = 2 * SEEN_REACH + 1;
/**
 * What's seen from one square (Nov 28, the town's structure, phase 4: a window round it, as far as a line is followed, not a flag for
 * every square of the town): the square (`c`, `r`) and `at`, 1 for each square seen, the one `dc` east and `dr` north of it at
 * (dr + SEEN_REACH) * SIDE + dc + SEEN_REACH. Ask with `seenSquare`.
 */
export interface Seen {
  readonly c: number;
  readonly r: number;
  readonly at: Uint8Array;
}
const cache = new Map<number, Seen>();
const CACHE_MAX = 400;
/** How many views worked out and joined so far (the frame report's "sight lines": frame-report.ts). */
let work = 0;
export const seenWorked = (): number => work;

/** Rays cast round a square: half a degree apart, so at the reach two neighbours are under a fifth of a square apart. */
const RAYS = 720;
const RAY_X = new Float64Array(RAYS);
const RAY_Y = new Float64Array(RAYS);
for (let i = 0; i < RAYS; i++) ((RAY_X[i] = Math.cos((2 * Math.PI * i) / RAYS)), (RAY_Y[i] = Math.sin((2 * Math.PI * i) / RAYS)));

/**
 * The squares seen from square (c0, r0), within SEEN_REACH: rays cast from its middle every half degree, each walking the squares it
 * crosses (one by one, as a grid's lines cut it) up to and including the first lot it meets (a front seen at any slant, however
 * shallow). Off the world: nothing seen. About half a millisecond a square; cached.
 */
export function seenFrom(c0: number, r0: number): Seen {
  const cc = colI(Math.round(c0));
  const rr = rowI(Math.round(r0));
  if (cc < 0 || rr < 0) return EMPTY;
  const key = rr * TOWN_W + cc;
  const hit = cache.get(key);
  if (hit) return hit;
  work++;
  const at = new Uint8Array(SIDE * SIDE);
  at[SEEN_REACH * SIDE + SEEN_REACH] = 1;
  for (let i = 0; i < RAYS; i++) {
    const dx = RAY_X[i]!;
    const dy = RAY_Y[i]!;
    const sx = dx > 0 ? 1 : -1;
    const sy = dy > 0 ? 1 : -1;
    // (From the square's middle, half a square to its first edge either way.)
    const ddx = Math.abs(dx) < 1e-9 ? Infinity : 1 / Math.abs(dx);
    const ddy = Math.abs(dy) < 1e-9 ? Infinity : 1 / Math.abs(dy);
    let tx = 0.5 * ddx;
    let ty = 0.5 * ddy;
    // (How far east and north of the square the line has come: never past the reach, as it's followed no further.)
    let c = 0;
    let r = 0;
    for (;;) {
      let t: number;
      if (tx < ty) ((t = tx), (tx += ddx), (c += sx));
      else ((t = ty), (ty += ddy), (r += sy));
      if (t > SEEN_REACH) break;
      const wc = colI(cc + c);
      const wr = rowI(rr + r);
      // (Off the world's north or south edge: nothing more that way.)
      if (wc < 0 || wr < 0) break;
      at[(r + SEEN_REACH) * SIDE + c + SEEN_REACH] = 1;
      if (STREET_GROUND[wr * TOWN_W + wc] === L) break;
    }
  }
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  const out: Seen = { c: cc, r: rr, at };
  cache.set(key, out);
  return out;
}
/** Whether square (c, r)'s view is worked out already (render.ts works out the next ones ahead, one a frame). */
export const seenReady = (c: number, r: number): boolean => {
  const cc = colI(Math.round(c));
  const rr = rowI(Math.round(r));
  return cc < 0 || rr < 0 || cache.has(rr * TOWN_W + cc);
};
const EMPTY: Seen = { c: 0, r: 0, at: new Uint8Array(SIDE * SIDE) };

/** Whether the view `s` sees square (c, r) (a world square: wrapped as the world wraps). */
export function seenSquare(s: Seen, c: number, r: number): boolean {
  const dc = wrapFX(c - s.c);
  const dr = wrapFY(r - s.r);
  return Math.abs(dc) <= SEEN_REACH && Math.abs(dr) <= SEEN_REACH && s.at[(dr + SEEN_REACH) * SIDE + dc + SEEN_REACH] === 1;
}

/** Writes `v` (1 or 0) into the town's flags `out` (index r * N + c) for every square the view `s` sees. */
function mark(s: Seen, out: Uint8Array, v: number): void {
  for (let j = 0; j < SIDE; j++) {
    const wr = rowI(s.r + j - SEEN_REACH);
    if (wr < 0) continue;
    const o = j * SIDE;
    for (let i = 0; i < SIDE; i++) {
      if (!s.at[o + i]) continue;
      const wc = colI(s.c + i - SEEN_REACH);
      if (wc >= 0) out[wr * TOWN_W + wc] = v;
    }
  }
}
/**
 * The squares seen from either of two squares (where you stand and where the camera stands), into the town's flags `out` (index
 * r * N + c). `was`: the two views `out` holds now (null: none yet), whose squares are cleared first, so only the squares within
 * reach of the old views and the new are touched, whatever the town's size.
 */
export function seenEither(a: Seen, b: Seen, out: Uint8Array, was: readonly [Seen, Seen] | null = null): Uint8Array {
  work++;
  if (was) {
    mark(was[0], out, 0);
    if (was[1] !== was[0]) mark(was[1], out, 0);
  } else out.fill(0);
  mark(a, out, 1);
  if (b !== a) mark(b, out, 1);
  return out;
}
