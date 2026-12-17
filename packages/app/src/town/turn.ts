/**
 * The street town's camera's turn (Nov 5; round 3 made it; round 5: north, but for a boss home's strip, strips.ts, and a drag's look
 * round, LookAround): the heading eases over `TOWN_FEEL.streetTurnMs` a quarter turn, about you (the camera keeps following you). The
 * arrow keys go through the normal heading (never the look round's). Since Nov 5 (brief-street-controls-map.md) the normal heading off a
 * strip is the base heading, any of the four quarters: a look round let go snaps to a quarter and is locked in by any way of setting off (`lockIn`); north
 * as the town opens and after a building. Pure: no DOM, nothing allocated on a frame.
 */
import { TOWN_FEEL } from "./feel.ts";

/** Smooth in and out over 0..1. */
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * An eased move that can start already moving (the world engine's look pass, Dec 7: a turn or a zoom caught midway carries its speed
 * into the new one, where it used to stop dead and start again). From `from` to `to` over `ms`, starting at speed `v` (a ms) and
 * ending still. With `v` 0 it is `ease` exactly: a move from rest is the same curve and the same time as ever. `t`: 0 to 1.
 */
export const glideAt = (from: number, to: number, v: number, ms: number, t: number): number => (t >= 1 ? to : t <= 0 ? from : from + (to - from) * ease(t) + v * ms * t * (1 - t) * (1 - t));
/** Its speed at `t` (a ms). */
export const glideSpeed = (from: number, to: number, v: number, ms: number, t: number): number => (t >= 1 || t < 0 || ms <= 0 ? 0 : ((to - from) * 6 * t * (1 - t) + v * ms * (1 - t) * (1 - 3 * t)) / ms);
/** The speed a move of `by` over `ms` may start at: no more than carries it three times its own length (past that it would swing wide). */
export const glideStart = (v: number, by: number, ms: number): number => (ms <= 0 ? 0 : Math.max(-3 * Math.abs(by), Math.min(3 * Math.abs(by), v * ms)) / ms);

/** The camera's heading over time: where it eases from, where to, and since when. */
export class Turn {
  from = 0;
  to = 0;
  t0 = -Infinity;
  /** How long this turn takes (ms): a quarter turn's time, less for a shorter one (a turn back caught midway). */
  ms = 0;
  /** (`carry`) The speed this turn started at (degrees a ms). */
  private v = 0;
  constructor(
    start = 0,
    /** A turn caught midway carries its speed into the new one (`glideAt`). Off: each starts from rest. */
    readonly carry = false,
  ) {
    this.from = this.to = start;
  }
  /** The heading at `now` (degrees: 0 north to 90 east; the town's headings are those two). */
  at(now: number): number {
    if (this.ms <= 0) return this.to;
    return glideAt(this.from, this.to, this.v, this.ms, (now - this.t0) / this.ms);
  }
  /** How fast it's turning at `now` (degrees a ms). */
  speed(now: number): number {
    return glideSpeed(this.from, this.to, this.v, this.ms, (now - this.t0) / this.ms);
  }
  /** Whether it's still turning at `now`. */
  turning(now: number): boolean {
    return this.at(now) !== this.to;
  }
  /** Aims at `target` from `now` (nothing changes if it's already aiming there): from wherever it is, a quarter turn's time a quarter. */
  aim(target: number, now: number): void {
    // (No turn: a speed handed over with a placed heading is spent here all the same, never carried into a later turn.)
    if (target === this.to) return void (this.given = 0);
    const h = this.at(now);
    const v = this.carry ? this.speed(now) + this.given : 0;
    this.given = 0;
    this.from = h;
    this.to = target;
    this.t0 = now;
    this.ms = (TOWN_FEEL.streetTurnMs * Math.abs(target - h)) / 90;
    this.v = glideStart(v, target - h, this.ms);
  }
  /** Straight to `h`, no easing (the camera placed, not turned). `v` (`carry`): the speed the camera has there, for the next `aim`. */
  set(h: number, v = 0): void {
    this.from = this.to = h;
    this.ms = 0;
    this.v = 0;
    this.given = this.carry ? v : 0;
  }
  /** (`set`) A speed handed over with a placed heading, taken by the next `aim`. */
  private given = 0;
}

/** The quarter turn a heading is nearest (0 north, 1 east, 2 south, 3 west): the arrow keys' frame. */
export const quarterOf = (heading: number): number => ((Math.round(heading / 90) % 4) + 4) % 4;

