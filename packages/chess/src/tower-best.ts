/**
 * Best-move tickets (v2, Dec 7, phase C of the tower shop; docs/ideas/tower-shop-v2.md, "Best-move tickets"; numbers TOWER_SHOP.bestMove):
 * whether a player's pick on a turn was a best move, by the judge's own scores. The runner counts them as each turn finishes on a Battle
 * Tower floor (MatchRunner.finishRound, MatchState.bestMoves), solo and in a party's room alike, and a won floor pays 1 ticket for each,
 * at most TOWER_SHOP.bestMove.perFloor (core bestMoveTickets).
 *
 * The rules here are the measurement's (mockups/tower-shop-v2/best-move-gap.mjs `qualifies`, checked against the fair-play bank in
 * tower-best.test.ts): the turn's numbers alone. The turn's own rule 4 (a turn fair play counts: no boss power, no item used, not the God
 * King's move, not a move the Crystal Ball showed this player) is the runner's, which knows the turn.
 */
import { TOWER_SHOP } from "@chessroyale/core";
import { inCheck } from "./rules.ts";

/** One player's pick on one turn, with what the judge made of the turn. */
export interface BestMoveTurn {
  /** The position the pick was made in. */
  fenBefore: string;
  /** The judge's scores for the turn, best first: expected score (0 to 1) for the side to move. */
  scored: readonly { move: string; expected: number }[];
  /** The player's pick (null: none). */
  move: string | null;
  /** The player's moves made before this one on the floor (their 9th move has 8 before it). */
  crowdMoves: number;
  /** The square the move before took a piece on, or null: it took nothing (a recapture there is obvious). */
  lastCapture: string | null;
}

/**
 * Whether `t` is a best move (the design's rules 1 to 3): your TOWER_SHOP.bestMove.fromMove-th move or later; the judge's best beats its
 * second best by `gap` or more and you played the best; not a recapture on the square just taken on, not out of check, and the game not
 * already decided (the best worth between `decided`).
 */
export function bestMoveFound(t: BestMoveTurn): boolean {
  const rule = TOWER_SHOP.bestMove;
  if (t.crowdMoves < rule.fromMove - 1 || t.move === null || t.scored.length < 2) return false;
  const [best, second] = t.scored as [{ move: string; expected: number }, { move: string; expected: number }];
  if (t.move !== best.move || best.expected - second.expected < rule.gap) return false;
  if (best.expected < rule.decided[0] || best.expected > rule.decided[1]) return false;
  if (t.lastCapture !== null && best.move.slice(2, 4) === t.lastCapture) return false;
  try {
    return !inCheck(t.fenBefore);
  } catch {
    return false;
  }
}
