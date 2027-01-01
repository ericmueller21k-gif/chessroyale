/**
 * How many games it takes to pool somebody who plays an engine's move every time, by the 1 v 1 helper's rule (bar B: the odds over games in
 * a row past a bar one honest run in 50,000 passes, and the moves past each game's first 8 pointing to an engine too). Each run length
 * has its own bar, set on honest runs of that length; each engine is read by a fit that never met it, on the other half of the people.
 * A user is pooled at the first game where the last 2, 3, ... games pass their bar.
 *   DATA=<share.ts's files> EDGE=<J4's> [PER=50000] [SPLIT=1: one in PER for all the run lengths together] npx tsx packages/sim/scripts/anticheat-engines/games-to-catch.ts
 */
import { COUNTS, edgeGames, engineGames, fitOf, odds, prepared, type Fit, type Game, type Move } from "../anticheat-real/two-games.ts";

const LENGTHS = [2, 3, 4, 5, 6];
const PER = Number(process.env.PER ?? 50_000) * (process.env.SPLIT ? LENGTHS.length : 1);
const [CUT, NEED] = [8, 1.5];
/** FLOOR=0: never pooled on games that add up to a person's. */
const FLOOR = Number(process.env.FLOOR ?? -Infinity);
const counts = (g: Game): Game => ({ ...g, by: Object.fromEntries(Object.entries(g.by).map(([k, v]) => [k, v.filter((m) => COUNTS.has(m.why))])) });
const mine = engineGames(process.env.DATA!).filter((g) => g.full).map(counts);
const first = mine.filter((g) => g.n < 2);
const ENGINES = Object.keys(first[0]!.by).filter((k) => k !== "own" && k !== "first" && k !== "Stockfish 16, deep");
const MODERN = ["our judge", "Stockfish 19, full network", "Stockfish 16, phone"];
const honest = [...mine, ...(process.env.EDGE ? edgeGames(process.env.EDGE).filter((g) => g.full).map(counts) : [])];

const byWho = (gs: readonly Game[]) => { const m = new Map<string, Game[]>(); for (const g of gs) m.set(g.who, [...(m.get(g.who) ?? []), g]); for (const v of m.values()) v.sort((a, b) => a.n - b.n); return [...m.values()]; };
/** A person's runs of `k` games in a row. */
const runs = (gs: readonly Game[], k: number): Game[][] => byWho(gs).flatMap((v) => v.flatMap((_, i) => { const r = v.slice(i, i + k); return r.length === k && r[k - 1]!.n - r[0]!.n === k - 1 ? [r] : []; }));
const honestRuns = new Map(LENGTHS.map((k) => [k, runs(honest, k)]));
/** DRAWN=1: the bars from any `k` games of one person, 200 draws each, instead of `k` in a row: the same person's luck, far more of it. */
const DRAWN = !!process.env.DRAWN;
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const draws = (k: number): Game[][] => byWho(honest).filter((v) => v.length >= Math.max(6, k)).flatMap((v) => Array.from({ length: 200 }, () => { const left = [...v]; return Array.from({ length: k }, () => left.splice(Math.floor(rand() * left.length), 1)[0]!); }));
const barRuns = DRAWN ? new Map(LENGTHS.map((k) => [k, draws(k)])) : honestRuns;

