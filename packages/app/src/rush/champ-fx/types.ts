/** What a champion's drawings are made of: one file each, `<id>.ts`, its `LOOKS` by the names the rules give them (`look`). */

/** On the canvas, in its pixels, y downward. */
export interface At { x: number; y: number }
export interface Fx {
  ctx: CanvasRenderingContext2D;
  /** A square, in pixels. */
  sq: number;
  /** Since it began. */
  ms: number;
  side: 0 | 1;
  seed: number;
  /** The way its side walks on screen: 1 up. */
  up: 1 | -1;
  /** The board's top left corner. */
  board: At;
}
export interface Look {
  /** A touch, or a passive or ult's one moment: from the champion to the pieces it reached. */
  touch?: { ms: number; draw(fx: Fx, from: At, to: readonly At[]): void };
  /** Something flying, drawn where it is now. */
  shot?(fx: Fx, at: At): void;
  /** On the ground: half its width and depth in pixels, and how much of its life is left, 1 to 0. `under`: below the pieces. */
  field?: { under?: boolean; draw(fx: Fx, at: At, half: { w: number; h: number }, left: number): void };
  /** Across files, from its left end; `life` 1 to 0 as it's broken. */
  wall?(fx: Fx, at: At, width: number, life: number): void;
  /** What a piece wears while a status of his is on it, for a look named "on:<status>". `left`: 1 to 0. */
  worn?: { under?: boolean; draw(fx: Fx, at: At, left: number): void };
  /** A shot's burst, a field's or a wall's end, and a field doing its thing to a piece ("hit", at the piece). */
  end?: { ms: number; draw(fx: Fx, at: At, why: "hit" | "used" | "time" | "broken"): void };
}
