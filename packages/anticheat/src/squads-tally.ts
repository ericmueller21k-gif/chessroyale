/**
 * What a Squads match keeps for its own reading (squads-read.ts) once its picks are deleted: 18 small counts. In a file of its own, on
 * fairplay.ts alone, so the match's summary (fairplay.ts matchSignals) can hold it.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { nearBest, skipReason, type FairMove } from "./fairplay.ts";

/** Plies played before a pick counts as a later one: move 15 on, the crowd's cut for prepared openings. */
export const SQUADS_LATER = 28;

/**
 * One match's counted picks: 9 counts for the moves before `SQUADS_LATER` and 9 from it on. Within each: by position (one best move; two
 * about as good; a hard one, the next best `duel.hardGap` points or more behind), then by pick (near the best, good, a mistake).
 */
export type SquadsTally = number[];

/**
 * A flat position: every move the judge scored (`deep.candidates` of them, or all there are) is within 2 points of the best, as in a long
 * drawn endgame. Almost anything played there is "near the best", so it says nothing of who played it: one real person's 41 such moves read
 * 300 to 1 (notes/anticheat/squads.md).
 */
export const flatPosition = (m: Pick<FairMove, "near" | "legal">): boolean => m.near >= Math.min(FAIRPLAY.deep.candidates, m.legal);

/** The position's kind: 0 one best move, 1 two about as good, 2 a hard one. */
const shapeOf = (gap: number) => (gap >= FAIRPLAY.duel.hardGap ? 2 : gap <= FAIRPLAY.deep.nearBestLoss ? 1 : 0);

/** The pick's kind, as 1 v 1's duelOutcome has it: 0 near the best, 1 good, 2 a mistake. */
const outcomeOf = (loss: number) => (nearBest({ rank: loss === 0 ? 1 : 2, loss }) ? 0 : loss <= FAIRPLAY.duel.goodLoss ? 1 : 2);

/** A match's picks, tallied (skipReason's rules: the book, a teammate's pick, a token's lines and the rest don't count), flat positions left out. */
export function squadsTally(moves: readonly FairMove[]): SquadsTally {
  const t = new Array<number>(18).fill(0);
  for (const m of moves) {
    if (m.gap === null || flatPosition(m) || skipReason(m) !== null) continue;
    t[(m.ply >= SQUADS_LATER ? 9 : 0) + 3 * shapeOf(m.gap) + outcomeOf(m.loss)]!++;
  }
  return t;
}
