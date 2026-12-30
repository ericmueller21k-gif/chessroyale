import { useMemo, useRef } from "preact/hooks";
import { newPlyCache, plyRows, type PieceType, type PlyRow } from "./move-list.ts";

/**
 * The pieces each side has taken in a game (Eric, Dec 30: "there's nowhere to see which pieces have been captured"), counted from its own
 * moves, never from what's missing on the board: en passant is a pawn, and a promoted piece counts as what it was when it was taken. A piece
 * a boss's power removes was never taken, so it isn't here. Pure, for every mode: the rows are move-list.ts `plyRows`' (with its bases).
 */
export type Taken = Record<"w" | "b", PieceType[]>;

/** The order the pieces are laid out in, pawns first. */
export const TAKEN_ORDER: readonly PieceType[] = ["p", "n", "b", "r", "q"];

/** What each side has taken, by the color that took it, pawns first. */
export function takenIn(rows: readonly Pick<PlyRow, "color" | "captured">[]): Taken {
  const by = (c: "w" | "b") => TAKEN_ORDER.flatMap((k) => rows.filter((r) => r.color === c && r.captured === k).map(() => k));
  return { w: by("w"), b: by("b") };
}

/** A 1 v 1's moves as rows, each worked out once, as it comes: the same array until the next move. */
export function useMoveRows(moves: readonly string[]): readonly PlyRow[] {
  const cache = useRef(newPlyCache());
  return useMemo(() => [...plyRows(cache.current, "game", moves)], [moves.length, moves.at(-1)]);
}
