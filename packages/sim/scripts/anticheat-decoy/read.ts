/**
 * The decoy move, step 3: how long people take when the opponent has just blundered in the plainest way, against their own usual time,
 * and how many honest people would look slow after 1, 3, 5 and 10 such moments. Reads moments.ts's rows. Prints totals only.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-decoy/read.ts
 */
import { readFileSync, readdirSync } from "node:fs";
import { splitOf } from "../anticheat-real/common.ts";
import { mean, median, quantile, spearman } from "../anticheat-real/stats.ts";
import { BANDS, DIR, SPEEDS } from "./find.ts";
import type { Kind, PlayerRows, Row } from "./moments.ts";

const DRAWS = Number(process.env.DRAWS ?? 200);
/** Faster than anybody reacts: a premove (Lichess counts one as 0 or 0.1 s). */
const ROUND = !!process.env.ROUND;
// (ROUND=1: as the open database's clocks would show it, in whole seconds; a premove can't be told from a quick answer then.)
const PREMOVE = ROUND ? -1 : 0.15;
let seed = 7;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;
const pc = (x: number, d = 0) => (Number.isFinite(x) ? (100 * x).toFixed(d) + "%" : "-");
const s1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "-");

/** How much of the clock is left: 0 over half, 1 a fifth to a half, 2 less. */
const left = (r: Row) => (r[4] > r[5] * 0.5 ? 0 : r[4] > r[5] * 0.2 ? 1 : 2);
/** An ordinary move: past the opening, a real choice, seen before it was answered, nothing special about it. */
const ordinary = (r: Row) => r[2] === "" && r[1] >= 12 && r[8] >= 10 && !r[11] && r[3] >= PREMOVE;
/** A moment a decoy would copy: the opponent's last move made it, and taking (or mating) is right by the engine. `swing`: it also changes the game. */
const clear = (r: Row) => (r[2] === "queen" || r[2] === "rook" || r[2] === "mate") && r[10] === 1 && r[13] - r[14] <= 0.03;
const swing = (r: Row) => r[14] - r[16] >= 0.2;

export interface Moment { p: number; t: number; usual: number; row: Row; kind: Kind; next: number | null }
export interface Person { key: string; set: string; half: 0 | 1; band: number; sp: number; usual: number[][]; m: Moment[]; big: Moment[]; bait: Moment[]; rec: Moment[]; only: Moment[]; perGame: Moment[][]; seen: number | null; rating: number; missed: number; pre: number; all: number; games: number }

