/**
 * A boss crate's tease (Dec 5; Eric: "it teeters on the line of the rider, and then it either like shoots, or it like bounces back,
 * or it like moves forward and it misses it"). The strip slows onto a rider tile next to the real winner with the usual cubic ease, rocks
 * on the line, then resolves onto the winner one of three ways:
 *
 * - `shoot`: the rider is the tile before the winner. The line stops just inside the rider's far edge, rocks toward it twice, then the
 *   strip lurches on into the winner.
 * - `back`: the rider is the tile after. The line just crosses into the rider, rocks, then slides back into the winner.
 * - `miss`: the rider is the tile after. The line creeps toward the rider's near edge and stops just short of it, still on the winner.
 *
 * A rider landing (Eric, Dec 5: "it should actually have most of the same animation as the 2 misses, and then it instead at the last
 * second hits it") runs the same paths with the rider as the winner (`lands`): the same slow-down and teeter on the rider's edge, then
 * it stays on it. After `shoot`'s teeter it slides back into the rider; after `back`'s it lurches on into it; `miss` creeps up to the
 * near edge as ever, then tips over it. Until that last move a player can't tell a win from a tease.
 *
 * Presentation only, like the rest of crate-open/: the roll and the winner are the server's. `teasePath` gives the strip's travel (px)
 * at each ms from the spin's first frame; CrateStage samples it into the strip's keyframes (`path`).
 */
import { BOSS_CRATE_RIDERS, CRATE_OPEN, FISCHER, RIDER, liveStrip, presentChance, type CrateDef } from "@chessroyale/core";
import { LAND_AT, OVERSHOOT, SETTLE_MS, TILE_STEP, stripEase } from "./timeline.ts";

export type Tease = "shoot" | "back" | "miss";
export const TEASES: readonly Tease[] = ["shoot", "back", "miss"];

/**
 * Whether an opening teases, and which way (Eric, Dec 5: "10% of all boss-crate opens tease"): only a crate with a rider tile, only when
 * its strip lands on a box (never Transcendent or the rider), so the chance given a box is BOSS_CRATE_RIDERS.tease over the boxes' share
 * (10% of all its opens); the three ways by their weights. Presentation only: the roll is the server's, and this is the device's dice.
 */
export function rollTease(crate: CrateDef, landed: string, rng: () => number = Math.random): Tease | null {
  if (!crate.riders?.length || landed === FISCHER || landed === RIDER) return null;
  const boxes = liveStrip(crate).reduce((t, x) => t + (x.tier === FISCHER || x.tier === RIDER ? 0 : presentChance(crate, x.tier)), 0);
  if (!(rng() < BOSS_CRATE_RIDERS.tease / boxes)) return null;
  return rollTeaseWay(rng);
}

/** One of the three ways by their weights (a tease's, and a rider landing's: every one plays as a tease until its last move). */
export function rollTeaseWay(rng: () => number = Math.random): Tease {
  const w = BOSS_CRATE_RIDERS.teases;
  let r = rng() * TEASES.reduce((t, k) => t + w[k], 0);
  for (const k of TEASES) if ((r -= w[k]) < 0) return k;
  return TEASES[TEASES.length - 1]!;
}

/** The tease's beats (ms): the rocking on the line, then the move onto the winner. The strip's settle (timeline.ts) follows. */
export const TEASE = { teeterMs: 950, resolveMs: 420 } as const;

/** The tile a tease puts its rider on, for a strip landing on `land`. */
export const teaseRider = (t: Tease, land: number) => (t === "shoot" ? land - 1 : land + 1);

/**
 * A tease's two tiles for a strip landing on `land`: its rider and the box it goes to. A rider landing (`lands`): the rider is the
 * winner, and the box is where that tease would have gone (after it for `shoot`, before it for `back` and `miss`).
 */
export function teaseTiles(t: Tease, land: number, lands = false): { rider: number; box: number } {
  if (!lands) return { rider: teaseRider(t, land), box: land };
  return { rider: land, box: t === "shoot" ? land + 1 : land - 1 };
}

/**
 * A strip's own path: how much longer than the plain spin it runs, and its travel (px) at `ms` from the spin's first frame. `plainMs`:
 * how long it spins one way, as a plain spin does (then a tease rocks and may slide back); `span`: the tiles it stays on after that (the
 * tease's two, from the first one's near edge to the second's far edge, in tiles as `travel` reads them). The e2e opening check reads both
 * (helpers.ts `expectOpeningStart`, Dec 6).
 */
export type StripPath = { extraMs: number; plainMs: number; span: readonly [number, number]; at: (ms: number, width: number) => number };

