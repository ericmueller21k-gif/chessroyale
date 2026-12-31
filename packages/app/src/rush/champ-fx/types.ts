export interface At { x: number; y: number }
export interface Fx { ctx: CanvasRenderingContext2D; sq: number /* a square, in pixels */; ms: number /* since it began */; side: 0 | 1; seed: number; up: 1 | -1 /* the way its side walks on screen: 1 up */ }
export interface Look {
  /** A touch, or a passive or ult's one moment: from the champion to the pieces it reached. */
  touch?: { ms: number; draw(fx: Fx, from: At, to: readonly At[]): void };
  /** Something flying, drawn where it is now. */
  shot?(fx: Fx, at: At): void;
  /** On the ground: half its width and depth in pixels, and how much of its life is left, 1 to 0. `under`: below the pieces. */
  field?: { under?: boolean; draw(fx: Fx, at: At, half: { w: number; h: number }, left: number): void };
  /** Across files, from its left end; `life` 1 to 0 as it's broken. */
  wall?(fx: Fx, at: At, width: number, life: number): void;
  /** A shot's burst, a field's or a wall's end. */
  end?: { ms: number; draw(fx: Fx, at: At, why: "hit" | "used" | "time" | "broken"): void };
  /** What a piece wears while a status of this champion is on it (under "on:<status>"); `left` 1 to 0. */
  worn?: { under?: boolean; draw(fx: Fx, at: At, left: number): void };
}