const calm = (m: Moment) => left(m.row) < 2 && m.row[4] >= 15;
function people(): Person[] {
  const out: Person[] = [];
  for (const f of readdirSync(DIR).filter((x) => /^rows-\d+\.jsonl$/.test(x)))
    for (const l of readFileSync(DIR + f, "utf8").split("\n").filter(Boolean)) {
      const k = JSON.parse(l) as PlayerRows;
      // (Their most played clock only, so "usual" means one thing.)
      const tcs = new Map<string, number>();
      for (const r of k.rows) tcs.set(r[5] + "+" + r[6], (tcs.get(r[5] + "+" + r[6]) ?? 0) + 1);
      const tc = [...tcs].sort((a, b) => b[1] - a[1])[0]?.[0];
      const rows = k.rows.filter((r) => r[5] + "+" + r[6] === tc);
      if (ROUND) for (const r of rows) r[3] = Math.max(0, Math.floor(r[4]) - Math.floor(r[4] - r[3] + r[6]) + r[6]);
      const usual: number[][] = [0, 1, 2].map((c) => rows.filter((r) => ordinary(r) && left(r) === c).map((r) => r[3]).sort((a, b) => a - b));
      // Their place among their own ordinary moves with as much clock left: 0 quicker than all of them, 1 slower than all.
      const place = (r: Row): number | null => {
        const u = usual[left(r)]!;
        if (u.length < 30) return null;
        let lo = 0;
        while (lo < u.length && u[lo]! < r[3]) lo++;
        return lo / u.length;
      };
      const after = new Map(rows.map((r) => [r[0] * 1000 + r[1], r]));
      const of = (r: Row): Moment | null => {
        const p = place(r);
        const n = after.get(r[0] * 1000 + r[1] + 2);
        return p === null ? null : { p, t: r[3], usual: median(usual[left(r)]!), row: r, kind: r[2], next: n && n[3] >= PREMOVE ? place(n) : null };
      };
      const cl = rows.filter((r) => clear(r));
      const seen = cl.filter((r) => r[9] && r[3] >= PREMOVE);
      out.push({
        key: k.key, set: k.set, half: splitOf(k.key), band: k.band, sp: SPEEDS.indexOf(k.sp), usual,
        m: seen.map(of).filter((x) => x !== null),
        big: seen.filter((r) => r[2] === "mate" || (r[2] === "queen" && r[12] >= 8)).map(of).filter((x) => x !== null),
        bait: rows.filter((r) => (r[2] === "queen" || r[2] === "rook") && r[10] === 1 && r[13] - r[14] > 0.1 && r[3] >= PREMOVE).map(of).filter((x) => x !== null),
        rec: rows.filter((r) => r[2] === "recapture" && r[9] && r[3] >= PREMOVE && r[1] >= 12).map(of).filter((x) => x !== null),
        only: rows.filter((r) => r[8] === 1 && r[3] >= PREMOVE && r[1] >= 12).map(of).filter((x) => x !== null),
        perGame: [], seen: k.seen, rating: mean(k.ratings),
        missed: cl.filter((r) => !r[9]).length, pre: cl.filter((r) => r[9] && r[3] < PREMOVE).length, all: cl.length, games: k.ratings.length,
      });
    }
  // Each game's plain moments together: a blunder taken, a recapture, an only move.
  for (const p of out) {
    const by = new Map<number, Moment[]>();
    for (const m of [...p.m, ...p.rec, ...p.only]) if (calm(m)) (by.get(m.row[0]) ?? by.set(m.row[0], []).get(m.row[0])!).push(m);
    p.perGame = Array.from({ length: p.games }, (_, i) => by.get(i) ?? []);
  }
  return out;
}

const P = people();
const H = P.filter((p) => p.set === "random");
/** GONE=1: only marked accounts not seen since two months past the month's end, the likeliest to have been caught for this month's play. */
const GONE = Date.parse("2026-11-01T00:00:00Z");
const M = P.filter((p) => p.set === "marked" && (!process.env.GONE || (p.seen ?? Infinity) < GONE));
const line = (who: string, m: Moment[]) => {
  if (m.length < 20) return console.log(`| ${who} | ${m.length} | too few |`);
  const t = m.map((x) => x.t);
  console.log(`| ${who} | ${m.length} | ${s1(median(m.map((x) => x.usual)))} | ${s1(median(t))} | ${s1(quantile(t, 0.9))} | ${s1(quantile(t, 0.99))} | ${pc(mean(m.map((x) => (x.p > 0.5 ? 1 : 0))))} | ${pc(mean(m.map((x) => (x.p > 0.8 ? 1 : 0))))} |`);
};
console.log(`${H.length} random players (${H.reduce((a, p) => a + p.all, 0)} clear moments), ${M.length} marked (${M.reduce((a, p) => a + p.all, 0)})`);
for (const [n, g] of [["random", H], ["marked", M]] as const) console.log(`${n}: took it ${pc(1 - g.reduce((a, p) => a + p.missed, 0) / g.reduce((a, p) => a + p.all, 0))}, as a premove ${pc(g.reduce((a, p) => a + p.pre, 0) / g.reduce((a, p) => a + p.all, 0), 1)}`);
console.log("\n| Who | moments | own usual (s) | answer, middle | slowest 10% from | slowest 1% from | slower than own usual | slower than 80% of own |\n|---|---|---|---|---|---|---|---|");
const HM = H.flatMap((p) => p.m.map((m) => ({ ...m, band: p.band, sp: p.sp })));
line("All random", HM);
SPEEDS.forEach((s, i) => line(s, HM.filter((m) => m.sp === i)));
BANDS.forEach((b, i) => line(`rated ${b}+`, HM.filter((m) => m.band === i)));
for (const k of ["queen", "rook", "mate"]) line(k, HM.filter((m) => m.kind === k));
line("queen entirely for free", HM.filter((m) => m.kind === "queen" && m.row[12] >= 8));
line("it changes the game (20 points or more)", HM.filter((m) => swing(m.row)));
["over half the clock", "a fifth to a half", "under a fifth"].forEach((n, i) => line(n, HM.filter((m) => left(m.row) === i)));
for (const [n, a, b] of [["7 pieces or fewer", 0, 7], ["8 to 15", 8, 15], ["16 to 23", 16, 23], ["24 to 32", 24, 32]] as const) line(n, HM.filter((m) => m.row[7] >= a && m.row[7] <= b));
line("plain recaptures", H.flatMap((p) => p.rec));
line("an only legal move", H.flatMap((p) => p.only));
line("a queen or rook that only looks free (taking it is a mistake)", H.flatMap((p) => p.bait));
line("Marked: blunders", M.flatMap((p) => p.m));
line("Marked: plain recaptures", M.flatMap((p) => p.rec));
SPEEDS.forEach((s, i) => line(`Marked, ${s}`, M.filter((p) => p.sp === i).flatMap((p) => p.m)));

