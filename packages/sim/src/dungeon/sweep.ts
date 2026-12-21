/**
 * The token maze's sweeps: many runs per bot, rating and setting, summed up with 95% confidence intervals (docs: reports/dungeon-balance.md).
 */
import type { MazeData } from "../../../app/src/dungeon-tokens/rules.ts";
import { placeOf } from "../../../app/src/dungeon-tokens/rules.ts";
import type { Piece } from "../../../app/src/dungeon-tokens/rules.ts";
import { withKnobs, type Knobs } from "./model.ts";
import { Moves, deadEnds, playRun, type BotName, type RunStats } from "./run.ts";

export interface Scenario {
  id: string;
  /** What it changes, for the report. */
  label: string;
  knobs: Knobs;
  maze: MazeData;
  rewardMult?: number;
  challengeScale?: number;
}

/** A proportion's 95% interval (Wilson). */
export function wilson(k: number, n: number): [number, number] {
  if (!n) return [0, 0];
  const z = 1.96;
  const p = k / n;
  const den = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return [Math.max(0, mid - half), Math.min(1, mid + half)];
}
/** A mean and its 95% half-width. */
export function meanCi(xs: readonly number[]): [number, number] {
  if (!xs.length) return [NaN, 0];
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1);
  return [m, 1.96 * Math.sqrt(v / xs.length)];
}

export interface Cell {
  scenario: string;
  bot: BotName;
  rating: number;
  n: number;
  /** The share of runs that reach Santa (his sight stops a walk and his fight starts), and its interval. */
  reached: number;
  ci: [number, number];
  /** The share that beat him too (the run done), and its interval. */
  beat: number;
  beatCi: [number, number];
  ends: Record<RunStats["end"], number>;
  /** Tokens held as Santa's fight starts (the runs that reach him). */
  left: [number, number];
  /** The share of runs reaching Santa with 3 tokens or fewer left. */
  tight: number;
  /** Moves to Santa (the runs that reach him), and in all (every run). */
  moves: [number, number];
  movesAll: number;
  lost: number;
  /** Fights lost a run, by the fight's first minion (a pair's first; `RunStats.lostBy`). */
  lostBy: Record<string, number>;
  side: number;
  deadEnds: number;
  /** Runs with a stuck roll (any), and stuck moves a run. */
  stuckRuns: number;
  stuckMoves: number;
  brokeMoves: number;
  income: { start: number; presents: number; presentLoss: number; pickups: number; matches: number; gifts: number };
  /** Tokens spent before the last stretch opened (Holly beaten), the runs that reach Santa. */
  spentToLast: number;
  spent: Record<Piece, number>;
}

export function runCell(s: Scenario, bot: BotName, rating: number, n: number, seed0 = 1): Cell {
  return withKnobs(s.knobs, () => {
    const p = placeOf(s.maze);
    // (The wall of ice stands, as for an account that hasn't broken it.)
    const moves = new Moves(p);
    const pockets = deadEnds(p);
    const runs: RunStats[] = [];
    for (let i = 0; i < n; i++) runs.push(playRun(p, moves, pockets, { bot, rating, seed: seed0 + i * 7919, rewardMult: s.rewardMult, challengeScale: s.challengeScale }));
    const ok = runs.filter((r) => r.reached);
    const avg = (f: (r: RunStats) => number, a = runs) => a.reduce((t, r) => t + f(r), 0) / Math.max(1, a.length);
    const ends = { goal: 0, fights: 0, tokens: 0, wander: 0 } as Record<RunStats["end"], number>;
    for (const r of runs) ends[r.end]++;
    for (const k of Object.keys(ends) as RunStats["end"][]) ends[k] /= n;
    const beat = runs.filter((r) => r.end === "goal").length;
    const lostBy: Record<string, number> = {};
    for (const r of runs) for (const [k, v] of Object.entries(r.lostBy)) lostBy[k] = (lostBy[k] ?? 0) + v / n;
    return {
      scenario: s.id,
      bot,
      rating,
      n,
      reached: ok.length / n,
      ci: wilson(ok.length, n),
      beat: beat / n,
      beatCi: wilson(beat, n),
      ends,
      left: meanCi(ok.map((r) => r.left)),
      tight: ok.filter((r) => r.left <= 3).length / Math.max(1, ok.length),
      moves: meanCi(ok.map((r) => r.movesToSanta)),
      movesAll: avg((r) => r.moves),
      lost: avg((r) => r.lost),
      lostBy,
      side: avg((r) => r.side),
      deadEnds: avg((r) => r.deadEnds),
      stuckRuns: runs.filter((r) => r.stuckMoves > 0).length / n,
      stuckMoves: avg((r) => r.stuckMoves),
      brokeMoves: avg((r) => r.brokeMoves),
      income: { start: avg((r) => r.start), presents: avg((r) => r.presents), presentLoss: avg((r) => r.presentLoss), pickups: avg((r) => r.pickups), matches: avg((r) => r.matches), gifts: avg((r) => r.gifts) },
      spentToLast: ok.length ? avg((r) => r.spentToLast, ok) : NaN,
      spent: { pawn: avg((r) => r.spent.pawn), knight: avg((r) => r.spent.knight), bishop: avg((r) => r.spent.bishop), rook: avg((r) => r.spent.rook), queen: avg((r) => r.spent.queen), king: avg((r) => r.spent.king) },
    };
  });
}
