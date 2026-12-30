import { useMemo, useRef } from "preact/hooks";
import { newPlyCache, plyRows, type PieceType, type PlyRow } from "./move-list.ts";

/**
 * The pieces each side has taken in a game (Eric, Dec 30: "there's nowhere to see which pieces have been captured"), counted from its own
 * moves, never from what's missing on the board: en passant is a pawn, and a promoted piece counts as what it was when it was taken. A piece
 * a boss's power removes was never taken, so it isn't here. Pure, for every mode: the rows are move-list.ts `plyRows`' (with its bases).
 */
export interface TakenKind {
  piece: PieceType;
  n: number;
}
export type Taken = Record<"w" | "b", TakenKind[]>;

/** What each side has taken, by the color that took it: one entry a kind, the kind taken first first. */
export function takenIn(rows: readonly Pick<PlyRow, "color" | "captured">[]): Taken {
  const taken: Taken = { w: [], b: [] };
  for (const { color, captured } of rows) {
    if (!captured) continue;
    const kind = taken[color].find((k) => k.piece === captured);
    if (kind) kind.n++;
    else taken[color].push({ piece: captured, n: 1 });
  }
  return taken;
}

/**
 * Each piece's drawing in its square (board/pieces/hunchess): its left and right edges and its height, as shares of the square. Every one
 * stands on the same line, `FOOT` from the top. test/captures.test.ts reads them off the pictures.
 */
export const PIECE_INK: Record<PieceType, readonly [left: number, right: number, height: number]> = {
  p: [0.22, 0.7825, 0.7125],
  n: [0.1175, 0.8225, 0.7925],
  b: [0.18, 0.8225, 0.8],
  r: [0.18, 0.8225, 0.73],
  q: [0.08, 0.9225, 0.7825],
  k: [0.14, 0.8625, 0.795],
};
const FOOT = 0.9;
/** The row's height (the tallest piece), the space between two drawings, a stacked piece's size and how far right the back one is, and the room a count takes. */
export const ROW = 0.8;
const GAP = 0.18;
const STACKED = 0.82;
const BACK = 0.246;
const COUNT = 0.5;

export interface LaidPiece {
  piece: PieceType;
  /** Its square's size, right and bottom edges, from the row's right end and foot. */
  size: number;
  right: number;
  bottom: number;
}
export interface LaidKind extends TakenKind {
  /** One piece, or two for a stack: the back one first. */
  pieces: LaidPiece[];
  /** The right end of the count's room ("×3"), for three or more. */
  count: number | null;
}

/**
 * Where each piece goes, in pieces (1 is a lone piece's square), from the row's right end: the kind taken first at the right, then each next
 * one the same small gap from the drawing beside it (Eric, Dec 30). One is the piece; two or more are a stack of two, the back one up and to
 * the right; three or more have their count at the stack's upper right.
 */
function lay(taken: readonly TakenKind[]): { kinds: LaidKind[]; width: number } {
  let right = 0;
  const kinds = taken.map(({ piece, n }): LaidKind => {
    const [l, r, height] = PIECE_INK[piece];
    const put = (size: number, at: number, up: number): LaidPiece => ({ piece, size, right: at - (1 - r) * size, bottom: up - (1 - FOOT) * size });
    const count = n > 2 ? right : null;
    if (count !== null) right += COUNT;
    const pieces = n > 1 ? [put(STACKED, right, ROW - height * STACKED), put(STACKED, right + BACK, 0)] : [put(1, right, 0)];
    right += (n > 1 ? (r - l) * STACKED + BACK : r - l) + GAP;
    return { piece, n, pieces, count };
  });
  return { kinds, width: right - GAP };
}

/** The row's room, the same from the start: all fifteen taken. */
export const ROOM = lay([{ piece: "p", n: 8 }, { piece: "n", n: 2 }, { piece: "b", n: 2 }, { piece: "r", n: 2 }, { piece: "q", n: 1 }]).width;

/** The row, never wider than its room: with several promoted pieces taken, it's all a little smaller. */
export function layTaken(taken: readonly TakenKind[]): LaidKind[] {
  const { kinds, width } = lay(taken);
  const k = Math.min(1, ROOM / width);
  if (k === 1) return kinds;
  return kinds.map((kind) => ({
    ...kind,
    count: kind.count === null ? null : kind.count * k,
    pieces: kind.pieces.map((p) => ({ ...p, size: p.size * k, right: p.right * k, bottom: p.bottom * k })),
  }));
}

/** A 1 v 1's moves as rows, each worked out once, as it comes: the same array until the next move. */
export function useMoveRows(moves: readonly string[]): readonly PlyRow[] {
  const cache = useRef(newPlyCache());
  return useMemo(() => [...plyRows(cache.current, "game", moves)], [moves.length, moves.at(-1)]);
}
