import type { EtchMove, PieceLetter } from "@chessroyale/core";
import { Chess, type Square } from "chess.js";
import { isChess960Fen } from "./chess960.ts";
import { applyMove, plainFen, type Base, fenAtPly } from "./rules.ts";

/**
 * Scoresheets' counting (Dec 17; core scoresheets.ts `gameStats`): a game's moves read as etchings see them, from the server's own record
 * of the game (UCI moves from a position), never a device's word. One move: the piece that moved, what it took (en passant's pawn too),
 * what it promoted to, whether it castled, which of the mover's pieces give check once it's made (a discovered check's piece, both of a
 * double check's), and whether it mated. A Chess960 position castles king-onto-rook (chess960.ts): never read as taking its own rook.
 */

type Board = Map<string, { color: "w" | "b"; type: PieceLetter }>;

/** A FEN's pieces, by square ("e4" → white pawn). */
function boardOf(fen: string): Board {
  const out: Board = new Map();
  const rows = fen.split(" ")[0]!.split("/");
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else {
        out.set("abcdefgh"[f]! + String(8 - r), { color: ch === ch.toUpperCase() ? "w" : "b", type: ch.toLowerCase() as PieceLetter });
        f++;
      }
    }
  });
  return out;
}

/** One move (UCI) read from the position before it. Null: no piece on its square (a move that isn't this position's). */
export function etchMove(fenBefore: string, uci: string): { color: "w" | "b"; move: EtchMove; fenAfter: string } | null {
  const before = boardOf(fenBefore);
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const mover = before.get(from);
  if (!mover) return null;
  const target = before.get(to);
  const castle = mover.type === "k" && ((target?.color === mover.color && target.type === "r") || (!isChess960Fen(fenBefore) && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2));
  const enPassant = mover.type === "p" && from[0] !== to[0] && !target;
  const captured = castle ? undefined : enPassant ? "p" : target && target.color !== mover.color && target.type !== "k" ? target.type : undefined;
  const promo = uci[4] as EtchMove["promotion"] | undefined;
  const fenAfter = applyMove(fenBefore, uci);
  const after = boardOf(fenAfter);
  const enemy = mover.color === "w" ? "b" : "w";
  const king = [...after].find(([, p]) => p.type === "k" && p.color === enemy)?.[0];
  const chess = new Chess(plainFen(fenAfter));
  const checkers = king ? chess.attackers(king as Square, mover.color).map((sq) => after.get(sq)?.type).filter((t): t is PieceLetter => !!t) : [];
  const move: EtchMove = { piece: mover.type };
  if (captured) move.captured = captured as EtchMove["captured"];
  if (promo && "qrbn".includes(promo)) move.promotion = promo;
  if (enPassant) move.enPassant = true;
  if (castle) move.castle = true;
  if (checkers.length) move.checkers = checkers;
  if (checkers.length && chess.isCheckmate()) move.mate = true;
  return { color: mover.color, move, fenAfter };
}

/**
 * A game's moves read one by one from `start` (a straight game: a ranked 1 v 1's, a Squads board's), each with the side that made it. Stops
 * at the first move that isn't the position's (so a damaged record counts what came before it, never a made-up capture).
 */
export function etchMoves(start: string, ucis: readonly string[]): { color: "w" | "b"; move: EtchMove }[] {
  const out: { color: "w" | "b"; move: EtchMove }[] = [];
  let fen = start;
  for (const uci of ucis) {
    let r: ReturnType<typeof etchMove>;
    try {
      r = etchMove(fen, uci);
    } catch {
      break;
    }
    if (!r) break;
    out.push({ color: r.color, move: r.move });
    fen = r.fenAfter;
  }
  return out;
}

/**
 * The moves of some plies of a board whose history may have been rebased (a boss's powers set positions: `bases`, as fenAtPly reads them):
 * each ply read from its own position before it. A ply past the history, or one whose move isn't its position's, is left out.
 */
export function etchPlies(history: readonly string[], plies: readonly number[], bases?: readonly Base[] | null): { ply: number; color: "w" | "b"; move: EtchMove }[] {
  const out: { ply: number; color: "w" | "b"; move: EtchMove }[] = [];
  for (const ply of [...new Set(plies)].sort((a, b) => a - b)) {
    if (ply < 0 || ply >= history.length) continue;
    try {
      const r = etchMove(fenAtPly(history, ply, bases), history[ply]!);
      if (r) out.push({ ply, color: r.color, move: r.move });
    } catch {
      // (A move its position doesn't hold: left out.)
    }
  }
  return out;
}
