/**
 * Adding up (notes/briefs/anticheat-surge.md, J2): the same honest people and the same simulated engine users, every finished reading in
 * one row, how far the readings overlap among honest people, and the simplest sums of them beside the best single one.
 *
 * Input: rows written by ../anticheat-ideas/read.ts (ROWS_OUT: numbers only). Each player's models were fitted on the other half of the
 * players; so is everything here (each reading's turn into evidence, the sum's weights, the honest answer times).
 *
 * The readings, each over a player's first N games together:
 *   levels   today's rule: the strongest it ever reads, in shares of its bars
 *   later    the 1 v 1 lane's guard: today's ratios past each game's first 4 counted moves
 *   second   an engine's 2nd or 3rd choice, today's ratio
 *   refit    `refit+move late`
 *   hard, mix   the ideas lane's two readings of a small steady share (share.ts)
 *   runs     one run of 2 to 8 counted moves in some games, on `refit`'s ratios (this lane's own, for spikes)
 *   seconds  plain recaptures' and only moves' times against a relay by hand (the decoy lane's)
 * The sums:
 *   naive    every reading's own evidence added, as if they were independent
 *   largest  the strongest move reading's evidence, plus the seconds' when it's above 0
 *   weighted one weight a reading, never below 0, fitted on all of them together: readings that say the same thing share one weight
 *   weighted, guard   the same, counted only where the moves past each game's first 4 say so by themselves (20 to 1)
 *   kind unseen the same, fitted without the kind of engine user it's read on
 * Evidence is a log of how much likelier; a single reading's comes from the same kind of fit on that reading alone.
 *
 * Engine users: the second engine's moves in place of the player's own. `by hand`: the moves asked about take about 4 s (ASSUMED, spread
 * 0.3 in logs), plain ones in the same share; otherwise times are the player's own, as with a helper that plays by itself.
 *
 * WRITTEN BEFORE ANY RESULT WAS SEEN (Jan 1, 01:00 UTC):
 *  - The sum put forward is `weighted`. `naive`, `largest` and `weighted, moves only` say where its gain comes from.
 *  - It's worth having if, with 1 in 100 honest people over, it finds more than the best single reading on 20, 30 and 40% of moves and on
 *    spikes at 10 or 20 games with the range of the gain above 0 on at least half of those eight, none of the other kinds clearly worse,
 *    and no more improving or 2-prepared honest people over than that best single reading has. Fitted without the kind it's read on, it
 *    must keep at least half of the gain.
 *  - `by hand` rows rest on an assumed 4 s and stand apart: a gain seen only there is a gain of the seconds', not of adding up.
 *  - FREEZE=<file> writes the weights fitted on everybody here (numbers only); FROZEN=<file> reads other people with them, nothing
 *    fitted, which is the result that counts.
 *
 *   npx tsx packages/sim/scripts/anticheat-sum/sum.ts <rows file> [more files]     (N=5,10,20 DRAWS=2 OVER=0.01 OUT=<json>)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { mixtureFit } from "@chessroyale/anticheat";
import { mean, median, sd, spearman } from "../anticheat-real/stats.ts";
import type { Plain } from "./plain.ts";

const D = FAIRPLAY.duel;
const NS = (process.env.N ?? "5,10,20").split(",").map(Number);
const DRAWS = Number(process.env.DRAWS ?? 2);
const OVER = Number(process.env.OVER ?? 0.01);
const LATE = 24;
/** The guard: the later moves say so on their own, 20 to 1. */
const GUARD_BAR = Math.log(20);
type Seat = [0 | 1 | 2, number, number, number | null];
interface M { ply: number; t: number; x: number; a: number; b: number; e0: number; g: number; c: 0 | 1; own: Seat; eng: (Seat | null)[]; pre: Seat | null }
interface P { id: number; half: 0 | 1; set: string; level: number; seen: 0 | 1; tc: string; games: { plain: Plain[]; m: M[] }[] }
const people: P[] = process.argv.slice(2).flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as P));
/** The games an engine user can be put on: every counted move has the second engine's. (Honest people are read on all their games.) */
const full = new Map(people.map((p) => [p, { ...p, games: p.games.filter((g) => g.m.every((m) => m.eng[0])) }]));

