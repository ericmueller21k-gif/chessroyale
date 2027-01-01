/**
 * What a Reader of the full file is given and gives back (full-file.ts has the list), and what several of them share. Pure.
 */
import { duelGameAbove, duelReviewTop, type DuelGameInput } from "./duel-fairplay.ts";
import type { FairMove, FairSummary } from "./fairplay.ts";

/** What one way of looking says about one player. */
export interface Reading {
  name: string;
  /** The natural log of how much likelier these games are from an engine user than from an honest player of that level (3: 20 to 1; below 0 speaks for them). */
  evidence: number;
  games: number;
  moves: number;
  /** When the first and the last game it read ended. */
  from: number;
  to: number;
  /** One plain sentence for the reviewer. */
  said: string;
}
/** Null: not enough to say anything. */
export type Reader = (games: PlayerGames) => Reading | null;

/** One stored match of a crowd mode (50 v 50, Squads, raids): its summary, and its picks while they're kept. */
export interface CrowdGame {
  at: number;
  mode: string;
  summary: FairSummary;
  moves: readonly FairMove[] | null;
  /** The deep check still means to read it. */
  deepWait: boolean;
}

/** All that's stored of one player's games, each list newest first. */
export interface PlayerGames {
  /** Ranked 1 v 1 and the Weekly Cup's: checked games, and what was kept of cleared ones (`kept`). */
  duel: readonly DuelGameInput[];
  crowd: readonly CrowdGame[];
  /** 1 v 1 games not read yet: not settled, or some moves of theirs not priced. */
  duelWaiting: number;
}

/** Two decimals, as every reading's evidence is kept. */
export const round2 = (x: number) => Math.round(x * 100) / 100;

/** The shares of moves (or matches) an engine user may use it on: each as likely as the next. */
const SHARES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

/**
 * The evidence of some moves, each given as a ratio (how much likelier an engine user is to play it than the person): the average, over the
 * shares of moves they might use it on, of how much likelier all of them are. Unlike the live check's best-fitting share (mixtureFit), it
 * goes below 0 when the moves are a person's, and an honest player's comes out 20 to 1 or more at most once in 20 if the ratios are right.
 */
export function shareEvidence(ratios: readonly number[], shares: readonly number[] = SHARES): number {
  const logs = shares.map((p) => ratios.reduce((t, r) => t + Math.log(1 + p * (r - 1)), 0));
  const top = Math.max(...logs);
  return round2(top + Math.log(logs.reduce((t, x) => t + Math.exp(x - top), 0) / logs.length));
}

/** A 1 v 1 game on the numbers the live check reads: the deep check's where it read the game. */
export const deepest = (g: DuelGameInput) => (g.deep?.length ? { ...g, moves: g.deep, deepRead: true } : { ...g, deepRead: false });
/** Whether a game is read against a person within Maia's range, as a review reads it: past it the numbers say "engine" of any strong player. */
export const inRange = (g: DuelGameInput) => !!g.kept || !(duelGameAbove(g) || duelReviewTop(g)?.above);
