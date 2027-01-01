/**
 * Adding up (notes/briefs/anticheat-surge.md, J2): the same honest people and the same simulated engine users, every finished reading in
 * one row, how far the readings overlap among honest people, and the simplest sums of them beside the best single one.
 *
 * Input: rows written by ../anticheat-ideas/read.ts (ROWS_OUT: numbers only). Each player's models were fitted on the other half of the
 * players; so is everything here (each reading's turn into evidence, the sum's weights, the honest answer times).
 *
 * The readings, each over a player's first N games together. Those marked 5+ read only the moves past each game's first 4 counted ones,
 * so an opening prepared with an engine can't speak for them:
 *   levels     today's rule: the strongest it ever reads, in shares of its bars
 *   refit      `refit+move late`
 *   seconds    plain recaptures' and only moves' times against a relay by hand (the decoy lane's)
 *   refit 5+   the refit's ratios with which good move was played, critical moments and the rest each at their own share
 *   hard 5+, mix 5+   the ideas lane's two readings of a small steady share (share.ts)
 *   runs 5+    one run of 2 to 8 counted moves in some games (this lane's own, for spikes)
 *   second 5+  an engine's 2nd or 3rd choice, today's ratio
 * The sums, all of the five 5+ readings:
 *   added      each reading's own evidence (a fit on that reading alone), added up
 *   averaged   the average of their odds: five stories about the same moves, each as likely beforehand (nothing fitted)
 *   two keys   (third version, below) `refit`, which reads the opening too, counted only where `refit 5+` is over what 9 in 10 honest people
 *              read: an opening alone can't put anybody over
 *   weighted   one weight a reading, never below 0, fitted on all five together on the faint kinds (`faint`), so what they share counts once
 *
 * Engine users: the second engine's moves in place of the player's own. `by hand`: the moves asked about take about 4 s (ASSUMED, spread
 * 0.3 in logs), plain ones in the same share; otherwise times are the player's own, as with a helper that plays by itself.
 *
 * FIRST RUN (Jan 1, 00:58 UTC, commit 26ee9140b, August's 340): the sum put forward then, weights fitted on every kind and every reading, failed its
 * rule written beforehand: no row's gain over the best single reading was clear of 0. It also flagged 49 of 340 honest people with 2 prepared
 * moves a game, and plain adding looked better than the fitted weights (blatant users had set them). Hence this second version:
 * WRITTEN BEFORE ITS RESULT WAS SEEN (Jan 1, 01:02 UTC):
 *  - August's players, seen by now, only choose ONE of the three sums: the highest average catch over the faint kinds at 10 games.
 *  - That one is then read FROZEN on people none of this has seen (July's held-out half, and this lane's own of October). It's worth having
 *    if, with the same number of honest people over, it finds more of the faint kinds on average than the best single reading that August
 *    chose, with the range of the gain above 0, at 10 games or at 20; if no more than twice the unprepared share of honest people with 2 or
 *    4 prepared moves are over; and if August's bar leaves at most 3 in 100 of the new honest people over.
 *  - August chose (01:03 UTC): `added`, 56% of the faint kinds at 10 games (averaged 54, weighted 51, the best single, refit 5+, 52). Its weights:
 *    august.json. 6 and 8 prepared moves were added to the table after that (the ideas lane: 2 and 4 can't fail); they have no pass mark.
 *
 * VERDICT ON `added` (01:23 UTC, July's held-out half, 267 honest people at 10 games, read frozen): FAILED. 5 points over refit 5+ (-17 to 10).
 *    (02:38 UTC, run again with every engine move filled in, engine users on 188 of them: 5 points, -15 to 10, and -2, -15 to 6, at 20 games. Still failed.)
 * WRITTEN BEFORE ITS RESULT WAS SEEN (Jan 1, about 01:25 UTC), one more try: `two keys`. In both months `refit` found at least as much as the sums but
 *    takes an opening for an engine. August sets its key and bar; the verdict is on October's players (and the edge lane's, if they can be
 *    read), frozen. It passes if it finds more of the faint kinds than refit 5+ with the range above 0 at 10 or at 20 games, and with 2 and
 *    with 4 prepared moves no more than three times as many honest people are over as with none. Nothing else is tried on these people.
 * VERDICT ON `two keys` (02:28 UTC, this lane's 70 honest people of October, read frozen; 59 with 20 games, engine users on 17 of those):
 *    FAILED. Against refit 5+ it finds -3 points (-8 to 6) at 10 games and 6 (-1 to 15) at 20. With 2 and with 4 prepared moves 8 of 70 honest
 *    people are over at 10 games and 7 of 59 at 20, against 1 with none. With a flat "which good move" table: 3 (-1 to 19) and 15 (1 to 24), and
 *    6 of 70 and 11 of 59 over, so the prepared moves fail it there too. `added` fails again on these people: -9 (-14 to 0) and 11 (-17 to 15).
 *    (Third reading, the same verdict each time. At 02:24 and 02:26 the cache lacked 39 of 1,554 sides: `data.ts open` skips players it already
 *    has, so opening a batch while it still runs drops the games later shards add for them. Open a batch once, whole.)
 *
 *   npx tsx packages/sim/scripts/anticheat-sum/sum.ts <rows file> [more files]     (N=5,10,20 DRAWS=2 OVER=0.01 FREEZE=<file> FROZEN=<file,file>)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { mixtureFit } from "@chessroyale/anticheat";
import { mean, median, quantile, sd, spearman } from "../anticheat-real/stats.ts";
import type { Plain } from "./plain.ts";

const D = FAIRPLAY.duel;
const NS = (process.env.N ?? "5,10,20").split(",").map(Number);
const DRAWS = Number(process.env.DRAWS ?? 2);
const OVER = Number(process.env.OVER ?? 0.01);
const LATE = 24;
/** Moves prepared in every game: 2 and 4 can't reach a 5+ reading at all, 6 and 8 can. */
const PREPARED = [2, 4, 6, 8];
type Seat = [0 | 1 | 2, number, number, number | null];
interface M { ply: number; t: number; x: number; a: number; b: number; e0: number; g: number; c: 0 | 1; own: Seat; eng: (Seat | null)[]; pre: Seat | null }
interface P { id: number; half: 0 | 1; set: string; level: number; seen: 0 | 1; tc: string; games: { plain: Plain[]; m: M[] }[] }
const people: P[] = process.argv.slice(2).flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as P));
/**
 * DRAWN=20 with N=50: everybody with 20 games or more, their games drawn again (one game can come up more than once) to make a career of 50.
 * A lucky or unlucky game counts as often as it's drawn, so honest people spread more than over 50 games of their own: a cautious stand-in.
 */
