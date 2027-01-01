/**
 * Runs of 2 to 6 games in a row (the director, Jan 1): what each length's bar costs honest people, those read below their strength first
 * (they lean the same way every game, so a longer run is where they'd be caught wrongly), and how many games each engine's users last.
 * Honest careers are 100 games drawn from each person's own, their results drawn with them, with the live rule's lift (`results`). One
 * speed, switching: settled at their weaker speed's rating, playing only the stronger one from now on, the rating climbing as they win.
 *   DATA=<J5's files> EDGE=<J4's even half> ANTICHEAT_MONTH=2026-07 [BARS=9.6,13.5,...] npx tsx packages/sim/scripts/anticheat-real/two-games-runs.ts
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameOdds, duelOdds } from "@chessroyale/anticheat";
import { pc } from "./two-games-read.ts";
import { ALONE, hardAt, input, july, tail, users, type Side } from "./two-games-raw.ts";

const o = FAIRPLAY.duel.odds;
/** FIT=<JSON>: another fit in the rule's place (two-games-second.ts prints one). */
const READ = { ...ALONE, odds: { ...o, ...(process.env.FIT ? { fit: JSON.parse(process.env.FIT) } : {}) } } as unknown as typeof FAIRPLAY.duel;
const BARS = (process.env.BARS?.split(",").map(Number) ?? o.bars) as readonly number[];
const LENGTHS = BARS.map((_, i) => i + 2);
type Odds = [all: number, late: number];
let seed = 11;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const by = (v: readonly Side[]) => { const m = new Map<string, Side[]>(); for (const g of v) (m.get(g.who) ?? m.set(g.who, []).get(g.who)!).push(g); return m; };
const oddsOf = (g: Side): Odds | null => { const x = duelGameOdds(input(g), READ); return x && [x.evidence, x.late]; };

/** A person's games to draw from: at the level they're read at, and (for a switch) at their true one, with the gap between. */
interface Person { kind: string; games: { low: Odds; right: Odds; gap: number }[] }
const people: Person[] = [];
const other = new Map(hardAt(true).map((g) => [`${g.who}|${g.n}`, g]));
const add = (kind: string, v: readonly Side[], low?: Map<string, Side>) => {
  const games = v.flatMap((g) => { const r = oddsOf(g); const w = low?.get(`${g.who}|${g.n}`); const l = low ? w && oddsOf(w) : r; return r && l ? [{ right: r, low: l, gap: w ? g.level! - w.level! : 0 }] : []; });
  if (games.length >= 6) people.push({ kind, games });
};
for (const v of by(hardAt(false)).values()) { add(v[0]!.kind, v); if (v[0]!.kind === "one speed") add("one speed, switching", v, other); }
for (const v of by(users.get("as they played")!).values()) add("September", v);
const few = by([...(process.env.ANTICHEAT_MONTH ? july() : [])]).size;

const q = Math.log(10) / 400;
const RD2 = 60 * 60;
/** How far each run of a career is past its bar (its later moves too), by length; `lift`: with the results' lift. */
function career(p: Person, lift: boolean): number[][] {
  const out: number[][] = LENGTHS.map(() => []);
  const last: number[] = Array.from({ length: 10 }, () => (rnd() < 0.5 ? 0.5 : -0.5));
  const e: Odds[] = [];
  let up = 0;
  const behind = p.kind === "improver" ? 100 : 0;
  for (let n = 0; n < 100; n++) {
    const g = p.games[Math.floor(rnd() * p.games.length)]!;
    const left = p.kind === "one speed, switching" ? Math.max(0, g.gap - up) : 0;
    const w = g.gap ? left / g.gap : 0;
    e.push([g.right[0] + (g.low[0] - g.right[0]) * w, g.right[1] + (g.low[1] - g.right[1]) * w]);
    last.push((rnd() < 1 / (1 + 10 ** (-(left + behind) / 400)) ? 1 : 0) - 0.5);
    up += (q * RD2 * last.at(-1)!) / (1 + q * q * RD2 * 0.25);
    LENGTHS.forEach((k, i) => {
      if (e.length < k) return;
      const r = e.slice(-k);
      const before = last.slice(0, last.length - k).slice(-o.results.games).reduce((t, x) => t + x, 0);
      const bar = BARS[i]! + (lift ? Math.min(o.results.most, o.results.step * Math.max(0, before - o.results.free)) : 0);
      out[i]!.push(Math.min(r.reduce((t, x) => t + x[0], 0) - bar, r.reduce((t, x) => t + x[1], 0) - o.late.least));
    });
  }
  return out;
}
const DRAWS = 60;
/** Wrongly pooled per 1,000 people over 100 games, by each length alone (each length's tail past the top 1 in 100, carried on to the bar). */
function risks(ps: readonly Person[], lift: boolean): number[] {
  const all: number[][] = LENGTHS.map(() => []);
  for (const p of ps) for (let d = 0; d < DRAWS; d++) career(p, lift).forEach((v, i) => { for (const x of v) all[i]!.push(x); });
  return all.map((v) => 1000 * (1 - (1 - tail(v).past(0)) ** 99));
}
console.log(`Bars for ${LENGTHS.join(", ")} games: ${BARS.join(", ")}. ${people.length} entries with 6 or more games (July's ${few} people have two each and aren't here)\n| Honest people | People | ${LENGTHS.map((k) => `${k} games`).join(" | ")} | 3 or more together | With no lift: 2 games / 3 or more |\n|---|---|${LENGTHS.map(() => "---|").join("")}---|---|`);
for (const kind of ["all but the switch", ...new Set(people.map((p) => p.kind))]) {
  const ps = people.filter((p) => (kind === "all but the switch" ? p.kind !== "one speed, switching" : p.kind === kind));
  const [a, b] = [risks(ps, true), risks(ps, false)];
  const more = (v: number[]) => v.slice(1).reduce((t, x) => t + x, 0).toFixed(1);
  console.log(`| ${kind} | ${ps.length} | ${a.map((x) => x.toFixed(1)).join(" | ")} | ${more(a)} | ${b[0]!.toFixed(1)} / ${more(b)} |`);
}
console.log(`\n| An engine on every move | People | ${["2", "3", "4", "5", "6"].map((k) => `Pooled by game ${k}`).join(" | ")} | By game 6, two games in a row alone |\n|---|---|${"---|".repeat(6)}`);
const d = { ...READ, odds: { ...READ.odds, bars: [...BARS] } } as unknown as typeof FAIRPLAY.duel;
const two = { ...READ, odds: { ...READ.odds, bars: [BARS[0]!] } } as unknown as typeof FAIRPLAY.duel;
for (const [e, v] of users) {
  if (e === "as they played" || e === "Stockfish 16, deep") continue;
  const ps = [...by(v).values()].map((x) => x.sort((a, b) => a.n - b.n)).filter((x) => x.length >= 6 && x[5]!.n === 5);
  // (They win nearly every game: the ones before the run lift its bar, as they would live.)
  const caught = (x: Side[], k: number, s: typeof d) => Array.from({ length: k - 1 }, (_, i) => i + 2).some((m) => duelOdds(x.slice(0, m).reverse().map((g) => ({ ...input(g), score: 1, rating: 1500, opp: 1500, rd: 60, level: 1620 })), [], s).cross);
  console.log(`| ${e} | ${ps.length} | ${[2, 3, 4, 5, 6].map((k) => pc(ps.filter((x) => caught(x, k, d)).length, ps.length)).join(" | ")} | ${pc(ps.filter((x) => caught(x, 6, two)).length, ps.length)} |`);
}