const own1 = (g: Person[]) => g.filter((p) => p.m.length >= 5).map((p) => mean(p.m.map((x) => (x.p > 0.5 ? 1 : 0))));
console.log(`\nEach person's own share of blunders answered slower than their usual (5 or more moments): middle half ${pc(quantile(own1(H), 0.25))} to ${pc(quantile(own1(H), 0.75))}, 95th percentile ${pc(quantile(own1(H), 0.95))} of ${own1(H).length} random; middle ${pc(median(own1(M)))} of ${own1(M).length} marked, ${pc(median(own1(H)))} random`);
const nx = (g: Person[]) => g.flatMap((p) => p.m.flatMap((m) => (m.next === null ? [] : [m.next])));
console.log(`\nThe own move after the answer, slower than own usual: random ${pc(mean(nx(H).map((x) => (x > 0.5 ? 1 : 0))))} of ${nx(H).length}, marked ${pc(mean(nx(M).map((x) => (x > 0.5 ? 1 : 0))))} of ${nx(M).length}`);
// Nobody can pass a move along by hand in a second or two: how many honest people never answer that fast?
console.log("\nHonest people with no answer quicker than this in so many moments, over a fifth of the clock left (marked accounts after the slash)\n| Clock | moments | 1.5 s | 2 s | 3 s | 4 s |\n|---|---|---|---|---|---|");
for (const [i, sp] of SPEEDS.entries()) for (const k of [1, 3, 5, 10]) {
  const f = (g: Person[], s: number) => {
    const r = g.filter((p) => p.sp === i).map((p) => p.m.filter((m) => left(m.row) < 2)).filter((m) => m.length >= Math.max(3, k));
    // (Exactly: the chance that k of their moments drawn without putting back are all at or over s.)
    return { n: r.length, v: mean(r.map((m) => { const a = m.filter((x) => x.t >= s).length; let c = 1; for (let j = 0; j < k; j++) c *= Math.max(0, a - j) / (m.length - j); return c; })) };
  };
  console.log(`| ${sp} (${f(H, 1).n} / ${f(M, 1).n}) | ${k} | ${[1.5, 2, 3, 4].map((s) => `${pc(f(H, s).v, 1)} / ${pc(f(M, s).v)}`).join(" | ")} |`);
}

/**
 * The evidence of one answer: its place p among the player's own ordinary moves. People answer quickly (p low); somebody who passes every
 * move through an engine is as slow here as anywhere (p evenly spread). Honest density from the other half's players, ten steps.
 */
