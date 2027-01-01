/**
 * The two-game rule as decided (the director, Jan 1): the pool rests on the odds over both games. Each engine is counted by a fit that
 * never met it (the modern Stockfishes are left out together), at bars for 1 honest pair of games in 10,000, 50,000 and 200,000, with the
 * ways to spare people who learned openings past our book, the hard kinds of honest people, and how long an honest person stays pooled.
 *   DATA=<J5's files> EDGE=<J4's even half> ANTICHEAT_MONTH=2026-07 [GAME=1] npx tsx packages/sim/scripts/anticheat-real/two-games-rule.ts
 */
import { edgeGames, engineGames, fitOf, odds, prepared, type Fit, type Game, type Honest, type Move } from "./two-games.ts";
import { julyGames, pairs, pc } from "./two-games-read.ts";

const j5 = engineGames(process.env.DATA!);
const ready = j5.filter((g) => g.n < 2 && g.full);
const ENGINES = Object.keys(ready[0]!.by).filter((k) => k !== "own" && k !== "Stockfish 16, deep");
const MODERN = ["our judge", "Stockfish 19, full network", "Stockfish 16, phone"];
const withWon = (g: Honest) => g.full || !!process.env.PARTIAL;
const honest: Honest[] = [...edgeGames(process.env.EDGE!).filter(withWon), ...julyGames(), ...ready.map((g) => ({ ...g, by: { own: g.by.own!, best: g.by["our judge"]! }, kind: "September" }))];
const hp = pairs(honest);
const users = pairs(ready);
const people = new Map(honest.map((g) => [g.who, g.kind]));
console.log(`honest: ${people.size} people, ${honest.length} games, ${hp.length} pairs of games in a row; ${users.length} people with each engine's moves put in, two games each\n`);

/** The ways to read two games. `all`: every move; else the moves past each game's first few must say so too. */
type Way = { name: string; late: number; need: number };
const WAYS: Way[] = [
  { name: "every move", late: 0, need: 0 },
  { name: "and past each game's first 4: 4", late: 4, need: 4 },
  { name: "and past each game's first 8: 1.5", late: 8, need: 1.5 },
  { name: "and past each game's first 8: 3", late: 8, need: 3 },
  { name: "and past each game's first 8: a third of the bar", late: 8, need: -1 / 3 },
  { name: "and past each game's first 8: half of the bar", late: 8, need: -1 / 2 },
  { name: "and past each game's first 12: 1.5", late: 12, need: 1.5 },
];
const sum = (ms: readonly Move[], f: Fit) => ms.reduce((t, m) => t + odds(m, f), 0);
const late = (a: readonly Move[], b: readonly Move[], n: number, f: Fit) => (a.length > n || b.length > n ? sum(a.slice(n), f) + sum(b.slice(n), f) : -Infinity);
const hit = (a: readonly Move[], b: readonly Move[], f: Fit, bar: number, w: Way) => sum(a, f) + sum(b, f) > bar && (!w.late || late(a, b, w.late, f) > (w.need < 0 ? -w.need * bar : w.need));
/** The honest tail past its 99th percentile: where it starts and its scale (by person: each person's pairs weigh one in all). */
function tail(f: Fit, set: readonly [Honest, Honest][]): { at: (per: number) => number; top: number[]; q: number; beta: number } {
  const v = set.map(([a, b]) => sum(a.by.own!, f) + sum(b.by.own!, f)).sort((x, y) => y - x);
  const k = Math.max(5, Math.round(v.length / 100));
  const q = v[k]!;
  const beta = v.slice(0, k).reduce((t, x) => t + x - q, 0) / k;
  return { at: (per) => q + beta * Math.log((k / v.length) * per), top: v.slice(0, 5), q, beta };
}
// (The fit's people are J5's even numbers; the engine users counted are the odd ones, then the other way round.)
const families = (e: string) => (MODERN.includes(e) ? ENGINES.filter((x) => !MODERN.includes(x)) : ENGINES.filter((x) => x !== e));
const fitted = new Map<string, Fit>();
const fitFor = (e: string | null, h: number): Fit => {
  const names = e === null ? ENGINES : families(e);
  const k = names.join() + h;
  return fitted.get(k) ?? fitted.set(k, fitOf(ready.filter((g) => g.p % 2 !== h), names)).get(k)!;
};
const PERS = [10_000, 50_000, 200_000];
const whole = fitFor(null, 0);
const t = tail(whole, hp);
console.log(`honest pairs, the fit on every engine: the highest ${t.top.map((x) => x.toFixed(1)).join(", ")}; 1 in 100 past ${t.q.toFixed(1)}, scale ${t.beta.toFixed(2)}\n`);
console.log(`Pooled after game 2, each engine by a fit that never met it\n| Honest pairs over it (fitted) | Bar | Way | ${ENGINES.join(" | ")} | Honest people over it | Learned 4 / 8 / 12 moves past the book, pairs over it |\n|---|---|---|${ENGINES.map(() => "---|").join("")}---|---|`);
for (const per of PERS)
  for (const w of WAYS) {
    const row = ENGINES.map((e) => {
      const n = [0, 1].map((h) => { const f = fitFor(e, h); const bar = tail(f, hp).at(per); const u = users.filter(([g]) => g.p % 2 === h); return [u.filter(([a, b]) => hit(a.by[e]!, b.by[e]!, f, bar, w)).length, u.length] as const; });
      return pc(n[0]![0] + n[1]![0], n[0]![1] + n[1]![1]);
    });
    const bar = t.at(per);
    const over = hp.filter(([a, b]) => hit(a.by.own!, b.by.own!, whole, bar, w));
    console.log(`| 1 in ${per.toLocaleString("en-US")} | ${bar.toFixed(1)} | ${w.name} | ${row.join(" | ")} | ${new Set(over.map(([a]) => a.who)).size} of ${people.size} | ${[4, 8, 12].map((n) => pc(hp.filter(([a, b]) => hit(prepared(a, n), prepared(b, n), whole, bar, w)).length, hp.length)).join(" / ")} |`);
  }
console.log("\nHonest people by kind, the fit on every engine\n| Kind | People | Pairs | Highest pair | Wrongly pooled over 100 games, per 1,000 (fitted on the kind's own tail): 1 in 10,000 / 50,000 / 200,000 |\n|---|---|---|---|---|");
for (const kind of ["everybody", ...new Set(people.values())]) {
  const set = kind === "everybody" ? hp : hp.filter(([a]) => a.kind === kind);
  if (set.length < 20) continue;
  const k = tail(whole, set);
  const share = Math.max(5, Math.round(set.length / 100)) / set.length;
  console.log(`| ${kind} | ${new Set(set.map(([a]) => a.who)).size} | ${set.length} | ${k.top[0]!.toFixed(1)} | ${PERS.map((per) => (1000 * (1 - Math.exp(-99 * share * Math.exp(-Math.max(0, t.at(per) - k.q) / k.beta)))).toFixed(1)).join(" / ")} |`);
}
