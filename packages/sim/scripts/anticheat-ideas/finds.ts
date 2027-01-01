/**
 * The hard-finds lane's formula (claude/anticheat-hard-finds, version 1: only what the live check stores) fitted on games our own judge has
 * read, beside reading.ts's two Readers on the same people and the same simulated careers: a third look, or the same one?
 * (read.ts FINDS=1 STORED=1 SEAT=flat MOVES_OUT's file, 300 games.)
 *
 * Written before any result: the person's chance of a find and the engine user's are fitted on half 0 alone, half 1 is read once, from move
 * 15 (ply 28), first 25 games, bar 3.0 as its lane set it. First the calibration: chance said against finds seen on half 1, under 15%. It's
 * a third look if, at the same number of honest people over, "any of the three" finds more 20% users than "either Reader" does.
 * (The first run's fit was wrong: a ridge of 1, where this fit's scale needs 0.001. The calibration showed it; nothing else changed after it.)
 */
import { readFileSync } from "node:fs";
import { mulberry32 } from "@chessroyale/core";
import { logisticFit } from "../anticheat-real/stats.ts";
import { fnv1a } from "../anticheat-real/common.ts";
import { spearman } from "../anticheat-real/stats.ts";
import { allEvidence, hardEvidence, type Nums } from "./reading.ts";

type Side3 = [o: 0 | 1 | 2, which: number, today: number];
interface Mv { a: number; b: number; e0: number; g: number; c: 0 | 1; own: Side3; eng: Side3; f: number[] }
interface P { half: 0 | 1; honest?: true; level: number; games: Mv[][] }
const people = readFileSync(process.argv[2]!, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as P);
const N = Number(process.env.N ?? 25);
const SPREAD = 0.22;
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const logit = (p: number) => Math.log(p / (1 - p));
const pc = (x: number, d = 0) => (100 * x).toFixed(d);
const counted = (m: Mv, from: number) => m.f[0]! >= from && Math.abs(m.f[4]! - 0.5) <= 0.31 && m.f[6]! < 0.8 && !m.f[5] && m.f[7]! >= 3;
const feats = (m: Mv, level: number): number[] => {
  const a = logit(Math.min(0.99, Math.max(0.01, m.f[1]!)));
  return [a, a * a, Math.max(a + 2, 0), Math.min(m.f[2]! / 100, 0.2), m.f[3]! >= 2 ? 1 : 0, m.f[3]! - 1, Math.abs(m.f[4]! - 0.5), (level - 1700) / 400];
};
const CUTS = [0.03, 0.08, 0.15, 0.25, 0.4, 0.6, 1.01];
const bin = (p: number) => CUTS.findIndex((c) => p < c);

const train = people.filter((p) => p.half === 0).flatMap((p) => p.games.flat().filter((m) => counted(m, 20)).map((m) => ({ m, level: p.level, eng: !p.honest })));
const fit = logisticFit(train.map((x) => feats(x.m, x.level)), train.map((x) => x.m.own[0] === 0), 1e-3);
const person = (m: Mv, level: number) => sig(feats(m, level).reduce((t, v, j) => t + fit.w[j + 1]! * ((v - fit.mu[j]!) / fit.sigma[j]!), fit.w[0]!));
const engine = CUTS.map((_, b) => ((v) => (v.filter((x) => x.m.eng[0] === 0).length + 1) / (v.length + 2))(train.filter((x) => x.eng && bin(x.m.f[1]!) === b)));
console.log(`fitted on ${people.filter((p) => p.half === 0).length} people of half 0, ${train.length} moves; an engine user finds, by Maia's chance (under ${CUTS.slice(0, 6).map((c) => pc(c)).join(", ")}%, more): ${engine.map((x) => x.toFixed(2)).join(", ")}`);

const test = people.filter((p) => p.half === 1);
console.log("calibration on half 1, from move 15: said | seen | moves | an engine's");
{
  const v = test.flatMap((p) => p.games.flat().filter((m) => counted(m, 28)).map((m) => ({ q: person(m, p.level), m, e: !p.honest })));
  for (const [lo, hi] of [[0, 0.05], [0.05, 0.1], [0.1, 0.15], [0.15, 0.25], [0.25, 0.4], [0.4, 0.6], [0.6, 1.01]] as const) {
    const x = v.filter((y) => y.q >= lo && y.q < hi);
    const e = x.filter((y) => y.e);
    if (x.length) console.log(`  ${pc(lo)}-${pc(hi)}%: ${pc(x.reduce((t, y) => t + y.q, 0) / x.length, 1)} | ${pc(x.filter((y) => y.m.own[0] === 0).length / x.length, 1)} | ${x.length} | ${pc(e.filter((y) => y.m.eng[0] === 0).length / Math.max(1, e.length))}`);
  }
}

