/**
 * The decoy lane's finished reading, the seconds of plain recaptures, on the hardest honest people: how much likelier each recapture's time
 * is from somebody passing moves along by hand (about 5 s, as that lane assumed) than from people at that clock, added up over their games.
 * Weights and bars come from one half of a random pool, people are read in the other. Totals only.
 *
 *   npx tsx packages/sim/scripts/anticheat-edge/recaptures.ts <work dir>
 */
import { createReadStream, readFileSync, readdirSync } from "node:fs";
import { createInterface } from "node:readline";
import { fnv1a } from "../anticheat-real/common.ts";
import type { Person } from "./features.ts";

const dir = process.argv[2]!;
const load = <T,>(f: string): T => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as T;
const EDGE = [0.6, 0.9, 1.3, 1.8, 2.4, 3.2, 4.2, 5.6, 7.5, 10, 15, 25];
const bin = (t: number) => EDGE.filter((e) => t >= e).length;
const phi = (x: number) => { const a = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.39894228 * Math.exp((-x * x) / 2) * a * (0.31938153 + a * (-0.356563782 + a * (1.781477937 + a * (-1.821255978 + a * 1.330274429)))); return x > 0 ? 1 - d : d; };
const RELAY = Array.from({ length: EDGE.length + 1 }, (_, i) => Math.max(0.002, (i < EDGE.length ? phi(Math.log(EDGE[i]! / 5) / 0.5) : 1) - (i ? phi(Math.log(EDGE[i - 1]! / 5) / 0.5) : 0)));
const SP = ["bullet", "blitz", "rapid"];
const quantile = (v: number[], q: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(q * v.length))]!;
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);

