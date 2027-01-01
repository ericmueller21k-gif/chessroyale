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
interface P { k: string; sp: number; half: number; games: number[][]; rating: number; pool: boolean; /** Their middle ordinary move in these games (s). */ pace: number }
/** A tournament's "berserk" is half the clock and no increment, and features.ts counted the increment: what to take off again (RAW=1: nothing). */
const given = (y: Person["games"][number]) => { const [base, inc] = y.tc.split("+").map(Number) as [number, number]; return !process.env.RAW && y.clk[y.side]! <= base * 0.55 ? inc : 0; };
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
    if (main.length >= 25) people.push({ k: x.k, sp: SP.indexOf(speed!), half: fnv1a(x.k + "#rec") & 1 ? 1 : 0, rating: quantile(main.map((y) => y.rating), 0.5), games: main.map((y) => y.f.rec.map((t) => t - given(y)).filter((t) => t >= 0.15)), pool: pool.has(x.k), pace: Math.max(0.5, quantile(main.map((y) => y.f.mid * Number(y.tc.split("+")[0])), 0.5)) });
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
// Not circular: slow hands picked on games 1 to 12 alone (the slowest 1% and 5% of each clock), everybody read on their games from 13 on.
const LATE = process.env.LATE === "1";
if (LATE) {
  const mid = (p: P) => { const v = p.games.slice(0, 12).flat(); return v.length >= 8 ? mean(v) * 0.01 + quantile(v, 0.5) : null; };
  for (const [name, q] of [["slowest 1% in games 1 to 12", 0.01], ["slowest 5% in games 1 to 12", 0.05]] as const) kinds[name] = new Set([0, 1, 2].flatMap((sp) => { const g = P.filter((p) => p.sp === sp && mid(p) !== null).sort((a, b) => mid(b)! - mid(a)!); return g.slice(0, Math.floor(g.length * q)).map((p) => p.k); }));
  for (const p of people) p.games = p.games.slice(12);
}
// Three rules against flagging slow hands, each at its own bar for 10 and 1 honest people in 1,000: `seconds` as above; `by rating`, seconds
// against people of their clock AND rating; `own pace`, each recapture over the person's own middle move; `both`, seconds and own pace each
// over its bar for 10 in 1,000.
{
  const BAND = [1000, 1300, 1600, 1900, 9999];
  const band = (p: P) => BAND.findIndex((b) => p.rating < b);
  const RE = [0.15, 0.25, 0.35, 0.5, 0.7, 1, 1.4, 2, 3];
  const rb = (r: number) => RE.filter((e) => r >= e).length;
  // (By hand every move takes about as long as any other: a recapture is their middle move, give or take.)
  const HAND = Array.from({ length: RE.length + 1 }, (_, i) => Math.max(0.002, (i < RE.length ? phi(Math.log(RE[i]!) / 0.55) : 1) - (i ? phi(Math.log(RE[i - 1]!) / 0.55) : 0)));
  const fit = (g: P[], of: (p: P) => number[], n: number, hand: number[]) => {
    const c = Array.from({ length: n }, () => 0.5);
    for (const p of g) { const v = of(p); for (const b of v) c[b]! += Math.min(1, 20 / v.length); }
    const t = c.reduce((a, b) => a + b, 0);
    return c.map((x, i) => Math.max(-3, Math.min(3, Math.log(hand[i]! / (x / t)))));
  };
  const sec = (p: P) => p.games.flat().map(bin);
  const own = (p: P) => p.games.flat().map((t) => rb(t / p.pace));
  const W = [0, 1].map((half) => { const g = P.filter((p) => p.half !== half); return {
    s: [0, 1, 2].map((sp) => fit(g.filter((p) => p.sp === sp), sec, EDGE.length + 1, RELAY)),
    r: [0, 1, 2].map((sp) => BAND.map((_, b) => fit(g.filter((p) => p.sp === sp && band(p) === b), sec, EDGE.length + 1, RELAY))),
    o: [0, 1, 2].map((sp) => fit(g.filter((p) => p.sp === sp), own, RE.length + 1, HAND)),
  }; });
  const sum = (v: number[], w: number[]) => v.reduce((t, b) => t + w[b]!, 0);
  const R: Record<string, (p: P) => number> = { seconds: (p) => sum(sec(p), W[p.half]!.s[p.sp]!), "by rating": (p) => sum(sec(p), W[p.half]!.r[p.sp]![band(p)]!), "own pace": (p) => sum(own(p), W[p.half]!.o[p.sp]!) };
  const cut: Record<string, number> = {};
  for (const [n, f] of Object.entries(R)) for (const half of [0, 1]) for (const k of [0.99, 0.999]) cut[`${n}|${half}|${k}`] = quantile(P.filter((p) => p.half !== half).map((p) => f({ ...p, half })), k);
  const hit = (n: string, p: P, k: number): boolean => (n === "both" ? hit("seconds", p, 0.99) && hit("own pace", p, 0.99) : R[n]!(p) > cut[`${n}|${p.half}|${k}`]!);
  const NAMES = ["seconds", "by rating", "own pace", "both"];
  console.log(`\nAfter all their games, over the bar for 10 per 1,000 / 1 per 1,000 (both: one bar)\n| Who | people | ${NAMES.join(" | ")} |\n|${" --- |".repeat(6)}`);
  const row = (name: string, g: P[]) => console.log(`| ${name} | ${g.length} | ${NAMES.map((n) => (n === "both" ? `${g.filter((p) => hit(n, p, 0.99)).length}` : [0.99, 0.999].map((k) => g.filter((p) => hit(n, p, k)).length).join(" / "))).join(" | ")} |`);
  row("pool", P);
  BAND.forEach((b, i) => row(`pool, under ${b}`, P.filter((p) => band(p) === i)));
  for (const [n, v] of Object.entries(kinds)) row(n, people.filter((p) => v.has(p.k)));
  console.log(`evidence itself (not a bar): pool over 0: seconds ${P.filter((p) => R.seconds!(p) > 0).length}, over 3: ${P.filter((p) => R.seconds!(p) > 3).length}; mouse-slow over 3: ${people.filter((p) => kinds["mouse-slow"]!.has(p.k) && R.seconds!(p) > 3).length}; the bars for 10 and 1 in 1,000 stand at ${cut["seconds|0|0.99"]!.toFixed(0)} and ${cut["seconds|0|0.999"]!.toFixed(0)}`);
  let s = 11;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const nrm = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  for (const share of [1, 0.6, 0.4, 0.2]) row(`by hand, ${share * 100}% of them (made-up times)`, P.slice(0, 2000).map((p) => ({ ...p, pace: share > 0.5 ? Math.max(p.pace, 5) : p.pace, games: p.games.map((g) => g.map((t) => (rnd() < share ? 5 * Math.exp(0.5 * nrm()) : t))) })));
}
// How steady a person is: of the people over the 10 per 1,000 bar in games 1 to 15, how many are over it again in games 16 to 30?
{
  const part = (p: P, from: number) => ({ ...p, games: p.games.slice(from, from + 12) });
  const bar = [0, 1].map((half) => quantile(P.filter((p) => p.half !== half).map((p) => score({ ...part(p, 0), half }, 12)), 0.99));
  const hit = (p: P, from: number) => score(part(p, from), 12) > bar[p.half]!;
  const a = P.filter((p) => hit(p, 0));
  console.log(`over the bar in games 1 to 12: ${a.length}; of them over it again in games 13 to 24: ${a.filter((p) => hit(p, 12)).length}; of everybody in games 13 to 24: ${P.filter((p) => hit(p, 12)).length}`);
}