/**
 * A step `dc` across and `dr` up the screen (the arrow keys': right +1, up +1), as a step on the world's squares (east, north) when the
 * camera faces `quarter` (quarterOf): up is always up the screen. Writes into `out`.
 */
export function screenStep(dc: number, dr: number, quarter: number, out: { dc: number; dr: number }): void {
  // (Up the screen is the camera's ahead; right, its right: north and east facing north; east and south facing east.)
  const q = ((quarter % 4) + 4) % 4;
  const fc = q === 1 ? 1 : q === 3 ? -1 : 0;
  const fr = q === 0 ? 1 : q === 2 ? -1 : 0;
  // Right is ahead turned a quarter clockwise: (fc, fr) -> (fr, -fc).
  out.dc = dc * fr + dr * fc || 0;
  out.dr = -dc * fc + dr * fr || 0;
}

/** The angle equal to `target` (mod 360) nearest `cur`: so an eased turn goes the short way round. */
export const nearestTurn = (target: number, cur: number): number => target + 360 * Math.round((cur - target) / 360);

/** A heading brought into 0..360 (0, 90, 180, 270 for the quarters). */
export const mod360 = (h: number): number => ((h % 360) + 360) % 360;

/**
 * Looking around (Nov 5, round 5; Eric: "hold your mouse, move it a little to the left and bring it back to the right … so you could see
 * what the houses are to your left … but not where your pawn is standing or which direction he's facing … when you start to run again,
 * it snaps back"). A drag turns the camera about your pawn by an offset on top of its normal heading: dragging left turns the view right
 * (you pull the world: you see more to your right), `TOWN_FEEL.streetLookPerWidth` degrees a screen's width. Pure: Town.tsx feeds it the drag and the step.
 *
 * Locking a new view (Nov 6; Eric: "about like 45 degrees … everything should be split … if you hit like negative 50
 * degrees and then run in that new direction, it should snap to the new direction"):
 * - **Letting go** (`release` with the normal heading): the view eases to the nearest quarter (north, east, south or west) over
 *   `streetSnapMs` (`streetSnapDeg` is 45: every let-go snaps, the split being halfway between two quarters). When that quarter isn't the
 *   normal heading's, it's `snapped`.
 * - **Any way of setting off** (a tap, a run, an arrow step: Town.tsx's `lockIn`): a snapped quarter becomes the new base heading (Town.tsx
 *   turns the camera's normal heading to it, and the offset goes to 0: the camera doesn't move), so the arrows follow the new base.
 * - **Nothing snapped** (the quarter is the normal heading's): your first step eases the view back to the normal view over
 *   `streetLookBackMs` (`back`), as before.
 */