// ---------------- A career as played ----------------

interface X { m: M; i: number; o: 0 | 1 | 2; w: number; today: number; second: number | null; refit: number; near: number }
interface Career { games: X[][]; plain: Plain[][] }
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const person = (m: M, d = 0): [number, number, number] => {
  const near = sig(m.a + d);
  const ok = Math.max(near + 0.005, sig(m.b + d));
  const c = [near, ok - near, 1 - ok].map((v) => Math.max(D.human.floor, v));
  const z = c[0]! + c[1]! + c[2]!;
  return [c[0]! / z, c[1]! / z, c[2]! / z];
};
const refitAt = (m: M, o: 0 | 1 | 2, w: number, d: number) => {
  const h = person(m, d);
  const q0 = Math.max(m.e0, h[0]);
  return ([q0, (1 - q0) * m.g, Math.max(1e-3, (1 - q0) * (1 - m.g))][o]! / h[o]) * w;
};
const at = (m: M, i: number, [o, w, today, second]: Seat): X => ({ m, i, o, w, today, second, near: person(m)[0], refit: m.ply < LATE ? today : refitAt(m, o, w, 0) });

interface Kind { name: string; share?: number; game?: (k: number, r: number) => boolean; run?: [number, number]; when?: (m: M) => boolean; pick?: (m: M, r: number) => Seat }
const natural = (m: M): Seat => (m.eng.filter((x) => x && x[0] < 2) as Seat[]).sort((a, b) => a[1] - b[1])[0] ?? m.eng[0]!;
const KINDS: Kind[] = [
  { name: "every move" },
  { name: "40% of moves", share: 0.4 },
  { name: "30% of moves", share: 0.3 },
  { name: "20% of moves", share: 0.2 },
  { name: "every move, 1 game in 3", game: (k) => k % 3 === 1 },
  { name: "spikes of 2 to 8, 4 games in 5", game: (_k, r) => r < 0.8, run: [2, 8] },
  { name: "spikes of 2 to 8, half the games", game: (_k, r) => r < 0.5, run: [2, 8] },
  { name: "hard moments", when: (m) => m.c === 1 },
  { name: "2nd or 3rd choice", pick: (m, r) => m.eng[1 + Math.floor(r * 2)] ?? m.eng[1] ?? m.eng[0]! },
  // (This lane's stand-in for the actor: never the engine's first thought for its own sake, always the one that looks most like a person's.)
  { name: "actor: the most natural of its top 3, 60% of moves", share: 0.6, pick: natural },
];
const normal = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
function play(p: P, n: number, k: Kind | null, hand: boolean, seed: number, prepared = 0): Career {
  const rnd = mulberry32(seed);
  const plain: Plain[][] = [];
  const games = p.games.slice(0, n).map((g, gi) => {
    const on = k !== null && (k.game?.(gi, rnd()) ?? true);
    let [lo, hi] = [-1, 1e9];
    if (k?.run) {
      lo = g.m.length ? g.m[Math.floor(rnd() * g.m.length)]!.ply : 0;
      hi = lo + 2 * (k.run[0] + Math.floor(rnd() * (k.run[1] - k.run[0] + 1)) - 1);
    }
    const asks = (ply: number, r: number) => on && ply >= lo && ply <= hi && r < (k!.share ?? 1);
    plain.push(g.plain.map(([w, ply, t]): Plain => {
      const [r, z] = [rnd(), normal(rnd)];
      // (Somebody who asks at hard moments only doesn't ask at a plain one.)
      return hand && !k!.when && asks(ply, r) ? [w, ply, Math.min(30, Math.round(4 * Math.exp(0.3 * z)))] : [w, ply, t];
    }));
    return g.m.map((m, i) => {
      const [r, q] = [rnd(), rnd()];
      if (i < prepared && m.pre) return at(m, i, m.pre);
      return k && asks(m.ply, r) && (k.when?.(m) ?? true) ? at(m, i, k.pick?.(m, q) ?? m.eng[0]!) : at(m, i, m.own);
    });
  });
  return { games, plain };
}

