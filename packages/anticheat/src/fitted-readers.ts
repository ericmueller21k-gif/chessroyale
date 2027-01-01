/**
 * Two Readers for the full file that need numbers fitted on real people (the ideas lane, Jan 1, 2027): a person's hard moves against their
 * own play on the rest, and every move of their games together. Both read their newest FITTED_GAMES games, each from its move
 * FAIRPLAY.file.fromMove on. The numbers are FAIRPLAY.file.fits. On trial. Pure: no database, no clock.
 * Measured by packages/sim/scripts/anticheat-ideas on claude/anticheat-ideas, over 25 games of 30 honest people the fit never saw: none reads
 * 20 to 1. With 6 moves a game known past theory, 1 of the 30 does on each (16 and 22 when only the first 4 judged moves were left out).
 * With 8, it still breaks: 8 on hard moves and 9 on all moves together. Say so beside them wherever they're shown.
 * More games aren't read, as that isn't measured: prepared moves add up over a long run, even from move 15 on.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameLevel, duelOutcome, duelSkip, type DuelMove } from "./duel-fairplay.ts";
import { deepest, inRange, shareEvidence, type PlayerGames, type Reader } from "./reading.ts";

const D = FAIRPLAY.duel;
/** A person's chances refitted on real people (settings `fits`). */
export type Fits = { readonly [K in "near" | "ok" | "mu" | "sigma"]: readonly number[] };

/** How many games each reads: with fewer it says nothing. */
export const FITTED_GAMES = 25;
/** The first ply read (plies count from 0: White's move 15 is ply 28). */
const FROM = 2 * (FAIRPLAY.file.fromMove - 1);
/** A hard position: a person at the level finds a near-best move at most this often. */
const HARD = 0.25;
/** How much honest people differ from their level (a logit's spread). */
const SPREAD = 0.3;
const SHARES = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.55, 0.75, 1];

const sig = (x: number) => 1 / (1 + Math.exp(-x));
const logit = (p: number) => {
  const q = Math.min(0.995, Math.max(0.005, p));
  return Math.log(q / (1 - q));
};
const line = (f: Fits, w: readonly number[], x: readonly number[]) => x.reduce((t, v, j) => t + w[j + 1]! * ((v - f.mu[j]!) / f.sigma[j]!), w[0]!);

/** A move in numbers: the person's log odds (near the best; good or better), the engine user's chances, what was played. */
interface Nums {
  a: number;
  b: number;
  e0: number;
  g: number;
  o: 0 | 1 | 2;
}
function nums(f: Fits, m: DuelMove, level: number): Nums {
  const [n, g] = m.human!;
  const x = [logit(n), logit(n + g), Math.min(m.gap ?? 0, 20) / 10, m.near >= 2 ? 1 : 0, Math.min(1, (m.near - 1) / 7), (level - 1500) / 400, Math.abs(m.bestExp - 0.5) * 2];
  const q = [1, (m.gap ?? 0) >= D.hardGap ? 1 : 0, m.near >= 2 ? 1 : 0];
  const lin = (w: readonly number[]) => w.reduce((t, v, i) => t + v * q[i]!, 0);
  const e0 = Math.min(0.98, sig(lin(D.cheat.best)));
  const e1 = Math.max(e0 + 0.02 * (1 - e0), Math.min(0.98, sig(lin(D.cheat.good))));
  return { a: line(f, f.near, x), b: line(f, f.ok, x), e0, g: (e1 - e0) / (1 - e0), o: duelOutcome(m) };
}
/** The person's chances (near the best, good, a mistake), `d` stronger or weaker than their level. */
function person(x: Nums, d = 0): [number, number, number] {
  const near = sig(x.a + d);
  const ok = Math.max(near + 0.005, sig(x.b + d));
  const c = [near, ok - near, 1 - ok].map((v) => Math.max(D.human.floor, v));
  const z = c[0]! + c[1]! + c[2]!;
  return [c[0]! / z, c[1]! / z, c[2]! / z];
}
function ratioAt(x: Nums, d = 0): number {
  const h = person(x, d);
  const q0 = Math.max(x.e0, h[0]);
  return [q0, (1 - q0) * x.g, Math.max(1e-3, (1 - q0) * (1 - x.g))][x.o]! / h[x.o];
}
/** How much stronger or weaker than their level these moves say they are: the likeliest, pulled toward 0. */
function ownLevel(v: readonly Nums[]): number {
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

const isHard = (x: Nums) => person(x)[0] <= HARD;
/** Hard positions only, against the player's own level (worked out from all their other moves). */
function hardEvidence(v: readonly Nums[]): number {
  const d = ownLevel(v.filter((x) => !isHard(x)));
  return shareEvidence(v.filter(isHard).map((x) => ratioAt(x, d)), SHARES);
}
/** Every move of those games. */
const allEvidence = (v: readonly Nums[]): number => shareEvidence(v.map((x) => ratioAt(x)), SHARES);

/** The games they can read, newest first: each one's counted and priced moves from FROM on, on the numbers the live check reads. */
function gamesRead(f: Fits, { duel }: PlayerGames): { at: number; moves: Nums[] }[] {
  return duel
    .filter((g) => !g.kept && inRange(g))
    .map((g) => {
      const read = deepest(g);
      return { at: g.at, moves: read.moves.filter((m) => m.ply >= FROM && m.human && duelSkip(m) === null).map((m) => nums(f, m, duelGameLevel(read))) };
    })
    .filter((g) => g.moves.length > 0);
}
const way = (e: number) => (e >= 1 ? "point toward an engine's help" : e <= -1 ? "point to a person" : "say nothing either way");
const reader = (f: Fits, name: string, evidence: (v: readonly Nums[]) => number, count: (v: readonly Nums[]) => number, said: (games: number, moves: number, e: number) => string): Reader => (games) => {
  const read = gamesRead(f, games).slice(0, FITTED_GAMES);
  if (read.length < FITTED_GAMES) return null;
  const v = read.flatMap((g) => g.moves);
  const n = count(v);
  if (n < D.fast.minCounted) return null;
  const e = evidence(v);
  return { name, evidence: e, games: read.length, moves: n, from: Math.min(...read.map((g) => g.at)), to: Math.max(...read.map((g) => g.at)), said: said(read.length, n, e) };
};
/** Hard positions, against their own play on the rest. */
export const hardMoves = (f: Fits): Reader =>
  reader(f, "1 v 1, hard moves", hardEvidence, (v) => v.filter(isHard).length, (games, n, e) => `Over their newest ${games} games, the ${n} moves from move ${FAIRPLAY.file.fromMove} on that few people at their rating find, measured against their own play on the rest, ${way(e)}.`);
/** Every judged move from there on. */
export const everyMove = (f: Fits): Reader =>
  reader(f, "1 v 1, newest games together", allEvidence, (v) => v.length, (games, n, e) => `Over their newest ${games} games, all ${n} judged moves from move ${FAIRPLAY.file.fromMove} on together ${way(e)}.`);
