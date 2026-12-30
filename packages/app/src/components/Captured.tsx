import type { TakenKind } from "../captures.ts";
import type { PieceType } from "../move-list.ts";
import "./captured.css";

/**
 * The pieces a player has taken, left of their clock, straight on the page (Eric, Dec 30). The kind taken first is beside the clock, the
 * next to its left, and so on. Each kind has a place of one size, its first piece at its left: a second one overlaps it, and pawns or three
 * of a kind show how many. So the room is the same from the start, all five kinds fit it, and nothing moves as it fills (captured.css).
 * For every mode; what was taken is captures.ts'.
 */

const NAME: Record<PieceType, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

/** A piece drawn with the board's own. */
export const Piece = ({ color, type }: { color: "w" | "b"; type: PieceType }) => (
  <span class="cap-pc hb-pieces" aria-hidden="true">
    <piece class={`${color === "w" ? "white" : "black"} ${NAME[type]}`} />
  </span>
);

export const Captured = ({ taken, of, label, tut }: { taken: readonly TakenKind[]; /** The color of the pieces taken. */ of: "w" | "b"; label: string; tut?: string }) => (
  <span class="cap" role="img" aria-label={label} data-tut={tut}>
    {taken.map(({ piece, n }) => (
      <span key={piece} class="cap-kind" data-kind={piece} data-n={n}>
        <Piece color={of} type={piece} />
        {n === 2 && piece !== "p" ? <Piece color={of} type={piece} /> : n > 1 && <small class="cap-n">{n}</small>}
      </span>
    ))}
  </span>
);
