/**
 * How soon an engine on every move shows, from first-games.ts's moves: `one`, the live rules game by game, why game 1 isn't enough, and the
 * odds after one and two games beside the highest any honest player reached. Prints rates only.
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/first-read.ts one
 */
import { readFileSync, readdirSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelMixture, mixtureFit } from "@chessroyale/anticheat";
import { CACHE } from "./common.ts";
import type { G, M, P } from "./first-games.ts";

const D = FAIRPLAY.duel;
export const read = (): P[] => readdirSync(CACHE).filter((f) => /^first-\d+of\d+\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(CACHE + f, "utf8")) as P[]);
export const BANDS: [string, number, number][] = [["under 1200", 0, 1200], ["1200s", 1200, 1500], ["1500s", 1500, 1800], ["1800s", 1800, 2100], ["2100 to 2380", 2100, 2380], ["past the range", 2380, 9999]];
export const mix = (ms: readonly M[]) => duelMixture(ms.map((m) => ({ ratio: m[1], crit: !!m[2] }))).evidence;
/** Every move the engine's: the sum with no allowance for a share of their own. */
export const all = (ms: readonly M[]) => ms.reduce((t, m) => t + Math.log(m[1]), 0);
/** The chance a person at the level plays this many near the best or more, in these positions (base-10 log, below 0). */
export function chance(ms: readonly M[]): number {
  let d = [1];
  for (const m of ms) {
    const next = new Array<number>(d.length + 1).fill(0);
    d.forEach((x, k) => {
      next[k]! += x * (1 - m[4]);
      next[k + 1]! += x * m[4];
    });
    d = next;
  }
  return Math.log10(d.slice(ms.filter((m) => m[6] === 0).length).reduce((a, b) => a + b, 0));
}
export const later = (ms: readonly M[]) => Math.max(mix(ms.slice(D.guard.after)), mixtureFit(ms.slice(D.guard.after).map((m) => m[3])).evidence);
export const pct = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : "–");
export const q = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))] ?? NaN;

/** The people of a line: who, and its games' kind. */
export const groups = (ps: P[]): [string, P[]][] => {
  const r = ps.filter((p) => p.set === "R" && p.split === 1 && (p.alt || p.rating >= 2380));
  return [["all within the range", r.filter((p) => p.rating < 2380)], ...BANDS.map(([n, a, b]): [string, P[]] => [n, r.filter((p) => p.rating >= a && p.rating < b)]), ["new accounts (their first games)", ps.filter((p) => p.set === "N")]];
};
/** Fresh starts: every fifth game (a new account's first game only). */
const starts = (p: P, kind: string) => p.kinds[kind]!.live.filter(([at, l]) => l.length === 5 && (p.set !== "N" || at === 0));

