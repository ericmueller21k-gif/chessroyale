/**
 * The shop's sign pawn's pacing (Dec 17; Eric: "A pawn dressed in a penguin costume standing out front ... holding a sign ... He just walks
 * back and forth between the width of the shop, and then occasionally does tricks with the sign, like throws it up and catches it."). His
 * art: characters/sidekicks/shoppenguin.ts, baked as the keepers are (sidekick-sheets.ts `shoppenguin`); the street draws him
 * (engine3d.ts `drawPenguin`) from what this works out each frame.
 *
 * Pure (no drawing, no DOM). He is scenery: not one of the town's people, so no tag, no card, no taps, no square of his own, nothing the
 * server or the chat knows of. He walks along the sidewalk before the shop's front, from one end to the other, stops a moment, and walks
 * back; at a stop after his next trick is due (every `penguinTrickMs` apart, varied) he tosses his sign instead of resting. His own seeded
 * numbers (`seed`), so nothing takes the town's random numbers and a test sees the same walk every time.
 */
import { TOWN_W } from "./camera.ts";
import { TOWN_FEEL } from "./feel.ts";

/** Where he is and what he's doing at a moment: his foot (squares), the way he faces, his animation and how far into it (ms). */
export interface PenguinPose {
  x: number;
  y: number;
  facing: 1 | -1;
  anim: "idle" | "walk" | "wave";
  t: number;
}
export const newPenguinPose = (): PenguinPose => ({ x: 0, y: 0, facing: 1, anim: "idle", t: 0 });

/** His body's height in his sheet's pixels, foot to the top of his head (shoppenguin.ts `PENGUIN_BODY`: a test holds them equal). */
export const PENGUIN_BODY_PX = 40;

export class ShopPenguin {
  private phase: "walk" | "stop" | "trick" = "stop";
  private start = NaN;
  private dur = 0;
  /** Where the walk in progress goes from and to (x, squares), and where he stands now when stopped. */
  private from: number;
  private to: number;
  private due = NaN;
  private rnd: number;
  /**
   * `x0`, `x1`: the ends of his walk (squares, x0 < x1, x1 may run past the town's east edge: the x he's given back is wrapped); `y`:
   * his row's line; `trickMs`: how long his trick plays (his sheet's `wave` row).
   */
  constructor(
    readonly x0: number,
    readonly x1: number,
    readonly y: number,
    readonly trickMs: number,
    seed = 17,
  ) {
    this.rnd = seed >>> 0 || 1;
    this.from = this.to = x0 + (x1 - x0) * 0.4;
  }
  /** A number in [0, 1) from his own seed. */
  private next(): number {
    this.rnd = (Math.imul(this.rnd, 1664525) + 1013904223) >>> 0;
    return this.rnd / 4294967296;
  }
  private between(range: readonly [number, number]): number {
    return range[0] + (range[1] - range[0]) * this.next();
  }
  /** The next phase, starting at `t`. */
  private go(t: number): void {
    const f = TOWN_FEEL;
    this.start = t;
    if (this.phase === "walk") {
      // (At the end of a walk: a trick if one is due, else a rest.)
      if (t >= this.due) {
        this.phase = "trick";
        this.dur = this.trickMs;
        this.due = t + this.between(f.penguinTrickMs);
      } else {
        this.phase = "stop";
        this.dur = this.between(f.penguinStopMs);
      }
      return;
    }
    if (this.phase === "trick") {
      this.phase = "stop";
      this.dur = f.penguinStopMs[0];
      return;
    }
    // (From a stop: off to the end he's farther from.)
    this.phase = "walk";
    this.from = this.to;
    this.to = this.to - this.x0 > this.x1 - this.to ? this.x0 : this.x1;
    this.dur = (Math.abs(this.to - this.from) / f.penguinPace) * 1000;
  }
  /** Where he is at `now` (ms, the town's clock), into `out`. Time only goes forward; a long gap (a page away) is caught up quickly. */
  at(now: number, out: PenguinPose): PenguinPose {
    if (Number.isNaN(this.start)) {
      this.start = now;
      this.dur = this.between(TOWN_FEEL.penguinStopMs);
      this.due = now + this.between(TOWN_FEEL.penguinTrickMs);
    }
    // (A page hidden for minutes: skip ahead whole, rather than walking every leg he missed.)
    if (now - this.start > 60_000) {
      this.phase = "stop";
      this.start = now;
      this.dur = this.between(TOWN_FEEL.penguinStopMs);
      this.due = Math.max(this.due, now + TOWN_FEEL.penguinTrickMs[0]);
    }
    while (now >= this.start + this.dur) this.go(this.start + this.dur);
    const t = now - this.start;
    const walking = this.phase === "walk";
    const x = walking ? this.from + (this.to - this.from) * Math.min(1, t / Math.max(1, this.dur)) : this.to;
    out.x = ((x % TOWN_W) + TOWN_W) % TOWN_W;
    out.y = this.y;
    if (walking) out.facing = this.to > this.from ? 1 : -1;
    else if (this.phase === "stop" && t > this.dur / 2) out.facing = this.to - this.x0 > this.x1 - this.to ? -1 : 1;
    out.anim = walking ? "walk" : this.phase === "trick" ? "wave" : "idle";
    out.t = t;
    return out;
  }
}
