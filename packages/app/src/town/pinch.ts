/**
 * A pinch on the map (Dec 4, the town audit's S6): two fingers step the zoom, so a pinch lands on the same steps as − and +. Spreading the
 * fingers by `streetPinchRatio` is a step in; closing them by it is a step out; each step measures from where the last one happened, so a
 * long pinch goes on stepping. Pure: no DOM (Town.tsx feeds it how far apart the fingers are and acts on what it says).
 */
import { TOWN_FEEL } from "./feel.ts";

export class Pinch {
  /** How far apart the fingers were at the start, or at the last step (0: no pinch). */
  private d = 0;
  constructor(
    private readonly ratio: number = TOWN_FEEL.streetPinchRatio,
    private readonly minPx: number = TOWN_FEEL.streetPinchMinPx,
  ) {}
  get on(): boolean {
    return this.d > 0;
  }
  /** A second finger went down, the two `d` pixels apart. (Fingers closer than `minPx` count as that far: a few pixels there are no pinch.) */
  start(d: number): void {
    this.d = Math.max(d, this.minPx);
  }
  /** The fingers are `d` apart now: 1 a step in (they spread), -1 a step out (they closed), 0 not yet. */
  move(d: number): -1 | 0 | 1 {
    if (this.d <= 0) return 0;
    const now = Math.max(d, this.minPx);
    if (now >= this.d * this.ratio) {
      this.d = now;
      return 1;
    }
    if (now <= this.d / this.ratio) {
      this.d = now;
      return -1;
    }
    return 0;
  }
  end(): void {
    this.d = 0;
  }
}
