/**
 * Fair play ideas: a small, steady share of engine moves (Eric, Jan 1: "this person 20% of the time plays exceptionally well, and that
 * would just never make sense for a human"). How far do many games add up, and is it the hard moves or the mix that shows it?
 *
 * WRITTEN BEFORE ANY RESULT WAS SEEN (Jan 1, 00:50 UTC):
 *  - Everybody is read at their first N games, N = 10, 25, 50, 100, once, by:
 *      `live`: today's rule (the strongest it ever reads over those games, in shares of its bars);
 *      `all`: `refit+move after`'s evidence over ALL N games together, no allowance for games past ten;
 *      `hard`: the same only where a person at the level finds a near-best move at most HARD of the time, after one shift for the person's own
 *        strength, fitted on all their OTHER moves;
 *      `mix`: how much better "their own level, and an engine on a share of the moves" fits than "one level all along", the level free in both.
 *  - Simulated users: 15, 20 and 25% of counted moves at random; 20% kept for each game's hardest moves; 40% as a check.
 *  - Honest rows: every clean player; improvers; the first 2 and 4 counted moves of every game prepared.
 *  - Bars come from the OTHER half's honest players: 1 in 100 over where that half has 50 or more at N, else above its highest. Under 20 honest
 *    players at N in either half: no rate is given.
 *  - The answer for N games a player doesn't have: each reading's per-game average at a fixed share, split into what differs between honest
 *    people for good and what is one game's noise. From those, the share found at N games with 1 and with 0.1 honest players in 100 over, taking both
 *    as normal. It's a projection, never a measurement.
 *  - A reading ANSWERS Eric's question if it finds at least half of the 20% users at some N where the honest count allows a rate, with no more
 *    honest, improving or 2-prepared players over than `live` has at the same kind of bar.
 *
 *   ANTICHEAT_MONTH=2026-08 FRESH=seen-first.json MOVES_OUT=<file> npx tsx packages/sim/scripts/anticheat-ideas/read.ts 300
 *   npx tsx packages/sim/scripts/anticheat-ideas/share.ts <file> [more files]
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { mixtureFit } from "@chessroyale/anticheat";
import { mean, quantile, sd } from "../anticheat-real/stats.ts";

const D = FAIRPLAY.duel;
const EARLY = 4;
const HARD = Number(process.env.HARD ?? 0.25);
const SPREAD = 0.3;
const LENGTHS = [10, 25, 50, 100];
/** One position: the person's log odds (near the best; good or better), the engine user's chances, and both moves: [class, which move, today's ratio]. */
interface M { a: number; b: number; e0: number; g: number; c: 0 | 1; own: [0 | 1 | 2, number, number]; eng: [0 | 1 | 2, number, number] }
interface P { half: 0 | 1; set: string; level: number; games: M[][] }
interface X { m: M; o: 0 | 1 | 2; w: number; today: number; early: boolean }
const people = process.argv.slice(2).flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as P));
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const person = (m: M, d: number): [number, number, number] => {
  const near = sig(m.a + d);
  const ok = Math.max(near + 0.005, sig(m.b + d));
  const c = [near, ok - near, 1 - ok].map((v) => Math.max(D.human.floor, v));
  const z = c[0]! + c[1]! + c[2]!;
  return [c[0]! / z, c[1]! / z, c[2]! / z];
};
const ratio = (x: X, d = 0): number => {
  if (x.early) return x.today;
  const h = person(x.m, d);
  const q0 = Math.max(x.m.e0, h[0]);
  const e = [q0, (1 - q0) * x.m.g, Math.max(1e-3, (1 - q0) * (1 - x.m.g))];
  return (e[x.o]! / h[x.o]) * x.w;
};
/** The person's own shift: the likeliest, pulled toward 0. */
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
const two = (v: { r: number; c: 0 | 1 }[]) => mixtureFit(v.filter((x) => x.c).map((x) => x.r)).evidence + mixtureFit(v.filter((x) => !x.c).map((x) => x.r)).evidence;
function live(games: X[][]): number {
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
const SHARES = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.55, 0.75, 1];
/** log chance of the person's own class at a shift, against none. */
const own = (x: X, d: number) => Math.log(person(x.m, d)[x.o] / person(x.m, 0)[x.o]);
function mix(v: X[]): number {
  const late = v.filter((x) => !x.early);
  const grid = Array.from({ length: 17 }, (_, i) => (i - 8) * 0.1);
  const l = grid.map((d) => {
    const base = late.reduce((t, x) => t + own(x, d), 0) - d * d / (2 * SPREAD ** 2);
    const rs = late.map((x) => ratio(x, d));
    return { base, more: Math.max(0, ...SHARES.map((p) => rs.reduce((t, r) => t + Math.log(1 - p + p * r), 0))) };
  });
  return Math.max(...l.map((x) => x.base + x.more)) - Math.max(...l.map((x) => x.base));
}
const isHard = (x: X) => !x.early && person(x.m, 0)[0] <= HARD;
function hard(v: X[]): number {
  const h = v.filter(isHard);
  const d = shift(v.filter((x) => !x.early && !isHard(x)));
  return mixtureFit(h.map((x) => ratio(x, d))).evidence;
}
const READS: { name: string; f: (g: X[][]) => number }[] = [
  { name: "live", f: live },
  { name: "all", f: (g) => two(g.flat().map((x) => ({ r: ratio(x), c: x.m.c }))) },
  { name: "hard", f: (g) => hard(g.flat()) },
  { name: "mix", f: (g) => mix(g.flat()) },
];
type Who = { name: string; engine: (g: M[], rnd: () => number) => boolean[] };
const at = (share: number): Who["engine"] => (g, rnd) => g.map(() => rnd() < share);
const USERS: Who[] = [
  ...[0.15, 0.2, 0.25, 0.4].map((s) => ({ name: `${s * 100}% at random`, engine: at(s) })),
  { name: "20%, the hardest", engine: (g, rnd) => {
    // (As many moves as a fifth of the game, rounded at random: the ones a person finds least often.)
    const n = Math.floor(g.length / 5 + rnd());
    const order = g.map((m, i) => [m.a, i] as const).sort((x, y) => x[0] - y[0]).slice(0, n).map((x) => x[1]);
    return g.map((_, i) => order.includes(i));
  } },
];
const HONEST: Who[] = [{ name: "clean", engine: (g) => g.map(() => false) }, ...[2, 4].map((n) => ({ name: `prepared ${n}`, engine: ((g) => g.map((_, i) => i < n)) as Who["engine"] }))];
const play = (p: P, n: number, who: Who, seed: number): X[][] => {
  const rnd = mulberry32(seed);
  return p.games.slice(0, n).map((g) => {
    const e = who.engine(g, rnd);
    return g.map((m, i) => { const [o, w, t] = e[i] ? m.eng : m.own; return { m, o, w, today: t, early: i < EARLY }; });
  });
};

