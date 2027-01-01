/**
 * The decoy move, step 5: fits `plainAnswers`' ratios on public games (answers.ts) and tests them on people the fit never saw. The honest
 * side is real. The side that passes every move along by hand is ASSUMED: a middle time of 4 s (spread 0.3 in logs), its quickest tenth
 * taken away as anybody's is. `together` is the largest power at which honest people's exp(evidence) averages 1 or less.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-decoy/fit.ts [hand=4]
 */
import { readFileSync, readdirSync } from "node:fs";
import { PLAIN, ownQuickest, plainEvidence, plainStep } from "../../../anticheat/src/plain-answers.ts";
import { mean } from "../anticheat-real/stats.ts";
import type { Answers } from "./answers.ts";
import { DIR, SPEEDS } from "./find.ts";

const HAND = Number(process.argv[2] ?? 4);
const DRAWS = Number(process.env.DRAWS ?? 40);
const S = 0.3;
/** What a long wait's ratio is held to at least (1: it never speaks for somebody). */
const FLOOR = Number(process.env.FLOOR ?? 0.5);
let seed = 11;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const hand = (m: number) => m * 1000 * Math.exp(S * normal());

const seen = new Set<number>();
const all = readdirSync(DIR).filter((f) => /^answers-\d+\.jsonl$/.test(f)).flatMap((f) => readFileSync(DIR + f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Answers)).filter((a) => !seen.has(a.id) && seen.add(a.id));
interface One { a: Answers; quick: number; byGame: number[][]; ordinary: number[][] }
const people: One[] = all.flatMap((a) => {
  const ok = a.rows.filter((r) => r[4] >= PLAIN.clock[a.sp] && r[3] * 1000 >= PLAIN.premoveMs);
  const quick = ownQuickest(ok.filter((r) => r[2] === 0 && r[5] >= PLAIN.ordinaryLegal).map((r) => r[3] * 1000));
  const byGame = Array.from({ length: a.games }, () => [] as number[]);
  const ordinary = Array.from({ length: a.games }, () => [] as number[]);
  for (const r of ok) (r[2] ? byGame : r[5] >= PLAIN.ordinaryLegal ? ordinary : [])[r[0]]?.push(r[3] * 1000);
  return quick === null ? [] : [{ a, quick, byGame, ordinary }];
});
const H = people.filter((p) => p.a.set === "random");
const M = people.filter((p) => p.a.set === "marked");
const N = PLAIN.steps.length + 1;
const handSteps = (() => { const n = Array(N).fill(1) as number[]; const q = 4000 * Math.exp(-S * 1.2816); for (let i = 0; i < 40000; i++) n[plainStep(hand(4), q)]!++; const t = n.reduce((x, y) => x + y, 0); return n.map((x) => x / t); })();
function ratios(g: One[]): Record<string, number[]> {
  return Object.fromEntries(SPEEDS.map((sp) => {
    const n = Array(N).fill(0.5) as number[];
    for (const p of g) if (p.a.sp === sp) { const f = p.byGame.flat(); for (const t of f) n[plainStep(t, p.quick)]! += Math.min(1, 20 / f.length); }
    const t = n.reduce((x, y) => x + y, 0);
    // (A long wait never speaks for somebody: from 3.2 s past their quickest on, 1 at least, or waiting would be a way out.)
    return [sp, n.map((x, i) => Math.round(Math.min(20, Math.max(i && PLAIN.steps[i - 1]! >= 3.2 ? FLOOR : 0.05, handSteps[i]! / (x / t))) * 100) / 100)];
  }));
}
/** k of a person's games drawn: their own quickest from those games alone, as the Reader would have it. By hand: every time replaced, `share` of them. */
function draw(p: One, k: number, by?: number, share = 1): { steps: number[] } | null {
  const plain: number[] = [];
  const ord: number[] = [];
  const t = (x: number) => (by && rnd() < share ? hand(by) : x);
  const left = p.byGame.map((_, i) => i);
  for (let i = 0; i < k && left.length; i++) {
    const g = left.splice(Math.floor(rnd() * left.length), 1)[0]!;
    for (const x of p.byGame[g]!) plain.push(t(x));
    for (const x of p.ordinary[g]!) ord.push(t(x));
  }
  const q = ownQuickest(ord);
  return q === null || plain.length < PLAIN.minAnswers ? null : { steps: plain.map((x) => plainStep(x, q)) };
}
const KS = [10, 20, 30, 50];
const fit = [0, 1].map((half) => ratios(H.filter((p) => p.a.half !== half)));
console.log(`${H.length} random people, ${M.length} marked. By hand: ${HAND} s in the middle (assumed).`);
const draws = (g: One[], k: number, by?: number, share?: number) => g.map((p) => ({ p, d: Array.from({ length: DRAWS }, () => draw(p, k, by, share)).filter((x) => x !== null) })).filter((x) => x.d.length >= DRAWS / 2);
const H1 = process.env.FRESH ? [] : KS.map((k) => draws(H, k));
console.log("| together | " + KS.map((k) => `${k} games: honest average of e^evidence`).join(" | ") + " |\n|---|" + KS.map(() => "---|").join(""));
const ev = (x: { p: One; d: { steps: number[] }[] }, l: number) => x.d.map((d) => plainEvidence(d.steps, fit[x.p.a.half]![x.p.a.sp]!, l));
if (process.env.KINDS) {
  // Which honest people sit closest to the bar? Each kind against the others in the same clock.
  const med = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1] ?? 0;
  const kind = {
    "slow all round (the slowest tenth by their ordinary move)": (p: One) => med(p.ordinary.flat()),
    "slow hands or line (the slowest tenth by their quickest moves)": (p: One) => p.quick,
    "steady (the tenth whose ordinary moves differ least)": (p: One) => p.quick / med(p.ordinary.flat()),
    "premove-heavy (the tenth with the most premoves)": (p: One) => p.a.rows.filter((r) => r[3] < 0.15).length / p.a.rows.length,
    "lowest rated tenth": (p: One) => -p.a.rating,
    "highest rated tenth": (p: One) => p.a.rating,
  };
  const e = (g: One[]) => draws(g, 30).map((x) => x.d.map((d) => plainEvidence(d.steps, PLAIN.ratios[x.p.a.sp])));
  const row = (n: string, g: One[]) => { const v = e(g); const m = v.map(mean).sort((a, b) => a - b); console.log(`| ${n} | ${v.length} | ${m[m.length >> 1]!.toFixed(1)} | ${m.at(-1)!.toFixed(1)} | ${(1000 * mean(v.map((x) => mean(x.map((y) => (y >= 3 ? 1 : 0)))))).toFixed(0)} |`); };
  console.log("| Honest people, 30 games | how many | middle evidence | highest | over 3, per 1,000 |\n|---|---|---|---|---|");
  row("everybody", H);
  for (const [n, f] of Object.entries(kind)) row(n, SPEEDS.flatMap((sp) => { const g = H.filter((p) => p.a.sp === sp).sort((a, b) => f(b) - f(a)); return g.slice(0, Math.ceil(g.length / 10)); }));
  process.exit(0);
}
if (process.env.FRESH) {
  // The shipped Reader as it stands (PLAIN), on people who came in after its numbers were set.
  const old = new Set(JSON.parse(readFileSync(DIR + "fitted-on.json", "utf8")) as number[]);
  const Hn = H.filter((p) => !old.has(p.a.id));
  const Mn = M.filter((p) => !old.has(p.a.id));
  console.log(`PLAIN as shipped, on ${Hn.length} random people and ${Mn.length} marked it never saw\n| Games | honest over 3, per 1,000 [the same people] | over 4.6 | by hand ${HAND} s, every move | half | a quarter | marked |\n|---|---|---|---|---|---|---|`);
  for (const k of KS) {
    const e = (g: One[], by?: number, share?: number, bar = 3) => draws(g, k, by, share).map((x) => mean(x.d.map((d) => (plainEvidence(d.steps, PLAIN.ratios[x.p.a.sp]) >= bar ? 1 : 0))));
    const h = e(Hn);
    const pc = (v: number[]) => (100 * mean(v)).toFixed(0) + "%";
    console.log(`| ${k} | ${(1000 * mean(h)).toFixed(1)} [${h.filter((x) => x > 0.5).length}] of ${h.length} | ${(1000 * mean(e(Hn, undefined, undefined, 4.6))).toFixed(1)} | ${pc(e(Hn, HAND))} | ${pc(e(Hn, HAND, 0.5))} | ${pc(e(Hn, HAND, 0.25))} | ${pc(e(Mn))} |`);
  }
  process.exit(0);
}
if (process.env.SWEEP) {
  const E1 = [20, 50].map((k) => draws(H, k, HAND));
  for (const l of [0.5, 0.4, 0.3, 0.25, 0.2, 0.15, 0.1]) {
    const at = (g: ReturnType<typeof draws>) => g.map((x) => mean(ev(x, l).map((e) => (e >= 3 ? 1 : 0))));
    console.log(`long waits held to ${FLOOR}, together ${l}: honest over 3 after 20 / 50 games ${[H1[1]!, H1[3]!].map((g) => { const a = at(g); return `${(1000 * mean(a)).toFixed(1)} [${a.filter((x) => x > 0.5).length}]`; }).join(" / ")} per 1,000; by hand ${E1.map((g) => (100 * mean(at(g))).toFixed(0) + "%").join(" / ")}`);
  }
  process.exit(0);
}
let best = 0.05;
for (const l of [0.5, 0.4, 0.3, 0.25, 0.2, 0.15]) {
  const v = H1.map((g) => mean(g.map((x) => mean(ev(x, l).map((e) => Math.exp(Math.min(50, e)))))));
  console.log(`| ${l} | ${v.map((x) => (x > 1e4 ? "over 10,000" : x.toFixed(2))).join(" | ")} |`);
  if (v.every((x) => x <= 1) && best === 0.05) best = l;
}
console.log(`\ntogether ${best}. Share over evidence 3 (20 to 1) / over 4.6 (100 to 1)\n| Games | people | honest, per 1,000 | by hand on every move | on half | on a quarter | marked | marked and gone |\n|---|---|---|---|---|---|---|---|`);
KS.forEach((k, i) => {
  const over = (g: ReturnType<typeof draws>, x: number) => mean(g.map((q) => mean(ev(q, best).map((e) => (e >= x ? 1 : 0)))));
  const two = (g: ReturnType<typeof draws>) => [3, 4.6].map((x) => (g.length ? (100 * over(g, x)).toFixed(0) + "%" : "-")).join(" / ");
  const m = draws(M, k);
  console.log(`| ${k} | ${H1[i]!.length} | ${[3, 4.6].map((x) => (1000 * over(H1[i]!, x)).toFixed(1)).join(" / ")} | ${two(draws(H, k, HAND))} | ${two(draws(H, k, HAND, 0.5))} | ${two(draws(H, k, HAND, 0.25))} | ${two(m)} (${m.length}) | ${two(m.filter((x) => x.p.a.gone))} (${m.filter((x) => x.p.a.gone).length}) |`);
});
console.log("\nratios, everybody:", JSON.stringify(ratios(H)));