export class LookAround {
  /** The offset (degrees) the drag set, or where an ease is going. */
  private off = 0;
  private from = 0;
  private t0 = -Infinity;
  private ms = 0;
  private dragFrom: number | null = null;
  /** The quarter (0, 90, 180 or 270: a heading on the world) the last let-go snapped to, when it isn't the normal heading's; else null. */
  snapped: number | null = null;
  /** (`carry`) The speed the ease on now started at (degrees a ms). */
  private v = 0;
  /** `carry`: an ease caught midway carries its speed into the next (`glideAt`). Off: each starts from rest. */
  constructor(readonly carry = false) {}
  /** The offset at `now` (degrees, clockwise: positive looks right). */
  at(now: number): number {
    if (this.t0 === -Infinity) return this.off;
    const t = (now - this.t0) / this.ms;
    if (t >= 1) {
      this.t0 = -Infinity;
      // (A whole turn round is no turn: kept small.)
      if (mod360(this.off) === 0) this.off = 0;
      return this.off;
    }
    return glideAt(this.from, this.off, this.v, this.ms, t);
  }
  /** How fast the offset is easing at `now` (degrees a ms; a drag's own pace isn't counted). */
  speed(now: number): number {
    return this.t0 === -Infinity ? 0 : glideSpeed(this.from, this.off, this.v, this.ms, (now - this.t0) / this.ms);
  }
  /** Whether it's turned off the normal view (or still easing) at `now`. */
  turned(now: number): boolean {
    return this.at(now) !== 0;
  }
  /** Whether a drag is on. */
  dragging(): boolean {
    return this.dragFrom !== null;
  }
  /** A drag begins (from wherever it is now: catching an ease mid-way). A snap is forgotten until the drag's let go. */
  grab(now: number): void {
    this.off = this.at(now);
    this.t0 = -Infinity;
    this.dragFrom = this.off;
    this.snapped = null;
  }
  /**
   * The drag is `dx` px across a box `width` px wide. Dragging left (dx < 0) turns the view right: you pull the world, so you see more
   * of what's on your right (Eric, Nov 6: "you push to the left, you see more of what's on your right … just revert that").
   */
  drag(dx: number, width: number): void {
    if (this.dragFrom === null) return;
    this.off = this.dragFrom - (TOWN_FEEL.streetLookPerWidth * dx) / Math.max(1, width);
  }
  /**
   * Let go: the view stays turned; or, given the normal heading (the street town), within `streetSnapDeg` of a quarter it eases there
   * exactly (from `now`), and a quarter other than the normal heading's is `snapped`. Answers `snapped`.
   */
  release(now = 0, normal: number | null = null): number | null {
    if (this.dragFrom === null) return this.snapped;
    this.dragFrom = null;
    if (normal === null) return this.snapped;
    const total = normal + this.off;
    const q = Math.round(total / 90) * 90;
    if (Math.abs(total - q) > TOWN_FEEL.streetSnapDeg) return this.snapped;
    this.ease(q - normal, now, TOWN_FEEL.streetSnapMs);
    this.snapped = mod360(q) === mod360(normal) ? null : mod360(q);
    return this.snapped;
  }
  /**
   * A tap's walk or a run begins: a snapped quarter is taken (answered: the new base heading) and the offset goes to 0; the caller turns
   * the normal heading by `taken` (`lockTurn`), so the camera doesn't move. Null (nothing snapped): nothing changes.
   */
  lock(): number | null {
    const s = this.snapped;
    if (s === null || this.dragFrom !== null) return null;
    this.snapped = null;
    this.off = 0;
    this.t0 = -Infinity;
    return s;
  }
  /**
   * You set off with nothing snapped (Town.tsx tries `lock`, via `lockIn`, first): ease back to the normal view. A snap is forgotten
   * here too. Nothing while dragging or already there.
   */
  back(now: number): void {
    if (this.dragFrom !== null) return;
    this.snapped = null;
    const cur = this.at(now);
    if (cur === 0 && this.t0 === -Infinity) return;
    // (Already easing back to the normal view: left alone.)
    if (this.t0 !== -Infinity && mod360(this.off) === 0) return;
    // (The short way round.)
    this.ease(0, now, TOWN_FEEL.streetLookBackMs, nearestTurn(cur, 0));
  }
  /** Straight to the normal view, no easing, nothing snapped (the town opening, coming out of a building). */
  reset(): void {
    this.off = this.from = 0;
    this.t0 = -Infinity;
    this.dragFrom = null;
    this.snapped = null;
  }
  /** Eases from where it is at `now` (or `from`) to offset `to` over `ms`. */
  private ease(to: number, now: number, ms: number, from = this.at(now)): void {
    this.v = this.carry ? glideStart(this.speed(now), to - from, ms) : 0;
    this.from = from;
    this.off = to;
    this.t0 = now;
    this.ms = ms;
  }
}

/**
 * Locks a snapped quarter in as the base heading (Nov 5, brief-street-controls-map.md; Nov 6: a tap, a run or an arrow after a snap): the look
 * round's offset is taken into the camera's normal heading, so the camera stays where it is (a snap still easing finishes its last few
 * degrees as a turn). Answers the new base heading (0, 90, 180 or 270), or null when nothing was snapped (then nothing changes, and
 * your first step eases the view back: `LookAround.back`).
 */
export function lockIn(turn: Turn, look: LookAround, now: number): number | null {
  const off = look.at(now);
  // (With `carry`, the snap's last degrees go on at the pace they had: the camera doesn't stop as the heading is handed over.)
  const v = turn.speed(now) + look.speed(now);
  const base = look.lock();
  if (base === null) return null;
  const h = turn.at(now) + off;
  turn.set(h, v);
  turn.aim(nearestTurn(base, h), now);
  return base;
}

/**
 * The view as the town opens and as you come out of a building (Nov 5, brief-street-controls-map.md; Eric: "It'll always default back to
 * the normal [view] if you go into a building and come out"): the look round and any snap gone, the camera placed (no easing) at the
 * normal heading `normal` with the base heading north (`baseHeading(c, r, 0)`: north, or your square's strip's). Answers the base: 0.
 */
export function freshView(turn: Turn, look: LookAround, normal: number): 0 {
  look.reset();
  turn.set(normal);
  return 0;
}