const BINS = 10;
const bin = (p: number) => Math.min(BINS - 1, Math.floor(p * BINS));
function odds(g: Person[], what: What): number[] {
  const n = Array(BINS).fill(1) as number[];
  for (const p of g) for (const m of p[what]) n[bin(m.p)]! += Math.min(1, 20 / p[what].length);
  const t = n.reduce((a, b) => a + b, 0);
  return n.map((x) => Math.log(1 / BINS / (x / t)));
}
/** Times an engine user would show at these moments: (own) as slow as their ordinary moves; (fixed) the same few seconds for everything. */
type Act = (p: Person, m: Moment) => number;
const own: Act = () => rnd();
const normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
function table(what: "m" | "big" | "rec", ks: number[], name: string, pool: Person[]): void {
  console.log(`\n${name}: evidence per step of p (fast to slow), ${odds(pool, what).map((x) => x.toFixed(1)).join(" ")}`);
  console.log("| Moments | honest over the bar, per 1,000 (bar: 10 / 1 per 1,000 on the other half) | as slow as their own ordinary moves | half the moments asked | marked accounts |\n|---|---|---|---|---|");
  for (const k of ks) {
    const res = { h: [[], []] as number[][], e: [[], []] as number[][], e2: [[], []] as number[][], mk: [[], []] as number[][] };
    for (const half of [0, 1] as const) {
      const w = odds(pool.filter((p) => p.half !== half), what);
      const score = (p: Person, act?: Act, share = 1) => {
        let s = 0;
        const d = [...p[what]];
        for (let i = 0; i < k; i++) {
          const m = d.splice(Math.floor(rnd() * d.length), 1)[0]!;
          s += w[bin(act && rnd() < share ? act(p, m) : m.p)]!;
        }
        return s;
      };
      const enough = (p: Person) => p[what].length >= Math.max(5, k);
      const other = pool.filter((p) => p.half !== half && enough(p));
      const here = pool.filter((p) => p.half === half && enough(p));
      if (other.length < 20 || here.length < 20) return console.log("too few players");
      const o = other.flatMap((p) => Array.from({ length: DRAWS }, () => score(p)));
      [0.99, 0.999].forEach((q, i) => {
        const bar = quantile(o, q);
        const over = (p: Person, act?: Act, share?: number) => mean(Array.from({ length: DRAWS }, () => (score(p, act, share) > bar ? 1 : 0)));
        for (const p of here) res.h[i]!.push(over(p)), res.e[i]!.push(over(p, own)), res.e2[i]!.push(over(p, own, 0.5));
        for (const p of M) if (p.half === half && enough(p)) res.mk[i]!.push(over(p));
      });
    }
    const f = (x: number[][]) => x.map((y) => pc(mean(y))).join(" / ");
    console.log(`| ${k} (${res.h[0]!.length} players) | ${res.h.map((y) => (1000 * mean(y)).toFixed(1)).join(" / ")} | ${f(res.e)} | ${f(res.e2)} | ${f(res.mk)} (${res.mk[0]!.length}) |`);
  }
}
table("m", [1, 3, 5, 10], "Real blunders", H);
table("big", [1, 3, 5, 10], "Only a queen for free or a mate in one", H);
table("rec", [5, 10, 20, 40], "Plain recaptures", H);
SPEEDS.forEach((s, i) => table("m", [3, 5, 10], `Real blunders, ${s}`, H.filter((p) => p.sp === i)));

/**
 * The same in plain seconds, for somebody who passes moves along by hand: see the move, play it on another board, wait, come back, play.
 * ASSUMED, not measured: that takes them a middle time of 3, 4, 6 or 8 s (spread 0.3 in logs), whatever the position. The evidence of an
 * answer: how likely its time is under a broad relay (middle 5 s, spread 0.5) against honest answers at that speed and clock (the other
 * half's players). Only with 15 s and a fifth of the clock left.
 */
