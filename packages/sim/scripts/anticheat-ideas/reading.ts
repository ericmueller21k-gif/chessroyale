/**
 * `refit+move` as a pure function, for the sum (J2) and for a live version later: no files, no clock, no fitted number inside (`Fits` is
 * handed in). read.ts has the same reading for its tables; its CHECKS compare the two on every move.
 *
 * A move needs what the live check already stores (DuelMove with `human`) and ONE more number, `which`: the residents' program knows the
 * judge's scored moves and Maia's list when it prices a position, and nothing after it does, so that's where it has to be worked out.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelMoveRatio, duelOutcome, mixtureFit, type DuelMove } from "@chessroyale/anticheat";

const D = FAIRPLAY.duel;
export type Fit = { w: number[]; mu: number[]; sigma: number[] };
/** The person's chances refitted on real people (near the best; good or better), and how often an engine picks a class's 1st, 2nd, … move. */
export interface Fits { near: Fit; ok: Fit; seat: number[] }
export interface Scored { move: string; exp: number; rank: number }
export interface ReadMove { m: DuelMove; which: number }
/** One game: the player's judged (counted) moves in order, and the level they're read at. */
export interface ReadGame { level: number; moves: ReadMove[] }
/** The surge's one shape (notes/briefs/anticheat-surge.md). */
export interface Reading { name: string; evidence: number; games: number; moves: number; from: number; to: number; said: string }

const sig = (x: number) => 1 / (1 + Math.exp(-x));
const logit = (p: number) => (({ q }) => Math.log(q / (1 - q)))({ q: Math.min(0.995, Math.max(0.005, p)) });
const line = (f: Fit, x: number[]) => x.reduce((t, v, j) => t + f.w[j + 1]! * ((v - f.mu[j]!) / f.sigma[j]!), f.w[0]!);

/** How much likelier an engine user picks THIS move than a person does, among the scored moves as good as it (1: nothing to choose from). */
export function whichMove(seat: number[], m: DuelMove, scored: Scored[], maiaChance: (move: string) => number): number {
  const cls = duelOutcome(m);
  if (cls === 2) return 1;
  const same = scored.filter((x) => duelOutcome({ rank: x.rank, loss: Math.max(0, (scored[0]!.exp - x.exp) * 100) }) === cls);
  const i = same.findIndex((x) => x.move === m.move);
  if (same.length < 2 || i < 0) return 1;
  const e = same.map((_, k) => seat[Math.min(7, k)]!);
  const h = same.map((x) => maiaChance(x.move));
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  return e[i]! / sum(e) / (0.9 * (h[i]! / sum(h)) + 0.1 / same.length);
}

/** One move: how much likelier from an engine user than from a person at the level. */
export function moveRatio(f: Fits, { m, which }: ReadMove, level: number): number {
  const [n, g] = m.human!;
  const x = [logit(n), logit(n + g), Math.min(m.gap ?? 0, 20) / 10, m.near >= 2 ? 1 : 0, Math.min(1, (m.near - 1) / 7), (level - 1500) / 400, Math.abs(m.bestExp - 0.5) * 2];
  const near = sig(line(f.near, x));
  const ok = Math.max(near + 0.005, sig(line(f.ok, x)));
  const c = [near, ok - near, 1 - ok].map((v) => Math.max(D.human.floor, v));
  const z = c[0]! + c[1]! + c[2]!;
  const q = [1, (m.gap ?? 0) >= D.hardGap ? 1 : 0, m.near >= 2 ? 1 : 0];
  const lin = (w: readonly number[]) => w.reduce((t, v, i) => t + v * q[i]!, 0);
  const p0 = Math.min(0.98, sig(lin(D.cheat.best)));
  const p01 = Math.max(p0 + 0.02 * (1 - p0), Math.min(0.98, sig(lin(D.cheat.good))));
  const q0 = Math.max(p0, c[0]! / z);
  const good = (p01 - p0) / (1 - p0);
  const o = duelOutcome(m);
  return ([q0, (1 - q0) * good, Math.max(1e-3, (1 - q0) * (1 - good))][o]! / (c[o]! / z)) * which;
}

/** A game's moves as ratios: today's for its first `cut` judged moves, the new one after them. */
export const gameRatios = (f: Fits, g: ReadGame, cut = 4): { r: number; crit: boolean }[] =>
  g.moves.map((x, i) => {
    const t = duelMoveRatio(x.m, g.level);
    return { r: i < cut ? t.ratio : moveRatio(f, x, g.level), crit: t.crit };
  });

/**
 * All the games given, read together. `evidence` is the mixture's: 0 or more, never for the player, because the share of engine moves is
 * fitted. So it's the best case for "an engine user", not a plain likelihood ratio: a sum needs its honest spread at that many games.
 */
export function refitMove(f: Fits, games: ReadGame[], at: number[], cut = 4): Reading | null {
  const v = games.flatMap((g) => gameRatios(f, g, cut));
  if (v.length < D.fast.minCounted) return null;
  const ev = (crit: boolean) => mixtureFit(v.filter((x) => x.crit === crit).map((x) => x.r)).evidence;
  const evidence = ev(true) + ev(false);
  return {
    name: "refit+move",
    evidence,
    games: games.length,
    moves: v.length,
    from: Math.min(...at),
    to: Math.max(...at),
// (Points, never "N times likelier": honest players score above 0 too, and only the sum knows how high they go.)
    said: `Over ${games.length} games (${v.length} judged moves), which good moves they found gives ${evidence.toFixed(1)} points toward an engine's help.`,
  };
}