const fitted = new Map<string, Fit>();
const fitFor = (e: string | null, h: number): Fit => {
  const names = ENGINES.filter((x) => e === null || (MODERN.includes(e) ? !MODERN.includes(x) : x !== e));
  const k = names.join() + h;
  return fitted.get(k) ?? fitted.set(k, fitOf(first.filter((g) => g.p % 2 !== h), names)).get(k)!;
};
const sum = (ms: readonly Move[], f: Fit) => ms.reduce((t, m) => t + odds(m, f), 0);
const total = (r: readonly (readonly Move[])[], f: Fit) => r.reduce((t, ms) => t + sum(ms, f), 0);
const bars = new Map<string, { bar: number; top: number; n: number }>();
/** The bar for a run of `k` games: the honest runs' highest 1%, carried on to one in PER. */
const barFor = (e: string | null, h: number, k: number) => {
  const key = `${e}|${h}|${k}`;
  const had = bars.get(key);
  if (had) return had;
  const f = fitFor(e, h);
  const once = new Map(honest.map((g) => [g, sum(g.by.own!, f)]));
  const v = barRuns.get(k)!.map((r) => r.reduce((t, g) => t + once.get(g)!, 0)).sort((a, b) => b - a);
  const c = Math.max(5, Math.round(v.length / 100));
  const beta = v.slice(0, c).reduce((t, x) => t + x - v[c]!, 0) / c;
  const out = { bar: Math.max(FLOOR, v[c]! + beta * Math.log((c / v.length) * PER)), top: v[0]!, n: v.length };
  bars.set(key, out);
  return out;
};
const over = (r: readonly (readonly Move[])[], f: Fit, bar: number) => total(r, f) > bar && total(r.map((ms) => ms.slice(CUT)), f) > NEED;

const N = Math.max(...LENGTHS);
const users = byWho(mine.filter((g) => g.n < N)).filter((v) => v.length === N && v.every((g, i) => g.n === i));
const engineUsers = users.filter((v) => v.every((g) => ENGINES.every((e) => g.by[e]?.length === g.by.own!.length)));
console.log(`${new Set(honest.map((g) => g.who)).size} honest people, ${honest.length} games; ${engineUsers.length} people with every engine's moves put into their first ${N} games (${users.length} with ${N} games)\n`);
console.log(`| Games in a row | Honest runs | The highest | Bar, 1 in ${PER.toLocaleString("en-US")} | Honest runs over it | Learned 4 / 8 / 12 moves past the book |\n|---|---|---|---|---|---|`);
for (const k of LENGTHS) {
  const f = fitFor(null, 0);
  const b = barFor(null, 0, k);
  const hr = honestRuns.get(k)!;
  const pc1 = (n: number) => `${((100 * n) / hr.length).toFixed(1)}%`;
  console.log(`| ${k} | ${b.n} | ${b.top.toFixed(1)} | ${b.bar.toFixed(1)} | ${hr.filter((r) => over(r.map((g) => g.by.own!), f, b.bar)).length} | ${[4, 8, 12].map((n) => pc1(hr.filter((r) => over(r.map((g) => prepared(g, n)), f, b.bar)).length)).join(" / ")} |`);
}
/** The game after which this user is pooled (0: not within the first N), reading runs of `lengths`. */
const pooledAt = (v: readonly Game[], e: string, lengths: readonly number[]): number => {
  const h = v[0]!.p % 2;
  for (let n = 2; n <= N; n++) for (const k of lengths) if (k <= n && over(v.slice(n - k, n).map((g) => g.by[e]!), fitFor(e, h), barFor(e, h, k).bar)) return n;
  return 0;
};
for (const [title, lengths] of [["any run of 2 to 6 games", LENGTHS], ["the last 2 games only", [2]]] as const) {
  console.log(`\nPooled by each game, reading ${title}\n| Engine | ${LENGTHS.map((n) => `Game ${n}`).join(" | ")} | Half by game | 9 in 10 by game |\n|---|${LENGTHS.map(() => "---|").join("")}---|---|`);
  for (const e of ENGINES) {
    const at = engineUsers.map((v) => pooledAt(v, e, lengths));
    const by = LENGTHS.map((n) => at.filter((x) => x && x <= n).length / at.length);
    const when = (s: number) => { const i = by.findIndex((x) => x >= s); return i < 0 ? `more than ${N}` : LENGTHS[i]; };
    console.log(`| ${e} | ${by.map((x) => `${Math.round(100 * x)}%`).join(" | ")} | ${when(0.5)} | ${when(0.9)} |`);
  }
}