if (process.env.DRAWN) {
  const least = Number(process.env.DRAWN);
  const rnd = mulberry32(50);
  people.splice(0, people.length, ...people.filter((p) => p.games.length >= least).map((p) => ({ ...p, games: Array.from({ length: Math.max(...NS) }, () => p.games[Math.floor(rnd() * p.games.length)]!) })));
}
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

interface Kind { name: string; faint?: true; share?: number; game?: (k: number, r: number) => boolean; run?: [number, number]; when?: (m: M) => boolean; pick?: (m: M, r: number) => Seat }
const natural = (m: M): Seat => (m.eng.filter((x) => x && x[0] < 2) as Seat[]).sort((a, b) => a[1] - b[1])[0] ?? m.eng[0]!;
const KINDS: Kind[] = [
  { name: "every move" },
  { name: "40% of moves", faint: true, share: 0.4 },
  { name: "30% of moves", faint: true, share: 0.3 },
  { name: "20% of moves", faint: true, share: 0.2 },
  { name: "every move, 1 game in 3", game: (k) => k % 3 === 1 },
  { name: "spikes of 2 to 8, 4 games in 5", faint: true, game: (_k, r) => r < 0.8, run: [2, 8] },
  { name: "spikes of 2 to 8, half the games", faint: true, game: (_k, r) => r < 0.5, run: [2, 8] },
  { name: "hard moments", when: (m) => m.c === 1 },
  { name: "2nd or 3rd choice", pick: (m, r) => m.eng[1 + Math.floor(r * 2)] ?? m.eng[1] ?? m.eng[0]! },
  // (This lane's stand-in for the actor: never the engine's first thought for its own sake, always the one that looks most like a person's.)
  { name: "actor: the most natural of its top 3, 60% of moves", share: 0.6, pick: natural },
  // (The actor lane's hardest that still plays above its rating, with the person's own mistakes in place of Maia's.)
  { name: "actor: best moves, the person's own mistakes kept", pick: (m) => (m.own[0] === 2 ? m.own : m.eng[0]!) },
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
  const l = games.map((g) => g.filter((x) => x.i >= 4)).filter((g) => g.length >= 2).map((g) => {
    const s = [0];
    for (const x of g) s.push(s[s.length - 1]! + Math.log(refitAt(x.m, x.o, x.w, 0)));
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
interface Frozen { times: number[][][]; fits: Record<string, { single: Fit[]; joint: Fit; best: number; bars: number[]; key?: number }> }
const frozen = process.env.FROZEN ? process.env.FROZEN.split(",").map((f) => JSON.parse(readFileSync(f, "utf8")) as Frozen).reduce((a, b) => ({ times: a.times, fits: { ...a.fits, ...b.fits } })) : null;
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

const late = (c: Career) => c.games.flat().filter((x) => x.i >= 4);
const READS: { name: string; f: (p: P, c: Career) => number }[] = [
  { name: "levels", f: (_p, c) => levels(c.games) },
  { name: "refit", f: (_p, c) => { const v = c.games.flat(); return share(v.filter((x) => x.m.c).map((x) => x.refit)) + share(v.filter((x) => !x.m.c).map((x) => x.refit)); } },
  { name: "seconds", f: seconds },
  { name: "refit 5+", f: (_p, c) => { const v = late(c).map((x) => ({ c: x.m.c, r: refitAt(x.m, x.o, x.w, 0) })); return share(v.filter((x) => x.c).map((x) => x.r)) + share(v.filter((x) => !x.c).map((x) => x.r)); } },
  { name: "hard 5+", f: (_p, c) => hard(c.games.flat()) },
  { name: "mix 5+", f: (_p, c) => mix(c.games.flat()) },
  { name: "runs 5+", f: (_p, c) => runs(c.games) },
  { name: "second 5+", f: (_p, c) => share(late(c).map((x) => x.second).filter((x): x is number => x !== null)) },
];
/** The readings the sums add: the 5+ ones. */
const FIVE = [3, 4, 5, 6, 7];
/** `two keys`: `refit`'s evidence, counted only where `refit 5+` is over what 9 in 10 honest people read. */
const LATER = 3;
const KEY = 0.9;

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
const pc = (x: number) => String(Math.round(100 * x));
const SUMS = [...READS.map((r) => r.name), "added", "averaged", "weighted", "two keys"];
const games = people.reduce((t, p) => t + p.games.length, 0);
const perGame = (f: (g: P["games"][number]) => number) => (people.reduce((t, p) => t + p.games.reduce((a, g) => a + f(g), 0), 0) / games).toFixed(1);
console.log(`${people.length} honest people (${people.filter((p) => p.set === "I").length} improving), ${games} games, ${perGame((g) => g.m.length)} counted and ${perGame((g) => g.plain.length)} plain moments a game; ${NS.map((n) => `${n}+ games ${people.filter((p) => p.games.length >= n).length}`).join(", ")}${frozen ? "; read FROZEN, nothing fitted here" : ""}`);
console.log(`Columns: ${SUMS.join("; ")}`);
for (const n of NS) {
  const who = people.filter((p) => p.games.length >= n);
  const halves = ([0, 1] as const).map((h) => who.filter((p) => p.half === h).length);
  if (frozen ? who.length < 30 : Math.min(...halves) < 15) { console.log(`\n${n} GAMES: too few people (${who.length})`); continue; }
  const read = (p: P, c: Career) => READS.map((r) => r.f(p, c));
  const seed = (i: number, k: number, d: number) => (7919 * (i + 1) + 104729 * d + 1299709 * k + n) >>> 0;
  const honest = who.map((p) => read(p, play(p, n, null, false, 1)));
  const prep = PREPARED.map((q) => who.map((p) => read(p, play(p, n, null, false, 1, q))));
  const users = KINDS.flatMap((k, ki) => [false, true].filter((hand) => !(hand && k.when)).map((hand) => ({ kind: k, hand, v: who.map((p, i) => Array.from({ length: full.get(p)!.games.length >= n ? DRAWS : 0 }, (_, d) => read(p, play(full.get(p)!, n, k, hand, seed(i, 2 * ki + (hand ? 1 : 0), d))))) })));
  const faint = users.flatMap((u, i) => (u.kind.faint && !u.hand ? [i] : []));
  console.log(`\n${n} GAMES: ${who.length} honest people, engine users put on ${who.filter((p) => full.get(p)!.games.length >= n).length} of them`);
  console.log(`Ranks together among honest people: ${FIVE.concat(0, 2).flatMap((a, i, v) => v.slice(i + 1).map((b) => `${READS[a]!.name}~${READS[b]!.name} ${r2(spearman(honest.map((x) => x[a]!), honest.map((x) => x[b]!)))}`)).join(", ")}`);

  const half = (h: 0 | 1 | null) => who.flatMap((p, i) => (h === null || p.half === h ? [i] : []));
  const train = (h: 0 | 1 | null, cols: number[], from: number[]) => fitW(half(h).map((i) => cols.map((j) => honest[i]![j]!)), from.flatMap((u) => half(h).flatMap((i) => users[u]!.v[i]!.map((x) => cols.map((j) => x[j]!)))));
  const every = users.map((_, i) => i);
  const fitOn = (h: 0 | 1 | null) => ({ single: READS.map((_, j) => train(h, [j], every)), joint: train(h, FIVE, faint), key: quantile(half(h).map((i) => honest[i]![LATER]!), KEY) });
  const was = frozen?.fits[n];
  if (frozen && !was) { console.log("no frozen weights"); continue; }
  const fits = was ? [was, was] : [fitOn(1), fitOn(0)];
  if (!was) console.log(`Weights, per honest spread (each half's): ${FIVE.map((j, k) => `${READS[j]!.name} ${fits.map((f) => r2(f.joint.w[k]!)).join("/")}`).join(", ")}`);
  const scores = (f: { single: Fit[]; joint: Fit; key?: number }, x: number[]): number[] => {
    const e = x.map((v, j) => score(f.single[j]!, [v]));
    const five = FIVE.map((j) => x[j]!);
    return [...e, FIVE.reduce((t, j) => t + e[j]!, 0), logMean(five), score(f.joint, five), x[LATER]! >= (f.key ?? Infinity) ? e[1]! : e[1]! - 1000];
  };
  const H = who.map((p, i) => scores(fits[p.half]!, honest[i]!));
  const PR = prep.map((v) => who.map((p, i) => scores(fits[p.half]!, v[i]!)));
  const U = users.map((u) => who.map((p, i) => u.v[i]!.map((x) => scores(fits[p.half]!, x))));
  const all = who.map((_, i) => i);
  const k = Math.max(1, Math.round(OVER * who.length));
  /** The bar that leaves `k` of these honest people over it. */
  const barOf = (s: number, of: number[]) => of.map((i) => H[i]![s]!).sort((a, b) => b - a)[k]!;
  const found = (u: number, s: number, bar: number, of: number[]) => mean(of.filter((i) => U[u]![i]!.length).map((i) => mean(U[u]![i]!.map((x) => (x[s]! > bar ? 1 : 0)))));
  const bars = SUMS.map((_, s) => barOf(s, all));
  const row = (name: string, f: (s: number) => string) => console.log(`${name}: ${SUMS.map((_, s) => f(s)).join(";")}`);
  const over = (v: number[][], s: number, bar: number) => v.filter((x) => x[s]! > bar).length;
  console.log(`Honest over, ${k} of ${who.length} set by each column's own bar`);
  const group = (f: (p: P) => boolean) => H.filter((_, i) => f(who[i]!));
  const [I, S] = [group((p) => p.set === "I"), group((p) => p.level >= 2000)];
  row(`  improving, of ${I.length}`, (s) => String(over(I, s, bars[s]!)));
  row(`  2000 and up, of ${S.length}`, (s) => String(over(S, s, bars[s]!)));
  PREPARED.forEach((q, i) => row(`  ${q} moves prepared in every game`, (s) => String(over(PR[i]!, s, bars[s]!))));
  console.log("Found, %");
  users.forEach((u, i) => row(`  ${u.kind.name}${u.hand ? ", by hand" : ""}`, (s) => pc(found(i, s, bars[s]!, all))));
  const avg = (s: number, bar: number, of: number[]) => mean(faint.map((u) => found(u, s, bar, of)));
  row("  FAINT KINDS, average (40, 30, 20%, both spikes)", (s) => pc(avg(s, bars[s]!, all)));
  for (const [name, lo, hi] of [["under 1500", 0, 1500], ["1500 to 1999", 1500, 2000], ["2000 and up", 2000, 9999]] as const) {
    const of = all.filter((i) => who[i]!.level >= lo && who[i]!.level < hi);
    if (of.length >= 15) row(`    the same, rated ${name} (${of.length})`, (s) => pc(avg(s, bars[s]!, of)));
  }
  // (The single reading to beat: August's choice, among those an opening can't speak for; the same one when frozen.)
  const best = was ? was.best : FIVE.reduce((a, b) => (avg(b, bars[b]!, all) > avg(a, bars[a]!, all) ? b : a));
  const rnd = mulberry32(n);
  const draws = Array.from({ length: 400 }, () => all.map(() => Math.floor(rnd() * who.length)));
  for (let s = READS.length; s < SUMS.length; s++) {
    const g = draws.map((d) => avg(s, barOf(s, d), d) - avg(best, barOf(best, d), d)).sort((a, b) => a - b);
    console.log(`  ${SUMS[s]} over ${SUMS[best]}, faint kinds: ${pc(avg(s, bars[s]!, all) - avg(best, bars[best]!, all))} points (95% range ${pc(g[10]!)} to ${pc(g[389]!)})`);
  }
  if (was) {
    row(`August's own bars: honest over, of ${who.length}`, (s) => String(over(H, s, was.bars[s]!)));
    PREPARED.forEach((q, i) => row(`  ${q} moves prepared`, (s) => String(over(PR[i]!, s, was.bars[s]!))));
    row("  faint kinds found, %", (s) => pc(avg(s, was.bars[s]!, all)));
  }
  if (process.env.FREEZE) {
    const f = fitOn(null);
    const h = honest.map((x) => scores(f, x));
    keep.fits[n] = { ...f, best, bars: SUMS.map((_, s) => +h.map((x) => x[s]!).sort((a, b) => b - a)[k]!.toFixed(3)) };
  }
  row("Honest people over 20 to 1", (s) => String(over(H, s, Math.log(20))));
  console.log(`The middle honest person: ${SUMS.map((_, s) => r2(median(H.map((x) => x[s]!)))).join(";")}`);
}
if (process.env.FREEZE) writeFileSync(process.env.FREEZE, JSON.stringify(keep, (_k, v: unknown) => (typeof v === "number" ? +v.toPrecision(4) : v)));
