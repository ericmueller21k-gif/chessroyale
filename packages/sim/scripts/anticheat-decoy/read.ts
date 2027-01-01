/**
 * The decoy move, step 3: how long people take when the opponent has just blundered in the plainest way, against their own usual time,
 * and how many honest people would look slow after 1, 3, 5 and 10 such moments. Reads moments.ts's rows. Prints totals only.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-decoy/read.ts
 */
import { readFileSync, readdirSync } from "node:fs";
import { splitOf } from "../anticheat-real/common.ts";
import { mean, median, quantile } from "../anticheat-real/stats.ts";
import { BANDS, DIR, SPEEDS } from "./find.ts";
import type { Kind, PlayerRows, Row } from "./moments.ts";

const DRAWS = Number(process.env.DRAWS ?? 200);
/** Faster than anybody reacts: a premove (Lichess counts one as 0 or 0.1 s). */
const PREMOVE = 0.15;
let seed = 7;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;
const pc = (x: number, d = 0) => (Number.isFinite(x) ? (100 * x).toFixed(d) + "%" : "-");
const s1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "-");

/** How much of the clock is left: 0 over half, 1 a fifth to a half, 2 less. */
const left = (r: Row) => (r[4] > r[5] * 0.5 ? 0 : r[4] > r[5] * 0.2 ? 1 : 2);
/** An ordinary move: past the opening, a real choice, seen before it was answered, nothing special about it. */
const ordinary = (r: Row) => r[2] === "" && r[1] >= 12 && r[8] >= 10 && !r[11] && r[3] >= PREMOVE;
/** A moment a decoy would copy: the opponent's last move made it, taking (or mating) is right by the engine, and it changes the game. */
const clear = (r: Row) => (r[2] === "queen" || r[2] === "rook" || r[2] === "mate") && r[10] === 1 && r[13] - r[14] <= 0.03 && r[14] - r[16] >= 0.2;

export interface Moment { p: number; t: number; usual: number; row: Row; kind: Kind }
export interface Person { key: string; set: string; half: 0 | 1; band: number; sp: number; usual: number[][]; m: Moment[]; rec: Moment[]; missed: number; pre: number; all: number }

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
      const usual: number[][] = [0, 1, 2].map((c) => rows.filter((r) => ordinary(r) && left(r) === c).map((r) => r[3]).sort((a, b) => a - b));
      const of = (r: Row): Moment | null => {
        const u = usual[left(r)]!;
        if (u.length < 30) return null;
        // Their place among their own ordinary moves with as much clock left: 0 quicker than all of them, 1 slower than all.
        let lo = 0;
        while (lo < u.length && u[lo]! < r[3]) lo++;
        return { p: lo / u.length, t: r[3], usual: median(u), row: r, kind: r[2] };
      };
      const cl = rows.filter((r) => clear(r));
      const seen = cl.filter((r) => r[9] && r[3] >= PREMOVE);
      out.push({
        key: k.key, set: k.set, half: splitOf(k.key), band: k.band, sp: SPEEDS.indexOf(k.sp), usual,
        m: seen.map(of).filter((x) => x !== null),
        rec: rows.filter((r) => r[2] === "recapture" && r[9] && r[3] >= PREMOVE && r[1] >= 12).map(of).filter((x) => x !== null),
        missed: cl.filter((r) => !r[9]).length, pre: cl.filter((r) => r[9] && r[3] < PREMOVE).length, all: cl.length,
      });
    }
  return out;
}

const P = people();
const H = P.filter((p) => p.set === "random");
const M = P.filter((p) => p.set === "marked");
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
["over half the clock", "a fifth to a half", "under a fifth"].forEach((n, i) => line(n, HM.filter((m) => left(m.row) === i)));
for (const [n, a, b] of [["7 pieces or fewer", 0, 7], ["8 to 15", 8, 15], ["16 to 23", 16, 23], ["24 to 32", 24, 32]] as const) line(n, HM.filter((m) => m.row[7] >= a && m.row[7] <= b));
line("plain recaptures", H.flatMap((p) => p.rec));
line("Marked: blunders", M.flatMap((p) => p.m));
line("Marked: plain recaptures", M.flatMap((p) => p.rec));
SPEEDS.forEach((s, i) => line(`Marked, ${s}`, M.filter((p) => p.sp === i).flatMap((p) => p.m)));

/**
 * The evidence of one answer: its place p among the player's own ordinary moves. People answer quickly (p low); somebody who passes every
 * move through an engine is as slow here as anywhere (p evenly spread). Honest density from the other half's players, ten steps.
 */
const BINS = 10;
const bin = (p: number) => Math.min(BINS - 1, Math.floor(p * BINS));
function odds(g: Person[], what: "m" | "rec"): number[] {
  const n = Array(BINS).fill(1) as number[];
  for (const p of g) for (const m of p[what]) n[bin(m.p)]! += Math.min(1, 20 / p[what].length);
  const t = n.reduce((a, b) => a + b, 0);
  return n.map((x) => Math.log(1 / BINS / (x / t)));
}
/** Times an engine user would show at these moments: (own) as slow as their ordinary moves; (fixed) the same few seconds for everything. */
type Act = (p: Person, m: Moment) => number;
const own: Act = () => rnd();
const normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
function table(what: "m" | "rec", ks: number[], name: string, pool: Person[]): void {
  console.log(`\n${name}: evidence per step of p (fast to slow), ${odds(pool, what).map((x) => x.toFixed(1)).join(" ")}`);
  console.log("| Moments | honest over the bar, per 1,000 (bar: 10 / 1 per 1,000 on the other half) | as slow as their own ordinary moves | half the moments asked | marked accounts |\n|---|---|---|---|---|");
  for (const k of ks) {
    const res = { h: [[], []] as number[][], e: [[], []] as number[][], e2: [[], []] as number[][], mk: [[], []] as number[][] };
    for (const half of [0, 1] as const) {
      const w = odds(pool.filter((p) => p.half !== half), what);
      const score = (p: Person, act?: Act, share = 1) => {
        let s = 0;
        for (let i = 0; i < k; i++) {
          const m = pick(p[what]);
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
table("rec", [5, 10, 20, 40], "Plain recaptures", H);
SPEEDS.forEach((s, i) => table("m", [3, 5, 10], `Real blunders, ${s}`, H.filter((p) => p.sp === i)));
