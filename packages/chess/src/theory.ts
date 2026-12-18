/**
 * Opening theory (docs/areas/fairplay.md, "1 v 1"; docs/decisions/2026-12-01-duel-detection-theory.md): the positions that count as well
 * known, so a move played into one is never evidence of an engine. The set (theory-data.ts, built by scripts/build-theory.ts from
 * public data) holds every position of the Lichess masters database reached from the start by moves played in at least `bar` of its
 * games, and every position along our named openings' lines (lichess-org/chess-openings, CC0), as 32-bit hashes of the position (the
 * FEN's first four fields).
 *
 * A game is in theory from the start until its first move into a position outside the set; that move and every move after it count,
 * even a later one back into a known position (a transposition), so nobody leaves theory and returns to it for free.
 */
import { THEORY_DATA as data } from "./theory-data.ts";
import { START_FEN, applyMove } from "./rules.ts";

/** A position's key: the board, the side to move, castling and en passant (chess.js writes en passant only when it can be taken). */
export const theoryKey = (fen: string): string => fen.split(" ").slice(0, 4).join(" ");

/**
 * A key's 32-bit hash (FNV-1a from the set's own starting value). A position outside the set of 15,000 matches one in it by chance about
 * once in 290,000 lookups; the build picks the starting value so that no position one move from the set's does (a game leaves theory
 * there, and only there would a match let a move go unscored).
 */
export function theoryHash(key: string, basis: number = data.basis): number {
  let h = basis;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

let set: Set<number> | null = null;
/** The set, read once (sorted hashes stored as the gaps between them, base 36). */
function theorySet(): Set<number> {
  if (set) return set;
  set = new Set<number>();
  let h = 0;
  for (const gap of data.h.split(",")) {
    h += parseInt(gap, 36);
    set.add(h);
  }
  return set;
}

/** Whether a position is in the theory set. */
export const isTheory = (fen: string): boolean => theorySet().has(theoryHash(theoryKey(fen)));

/** How many positions the set holds, its masters bar (games) and the last month of masters games counted. */
export const theoryInfo = (): { size: number; bar: number; until: string } => ({ size: theorySet().size, bar: data.bar, until: data.until });

/**
 * How many of a game's first plies are theory: each moved into a known position, every one before it too. Ply `k` (0-based) is theory
 * when `k` is below this. A game from another start (none in ranked 1 v 1) has none.
 */
export function theoryPlies(moves: readonly string[], start: string = START_FEN): number {
  if (start !== START_FEN) return 0;
  let fen = start;
  for (let k = 0; k < moves.length; k++) {
    try {
      fen = applyMove(fen, moves[k]!);
    } catch {
      return k;
    }
    if (!isTheory(fen)) return k;
  }
  return moves.length;
}