const EDGE = [0.6, 0.9, 1.3, 1.8, 2.4, 3.2, 4.2, 5.6, 7.5, 10, 15, 25];
const tb = (t: number) => EDGE.filter((e) => t >= e).length;
const phi = (x: number) => { const a = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.39894228 * Math.exp((-x * x) / 2) * a * (0.31938153 + a * (-0.356563782 + a * (1.781477937 + a * (-1.821255978 + a * 1.330274429)))); return x > 0 ? 1 - d : d; };
const RELAY = Array.from({ length: EDGE.length + 1 }, (_, i) => Math.max(0.002, (i < EDGE.length ? phi(Math.log(EDGE[i]! / 5) / 0.5) : 1) - (i ? phi(Math.log(EDGE[i - 1]! / 5) / 0.5) : 0)));
type What = "m" | "big" | "rec" | "only";
function weights(g: Person[], what: What): number[][] {
  return [0, 1, 2].map((sp) => {
    const n = EDGE.map(() => 0.5).concat(0.5);
    for (const p of g) if (p.sp === sp) { const c = p[what].filter(calm); for (const m of c) n[tb(m.t)]! += Math.min(1, 20 / c.length); }
    const t = n.reduce((a, b) => a + b, 0);
    return n.map((x, i) => Math.max(-3, Math.min(3, Math.log(RELAY[i]! / (x / t)))));
  });
}
function seconds(what: What, ks: number[], name: string, sps: number[]): void {
  const pool = H.filter((p) => sps.includes(p.sp));
  console.log(`\n${name}, in seconds\n| Moments (honest / marked people) | honest over the bar, per 1,000 (bar: 10 / 1 per 1,000 on the other half) | by hand, 3 s | 4 s | 6 s | 8 s | 4 s, only half of them asked | marked accounts |\n|---|---|---|---|---|---|---|---|`);
  for (const k of ks) {
    const acts: [number, number][] = [[3, 1], [4, 1], [6, 1], [8, 1], [4, 0.5]];
    const res = [0, 1].map(() => ({ h: [] as number[], a: acts.map(() => [] as number[]), mk: [] as number[] }));
    for (const half of [0, 1] as const) {
      const w = weights(pool.filter((p) => p.half !== half), what);
      const get = (g: Person[]) => g.map((p) => ({ p, c: p[what].filter(calm) })).filter((x) => x.c.length >= Math.max(5, k));
      const sc = ({ p, c }: { p: Person; c: Moment[] }, a?: [number, number]) => { let s = 0; const d = [...c]; for (let i = 0; i < k; i++) { const m = d.splice(Math.floor(rnd() * d.length), 1)[0]!; s += w[p.sp]![tb(a && rnd() < a[1] ? a[0] * Math.exp(0.3 * normal()) : m.t)]!; } return s; };
      const other = get(pool.filter((p) => p.half !== half));
      const here = get(pool.filter((p) => p.half === half));
      if (other.length < 20 || here.length < 20) return console.log("too few players");
      const o = other.flatMap((x) => Array.from({ length: DRAWS }, () => sc(x)));
      [0.99, 0.999].forEach((q, i) => {
        const bar = quantile(o, q);
        const over = (x: { p: Person; c: Moment[] }, a?: [number, number]) => mean(Array.from({ length: DRAWS }, () => (sc(x, a) > bar ? 1 : 0)));
        for (const x of here) { res[i]!.h.push(over(x)); acts.forEach((a, j) => res[i]!.a[j]!.push(over(x, a))); }
        for (const x of get(M.filter((p) => p.half === half && sps.includes(p.sp)))) res[i]!.mk.push(over(x));
      });
    }
    console.log(`| ${k} (${res[0]!.h.length} / ${res[0]!.mk.length}) | ${res.map((r) => (1000 * mean(r.h)).toFixed(1)).join(" / ")} | ${acts.map((_, j) => res.map((r) => pc(mean(r.a[j]!))).join(" / ")).join(" | ")} | ${res.map((r) => pc(mean(r.mk))).join(" / ")} |`);
  }
}

const per = (g: Person[], w: What) => g.reduce((a, p) => a + p[w].filter(calm).length, 0) / g.reduce((a, p) => a + p.games, 0);
console.log(`\nA game gives (random players, time left to think): ${per(H, "m").toFixed(2)} blunders taken, ${per(H, "rec").toFixed(2)} recaptures, ${per(H, "only").toFixed(2)} only moves`);
/**
 * By games, not moments: everything plain a game gives, read in seconds, against the player's own usual, or both. `extra`: a practice bot
 * that also hangs a queen or allows mate once a game (one more answer drawn from the player's own). Somebody who passes moves along by
 * hand does it for `share` of these moments. The same assumed times as above.
 */
