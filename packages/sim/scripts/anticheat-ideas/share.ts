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
import { allEvidence, hardEvidence, type Nums } from "./reading.ts";

const D = FAIRPLAY.duel;
const EARLY = 4;
const HARD = Number(process.env.HARD ?? 0.25);
const SPREAD = 0.3;
const LENGTHS = [10, 25, 50, 100];
/** One position: the person's log odds (near the best; good or better), the engine user's chances, and both moves: [class, which move, today's ratio]. */
interface M { a: number; b: number; e0: number; g: number; c: 0 | 1; own: [0 | 1 | 2, number, number]; eng: [0 | 1 | 2, number, number] }
interface P { honest?: true; tags?: string[]; half: 0 | 1; set: string; level: number; games: M[][] }
interface X { m: M; o: 0 | 1 | 2; w: number; today: number; early: boolean }
const everybody = process.argv.slice(2).flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as P));
const people = everybody.filter((p) => !p.honest);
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

// (READERS=only: the two Readers alone, for a count of honest people that several lanes add up.)
const ONLY = process.env.READERS === "only";
if (!ONLY) tables();
function tables(): void {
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

// ---------------- AFTER=1: added once the tables above had been seen (Jan 1, 00:50 UTC). Checks on them, no part of the rule ----------------

if (process.env.AFTER) {
  const late = (g: X[][]) => g.flat().filter((x) => !x.early);
  const nobody = HONEST[0]!;
  // 1. The hard positions themselves: how often a person finds a near-best move there.
  console.log("\nHard positions (a person at the level finds a near-best move at most " + HARD + " of the time), past each game's first 4\n| Level | Players | Hard moves (a game) | Expected | Found by honest people | by 20% at random | by 20%, the hardest |\n|" + " --- |".repeat(7));
  for (const [lo, hi] of [[0, 1400], [1400, 1700], [1700, 2000], [2000, 2300], [2300, 4000]] as const) {
    const who = people.map((p, i) => ({ p, i })).filter((x) => x.p.level >= lo && x.p.level < hi);
    if (who.length < 5) continue;
    const of = (w: Who) => who.flatMap(({ p, i }) => late(play(p, 300, w, 31 * i + 5)).filter(isHard));
    const h = of(nobody);
    const f = (v: X[]) => `${(100 * mean(v.map((x) => (x.o === 0 ? 1 : 0)))).toFixed(1)}%`;
    console.log(`| ${lo}-${hi} | ${who.length} | ${h.length} (${(h.length / who.reduce((t, x) => t + x.p.games.length, 0)).toFixed(1)}) | ${(100 * mean(h.map((x) => person(x.m, 0)[0]))).toFixed(1)}% | ${f(h)} | ${f(of(USERS[1]!))} | ${f(of(USERS[4]!))} |`);
  }
  // 2. Users whose rating has caught up with their play: every chance moved by the shift their helped moves show (no pull toward 0).
  const free = (v: X[]) => { let best = [-Infinity, 0]; for (let d = -0.5; d <= 2; d += 0.05) { const l = v.reduce((t, x) => t + own(x, d), 0); if (l > best[0]!) best = [l, d]; } return best[1]!; };
  const settled = (g: X[][]) => { const d = free(late(g)) - 0; return { d, g: g.map((v) => v.map((x) => ({ ...x, m: { ...x.m, a: x.m.a + d, b: x.m.b + d } }))) }; };
  const kinds: Who[] = [USERS[1]!, USERS[2]!, USERS[3]!, USERS[4]!];
  const more: Who[] = [6, 8, 12].map((n) => ({ name: `prepared ${n}`, engine: (g) => g.map((_, i) => i < n) }));
  const ONE = [...READS.slice(1), ...STEADY.slice(1).map((s) => ({ name: `steady: ${s.name}`, f: (g: X[][]) => { const all = g.map((v) => v.filter((x) => !x.early)); return mean(g.map((v, k) => s.f(v, shift(all.filter((_, j) => j !== k).flat())))); } }))];
  console.log(`\nOne bar for both halves, exactly K honest players over it\n| Games | Read | K | ${more.map((m) => m.name).join(" | ")} | ${kinds.map((k) => k.name).join(" | ")} | rating caught up: ${kinds.map((k) => k.name).join(" | ")} |\n|${" --- |".repeat(6 + 2 * kinds.length)}`);
  for (const n of [10, 25]) {
    const who = people.map((p, i) => ({ p, i })).filter((x) => x.p.games.length >= n);
    const c = (w: Who, d: number) => who.map(({ p, i }) => play(p, n, w, 7919 * i + 104729 * d + n));
    const cl = c(nobody, 0);
    const mo = more.map((m) => c(m, 0));
    const us = kinds.map((k) => [...c(k, 1), ...c(k, 2)]);
    const se = us.map((v) => v.map(settled));
    if (n === 25) console.log(`(the shift that catches up: ${se.map((v, i) => `${kinds[i]!.name} ${mean(v.map((x) => x.d)).toFixed(2)}`).join(", ")}; honest people ${mean(cl.map((g) => settled(g).d)).toFixed(2)})`);
    for (const r of ONE) {
      const sorted = cl.map(r.f).sort((a, b) => b - a);
      const v = [...mo, ...us, ...se.map((x) => x.map((y) => y.g))].map((x) => x.map(r.f));
      for (const K of n === 10 ? [0, 1, 3] : [0, 1]) {
        const bar = K ? (sorted[K - 1]! + sorted[K]!) / 2 : sorted[0]! + 1e-9;
        console.log(`| ${n} | ${r.name} | ${K} of ${who.length} | ${v.map((x) => `${Math.round((100 * x.filter((y) => y > bar).length) / x.length)}%`).join(" | ")} |`);
      }
    }
  }
  // 3. Whose spread it is: the steady averages by kind of honest player.
  console.log("\n| Steady average | Honest people | Players | Average | Own spread | Skew of the players' averages |\n|" + " --- |".repeat(6));
  for (const s of STEADY) for (const [name, keep] of [["at random", (p: P) => p.set !== "I"], ["improvers", (p: P) => p.set === "I"], ["25+ games", (p: P) => p.games.length >= 25]] as const) {
    const rows = people.map((p, i) => ({ p, i })).filter((x) => x.p.games.length >= 8 && keep(x.p)).map(({ p, i }) => { const g = play(p, 50, nobody, i); return g.map((v, k) => s.f(v, shift(late(g.filter((_, j) => j !== k))))); });
    const w = mean(rows.map((v) => sd(v) ** 2));
    const m = rows.map(mean);
    console.log(`| ${s.name} | ${name} | ${rows.length} | ${mean(m).toFixed(3)} | ${Math.sqrt(Math.max(0, sd(m) ** 2 - mean(rows.map((v) => w / v.length)))).toFixed(3)} | ${mean(m.map((x) => ((x - mean(m)) / sd(m)) ** 3)).toFixed(2)} |`);
  }
}
}