const labels = load<Record<string, { mark: string; created?: number; perfs?: Record<string, [number, number, number]> }>>("labels.json");
const top = load<Record<string, string[]>>("top.json");
const cand = load<{ imp: [string, number][]; new: [string][]; gap: [string, string, number, string, number][]; pool: string[] }>("cand.json");
const rows = new Map(load<{ k: string; rating: number }[]>("rows.json").map((x) => [x.k, x.rating]));
const hist = load<Record<string, number | null>>("history.json");
const ok = (k: string) => !labels[k] || labels[k]!.mark === "clean";
const puzzlers = [...rows].filter(([k]) => (labels[k]?.perfs?.puzzle?.[2] ?? 0) >= 300).map(([k, r]) => ({ k, d: labels[k]!.perfs!.puzzle![0] - r })).sort((a, b) => b.d - a.d);
const kinds: Record<string, Set<string>> = {
  ...Object.fromEntries(Object.entries(top).filter(([k]) => k !== "control").map(([k, v]) => [k, new Set(v.filter(ok))])),
  "new and strong": new Set(cand.new.map((x) => x[0]).filter((k) => labels[k]?.mark === "clean" && labels[k]!.created! >= Date.parse("2025-08-02"))),
  back: new Set(Object.entries(hist).filter(([, d]) => d !== null && d >= 365).map(([k]) => k)),
  improver: new Set(cand.imp.map((x) => x[0]).filter(ok)),
  "one speed": new Set(cand.gap.filter((x) => x[2] - x[4] >= 400).map((x) => x[0]).filter(ok)),
  tactics: new Set(puzzlers.slice(0, Math.ceil(puzzlers.length / 33)).map((x) => x.k).filter(ok)),
};
interface P { k: string; sp: number; half: number; games: number[][]; rating: number; pool: boolean }
const people: P[] = [];
const pool = new Set(cand.pool);
const all = new Set([...pool, ...Object.values(kinds).flatMap((s) => [...s])]);
for (const f of readdirSync(`${dir}/feat`))
  for await (const l of createInterface({ input: createReadStream(`${dir}/feat/${f}`) })) {
    const x = JSON.parse(l) as Person;
    if (!all.has(x.k)) continue;
    const at = kinds.improver!.has(x.k) ? cand.imp.find((y) => y[0] === x.k)![1] : 1;
    const g = x.games.filter((y) => y.n >= at);
    const n = new Map<string, number>();
    for (const y of g) n.set(y.speed, (n.get(y.speed) ?? 0) + 1);
    const speed = [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
    const main = g.filter((y) => y.speed === speed).slice(0, 30);
    if (main.length >= 25) people.push({ k: x.k, sp: SP.indexOf(speed!), half: fnv1a(x.k + "#rec") & 1 ? 1 : 0, rating: quantile(main.map((y) => y.rating), 0.5), games: main.map((y) => y.f.rec.filter((t) => t >= 0.15)), pool: pool.has(x.k) });
  }
const P = people.filter((p) => p.pool && ok(p.k));
const weights = [0, 1].map((half) => [0, 1, 2].map((sp) => {
  const n = EDGE.map(() => 0.5).concat(0.5);
  for (const p of P) if (p.half !== half && p.sp === sp) { const c = p.games.flat(); for (const t of c) n[bin(t)]! += Math.min(1, 20 / c.length); }
  const t = n.reduce((a, b) => a + b, 0);
  return n.map((x, i) => Math.max(-3, Math.min(3, Math.log(RELAY[i]! / (x / t)))));
}));
const score = (p: P, k: number, late = 0) => p.games.slice(0, k).flat().reduce((t, x) => t + weights[p.half]![p.sp]![bin(x + late)]!, 0);
console.log(`${P.length} people in the pool, ${mean(P.map((p) => p.games.flat().length / p.games.length)).toFixed(2)} recaptures a game`);
console.log("| Who | people | " + [10, 30].map((k) => `over after ${k} games, bar 10 per 1,000 / 1 per 1,000`).join(" | ") + " | average evidence after 30 |\n|---|---|---|---|---|");
const over = (g: P[], k: number, q: number) => g.filter((p) => score(p, k) > bars[`${p.half}|${k}|${q}`]!);
const bars: Record<string, number> = {};
for (const half of [0, 1]) for (const k of [10, 30]) for (const q of [0.99, 0.999]) bars[`${half}|${k}|${q}`] = quantile(P.filter((p) => p.half !== half).map((p) => score({ ...p, half }, k)), q);
const line = (name: string, g: P[]) => console.log(`| ${name} | ${g.length} | ${[10, 30].map((k) => [0.99, 0.999].map((q) => `${over(g, k, q).length}`).join(" / ")).join(" | ")} | ${mean(g.map((p) => score(p, 30))).toFixed(1)} |`);
line("pool", P);
for (const [sp, s] of SP.entries()) line(`pool, ${s}`, P.filter((p) => p.sp === sp));
for (const [a, b] of [[0, 1000], [1000, 1300], [1300, 1600], [1600, 1900], [1900, 2200], [2200, 4000]]) line(`pool, rated ${a} to ${b}`, P.filter((p) => p.rating >= a! && p.rating < b!));
for (const [n, s] of Object.entries(kinds)) line(n, people.filter((p) => s.has(p.k)));
// How steady a person is: of the people over the 10 per 1,000 bar in games 1 to 15, how many are over it again in games 16 to 30?
{
  const part = (p: P, from: number) => ({ ...p, games: p.games.slice(from, from + 12) });
  const bar = [0, 1].map((half) => quantile(P.filter((p) => p.half !== half).map((p) => score({ ...part(p, 0), half }, 12)), 0.99));
  const hit = (p: P, from: number) => score(part(p, from), 12) > bar[p.half]!;
  const a = P.filter((p) => hit(p, 0));
  console.log(`over the bar in games 1 to 12: ${a.length}; of them over it again in games 13 to 24: ${a.filter((p) => hit(p, 12)).length}; of everybody in games 13 to 24: ${P.filter((p) => hit(p, 12)).length}`);
  // The rule tried: against the person's own pace. Their middle recapture over their middle ordinary move is what slow hands keep steady.
}
// Somebody passing every recapture along by hand in about 5 s (spread 0.5): found at the same bars.
{
  let s = 11;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const nrm = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  for (const share of [1, 0.4, 0.2]) {
    const U = P.slice(0, 2000).map((p) => ({ ...p, games: p.games.map((g) => g.map((t) => (rnd() < share ? 5 * Math.exp(0.5 * nrm()) : t))) }));
    line(`by hand, ${share * 100}% of them (made up times)`, U);
  }
}