function byGames(name: string, read: "seconds" | "place" | "both", extra: number, kinds: What[], only?: number, rich = false, big = extra ? 5 : 0): void {
  const ok = (p: Person) => p.games >= 20 && p.big.filter(calm).length >= big && (only === undefined || p.sp === only);
  const pool = H.filter(ok);
  const acts: [number, number][] = [[3, 1], [4, 1], [6, 1], [4, 0.5], [4, 0.25]];
  console.log(`\n${name}\n| Games (honest / marked people) | honest over the bar, per 1,000 (bar: 10 / 1 per 1,000 on the other half) | by hand, 3 s | 4 s | 6 s | 4 s, half of them asked | 4 s, a quarter asked | marked accounts |\n|---|---|---|---|---|---|---|---|`);
  const W = [0, 1].map((half) => {
    const g = H.filter((p) => p.half !== half);
    return Object.fromEntries(kinds.map((k) => [k, { s: weights(g, k), p: odds(g, k) }])) as Record<What, { s: number[][]; p: number[] }>;
  });
  const what = (m: Moment): What => (m.row[8] === 1 && m.kind === "" ? "only" : m.kind === "recapture" ? "rec" : "m");
  for (const k of big ? [3, 5] : [3, 5, 10, 20, 30]) {
    const res = [0, 1].map(() => ({ h: [] as number[], a: acts.map(() => [] as number[]), mk: [] as number[] }));
    for (const half of [0, 1] as const) {
      const w = W[half]!;
      const one = (p: Person, m: Moment, a?: [number, number]) => {
        const k2 = what(m);
        if (!w[k2]) return 0;
        const ask = a && rnd() < a[1];
        const by = a ? a[0] * Math.exp(0.3 * normal()) : 0;
        const t = ask ? (ROUND ? Math.floor(by + rnd()) : by) : m.t;
        return (read !== "place" ? w[k2].s[p.sp]![tb(t)]! : 0) + (read !== "seconds" ? w[k2].p[bin(ask ? rnd() : m.p)]! : 0);
      };
      // (`rich`: only the quarter of their games with the most plain moments: an opponent who trades a lot.)
      const gamesOf = new Map(pool.concat(M.filter(ok)).map((p) => [p, rich ? [...p.perGame].sort((a, b) => b.length - a.length).slice(0, Math.ceil(p.games / 4)) : p.perGame]));
      const bigs = new Map(pool.concat(M.filter(ok)).map((p) => [p, p.big.filter(calm)]));
      const sc = (p: Person, a?: [number, number]) => {
        let s = 0;
        // (Different ones each time: a few drawn again and again would say more about those few than about the player.)
        const b = [...bigs.get(p)!];
        for (let i = 0; i < k; i++) {
          for (const m of pick(gamesOf.get(p)!)) s += one(p, m, a);
          for (let e = 0; e < extra; e++) s += one(p, b.splice(Math.floor(rnd() * b.length), 1)[0]!, a);
        }
        return s;
      };
      const other = pool.filter((p) => p.half !== half);
      const here = pool.filter((p) => p.half === half);
      if (other.length < 20 || here.length < 20) return console.log("too few players");
      const o = other.flatMap((x) => Array.from({ length: DRAWS }, () => sc(x)));
      [0.99, 0.999].forEach((q, i) => {
        const bar = quantile(o, q);
        const over = (x: Person, a?: [number, number]) => mean(Array.from({ length: DRAWS }, () => (sc(x, a) > bar ? 1 : 0)));
        for (const x of here) { res[i]!.h.push(over(x)); acts.forEach((a, j) => res[i]!.a[j]!.push(over(x, a))); }
        for (const x of M.filter((p) => p.half === half && ok(p))) res[i]!.mk.push(over(x));
      });
    }
    // (In brackets: honest people over the bar more often than not, so the same few, not luck.)
    console.log(`| ${k} (${res[0]!.h.length} / ${res[0]!.mk.length}) | ${res.map((r) => `${(1000 * mean(r.h)).toFixed(1)} [${r.h.filter((x) => x > 0.5).length}]`).join(" / ")} | ${acts.map((_, j) => res.map((r) => pc(mean(r.a[j]!))).join(" / ")).join(" | ")} | ${res.map((r) => pc(mean(r.mk))).join(" / ")} |`);
  }
}
if (process.argv[2] === "weights") {
  // For helper B's examiner: the evidence of one answer by its time, everybody's games (log odds; + toward passing moves along by hand).
  console.log(`| Clock, moment | ${EDGE.map((e) => "under " + e).join(" | ")} | ${EDGE.at(-1)}+ |`);
  for (const w of ["rec", "only", "big"] as const) weights(H, w).forEach((x, i) => console.log(`| ${SPEEDS[i]}, ${{ rec: "recapture", only: "only move", big: "queen free or mate in one" }[w]} | ${x.map((v) => v.toFixed(1)).join(" | ")} |`));
} else if (process.argv[2] === "lag") {
  // A bad line or slow hands: every answer of every honest person here, and every ordinary move, so much later. The bar was set without it.
  console.log("\nHonest people over the bar (10 per 1,000) when every move of theirs comes this much later\n| Read by | games | as it is | +0.2 s | +0.5 s | +1 s | +1.5 s |\n|---|---|---|---|---|---|---|");
  // "own quickest": each answer less the quickest tenth of their own ordinary moves, which a line or slow hands delay just as much.
  const quick = new Map(H.map((p) => [p, quantile(p.usual.slice(0, 2).flat(), 0.1)]));
  const less = (p: Person, t: number) => Math.max(0, t - quick.get(p)!);
  const FE = [0.1, 0.3, 0.6, 1, 1.5, 2.2, 3.2, 4.5, 7, 12];
  const fb = (t: number) => FE.filter((e) => t >= e).length;
  // (Somebody passing every move along by hand has quickest moves too: a middle of 4 s, its quickest tenth 2.7 s.)
  const hand = () => Math.max(0, 4 * Math.exp(0.3 * normal()) - 4 * Math.exp(-0.3 * 1.2816));
  const handAt = (() => { const n = Array(FE.length + 1).fill(1) as number[]; for (let i = 0; i < 20000; i++) n[fb(hand())]!++; const t = n.reduce((a, b) => a + b, 0); return n.map((x) => x / t); })();
  const fw = (g: Person[]) => [0, 1, 2].map((sp) => { const n = Array(FE.length + 1).fill(0.5) as number[]; for (const p of g) if (p.sp === sp) { const c = p.perGame.flat(); for (const m of c) n[fb(less(p, m.t))]! += Math.min(1, 20 / c.length); } const t = n.reduce((a, b) => a + b, 0); return n.map((x, i) => Math.max(-3, Math.min(3, Math.log(handAt[i]! / (x / t))))); });
  for (const k of [5, 10, 20, 30]) {
    const h: number[] = [];
    const e: number[] = [];
    for (const half of [0, 1] as const) {
      const ok = (p: Person) => p.games >= 20 && Number.isFinite(quick.get(p)!);
      const g = H.filter((p) => p.half !== half && ok(p));
      const w = fw(g);
      const sc = (p: Person, by = false) => { let s = 0; for (let i = 0; i < k; i++) for (const m of pick(p.perGame)) s += w[p.sp]![fb(by ? hand() : less(p, m.t))]!; return s; };
      const bar = quantile(g.flatMap((p) => Array.from({ length: DRAWS }, () => sc(p))), 0.99);
      for (const p of H.filter((x) => x.half === half && ok(x))) h.push(mean(Array.from({ length: DRAWS }, () => (sc(p) > bar ? 1 : 0)))), e.push(mean(Array.from({ length: DRAWS }, () => (sc(p, true) > bar ? 1 : 0))));
    }
    console.log(`| own quickest (any delay the same), ${k} games | ${(1000 * mean(h)).toFixed(0)} per 1,000 whatever the delay | by hand, 4 s: ${pc(mean(e))} found |`);
  }
  console.log("| Read by | games | as it is | +0.2 s | +0.5 s | +1 s | +1.5 s |");
  for (const read of ["seconds", "both"] as const) for (const k of [5, 10, 30]) {
    const late = [0, 0.2, 0.5, 1, 1.5];
    const v = late.map(() => [] as number[]);
    for (const half of [0, 1] as const) {
      const g = H.filter((p) => p.half !== half);
      const w = { m: { s: weights(g, "m"), p: odds(g, "m") }, rec: { s: weights(g, "rec"), p: odds(g, "rec") }, only: { s: weights(g, "only"), p: odds(g, "only") } };
      const sc = (p: Person, d: number) => { let s = 0; for (let i = 0; i < k; i++) for (const m of pick(p.perGame)) { const x = w[m.row[8] === 1 && m.kind === "" ? "only" : m.kind === "recapture" ? "rec" : "m"]; s += x.s[p.sp]![tb(m.t + d)]! + (read === "both" ? x.p[bin(m.p)]! : 0); } return s; };
      const ok = (p: Person) => p.games >= 20;
      const bar = quantile(g.filter(ok).flatMap((p) => Array.from({ length: DRAWS }, () => sc(p, 0))), 0.99);
      for (const p of H.filter((x) => x.half === half && ok(x))) late.forEach((d, i) => v[i]!.push(mean(Array.from({ length: DRAWS }, () => (sc(p, d) > bar ? 1 : 0)))));
    }
    console.log(`| ${read} | ${k} | ${v.map((x) => (1000 * mean(x)).toFixed(0) + " per 1,000").join(" | ")} |`);
  }
} else if (process.argv[2] === "b") {
  byGames("(c) on the players (b) is read on", "seconds", 0, ["m", "rec", "only"], undefined, false, 5);
  byGames("(b) the same and a practice bot's blunder each game", "seconds", 1, ["m", "rec", "only"]);
  byGames("(b) a practice bot's blunder each game, blunders alone", "seconds", 1, ["m"]);
} else if (process.argv[2] === "play") {
  // Does a person's recapture time go with how well they play: their rating, and how far their results run over it?
  for (const [i, sp] of SPEEDS.entries()) {
    const g = H.filter((p) => p.sp === i).map((p) => ({ p, c: p.rec.filter(calm) })).filter((x) => x.c.length >= 10);
    const t = g.map((x) => median(x.c.map((m) => m.t)));
    console.log(`${sp}: ${g.length} people; rank correlation of the middle recapture time with rating ${spearman(t, g.map((x) => x.p.rating)).toFixed(2)}, with their own usual move time ${spearman(t, g.map((x) => median(x.p.usual.slice(0, 2).flat()))).toFixed(2)}, with taking the plain blunders ${spearman(t, g.map((x) => 1 - x.p.missed / Math.max(1, x.p.all))).toFixed(2)}`);
  }
} else if (process.argv[2] === "people") {
  // Each person's middle time for a plain recapture (10 or more, time left to think): do some marked people stand apart?
  for (const [i, sp] of SPEEDS.entries()) for (const [n, g] of [["random", H], ["marked", M]] as const) {
    const t = g.filter((p) => p.sp === i).map((p) => p.rec.filter(calm)).filter((c) => c.length >= 10).map((c) => median(c.map((m) => m.t)));
    console.log(`${sp}, ${n}: ${t.length} people, middle recapture time ${[0.1, 0.5, 0.9, 0.95, 1].map((q) => s1(quantile(t, q))).join(" / ")} s (10th, 50th, 90th, 95th percentile, highest)`);
  }
} else if (process.argv[2] === "games") {
  for (const read of (process.env.READS?.split(",") ?? ["seconds", "place", "both"]) as ("seconds" | "place" | "both")[]) byGames(`(c) What every game gives, read by ${read}`, read, 0, ["m", "rec", "only"]);
  byGames("(c) real blunders alone, seconds", "seconds", 0, ["m"]);
  byGames("(c) recaptures alone, seconds", "seconds", 0, ["rec"]);
  byGames("(c) again, on the players (b) is read on", "seconds", 0, ["m", "rec", "only"], undefined, false, 5);
  byGames("(b) the same and a practice bot's blunder each game, seconds", "seconds", 1, ["m", "rec", "only"]);
  byGames("(b) a practice bot's blunder each game, blunders alone, seconds", "seconds", 1, ["m"]);
  byGames("(e) an opponent who trades a lot (the richest quarter of each player's games), seconds", "seconds", 0, ["m", "rec", "only"], undefined, true);
  const q = (r: boolean) => mean(H.filter((p) => p.games >= 20).flatMap((p) => (r ? [...p.perGame].sort((a, b) => b.length - a.length).slice(0, Math.ceil(p.games / 4)) : p.perGame).map((g) => g.length)));
  console.log(`plain moments a game: ${q(false).toFixed(1)}, in the richest quarter ${q(true).toFixed(1)}`);
} else if (process.argv[2] === "speeds") {
  for (const [i, sp] of SPEEDS.entries()) byGames(`(c) What every ${sp} game gives, seconds`, "seconds", 0, ["m", "rec", "only"], i), byGames(`(b) and a practice bot's blunder each ${sp} game, seconds`, "seconds", 1, ["m", "rec", "only"], i);
} else for (const [n, sps] of [["every clock", [0, 1, 2]], ["blitz", [1]], ["rapid", [2]]] as const) {
  seconds("m", [1, 3, 5, 10], `Real blunders, ${n}`, [...sps]);
  seconds("rec", [5, 10, 20, 40], `Plain recaptures, ${n}`, [...sps]);
}
