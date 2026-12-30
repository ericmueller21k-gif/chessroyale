import { ROOM, ROW, layTaken, type TakenKind } from "../captures.ts";
import type { PieceType } from "../move-list.ts";
import "./captured.css";

/**
 * The pieces a player has taken, left of their clock, straight on the page (Eric, Dec 30). The kind taken first is beside the clock, the
 * next to its left, and so on, the same small gap between the drawings: one is the piece, two a small stack, three or more the stack with
 * its count. The room is the same from the start and fits all fifteen, so nothing beside it moves as it fills. For every mode: what was
 * taken and where each piece goes are captures.ts'; a piece's size is `--cap` (captured.css).
 */

const NAME: Record<PieceType, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

/** A piece drawn with the board's own. */
export const Piece = ({ color, type, style }: { color: "w" | "b"; type: PieceType; style?: Record<string, string> }) => (
  <span class="cap-pc hb-pieces" aria-hidden="true" style={style}>
    <piece class={`${color === "w" ? "white" : "black"} ${NAME[type]}`} />
  </span>
);

const caps = (n: number) => `calc(var(--cap) * ${n.toFixed(4)})`;

export const Captured = ({ taken, of, label, tut }: { taken: readonly TakenKind[]; /** The color of the pieces taken. */ of: "w" | "b"; label: string; tut?: string }) => (
  <span class="cap" role="img" aria-label={label} data-tut={tut} style={{ width: caps(ROOM), height: caps(ROW) }}>
    {layTaken(taken).map(({ piece, n, pieces, count }) => (
      <span key={piece} class="cap-kind" data-kind={piece} data-n={n}>
        {pieces.map((p, i) => (
          <Piece key={i} color={of} type={piece} style={{ width: caps(p.size), height: caps(p.size), right: caps(p.right), bottom: caps(p.bottom) }} />
        ))}
        {count !== null && (
          <small class="cap-n" style={{ right: caps(count) }}>
            ×{n}
          </small>
        )}
      </span>
    ))}
  </span>
);
