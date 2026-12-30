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

/** A 1 v 1's moves as rows, each worked out once, as it comes: the same array until the next move. */
export function useMoveRows(moves: readonly string[]): readonly PlyRow[] {
  const cache = useRef(newPlyCache());
  return useMemo(() => [...plyRows(cache.current, "game", moves)], [moves.length, moves.at(-1)]);
}
