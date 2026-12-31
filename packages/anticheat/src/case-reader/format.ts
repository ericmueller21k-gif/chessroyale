/**
 * The case reader's input (Eric, Dec 31: "our own anti-cheat chess engine … feed it data and it spits out"): one player, all their
 * judged games, any mode. One JSON line a player (CasePlayer) in the learning files, the same object in the service.
 *
 * It never holds a name, an account id, a game id, a date, a position or a move: only what the judge and Maia say about each move, so a
 * file can't be led back to a person or a public game. `caseDuelGame` turns a 1 v 1 game back into what today's rules read, so both read
 * the same data.
 */
import type { DuelGameInput, DuelMove } from "../duel-fairplay.ts";
import { FAIRPLAY } from "@chessroyale/core";

export const CASE_FORMAT = 1;

export type CaseMode = "1v1" | "crowd" | "raid" | "squads";
export type CaseSpeed = "bullet" | "blitz" | "rapid";

/** One of the player's moves with a judge's scores. Forced moves and positions the pre-search calls decided are left out. */
export interface CaseMove {
  /** Plies played before it (0: White's first move). */
  ply: number;
  /**
   * What each scored move gives away against the best (points of expected score, 0-100, two decimals), best first: the judge's top 8, then
   * the played move and Maia's likely ones scored on their own. `loss[0]` is 0.
   */
  loss: number[];
  /** The played move's place in `loss` (0: the best). */
  at: number;
  /** The mover's expected score after the best move (0-1, three decimals). */
  exp: number;
  legal: number;
  /**
   * Maia's chance of each move of `loss`, in 1/10,000, one row for each of the game's `levels` in order; the moves not scored hold the rest
   * of the row. Missing: a move that doesn't count (duelSkip), or not priced yet.
   */
  maia?: number[][];
  /** Thinking time, and the clock before the move (ms). Missing: not known. */
  think?: number;
  clock?: number;
  /** Known opening theory (chess theory.ts): never evidence. */
  book?: true;
  /** The best move takes on the square the last move landed on. */
  recapture?: true;
  /** Played ahead of the turn: its time measures no thinking. */
  premove?: true;
  /** Times the page was hidden or left during the move. */
  away?: number;
  /** The crowd's modes: the others picking in this position, those who found the best, and those who picked this same move. */
  crowd?: [others: number, found: number, same: number];
  /** Another strong engine's top 3, as places in `loss`, best first (each scored by the judge too). */
  alt?: number[];
  /** The deep check's loss for the played move and its place among those searched (1: the best). */
  deep?: [loss: number, rank: number];
}

export interface CaseGame {
  mode: CaseMode;
  speed: CaseSpeed;
  /** Days since the player's first game here (two decimals). */
  day: number;
  /** Rated games they had played in this mode before it (null: not known). */
  before: number | null;
  /** Hidden rating and deviation before the game, and the opponent's (a crowd game: the field's average). Null: not known. */
  rating: number | null;
  rd: number | null;
  opp: number | null;
  /** 1, 0.5 or 0 (a crowd game: the share of the field they finished ahead of). */
  score: number | null;
  /** The levels Maia priced, ascending: today's level and about 400 below and above it, within 1000 to 2600; an anchored game's top too. */
  levels: number[];
  /** The place in `levels` of the level today's rules read the game at, and of its review level when the game is anchored. */
  own: number;
  top?: number;
  /** Today's rules call the game past Maia's range (duelAnchor), and its review level when anchored (duelReviewTop). */
  above?: true;
  topAbove?: true;
  moves: CaseMove[];
}

export interface CasePlayer {
  v: typeof CASE_FORMAT;
  /** A random number, made once and kept nowhere beside a name. */
  id: string;
  /** Oldest game first. */
  games: CaseGame[];
}

/** What a player really did: made for the simulated players, a guess for the real ones. */
export type CaseStory =
  | "honest" // at their level
  | "improver" // improving, or rated too low
  | "prepared" // openings prepared at home
  | "every" // an engine on nearly every move
  | "some" // an engine now and then
  | "hard" // an engine at hard moments only
  | "hidden"; // the engine's 2nd or 3rd choices

export const CASE_STORIES: readonly CaseStory[] = ["honest", "improver", "prepared", "every", "some", "hard", "hidden"];
export const CASE_ENGINE_STORIES: readonly CaseStory[] = ["every", "some", "hard", "hidden"];

/** The answers, in a file of their own (`labels-*.jsonl`), one line a player. The exam's stay with the helper who runs it. */
export interface CaseLabel {
  id: string;
  set: "learn" | "choose" | "exam";
  from: "real" | "sim";
  /** A real player: the site's own mark (none, marked, marked and gone). A clean one can still have cheated. */
  mark?: "clean" | "marked" | "gone";
  /** A simulated player's story, the kind within it, and the honest player whose games it was made from. */
  story?: CaseStory;
  kind?: string;
  base?: string;
  /** For each game, the plies an engine chose (simulated players). */
  engine?: number[][];
  /** The honest rows asked for: a new account, an improver, one past Maia's range. */
  tags?: string[];
}

const share = (m: CaseMove, row: number, keep: (loss: number) => boolean): number =>
  m.maia![row]!.reduce((t, p, i) => (keep(m.loss[i]!) ? t + p : t), 0) / 10_000;

/** A 1 v 1 game as today's rules read it (`end`: when it ended, ms). The moves' names are gone, and nothing in duelLevel reads them. */
export function caseDuelGame(g: CaseGame, end: number): DuelGameInput {
  const nearLoss = FAIRPLAY.deep.nearBestLoss;
  const goodLoss = FAIRPLAY.duel.goodLoss;
  const classes = (m: CaseMove, row: number): readonly [number, number] => [share(m, row, (l) => l <= nearLoss), share(m, row, (l) => l > nearLoss && l <= goodLoss)];
  const moves = g.moves
    .filter((m) => !m.book)
    .map((m): DuelMove => {
      const sorted = [...m.loss].sort((a, b) => a - b);
      return {
        ply: m.ply,
        move: "",
        best: "",
        loss: m.loss[m.at]!,
        rank: sorted.indexOf(m.loss[m.at]!) + 1,
        bestExp: m.exp,
        gap: sorted.length > 1 ? sorted[1]! : null,
        near: m.loss.filter((l) => l <= nearLoss).length,
        sound: m.loss.filter((l) => l <= goodLoss).length,
        legal: m.legal,
        thinkMs: m.think ?? 0,
        ...(m.clock !== undefined ? { clockMs: m.clock } : {}),
        ...(m.recapture ? { recapture: true } : {}),
        ...(m.away ? { away: m.away } : {}),
        ...(m.maia ? { human: classes(m, g.own), ...(g.top !== undefined ? { humanTop: classes(m, g.top) } : {}) } : {}),
      };
    });
  return {
    at: end,
    moves,
    source: "devices",
    score: g.score,
    rating: g.rating,
    rd: g.rd,
    opp: g.opp,
    level: g.levels[g.own]!,
    above: !!g.above,
    speed: g.speed,
    ...(g.top !== undefined ? { top: g.levels[g.top]!, topAbove: !!g.topAbove } : {}),
  };
}
