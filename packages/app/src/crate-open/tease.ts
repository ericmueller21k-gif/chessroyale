/**
 * A boss crate's tease (Dec 5; Eric: "it teeters on the line of the rider, and then it either like shoots, or it like bounces back,
 * or it like moves forward and it misses it"). The strip slows onto a rider tile next to the real winner with the usual cubic ease, rocks
 * on the line, then resolves onto the winner one of three ways:
 *
 * - `shoot`: the rider is the tile before the winner. The line stops just inside the rider's far edge, rocks toward it twice, then the
 *   strip lurches on into the winner.
 * - `back`: the rider is the tile after. The line just crosses into the rider, rocks, then slides back into the winner.
 * - `miss`: the rider is the tile after. The line creeps toward the rider's near edge and stops a hair short of it.
 *
 * Presentation only, like the rest of crate-open/: the roll and the winner are the server's. `teasePath` gives the strip's travel (px)
 * at each ms from the spin's first frame; CrateStage samples it into the strip's keyframes (`path`).
 */
import { BOSS_CRATE_RIDERS, CRATE_OPEN, FISCHER, RIDER, liveStrip, presentChance, type CrateDef } from "@chessroyale/core";
import { OVERSHOOT, TILE_STEP, stripEase } from "./timeline.ts";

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
  const w = BOSS_CRATE_RIDERS.teases;
  let r = rng() * TEASES.reduce((t, k) => t + w[k], 0);
  for (const k of TEASES) if ((r -= w[k]) < 0) return k;
  return TEASES[TEASES.length - 1]!;
}

/** The tease's beats (ms): the rocking on the line, then the move onto the winner. The strip's settle (timeline.ts) follows. */
export const TEASE = { teeterMs: 950, resolveMs: 420 } as const;

/** The tile a tease puts its rider on, for a strip landing on `land`. */
export const teaseRider = (t: Tease, land: number) => (t === "shoot" ? land - 1 : land + 1);

/** A strip's own path: how much longer than the plain spin it runs, and its travel (px) at `ms` from the spin's first frame. */
export type StripPath = { extraMs: number; at: (ms: number, width: number) => number };

/** The strip's travel (px) that puts the center line at `p` (in tiles: tile k spans k - 0.5 to k + 0.5) in a window `width` wide. */
const travel = (p: number, width: number) => (p + 0.5) * TILE_STEP - width / 2;
const smooth = (v: number) => v * v * (3 - 2 * v);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const outCubic = (v: number) => 1 - (1 - clamp(v)) ** 3;

export function teasePath(t: Tease, land: number, spinMs: number = CRATE_OPEN.spinMs, pullPx: number = CRATE_OPEN.pullPx): StripPath {
  const { teeterMs, resolveMs } = TEASE;
  const settleMs = 220;
  // Where the line slows to (p1), how it rocks there, and where it rests on the winner (pf).
  const edge = t === "shoot" ? land - 0.5 : land + 0.5;
  const p1 = t === "shoot" ? edge - 0.07 : t === "back" ? edge + 0.07 : edge - 0.16;
  const pf = t === "shoot" ? land + 0.12 : t === "back" ? land + 0.2 : edge - 0.015;
  const over = OVERSHOOT / TILE_STEP;
  // (Rocking: toward the edge and back, twice, from rest to rest: 1 - cos.)
  const rock = (v: number) => ((1 - Math.cos(2 * Math.PI * 2 * v)) / 2) * 0.085 * Math.sign(edge - p1) * (1 - 0.35 * v);
  const line = (ms: number): number => {
    if (ms <= spinMs) return NaN;
    const b = ms - spinMs;
    if (t === "miss") {
      // A slow creep all the way, stopping a hair short of the edge; no overshoot.
      const v = clamp(b / (teeterMs + resolveMs));
      return p1 + (pf - p1) * outCubic(v);
    }
    if (b <= teeterMs) return p1 + rock(b / teeterMs);
    const c = b - teeterMs;
    // Shoot: off at once, past the rest point by the overshoot. Back: slides back, past it the other way.
    const dir = Math.sign(pf - p1);
    if (c <= resolveMs) return p1 + (pf + dir * over - p1) * (t === "shoot" ? outCubic(c / resolveMs) : smooth(clamp(c / resolveMs)));
    return pf + dir * over * (1 - smooth(clamp((c - resolveMs) / settleMs)));
  };
  return {
    extraMs: teeterMs + resolveMs,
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
