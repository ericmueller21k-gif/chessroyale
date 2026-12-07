/**
 * The Hidden Boss's pick from the engine server's numbers (bosses/recluse.ts; Dec 7): pure, with no lobby or Workers runtime in it, so
 * the strength sim (packages/sim/scripts/recluse-strength.ts) measures this very code.
 */
import { EXPECTED_DECIDED, cpFromExpected } from "@chessroyale/core";
import { isChess960Fen, matingMoves, matingMoves960, type MoveScore } from "@chessroyale/chess";

/**
 * The engine server's numbers with every mate in one marked (`mate: 1`, by the rules: the engine server never says `mate`), so pick()
 * plays it, his or a bot's (the delta review of #677). The position read once, each move made on it (a few ms at most; the review of
 * #683's nit: a full replay per move took up to 30 ms and filled gameEnd's shared cache).
 */
export function withMates(fen: string, scores: readonly MoveScore[]): MoveScore[] {
  const mates = new Set(isChess960Fen(fen) ? matingMoves960(fen) : matingMoves(fen));
  return scores.map((s) => (mates.has(s.move) ? { ...s, mate: 1 } : s));
}

/**
 * The moves he may play from the engine server's numbers (Eric, Dec 6: about 2,500 to 2,750, never over about 3,000): a mate scored,
 * the quickest alone; else the best (the first of equals) and every other move within `windowCp` centipawns of it, measured on
 * cpFromExpected (the expected score's own curve, so in a won position a move that only still wins isn't near one that wins more).
 * A decided position (the best at or past cpFromExpected's bounds, EXPECTED_DECIDED: every move that still wins, or every move, reads
 * 0 cp from it): the best alone, as at window 0 (the review of #1322, M1: else he hung pieces when won and could walk into mate when
 * lost). That's the first group's best among equal scores (the engine server searches 8 moves a group), not always Stockfish's best
 * overall: in a won ending he may mate a move or two slower, as `full` always has (the delta review's m1). His strength's window, measured: reports/recluse-strength.md.
 */
export function hisChoices(scores: readonly MoveScore[], windowCp: number): MoveScore[] {
  const mates = scores.filter((s) => (s.mate ?? 0) > 0);
  if (mates.length) return [mates.reduce((a, b) => (b.mate! < a.mate! ? b : a))];
  const best = scores.reduce((a, b) => (b.expected > a.expected ? b : a));
  if (windowCp <= 0 || best.expected >= EXPECTED_DECIDED.won || best.expected <= EXPECTED_DECIDED.lost) return [best];
  const top = cpFromExpected(best.expected);
  return [best, ...scores.filter((s) => s !== best && top - cpFromExpected(s.expected) <= windowCp)];
}
