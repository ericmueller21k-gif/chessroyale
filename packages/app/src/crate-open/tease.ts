/**
 * A boss crate's tease (Dec 5 mockup; Eric: "it teeters on the line of the rider, and then it either like shoots, or it like bounces back,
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
import { CRATE_OPEN } from "@chessroyale/core";
import { OVERSHOOT, TILE_STEP, stripEase } from "./timeline.ts";

export type Tease = "shoot" | "back" | "miss";
export const TEASES: readonly Tease[] = ["shoot", "back", "miss"];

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

/** A path's clicks: the moments (ms from the spin's first frame) a tile edge crosses the line, either way, past the pull-back. */
export function pathClicks(path: StripPath, width: number, totalMs: number): number[] {
  const out: number[] = [];
  const edgeAt = (x: number) => Math.floor((x + width / 2) / TILE_STEP);
  let last = edgeAt(Math.max(0, path.at(0, width)));
  for (let ms = 1; ms <= totalMs; ms++) {
    const x = path.at(ms, width);
    if (x < 0) continue;
    const k = edgeAt(x);
    if (k !== last) out.push(ms);
    last = k;
  }
  return out;
}