// ---------------- The readings ----------------

const two = (v: { r: number; c: 0 | 1 }[]) => mixtureFit(v.filter((x) => x.c).map((x) => x.r)).evidence + mixtureFit(v.filter((x) => !x.c).map((x) => x.r)).evidence;
function levels(games: X[][]): number {
  const g = games.map((v) => v.map((x) => ({ r: x.today, c: x.m.c })));
  let best = 0;
  for (let k = 0; k < g.length; k++) {
    if (g[k]!.length >= D.fast.minCounted) best = Math.max(best, two(g[k]!) / D.fast.one);
    if (k && g[k]!.length + g[k - 1]!.length >= D.fast.minCounted) best = Math.max(best, two([...g[k - 1]!, ...g[k]!]) / D.fast.two);
    if (g.slice(Math.max(0, k - D.windowGames + 1), k + 1).filter((v) => v.length >= D.minCounted).length < D.minGames) continue;
    for (let n = Math.min(D.minRun, k + 1); n <= Math.min(D.slow.games, k + 1); n++)
      best = Math.max(best, (two(g.slice(k + 1 - n, k + 1).flat()) - Math.max(0, n - D.windowGames) * D.slow.step) / D.levels.review);
  }
  return best;
}
/** A share of the moves at every size, averaged: below 0 speaks for the player. */
const SHARES = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.55, 0.75, 1];
const logMean = (v: number[]) => { const top = Math.max(...v); return top + Math.log(mean(v.map((x) => Math.exp(x - top)))); };
const share = (r: number[]) => logMean(SHARES.map((p) => r.reduce((t, x) => t + Math.log(1 - p + p * x), 0)));
const SPREAD = 0.3;
function shift(v: X[]): number {
  let d = 0;
  for (let it = 0; it < 8; it++) {
    let [g, h] = [-d / SPREAD ** 2, 1 / SPREAD ** 2];
    for (const x of v) {
      const c = person(x.m, d);
      g += 0.5 * ((x.o === 0 ? 1 : 0) - c[0] + (x.o <= 1 ? 1 : 0) - (c[0] + c[1]));
      h += 0.5 * (c[0] * (1 - c[0]) + (c[0] + c[1]) * c[2]);
    }
    d += g / h;
  }
  return d;
}
function hard(v: X[]): number {
  const late = v.filter((x) => x.i >= 4);
  const d = shift(late.filter((x) => x.near > 0.25));
  return share(late.filter((x) => x.near <= 0.25).map((x) => refitAt(x.m, x.o, x.w, d)));
}
const GRID = Array.from({ length: 9 }, (_, i) => (i - 4) * 0.2);
function mix(v: X[]): number {
  const late = v.filter((x) => x.i >= 4);
  const l = GRID.map((d) => {
    const base = late.reduce((t, x) => t + Math.log(person(x.m, d)[x.o]), 0) - d * d / (2 * SPREAD ** 2);
    return { base, both: base + share(late.map((x) => refitAt(x.m, x.o, x.w, d))) };
  });
  return logMean(l.map((x) => x.both)) - logMean(l.map((x) => x.base));
}
/** One run of 2 to 8 counted moves somewhere in a game, every place and length alike; in 3, 6 or 9 games of 10. */
function runs(games: X[][]): number {
  const l = games.filter((g) => g.length >= 2).map((g) => {
    const s = [0];
    for (const x of g) s.push(s[s.length - 1]! + Math.log(x.refit));
    const all: number[] = [];
    for (let n = 2; n <= Math.min(8, g.length); n++) for (let i = 0; i + n <= g.length; i++) all.push(s[i + n]! - s[i]!);
    return logMean(all);
  });
  return l.length ? logMean([0.3, 0.6, 0.9].map((q) => l.reduce((t, x) => t + Math.log(1 - q + q * Math.exp(Math.min(50, x))), 0))) : 0;
}
// Answer times: a relay by hand (middle 5 s, spread 0.5 in logs, the decoy lane's) against the other half's people at that clock.
const EDGE = [1.5, 2.5, 3.5, 4.5, 6.5, 9.5, 14.5];
const bin = (t: number) => EDGE.filter((e) => t >= e).length;
const phi = (x: number) => { const a = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.39894228 * Math.exp((-x * x) / 2) * a * (0.31938153 + a * (-0.356563782 + a * (1.781477937 + a * (-1.821255978 + a * 1.330274429)))); return x > 0 ? 1 - d : d; };
const cdf = (t: number) => phi(Math.log(t / 5) / 0.5);
const RELAY = Array.from({ length: EDGE.length + 1 }, (_, i) => Math.max(0.002, (i < EDGE.length ? cdf(EDGE[i]!) : 1) - (i ? cdf(EDGE[i - 1]!) : 0)));
const clockOf = (p: P) => (p.tc === "rapid" ? 2 : p.tc === "blitz" ? 1 : 0);
interface Frozen { times: number[][][]; fits: Record<string, { single: Fit[]; joint: Fit; moves: Fit }> }
const frozen = process.env.FROZEN ? (JSON.parse(readFileSync(process.env.FROZEN, "utf8")) as Frozen) : null;
const timesOf = (from: (p: P) => boolean) => [0, 1, 2].map((tc) => [0, 1].map((w) => {
  const n = RELAY.map(() => 0.5);
  for (const p of people) {
    if (!from(p) || clockOf(p) !== tc) continue;
    const c = p.games.flatMap((g) => g.plain.filter((x) => x[0] === w));
    for (const x of c) n[bin(x[2])]! += Math.min(1, 20 / c.length);
  }
  const t = n.reduce((a, b) => a + b, 0);
  return n.map((x, i) => Math.max(-3, Math.min(3, Math.log(RELAY[i]! / (x / t)))));
}));
const honestTimes = ([0, 1] as const).map((half) => frozen?.times ?? timesOf((p) => p.half !== half));
const keep: Frozen = { times: timesOf(() => true), fits: {} };
const seconds = (p: P, c: Career) => c.plain.flat().reduce((t, [w, , s]) => t + honestTimes[p.half]![clockOf(p)]![w]![bin(s)]!, 0);

