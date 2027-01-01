/**
 * `refit+move` as a pure function, for the sum (J2) and for a live version later: no files, no clock, no fitted number inside (`Fits` is
 * handed in). read.ts has the same reading for its tables; its CHECKS compare the two on every move.
 *
 * A move needs what the live check already stores (DuelMove with `human`) and `which`, worked out from the full lists (whichMove) or from
 * the stored row (whichStored).
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelFullTop, duelMoveRatio, duelOutcome, mixtureFit, type DuelMove } from "@chessroyale/anticheat";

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
  const all = sum(h);
  // (Maia gives none of them any chance: then a person is as likely to pick one as another.)
  return e[i]! / sum(e) / (0.9 * (all > 0 ? h[i]! / all : 1 / same.length) + 0.1 / same.length);
}

/**
 * The same from what the live check already stores, so nothing new is stored and past games can be read: the move's place in its class's
 * packed list (`packedClasses`: the judge's order, which also settles ties that share a `rank`), and Maia's chances of the class (`human`)
 * and of the move (`humanPlayed`). Where the judge's top moves are all sound (duelFullTop) the class's chance also covers moves the list
 * doesn't have: nothing is said there (1).
 */
export function whichStored(seat: number[], m: DuelMove, classes: { near: readonly string[]; good: readonly string[] }): number {
  const cls = duelOutcome(m);
  if (cls === 2 || !m.human || m.humanPlayed === undefined || duelFullTop(m)) return 1;
  const list = cls === 0 ? classes.near : classes.good;
  const i = list.indexOf(m.move);
  if (list.length < 2 || i < 0) return 1;
  const all = m.human[cls];
  const share = all > 0 ? Math.min(1, m.humanPlayed / all) : 1 / list.length;
  const e = list.map((_, k) => seat[Math.min(7, k)]!);
  return e[i]! / e.reduce((a, b) => a + b, 0) / (0.9 * share + 0.1 / list.length);
}

/** A move in numbers: the person's log odds (near the best; good or better), the engine user's chances, what was played, today's ratio. */
export interface Nums { a: number; b: number; e0: number; g: number; o: 0 | 1 | 2; which: number; today: number }
export function nums(f: Fits, { m, which }: ReadMove, level: number): Nums {
  const [n, g] = m.human!;
  const x = [logit(n), logit(n + g), Math.min(m.gap ?? 0, 20) / 10, m.near >= 2 ? 1 : 0, Math.min(1, (m.near - 1) / 7), (level - 1500) / 400, Math.abs(m.bestExp - 0.5) * 2];
  const q = [1, (m.gap ?? 0) >= D.hardGap ? 1 : 0, m.near >= 2 ? 1 : 0];
  const lin = (w: readonly number[]) => w.reduce((t, v, i) => t + v * q[i]!, 0);
  const e0 = Math.min(0.98, sig(lin(D.cheat.best)));
  const e1 = Math.max(e0 + 0.02 * (1 - e0), Math.min(0.98, sig(lin(D.cheat.good))));
  return { a: line(f.near, x), b: line(f.ok, x), e0, g: (e1 - e0) / (1 - e0), o: duelOutcome(m), which, today: duelMoveRatio(m, level).ratio };
}
/** The person's chances (near the best, good, a mistake), `d` stronger or weaker than their level. */
function person(x: Nums, d = 0): [number, number, number] {
  const near = sig(x.a + d);
  const ok = Math.max(near + 0.005, sig(x.b + d));
  const c = [near, ok - near, 1 - ok].map((v) => Math.max(D.human.floor, v));
  const z = c[0]! + c[1]! + c[2]!;
  return [c[0]! / z, c[1]! / z, c[2]! / z];
}
export function ratioAt(x: Nums, d = 0): number {
  const h = person(x, d);
  const q0 = Math.max(x.e0, h[0]);
  return ([q0, (1 - q0) * x.g, Math.max(1e-3, (1 - q0) * (1 - x.g))][x.o]! / h[x.o]) * x.which;
}
/** One move: how much likelier from an engine user than from a person at the level. */
export const moveRatio = (f: Fits, x: ReadMove, level: number): number => ratioAt(nums(f, x, level));