/** The strip's travel (px) that puts the center line at `p` (in tiles: tile k spans k - 0.5 to k + 0.5) in a window `width` wide. */
export const travel = (p: number, width: number) => (p + 0.5) * TILE_STEP - width / 2;
const smooth = (v: number) => v * v * (3 - 2 * v);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const outCubic = (v: number) => 1 - (1 - clamp(v)) ** 3;

/**
 * The strip's path for a tease (the strip landing on the box `land`), or for a rider landing on `land` (`lands`): the same slow-down and
 * teeter on the rider's edge either way; only the last move differs (on to the box, or onto the rider).
 */
export function teasePath(t: Tease, land: number, spinMs: number = CRATE_OPEN.spinMs, pullPx: number = CRATE_OPEN.pullPx, lands = false): StripPath {
  const { teeterMs, resolveMs } = TEASE;
  const settleMs = SETTLE_MS;
  // Where the line slows to (p1), how it rocks there, and where it rests on the winner (pf). (`edge`: the rider's edge it teeters on.)
  const { rider } = teaseTiles(t, land, lands);
  const edge = t === "shoot" ? rider + 0.5 : rider - 0.5;
  const p1 = t === "shoot" ? edge - 0.07 : t === "back" ? edge + 0.07 : edge - 0.3;
  // (The miss's creep stops short of the edge, the whole line and its arrows still on the winner's tile (the review, Dec 5: a hair short
  // rested in the gap, on the rider's border); a landing's then tips over it.)
  const short = edge - 0.12;
  // (A landing rests on the rider: back from its far edge after `shoot`, where a plain landing rests after `back` and `miss`.)
  const pf = lands ? (t === "shoot" ? rider + 0.25 : rider + LAND_AT) : t === "shoot" ? land + 0.12 : t === "back" ? land + 0.2 : short;
  const over = OVERSHOOT / TILE_STEP;
  const tipMs = 120;
  // (Rocking: toward the edge and back, twice, from rest to rest: 1 - cos.)
  const rock = (v: number) => ((1 - Math.cos(2 * Math.PI * 2 * v)) / 2) * 0.085 * Math.sign(edge - p1) * (1 - 0.35 * v);
  const line = (ms: number): number => {
    if (ms <= spinMs) return NaN;
    const b = ms - spinMs;
    if (t === "miss") {
      // A slow creep all the way, stopping short of the edge; no overshoot. (A landing: the same creep, then, a beat after the
      // teeter's length, it tips over the edge onto the rider.)
      const creep = p1 + (short - p1) * outCubic(clamp(b / (teeterMs + resolveMs)));
      return lands ? creep + (pf - short) * smooth(clamp((b - teeterMs - tipMs) / (resolveMs - tipMs))) : creep;
    }
    if (b <= teeterMs) return p1 + rock(b / teeterMs);
    const c = b - teeterMs;
    // Forward lurches off at once (a shoot onto the box, a landing's back on into the rider), past the rest point by the overshoot;
    // backward slides (a back onto the box, a landing's shoot back into the rider), past it the other way.
    const dir = Math.sign(pf - p1);
    if (c <= resolveMs) return p1 + (pf + dir * over - p1) * (dir > 0 ? outCubic(c / resolveMs) : smooth(clamp(c / resolveMs)));
    return pf + dir * over * (1 - smooth(clamp((c - resolveMs) / settleMs)));
  };
  const { box } = teaseTiles(t, land, lands);
  return {
    extraMs: teeterMs + resolveMs,
    plainMs: spinMs,
    span: [Math.min(rider, box) - 0.5, Math.max(rider, box) + 0.5],
    at: (ms, width) => {
      const x1 = travel(p1, width);
      if (ms <= spinMs) return -pullPx + (x1 + pullPx) * stripEase(ms / spinMs);
      return travel(line(ms), width);
    },
  };
}

/**
 * A path's clicks: the moment (ms from the spin's first frame) each tile edge first crosses the line, past the pull-back. One click an
 * edge: the tease rocking over the rider's edge, or sliding back over one it passed, clicks no more (the mockup's risk 2).
 */
export function pathClicks(path: StripPath, width: number, totalMs: number): number[] {
  const out: number[] = [];
  const tileAt = (x: number) => Math.floor((x + width / 2) / TILE_STEP);
  const done = new Set<number>();
  let last = tileAt(Math.max(0, path.at(0, width)));
  for (let ms = 1; ms <= totalMs; ms++) {
    const x = path.at(ms, width);
    if (x < 0) continue;
    const k = tileAt(x);
    // (Between tiles k - 1 and k is edge k, crossed either way.)
    const edge = Math.max(k, last);
    if (k !== last && !done.has(edge)) {
      done.add(edge);
      out.push(ms);
    }
    last = k;
  }
  return out;
}