/** Every move of every game in one sum, a person's strength off their level for good by a normal spread, the same with help or without. */
const STEPS = Array.from({ length: 11 }, (_, i) => -2.5 + i * 0.5);
const PRIOR = ((w) => w.map((x) => Math.log(x / w.reduce((a, b) => a + b, 0))))(STEPS.map((z) => Math.exp((-z * z) / 2)));
const lse = (x: number[]) => ((t) => t + Math.log(x.reduce((a, b) => a + Math.exp(b - t), 0)))(Math.max(...x));
function finds(ms: { p: number; e: number; found: boolean }[]): number {
  const at = (s: number) => lse(STEPS.map((z, i) => PRIOR[i]! + ms.reduce((t, m) => {
    const h = sig(logit(m.p) + z * SPREAD);
    const q = (1 - s) * h + s * Math.max(h, m.e);
    return t + Math.log(m.found ? q : 1 - q);
  }, 0)));
  return lse(Array.from({ length: 10 }, (_, i) => at((i + 1) / 10) - Math.log(10))) - at(0);
}
/** (Added after the first sound table: the two Readers from move 15 as well, in place of their own cut of each game's first 4 judged moves.) */
type Look = [hard: number, all: number, finds: number, hard15: number, all15: number];
const look = (p: P, pick: (m: Mv, j: number) => boolean, from = 28): Look => {
  const gs = p.games.slice(0, N).map((g) => g.map((m, j) => ({ m, s: pick(m, j) ? m.eng : m.own })));
  const nums: Nums[][] = gs.map((g) => g.map(({ m, s }) => ({ a: m.a, b: m.b, e0: m.e0, g: m.g, o: s[0], which: s[1], today: s[2] })));
  const late = gs.map((g, i) => nums[i]!.filter((_, j) => g[j]!.m.f[0]! >= 28));
  return [hardEvidence(nums), allEvidence(nums), finds(gs.flat().filter((x) => counted(x.m, from)).map(({ m, s }) => ({ p: person(m, p.level), e: engine[bin(m.f[1]!)]!, found: s[0] === 0 }))), hardEvidence(late, 0), allEvidence(late, 0)];
};
const names = ["hard moves", "all moves", "finds", "hard from 15", "all from 15"];
for (const [h, who] of [["half 1, read once", test], ["half 0, which it was fitted on", people.filter((p) => p.half === 0)]] as const) {
  const long = who.filter((p) => p.games.length >= N);
  const plant = long.filter((p) => !p.honest);
  const H = long.map((p) => look(p, () => false));
  console.log(`\n${h}: ${long.length} people with ${N} games; over 3: ${names.map((n, i) => `${n} ${H.filter((x) => x[i]! > 3).length}`).join(", ")}; highest ${names.map((_, i) => H.map((x) => x[i]!).sort((a, b) => b - a).slice(0, 3).map((v) => v.toFixed(1)).join(" ")).join(" | ")}; finds from move 11: ${long.filter((p) => look(p, () => false, 20)[2] > 3).length} over`);
  console.log(`  ranks together: hard~all ${spearman(H.map((x) => x[0]), H.map((x) => x[1])).toFixed(2)}, hard~finds ${spearman(H.map((x) => x[0]), H.map((x) => x[2])).toFixed(2)}, all~finds ${spearman(H.map((x) => x[1]), H.map((x) => x[2])).toFixed(2)}`);
  for (const k of [2, 4, 6, 8]) console.log(`  honest, ${k} prepared moves a game: over 3: ${names.map((n, i) => `${n} ${plant.filter((p) => look(p, (_, j) => j < k)[i]! > 3).length}`).join(", ")} of ${plant.length}`);
  for (const q of [0.15, 0.2, 0.3]) {
    const U = plant.flatMap((p) => [0, 1, 2, 3].map((d) => ((rnd) => look(p, () => rnd() < q))(mulberry32(fnv1a(`${people.indexOf(p)}|${q}|${d}|finds`)))));
    // (Bars at no honest person of these over, for each set of readings together: its own highest honest value, scaled.)
    const any = (set: number[]) => {
      const top = set.map((i) => Math.max(0.5, ...H.map((x) => x[i]!)));
      return pc(U.filter((u) => set.some((i, j) => u[i]! > top[j]!)).length / U.length);
    };
    console.log(`  ${pc(q)}% users (${U.length}): over 3: ${names.map((n, i) => `${n} ${pc(U.filter((u) => u[i]! > 3).length / U.length)}%`).join(", ")}; either Reader ${pc(U.filter((u) => u[0] > 3 || u[1] > 3).length / U.length)}%, any of the three ${pc(U.filter((u) => u.slice(0, 3).some((v) => v > 3)).length / U.length)}% | over every honest person here: hard ${any([0])}, all ${any([1])}, finds ${any([2])}, either Reader ${any([0, 1])}, any ${any([0, 1, 2])}, hard from 15 ${any([3])}, all from 15 ${any([4])}, finds and all from 15 ${any([2, 4])}`);
  }
}
