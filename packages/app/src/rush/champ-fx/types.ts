/**
 * How a champion's passive and ult look, one file each (`champ-fx/<id>.ts`, `export const LOOKS`), by the names his data gives (`look:` in
 * packages/chess/src/rush/champions/data/<id>.ts). stage.ts plays them: it knows when and where, a look only draws.
 * See them all at `?scene=rush-champ`, one at `?scene=rush-champ&who=<id>&power=passive|ult` (ChampScene.tsx says what else it takes).
 */

/**
 * On the canvas, in its own pixels, y downward. A piece's or a champion's is the middle of the square it stands on (it follows him as he
 * moves), so his feet are `FEET` squares lower and his body's middle is over it: `BODY` for a piece, `CHEST` for a champion, `HEAD` his top.
 */
export interface At { x: number; y: number }
export const FEET = 0.34;
export const BODY = -0.1;
export const CHEST = -0.45;
export const HEAD = -1.4;

export interface Fx {
  /** Untransformed: one unit is one of the canvas's own pixels, so pictures stamped at whole numbers stay crisp. */
  ctx: CanvasRenderingContext2D;
  /** A square, in pixels. */
  sq: number;
  /** Since it began. */
  ms: number;
  /** Whose: 0 is yours (edged blue), 1 theirs (edged red): `EDGE` in stamp.ts. */
  side: 0 | 1;
  /** The same for one thing's whole life, and another one's for the next, so two of them differ. */
  seed: number;
  /** The way its side walks on screen: 1 up. */
  up: 1 | -1;
  /** The board's top left corner: for what covers a part of the board (it's 8 squares each way). */
  board: At;
}

export interface Look {
  /**
   * A touch, or a passive's or an ult's one moment: from the champion to the pieces it reached (none: it missed). A shot, a field or a wall
   * with a `touch` too has it played as it's sent off, `to` where it comes to lie. Pieces he sends (`do: "send"`) are LOOKS.send.touch.
   * `still`: `to` stays where they were as it happened, and doesn't follow them.
   * `hops`: he leaps onto the first of them himself, `out` ms there and `back` ms back.
   */
  touch?: { ms: number; still?: true; hops?: { out: number; back: number }; draw(fx: Fx, from: At, to: readonly At[]): void };
  /** Something flying, drawn where it is now. */
  shot?(fx: Fx, at: At): void;
  /** On the ground: half its width and depth in pixels, and how much of its life is left, 1 to 0. `under`: below the pieces. */
  field?: { under?: boolean; draw(fx: Fx, at: At, half: { w: number; h: number }, left: number): void };
  /** Across files, from its left end, `at` on the line it stops them at; `life` 1 to 0 as it's broken. */
  wall?(fx: Fx, at: At, width: number, life: number): void;
  /**
   * On a piece for as long as something of his is on it, under the status's own name (`StatusId`): LOOKS["on:frozen"].worn is his ice,
   * LOOKS["on:marked"].worn his mark. `left`: 1 to 0. It takes the place of what anyone's freeze, fire or shield looks like. `look`: how the
   * piece itself is colored meanwhile. `lift`: how many squares off the ground it is (`at` stays on the ground).
   */
  worn?: { under?: boolean; look?: "frozen" | "gold" | "steel" | "burning"; lift?: number; draw(fx: Fx, at: At, left: number): void };
  /** A shot's burst, a field's or a wall's end, and a field doing its thing to a piece ("hit", at the piece). A wall has one on each file it covers. */
  end?: { ms: number; draw(fx: Fx, at: At, why: "hit" | "used" | "time" | "broken"): void };
}

/** A champion's file. */
export interface LooksFile {
  LOOKS: Readonly<Record<string, Look>>;
  /** Pictures to make ahead, one a step, that drawing every look through once (index.ts `lookSteps`) would miss. */
  STEPS?: readonly (() => void)[];
  /** His own drawing's animations for each, by their names in characters/<id>.ts: what figures/hero-art.ts puts in his file as "cast" and "ult". */
  CAST?: { passive?: string; ult?: string };
}