const READS: { name: string; f: (p: P, c: Career) => number }[] = [
  { name: "levels", f: (_p, c) => levels(c.games) },
  { name: "later", f: (_p, c) => share(c.games.flat().filter((x) => x.i >= 4).map((x) => x.today)) },
  { name: "second", f: (_p, c) => share(c.games.flat().map((x) => x.second).filter((x): x is number => x !== null)) },
  { name: "refit", f: (_p, c) => { const v = c.games.flat(); return share(v.filter((x) => x.m.c).map((x) => x.refit)) + share(v.filter((x) => !x.m.c).map((x) => x.refit)); } },
  { name: "hard", f: (_p, c) => hard(c.games.flat()) },
  { name: "mix", f: (_p, c) => mix(c.games.flat()) },
  { name: "runs", f: (_p, c) => runs(c.games) },
  { name: "seconds", f: seconds },
];
const MOVES = READS.length - 1;

// ---------------- Fits ----------------

/** Weights never below 0 (a coordinate at a time), the classes weighing the same: log of how much likelier an engine user is. */
interface Fit { w: number[]; c: number; mu: number[]; s: number[] }
function fitW(X0: number[][], X1: number[][], ridge = 0.02): Fit {
  const k = X0[0]!.length;
  const mu = Array.from({ length: k }, (_, j) => mean(X0.map((x) => x[j]!)));
  const s = Array.from({ length: k }, (_, j) => sd(X0.map((x) => x[j]!)) || 1);
  // (Past 8 honest spreads a value says no more than 8: a blatant user shouldn't set the weights for the faint ones.)
  const z = (X: number[][]) => X.map((x) => x.map((v, j) => Math.max(-8, Math.min(8, (v - mu[j]!) / s[j]!))));
  const [A, B] = [z(X0), z(X1)];
  const w = Array(k).fill(0) as number[];
  let c = 0;
  const all = [...A.map((x) => ({ x, y: 0, u: 0.5 / A.length })), ...B.map((x) => ({ x, y: 1, u: 0.5 / B.length }))];
  const line = all.map(() => 0);
  for (let it = 0; it < 60; it++)
    for (let j = -1; j < k; j++) {
      let g = j < 0 ? 0 : -ridge * w[j]!;
      let h = j < 0 ? 1e-9 : ridge;
      all.forEach((r, i) => { const q = sig(line[i]!); const v = j < 0 ? 1 : r.x[j]!; g += r.u * (r.y - q) * v; h += r.u * q * (1 - q) * v * v; });
      const old = j < 0 ? c : w[j]!;
      const next = j < 0 ? old + g / h : Math.max(0, old + g / h);
      const d = Math.max(-1, Math.min(1, next - old));
      if (j < 0) c += d; else w[j]! += d;
      all.forEach((r, i) => (line[i]! += d * (j < 0 ? 1 : r.x[j]!)));
    }
  return { w, c, mu, s };
}
const score = (f: Fit, x: number[]) => f.c + x.reduce((t, v, j) => t + f.w[j]! * Math.max(-8, Math.min(20, (v - f.mu[j]!) / f.s[j]!)), 0);

