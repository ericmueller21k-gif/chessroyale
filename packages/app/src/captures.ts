import { START_FEN, captureOf, type Base } from "@chessroyale/chess";
import { useMemo, useRef } from "preact/hooks";
import { camoHidden, seenFen } from "./camo.ts";
import { newPlyCache, pieceOn, plyRow, plyRows, type PieceType, type PlyCache, type PlyRow } from "./move-list.ts";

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

/** What an Auto Chess fight's moves have taken so far, and after one more from the position before it. (A pawn that cashes in leaves the board: nobody took it.) */
export type Took = readonly Pick<PlyRow, "color" | "captured">[];
export function tookAfter(took: Took, fen: string, move: string): Took {
  const c = captureOf(fen, move, took.length);
  return c ? [...took, { color: c.side, captured: c.piece }] : took;
}

/** The part of a match's board the pieces taken are read from. */
export interface TakenBoard {
  id: string | number;
  generation?: number;
  history: readonly string[];
  bases?: readonly Base[] | null;
}
const boards = new WeakMap<object, { cache: PlyCache; key: string; taken: Taken }>();

/**
 * What each side has taken on a match's board after `ply` moves (looking back, the entrance's replay; else all of them), and after `move`
 * too, a move the board shows that the history doesn't have yet. Moves Folio's Revision crossed out were taken back, so their pieces were
 * too; and Smudgy's hidden rook is the pawn everyone sees. The same object until something is taken or the position shown changes.
 */
export function takenAt(match: object, board: TakenBoard, ply = board.history.length, move: string | null = null): Taken {
  let known = boards.get(match);
  if (!known) boards.set(match, (known = { cache: newPlyCache(), key: "", taken: { w: [], b: [] } }));
  const { history, bases } = board;
  const key = [board.id, board.generation ?? 0, history.length, history.at(-1), bases?.length ?? 0, ply, move, camoHidden()].join();
  if (known.key === key) return known.taken;
  const all = plyRows(known.cache, `${board.id}:${board.generation ?? 0}`, history, bases);
  const back = (bases ?? []).filter((b) => b.from !== undefined && b.ply <= ply);
  const rows = all.slice(0, ply).filter((r) => !back.some((b) => r.ply >= b.from! && r.ply < b.ply));
  if (move) {
    const fen = bases?.filter((b) => b.ply === ply).at(-1)?.fen ?? all[ply - 1]?.fenAfter ?? START_FEN;
    const row = plyRow(ply, move, fen);
    if (row) rows.push(row);
  }
  const seen = !camoHidden() ? rows : rows.map((r) => (r.captured === "r" ? { ...r, captured: pieceOn(seenFen(r.fenBefore), r.to)?.type ?? r.captured } : r));
  known.key = key;
  return (known.taken = takenIn(seen));
}

/** How many moves a match's board had when a position stood on it, by the move played there (none, as when time ran out: by the position's own count). */
export function plyOf(board: TakenBoard, fen: string): number {
  const rows = plyRows(newPlyCache(), "", board.history, board.bases);
  const [, side, , , , move] = fen.split(" ");
  return rows.filter((r) => r.fenBefore === fen).at(-1)?.ply ?? Math.min(rows.length, 2 * (Number(move) - 1) + (side === "b" ? 1 : 0));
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

/** The end of the row the kind taken first is at: beside a clock at its right, or at the board's left edge. */
export type RowEnd = "left" | "right";
export interface LaidPiece {
  piece: PieceType;
  /** Its square's size, and how far its near side is from the row's end and its foot from the row's. */
  size: number;
  at: number;
  bottom: number;
}
export interface LaidKind extends TakenKind {
  /** One piece, or two for a stack: the back one first. */
  pieces: LaidPiece[];
  /** Where the count's room ("×3") begins, from the row's end, for three or more. */
  count: number | null;
}

/**
 * Where each piece goes, in pieces (1 is a lone piece's square), from the row's `end`: the kind taken first there, then each next one the
 * same small gap from the drawing beside it (Eric, Dec 30). One is the piece; two or more are a stack of two, the back one up and to the
 * right; three or more have their count at the stack's upper right.
 */
function lay(taken: readonly TakenKind[], end: RowEnd = "right"): { kinds: LaidKind[]; width: number } {
  let from = 0;
  const kinds = taken.map(({ piece, n }): LaidKind => {
    const [l, r, height] = PIECE_INK[piece];
    const near = end === "right" ? 1 - r : l;
    const put = (size: number, at: number, up: number): LaidPiece => ({ piece, size, at: at - near * size, bottom: up - (1 - FOOT) * size });
    const stack = (r - l) * STACKED + BACK;
    const count = n > 2 ? from + (end === "right" ? 0 : stack) : null;
    if (count !== null && end === "right") from += COUNT;
    const [back, front] = end === "right" ? [0, BACK] : [BACK, 0];
    const pieces = n > 1 ? [put(STACKED, from + back, ROW - height * STACKED), put(STACKED, from + front, 0)] : [put(1, from, 0)];
    if (count !== null && end === "left") from += COUNT;
    from += (n > 1 ? stack : r - l) + GAP;
    return { piece, n, pieces, count };
  });
  return { kinds, width: from - GAP };
}

/** The row's room, the same from the start: all fifteen taken. */
export const ROOM = lay([{ piece: "p", n: 8 }, { piece: "n", n: 2 }, { piece: "b", n: 2 }, { piece: "r", n: 2 }, { piece: "q", n: 1 }]).width;

/** The row, never wider than its room: with several promoted pieces taken, it's all a little smaller. */
export function layTaken(taken: readonly TakenKind[], end: RowEnd = "right"): LaidKind[] {
  const { kinds, width } = lay(taken, end);
  const k = Math.min(1, ROOM / width);
  if (k === 1) return kinds;
  return kinds.map((kind) => ({
    ...kind,
    count: kind.count === null ? null : kind.count * k,
    pieces: kind.pieces.map((p) => ({ ...p, size: p.size * k, at: p.at * k, bottom: p.bottom * k })),
  }));
}

/** A 1 v 1's moves as rows, each worked out once, as it comes: the same array until the next move. */
export function useMoveRows(moves: readonly string[]): readonly PlyRow[] {
  const cache = useRef(newPlyCache());
  return useMemo(() => [...plyRows(cache.current, "game", moves)], [moves.length, moves.at(-1)]);
}