console.log(`${people.length} clean players (${people.filter((p) => p.set === "I").length} improvers); with ${LENGTHS.map((n) => `${n}+ games ${people.filter((p) => p.games.length >= n).length}`).join(", ")}`);
const pct = (v: boolean[]) => `${v.filter(Boolean).length} of ${v.length}`;
console.log(`\n| Games | Read | Bar (each half's) | Honest: clean | improvers | ${HONEST.slice(1).map((h) => h.name).join(" | ")} | ${USERS.map((u) => u.name).join(" | ")} |\n|${" --- |".repeat(7 + USERS.length)}`);
for (const n of LENGTHS) {
  const who = people.map((p, i) => ({ p, i })).filter((x) => x.p.games.length >= n);
  const halves = ([0, 1] as const).map((h) => who.filter((x) => x.p.half === h).length);
  if (Math.min(...halves) < 10) { console.log(`| ${n} | too few honest players (${halves.join(" + ")}) |`); continue; }
  for (const r of READS) {
    const val = (w: Who, draw: number) => who.map(({ p, i }) => ({ p, v: r.f(play(p, n, w, 7919 * i + 104729 * draw + n)) }));
    const clean = val(HONEST[0]!, 0);
    const bars = ([0, 1] as const).map((h) => { const o = clean.filter((x) => x.p.half !== h).map((x) => x.v); return o.length >= 50 ? quantile(o, 0.99) : Math.max(...o) + 1e-9; });
    const over = (v: typeof clean) => pct(v.map((x) => x.v > bars[x.p.half]!));
    const rate = (v: typeof clean) => `${Math.round((100 * v.filter((x) => x.v > bars[x.p.half]!).length) / v.length)}%`;
    console.log(`| ${n} | ${r.name} | ${bars.map((b) => b.toFixed(1)).join(", ")} | ${over(clean)} | ${over(clean.filter((x) => x.p.set === "I"))} | ${HONEST.slice(1).map((h) => over(val(h, 0))).join(" | ")} | ${USERS.map((u) => rate([...val(u, 1), ...val(u, 2)])).join(" | ")} |${Math.min(...halves) < 20 ? " (under 20 honest players in a half: not a rate)" : ""}`);
  }
}