// ---------------- The table ----------------

const r2 = (x: number) => x.toFixed(2);
const pct = (x: number) => `${Math.round(100 * x)}%`;
const out: Record<string, unknown>[] = [];
console.log(`${people.length} honest people (${people.filter((p) => p.set === "I").length} improving), ${people.reduce((t, p) => t + p.games.length, 0)} games, ${(people.reduce((t, p) => t + p.games.reduce((a, g) => a + g.m.length, 0), 0) / people.reduce((t, p) => t + p.games.length, 0)).toFixed(1)} counted moves and ${(people.reduce((t, p) => t + p.games.reduce((a, g) => a + g.plain.length, 0), 0) / people.reduce((t, p) => t + p.games.length, 0)).toFixed(1)} plain moments a game; ${NS.map((n) => `${n}+ games: ${people.filter((p) => p.games.length >= n).length}`).join(", ")}`);
for (const n of NS) {
  const who = people.filter((p) => p.games.length >= n);
  const idx = new Map(who.map((p, i) => [p, i]));
  if (Math.min(...[0, 1].map((h) => who.filter((p) => p.half === h).length)) < 15) { console.log(`\n${n} games: too few people (${who.length})`); continue; }
  // (Last, beside the readings: the guard's own evidence, today's ratios past each game's first 4 counted moves.)
  const read = (p: P, c: Career) => [...READS.map((r) => r.f(p, c)), mixtureFit(c.games.flat().filter((x) => x.i >= 4).map((x) => x.today)).evidence];
  const seed = (p: P, k: number, d: number) => (7919 * (idx.get(p)! + 1) + 104729 * d + 1299709 * k + n) >>> 0;
  const honest = who.map((p) => read(p, play(p, n, null, false, 1)));
  const prep = [2, 4].map((q) => who.map((p) => read(p, play(p, n, null, false, 1, q))));
  const users = KINDS.flatMap((k, ki) => [false, true].filter((hand) => !(hand && k.when)).map((hand) => ({ kind: k.name, hand, v: who.map((p) => Array.from({ length: full.get(p)!.games.length >= n ? DRAWS : 0 }, (_, d) => read(p, play(full.get(p)!, n, k, hand, seed(p, 2 * ki + (hand ? 1 : 0), d))))) })));
  const half = (h: 0 | 1 | null) => who.flatMap((p, i) => (h === null || p.half === h ? [i] : []));

  // How far the readings move together among honest people (ranks, so no outlier sets it).
  console.log(`\n## ${n} games, ${who.length} honest people, engine users put on ${who.filter((p) => full.get(p)!.games.length >= n).length} of them\n\nTogether among honest people (rank correlation)\n| | ${READS.map((r) => r.name).join(" | ")} |\n|${" --- |".repeat(READS.length + 1)}`);
  READS.forEach((a, i) => console.log(`| ${a.name} | ${READS.map((_, j) => (j < i ? "" : j === i ? "1" : r2(spearman(honest.map((x) => x[i]!), honest.map((x) => x[j]!))))).join(" | ")} |`));

  // Everything fitted on one half, read on the other.
  const train = (h: 0 | 1 | null, cols: number[], skip?: string) => fitW(half(h).map((i) => cols.map((j) => honest[i]![j]!)), users.filter((u) => u.kind !== skip).flatMap((u) => half(h).flatMap((i) => u.v[i]!.map((x) => cols.map((j) => x[j]!)))));
  const every = READS.map((_, j) => j);
  const was = frozen?.fits[n];
  if (frozen && !was) { console.log(`${n} games: no frozen weights`); continue; }
  const single = ([0, 1] as const).map((h) => was?.single ?? every.map((j) => train((1 - h) as 0 | 1, [j])));
  const joint = ([0, 1] as const).map((h) => was?.joint ?? train((1 - h) as 0 | 1, every));
  const movesOnly = ([0, 1] as const).map((h) => was?.moves ?? train((1 - h) as 0 | 1, every.slice(0, MOVES)));
  if (process.env.FREEZE) keep.fits[n] = { single: every.map((j) => train(null, [j])), joint: train(null, every), moves: train(null, every.slice(0, MOVES)) };
  const without = new Map(KINDS.map((k) => [k.name, ([0, 1] as const).map((h) => train((1 - h) as 0 | 1, every, k.name))]));
  console.log(`\nWeights of the weighted sum, per honest spread (each half's): ${READS.map((r, j) => `${r.name} ${joint.map((f) => r2(f.w[j]!)).join("/")}`).join(", ")}`);
  const ev = (p: P, x: number[]) => x.slice(0, READS.length).map((v, j) => score(single[p.half]![j]!, [v]));
  const SUMS: { name: string; f: (p: P, x: number[], kind?: string) => number }[] = [
    ...READS.map((r, j) => ({ name: r.name, f: (p: P, x: number[]) => ev(p, x)[j]! })),
    { name: "naive", f: (p, x) => ev(p, x).reduce((a, b) => a + b, 0) },
    { name: "largest", f: (p, x) => { const e = ev(p, x); return Math.max(...e.slice(0, MOVES)) + Math.max(0, e[MOVES]!); } },
    { name: "weighted, moves only", f: (p, x) => score(movesOnly[p.half]!, x.slice(0, MOVES)) },
    { name: "weighted", f: (p, x) => score(joint[p.half]!, x.slice(0, READS.length)) },
    { name: "weighted, guard", f: (p, x) => (x[READS.length]! >= GUARD_BAR ? 0 : -1000) + score(joint[p.half]!, x.slice(0, READS.length)) },
  ];
  const H = SUMS.map((s) => who.map((p, i) => s.f(p, honest[i]!)));
  const PR = SUMS.map((s) => prep.map((v) => who.map((p, i) => s.f(p, v[i]!))));
  const U = SUMS.map((s) => users.map((u) => who.map((p, i) => u.v[i]!.map((x) => s.f(p, x)))));
  const Uw = users.map((u) => who.map((p, i) => u.v[i]!.map((x) => score(without.get(u.kind)![p.half]!, x.slice(0, READS.length)))));
  const Hw = users.map((u) => who.map((p, i) => score(without.get(u.kind)![p.half]!, honest[i]!.slice(0, READS.length))));
  /** The bar that leaves `k` of these honest people over it. */
  const k = Math.max(1, Math.round(OVER * who.length));
  const barOf = (v: number[]) => [...v].sort((a, b) => b - a)[k]!;
  const found = (v: number[][], bar: number, of: number[]) => mean(of.filter((i) => v[i]!.length).map((i) => mean(v[i]!.map((x) => (x > bar ? 1 : 0)))));
  const everybody = who.map((_, i) => i);
  // (The same people drawn again 300 times, the bars set anew each time: the range of a gain.)
  const rnd = mulberry32(n);
  const draws = Array.from({ length: 300 }, () => everybody.map(() => Math.floor(rnd() * who.length)));
  const bars = H.map(barOf);
  const w = SUMS.findIndex((s) => s.name === "weighted");
  console.log(`\nFound when ${k} of the ${who.length} honest people are over (${pct(k / who.length)}), each reading's bar its own\n| Who | ${SUMS.map((s) => s.name).join(" | ")} | weighted, kind unseen | weighted − best single (95% range) |\n|${" --- |".repeat(SUMS.length + 3)}`);
  const over = (name: string, v: (s: number) => number[]) => console.log(`| ${name} | ${SUMS.map((_, s) => `${v(s).filter((x) => x > bars[s]!).length} of ${v(s).length}`).join(" | ")} | | |`);
  for (const set of ["I"]) if (who.some((p) => p.set === set)) over("improving (honest)", (s) => H[s]!.filter((_, i) => who[i]!.set === set));
  over("rated 2000 and up (honest)", (s) => H[s]!.filter((_, i) => who[i]!.level >= 2000));
  [2, 4].forEach((q, i) => over(`${q} moves prepared in every game (honest)`, (s) => PR[s]![i]!));
  users.forEach((u, ui) => {
    const c = SUMS.map((_, s) => found(U[s]![ui]!, bars[s]!, everybody));
    const best = c.slice(0, READS.length).reduce((b, x, i) => (x > c[b]! ? i : b), 0);
    const gains = draws.map((d) => { const g = (s: number) => found(U[s]![ui]!, barOf(d.map((i) => H[s]![i]!)), d); return g(w) - g(best); }).sort((a, b) => a - b);
    console.log(`| ${u.kind}${u.hand ? ", by hand" : ""} | ${c.map(pct).join(" | ")} | ${pct(found(Uw[ui]!, barOf(Hw[ui]!), everybody))} | ${Math.round(100 * (c[w]! - c[best]!))} over ${SUMS[best]!.name} (${Math.round(100 * gains[7]!)} to ${Math.round(100 * gains[292]!)}) |`);
    out.push({ games: n, people: who.length, over: k, kind: u.kind, hand: u.hand, found: Object.fromEntries(SUMS.map((s, i) => [s.name, +c[i]!.toFixed(3)])) });
  });
  // Does the sum's number mean what it says? Honest people over e^x against one in so many.
  console.log(`\nHonest people the weighted sum puts over 3 (20 to 1): ${H[w]!.filter((x) => x > 3).length} of ${who.length}; naive: ${H[READS.length]!.filter((x) => x > 3).length}; the honest middle ${r2(median(H[w]!))} and ${r2(median(H[READS.length]!))}`);
}
if (process.env.FREEZE) writeFileSync(process.env.FREEZE, JSON.stringify(keep));
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(out));
