/**
 * One-sided pairs in ranked 1 v 1 (Dec 31, 2026; FAIRPLAY.duel.pairs): one account beating another far more often than their ratings before
 * each game said it would, over many games: games given away, or a player much stronger than their rating shows. Pure; the server reads the
 * stored games (server fairplay-pairs.ts) and only shows the result to a person. The numbers: reports/one-sided-pairs.md.
 */
import { FAIRPLAY, expectedScore, type HiddenRating } from "@chessroyale/core";

/** One rated game between the two, from the first account's side: both ratings before it, and its score (1, ½ or 0). */
export interface PairGame {
  me: HiddenRating;
  opp: HiddenRating;
  score: number;
}

export interface PairRead {
  games: number;
  /** The first account's points, and the points the ratings said. */
  score: number;
  expected: number;
  /** How many standard deviations the score is above (or below) the expected one. */
  z: number;
}

/** What a pair's games say, from the first account's side (the other side's z is the same with the sign turned). */
export function pairRead(games: readonly PairGame[]): PairRead {
  let score = 0;
  let expected = 0;
  let variance = 0;
  for (const g of games) {
    // (Both sides' uncertainty counts, so the two sides' expected scores add up to 1.)
    const e = (expectedScore(g.me, g.opp) + 1 - expectedScore(g.opp, g.me)) / 2;
    score += g.score;
    expected += e;
    variance += e * (1 - e);
  }
  return { games: games.length, score, expected, z: variance > 0 ? (score - expected) / Math.sqrt(variance) : 0 };
}

type PairBars = { minGames: number; bar: number; minShare: number };
/** The bars for one of several accounts that one gains from (`many`), lower than a pair's alone (gainsFromMany: how many must pass). */
export const manyBars = (s: typeof FAIRPLAY.duel.pairs = FAIRPLAY.duel.pairs): PairBars => ({ minGames: s.many.minGames, bar: s.many.bar, minShare: s.minShare });

/** Whether an account gains from several: `from` others past manyBars, of the `regulars` it has many.minGames games or more with. */
export const gainsFromMany = (from: number, regulars: number, s: typeof FAIRPLAY.duel.pairs = FAIRPLAY.duel.pairs): boolean =>
  from >= s.many.accounts && from >= s.many.ofRegulars * regulars;

/** Whether a pair is one-sided enough to show: enough games, one side past the bar, and that side winning most of them. */
export function oneSided(r: PairRead, s: PairBars = FAIRPLAY.duel.pairs): boolean {
  const share = (r.z > 0 ? r.score : r.games - r.score) / r.games;
  return r.games >= s.minGames && Math.abs(r.z) >= s.bar && share >= s.minShare;
}