// ---------------- READERS=1: reading.ts's two Readers as the full file would get them (Jan 1, 01:05 UTC, after the tables above) ----------------

if (process.env.READERS) {
  const n = Number(process.env.N ?? 25);
  const who = everybody.map((p, i) => ({ p, i })).filter((x) => x.p.games.length >= n);
  // (Without `which`: what the live check stores today.)
  const turn = (g: X[][], which: boolean): Nums[][] => g.map((v) => v.map((x) => ({ a: x.m.a, b: x.m.b, e0: x.m.e0, g: x.m.g, o: x.o, which: which ? x.w : 1, today: x.today })));
  const honest: Who[] = [HONEST[0]!, ...[2, 4, 6, 8].map((k) => ({ name: `prepared ${k}`, engine: ((g) => g.map((_, i) => i < k)) as Who["engine"] }))];
  console.log(`\n${n} games, ${who.length} honest people\n| Reader | Honest: middle / 95 in 100 / highest | Over 3: ${honest.map((h) => h.name).join(" | ")} | ${USERS.map((u) => u.name).join(" | ")} | Over the highest honest: ${USERS.map((u) => u.name).join(" | ")} |\n|${" --- |".repeat(2 + honest.length + 2 * USERS.length)}`);
  for (const [name, f] of [["hard moves", hardEvidence], ["all games together", allEvidence]] as const) for (const which of [true, false]) {
    const val = (w: Who, d: number) => who.filter((x) => w === HONEST[0] || !x.p.honest).map(({ p, i }) => f(turn(play(p, n, w, 7919 * i + 104729 * d + n), which)));
    const h = honest.map((w) => val(w, 0));
    const u = USERS.map((w) => [...val(w, 1), ...val(w, 2)]);
    const top = Math.max(...h[0]!);
    const share = (v: number[], b: number) => `${Math.round((100 * v.filter((x) => x > b).length) / v.length)}%`;
    console.log(`| ${name}${which ? "" : ", without which move"} | ${quantile(h[0]!, 0.5).toFixed(1)} / ${quantile(h[0]!, 0.95).toFixed(1)} / ${top.toFixed(1)} | ${h.map((v) => `${v.filter((x) => x > 3).length}`).join(" | ")} | ${u.map((v) => share(v, 3)).join(" | ")} | ${u.map((v) => share(v, top)).join(" | ")} |`);
  }
  // (To add up with other lanes' people: by kind, how many over 1, 2, 3 and 5, and the five highest.)
  const of = (p: P) => [...(p.tags ?? [p.set]), ...(p.level >= 2000 ? ["2000+"] : []), ...(p.tags && !p.tags.length ? ["no tag"] : []), "everybody"];
  const kinds = [...new Set(who.flatMap((x) => of(x.p)))];
  for (const [name, f] of [["hard moves", hardEvidence], ["all games together", allEvidence]] as const) for (const which of [true, false]) for (const set of kinds) {
    const v = who.filter((x) => of(x.p).includes(set)).map(({ p, i }) => f(turn(play(p, n, HONEST[0]!, i), which))).sort((a, b) => b - a);
    console.log(`honest, ${n} games, ${name}${which ? "" : " without which move"}, ${set}: ${v.length} people; over 1 / 2 / 3 / 5: ${[1, 2, 3, 5].map((b) => v.filter((x) => x > b).length).join(" / ")}; highest ${v.slice(0, 5).map((x) => x.toFixed(1)).join(", ")}`);
  }
}