// ---------------- What differs between honest people for good ----------------

/** A game's evidence at a fixed share; `mix`'s with the person's own shift taken out (fitted on their other games). */
const STEADY: { name: string; f: (g: X[], d: number) => number }[] = [
  { name: "all moves", f: (g) => g.filter((x) => !x.early).reduce((t, x) => t + Math.log(0.8 + 0.2 * ratio(x)), 0) },
  { name: "all moves, their own level", f: (g, d) => g.filter((x) => !x.early).reduce((t, x) => t + Math.log(0.8 + 0.2 * ratio(x, d)), 0) },
  { name: "hard moves, their own level", f: (g, d) => g.filter(isHard).reduce((t, x) => t + Math.log(0.6 + 0.4 * ratio(x, d)), 0) },
];
const phi = (z: number) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const q = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - q : q; };
const parts = (w: Who, f: (g: X[], d: number) => number, draw: number) => {
  const rows = people.map((p, i) => ({ p, i })).filter((x) => x.p.games.length >= 8).map(({ p, i }) => {
    const c = play(p, 50, w, 7919 * i + 104729 * draw);
    return c.map((g, k) => f(g, shift(c.filter((_, j) => j !== k).flat().filter((x) => !x.early))));
  });
  const all = rows.map((v) => ({ m: mean(v), s: sd(v) ** 2, n: v.length }));
  const within = mean(all.map((x) => x.s));
  const m = mean(all.map((x) => x.m));
  return { m, within, between: Math.max(0, sd(all.map((x) => x.m)) ** 2 - mean(all.map((x) => within / x.n))), rows };
};
console.log("\nProjection: a game's average evidence, how much one game varies, how much honest people differ for good; then the share of users found at N games, 1 honest player in 100 over (and 1 in 1,000)");
const NS = [25, 50, 100, 200, 1000];
console.log(`| Read | User | Honest average | User's | One game's spread | Honest people's own spread | ${NS.map((n) => `${n} games`).join(" | ")} | half of them found at |\n|${" --- |".repeat(7 + NS.length)}`);
for (const s of STEADY) {
  const h = parts(HONEST[0]!, s.f, 0);
  for (const u of USERS) {
    const q = parts(u, s.f, 1);
    const found = (n: number, z: number) => phi((q.m - h.m - z * Math.sqrt(h.between + h.within / n)) / Math.sqrt(q.between + q.within / n));
    const need = (z: number) => Array.from({ length: 2000 }, (_, i) => i + 1).find((n) => found(n, z) >= 0.5) ?? "never";
    console.log(`| ${s.name} | ${u.name} | ${h.m.toFixed(3)} | ${q.m.toFixed(3)} | ${Math.sqrt(h.within).toFixed(2)} | ${Math.sqrt(h.between).toFixed(3)} | ${NS.map((n) => `${Math.round(100 * found(n, 2.326))}% (${Math.round(100 * found(n, 3.09))}%)`).join(" | ")} | ${need(2.326)} (${need(3.09)}) |`);
  }
}