/** A game's moves as ratios: today's for its first `cut` judged moves, the new one after them. */
export const gameRatios = (f: Fits, g: ReadGame, cut = 4): { r: number; crit: boolean }[] =>
  g.moves.map((x, i) => {
    const t = duelMoveRatio(x.m, g.level);
    return { r: i < cut ? t.ratio : moveRatio(f, x, g.level), crit: t.crit };
  });

// ---------------- The two Readers for the full file (at least MIN_GAMES games; logged only) ----------------

export const MIN_GAMES = 25;
/** A game's first judged moves, where people play what they prepared. */
export const CUT = 4;
/** A hard position: a person at the level finds a near-best move at most this often. */
export const HARD = 0.25;
/** How much honest people differ from their level (a logit's spread). */
const SPREAD = 0.3;
const SHARES = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.55, 0.75, 1];
/** An engine on a share of these moves against none, every share alike: below 0 speaks for the player. */
export function shareEvidence(ratios: number[]): number {
  const l = SHARES.map((p) => ratios.reduce((t, r) => t + Math.log(1 - p + p * r), 0));
  const top = Math.max(...l);
  return top + Math.log(l.reduce((t, x) => t + Math.exp(x - top), 0) / l.length);
}
/** How much stronger or weaker than their level these moves say they are: the likeliest, pulled toward 0. */
function ownLevel(v: Nums[]): number {
  let d = 0;
  for (let it = 0; it < 8; it++) {
    let [g, h] = [-d / SPREAD ** 2, 1 / SPREAD ** 2];
    for (const x of v) {
      const c = person(x, d);
      g += 0.5 * ((x.o === 0 ? 1 : 0) - c[0] + (x.o <= 1 ? 1 : 0) - (c[0] + c[1]));
      h += 0.5 * (c[0] * (1 - c[0]) + (c[0] + c[1]) * c[2]);
    }
    d += g / h;
  }
  return d;
}
const later = (games: Nums[][], cut = CUT) => games.flatMap((g) => g.slice(cut));
const isHard = (x: Nums) => person(x)[0] <= HARD;
/** Hard positions only, against the player's own level (worked out from all their other moves). */
export function hardEvidence(games: Nums[][], cut = CUT): number {
  const v = later(games, cut);
  const d = ownLevel(v.filter((x) => !isHard(x)));
  return shareEvidence(v.filter(isHard).map((x) => ratioAt(x, d)));
}
/** Every move of every game. Unless the moves past the games' first CUT say 20 to 1 by themselves, it says no more than they do. */
export function allEvidence(games: Nums[][], cut = CUT): number {
  const late = shareEvidence(later(games, cut).map((x) => ratioAt(x)));
  const all = shareEvidence(games.flatMap((g) => g.map((x, i) => (i < cut ? x.today : ratioAt(x)))));
  return late >= Math.log(20) ? all : Math.min(all, late);
}

/** One game as the Readers take it: when it ended too. */
export interface FiledGame extends ReadGame { at: number }
const reader = (name: string, evidence: (games: Nums[][]) => number, moves: (games: Nums[][]) => number, said: (games: number, moves: number, e: number) => string) =>
  (f: Fits) => (games: readonly FiledGame[]): Reading | null => {
    const read = games.filter((g) => g.moves.length > 0);
    if (read.length < MIN_GAMES) return null;
    const v = read.map((g) => g.moves.map((x) => nums(f, x, g.level)));
    const n = moves(v);
    if (n < D.fast.minCounted) return null;
    const e = Math.round(evidence(v) * 100) / 100;
    return { name, evidence: e, games: read.length, moves: n, from: Math.min(...read.map((g) => g.at)), to: Math.max(...read.map((g) => g.at)), said: said(read.length, n, e) };
  };
const way = (e: number) => (e >= 1 ? "point toward an engine's help" : e <= -1 ? "point to a person" : "say nothing either way");
/** Both are given the fitted numbers: `hardMoves(fits)(games)`. Every move needs `human`; `which` is 1 where it isn't known. */
export const hardMoves = reader("1 v 1, hard moves", hardEvidence, (g) => later(g).filter(isHard).length, (games, n, e) => `Over ${games} games, the ${n} moves that few people at their rating find, measured against their own play on the rest, ${way(e)}.`);
export const everyMove = reader("1 v 1, all games together", allEvidence, (g) => g.flat().length, (games, n, e) => `Over ${games} games, all ${n} judged moves together ${way(e)}.`);