function one(ps: P[]): void {
  for (const kind of ["every move", "own"]) {
    console.log(`\n${kind}: the live rules after game 1 / 2 / 3 / 4 / 5\n| who | players | starts | counted moves a game, median (10th to 90th) | of all their moves after the book | at review | at watch or review |\n|---|---|---|---|---|---|---|`);
    for (const [name, g] of groups(ps)) {
      const s = g.flatMap((p) => starts(p, kind).map(([, l]) => l));
      const games = g.flatMap((p) => p.kinds[kind]!.games);
      const c = games.map((x) => x.ms.length);
      const by = (f: (l: string) => boolean) => [1, 2, 3, 4, 5].map((k) => pct(s.filter((l) => l.slice(0, k).some(f)).length, s.length)).join(" / ");
      console.log(`| ${name} | ${g.length} | ${s.length} | ${q(c, 0.5)} (${q(c, 0.1)} to ${q(c, 0.9)}) | ${pct(c.reduce((a, b) => a + b, 0), games.reduce((t, x) => t + x.judged, 0))} | ${by((l) => l === "review")} | ${by((l) => l !== "none")} |`);
    }
  }
  console.log(`\nEvery move, not at review after one game: why (each game counted once, as a first game)\n| who | games | at review | past the range | under ${D.fast.minCounted} moves, evidence ${D.fast.one}+ | under ${D.fast.minCounted}, evidence under ${D.fast.one} | ${D.fast.minCounted}+ moves, evidence under ${D.fast.one} | the later-moves guard | no counted move |\n|---|---|---|---|---|---|---|---|---|`);
  for (const [name, g] of groups(ps)) {
    const n: Record<string, number> = {};
    const games = g.flatMap((p) => (p.set === "N" ? p.kinds["every move"]!.games.slice(0, 1) : p.kinds["every move"]!.games));
    for (const x of games) {
      const e = mix(x.ms);
      const k = x.above ? "above" : !x.ms.length ? "zero" : x.ms.length < D.fast.minCounted ? (e >= D.fast.one ? "minHigh" : "minLow") : e < D.fast.one ? "low" : later(x.ms) < D.guard.evidence ? "guard" : "yes";
      n[k] = (n[k] ?? 0) + 1;
    }
    console.log(`| ${name} | ${games.length} | ${["yes", "above", "minHigh", "minLow", "low", "guard", "zero"].map((k) => pct(n[k] ?? 0, games.length)).join(" | ")} |`);
  }
  const line = (name: string, gs: G[][], top = false) => {
    const cell = (k: number, f: (ms: M[]) => number, low = false) => {
      const xs = gs.flatMap((g) => g.slice(0, g.length - k + 1).map((_, i) => f(g.slice(i, i + k).flatMap((x) => x.ms))));
      return top ? `${(low ? Math.min(...xs) : Math.max(...xs)).toFixed(1)} (1 in 1,000: ${q(xs, low ? 0.001 : 0.999).toFixed(1)})` : `${q(xs, 0.5).toFixed(1)} (${q(xs, low ? 0.9 : 0.1).toFixed(1)} to ${q(xs, low ? 0.1 : 0.9).toFixed(1)})`;
    };
    console.log(`| ${name} | ${gs.length} | ${gs.flat().length} | ${cell(1, mix)} | ${cell(2, mix)} | ${cell(1, all)} | ${cell(2, all)} | ${cell(1, chance, true)} | ${cell(2, chance, true)} |`);
  };
  console.log(`\nThe odds toward an engine: natural log of how much likelier, then the person's own chance (10 to the power)\n| who | players | games | our evidence, one game | two in a row | every move the engine's, one | two | a person's chance of it, one | two |\n|---|---|---|---|---|---|---|---|---|`);
  for (const [name, g] of groups(ps)) line(`${name}: every move, median (10th to 90th)`, g.map((p) => p.kinds["every move"]!.games));
  const honest: [string, P[]][] = [["at random, in the range", ps.filter((p) => p.set === "R" && p.rating < 2380)], ...BANDS.map(([n, a, b]): [string, P[]] => [n, ps.filter((p) => p.set === "R" && p.rating >= a && p.rating < b)]), ["improvers", ps.filter((p) => p.set === "I")], ["new accounts", ps.filter((p) => p.set === "N")], ["rated 200 under their strength", ps.filter((p) => p.set === "U")]];
  for (const [name, g] of honest) line(`honest, ${name}: the highest`, g.map((p) => p.kinds.own!.games), true);
  const ms = ps.filter((p) => p.alt && p.rating < 2380).flatMap((p) => p.kinds["every move"]!.games.flatMap((g) => g.ms));
  const o = [0, 1, 2].map((k) => ms.filter((m) => m[6] === k).length);
  console.log(`\nAnother engine's first choice, ${ms.length} moves: our judge's own first ${pct(ms.filter((m) => m[7] === 1).length, ms.length)}, near its best ${pct(o[0]!, ms.length)}, good ${pct(o[1]!, ms.length)}, a mistake ${pct(o[2]!, ms.length)}. What a near-best move adds on average: ours first ${avg(ms.filter((m) => m[6] === 0 && m[7] === 1))}, not ours first ${avg(ms.filter((m) => m[6] === 0 && m[7] !== 1))}; a good one ${avg(ms.filter((m) => m[6] === 1))}, a mistake ${avg(ms.filter((m) => m[6] === 2))}.`);
  const own = ps.filter((p) => p.set === "R" && p.rating < 2380).flatMap((p) => p.kinds.own!.games.flatMap((g) => g.ms));
  console.log(`The person's moves, ${own.length}: near the best ${pct(own.filter((m) => m[6] === 0).length, own.length)}, priced at ${pct(own.reduce((t, m) => t + m[4], 0), own.length)}.`);
}
const avg = (ms: M[]) => (ms.reduce((t, m) => t + Math.log(m[1]), 0) / ms.length).toFixed(2);
if (process.argv[1]?.endsWith("first-read.ts") && process.argv[2] === "one") one(read());
