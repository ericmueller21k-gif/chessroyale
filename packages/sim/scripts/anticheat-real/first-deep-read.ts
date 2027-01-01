/**
 * What the deep check says of a whole game (first-deep.ts, first-other.ts): the evidence after one and two games for an engine on every
 * move, by which moves it reads, for two cheaters' engines (the big network's, the small one's), beside honest people's own games, the
 * ones that look most like an engine's among them (first-near). Each move: the engine's chance of a move of this rank here (fitted on the
 * other half of the people) over a person's chance of this very move (Maia at the level). Prints rates only.
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/first-deep-read.ts
 */
import { readFileSync, readdirSync } from "node:fs";
import { CACHE } from "./common.ts";
import { pct, q } from "./first-read.ts";
import type { DeepPly } from "./first-deep.ts";
import type { OtherPly } from "./first-other.ts";

type Row = [string, number, number?];
interface L {
  id: string;
  n: number;
  rating: number;
  level: number;
  plies: DeepPly[];
}
const lines = <T>(re: RegExp) => readdirSync(CACHE).filter((f) => re.test(f)).flatMap((f) => readFileSync(CACHE + f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T));
const deep = lines<L>(/^first-deep-\d+\.jsonl$/);
const near = lines<L>(/^first-near-\d+\.jsonl$/);
const other = new Map(lines<{ id: string; plies: OtherPly[] }>(/^first-other-\d+\.jsonl$/).map((o) => [o.id, new Map(o.plies.map((p) => [p.ply, p]))]));
const value = (s: Row) => (s[2] !== undefined ? (s[2] > 0 ? 10 - s[2] / 1000 : -10 - s[2] / 1000) : s[1]);
const sorted = (s: readonly Row[]) => [...s].sort((a, b) => value(b) - value(a));
/** A move's rank (1 the best) and its loss in points among the scored ones; a move scored apart is placed by its loss from the same best. */
function placed(s: readonly Row[], mv: string, apart: readonly Row[] | null = null): { rank: number; loss: number } | null {
  const o = sorted(s);
  const i = o.findIndex((x) => x[0] === mv);
  if (i >= 0) return { rank: i + 1, loss: 100 * (o[0]![1] - o[i]![1]) };
  const a = apart && sorted(apart);
  const k = a ? a.findIndex((x) => x[0] === mv) : -1;
  if (!a || k < 0) return null;
  const loss = 100 * (a[0]![1] - a[k]![1]);
  return { rank: k === 0 ? 1 : 1 + o.filter((x) => 100 * (o[0]![1] - x[1]) < loss || x[0] === o[0]![0]).length, loss };
}
export type Kind = "counted" | "plain" | "won";
/** One move of a game, read: what kind of position, the best's lead in points, how many moves keep the best's worth, and the move's odds. */
interface Read {
  kind: Kind;
  gap: number;
  top: number;
  keep: number;
  rank: number;
  loss: number;
  person: number;
}
const chance = (p: DeepPly, mv: string) => p.maia.find((x) => x[0] === mv)?.[1] ?? 0.5 * Math.max(0.005, 1 - p.maia.reduce((t, x) => t + x[1], 0));
export type Who = "own" | "big" | "small";
function reads(l: L, who: Who, device = false): Read[] {
  const o = other.get(l.id);
  return l.plies.flatMap((p): Read[] => {
    const x = o?.get(p.ply);
    const mv = who === "own" ? p.own : who === "big" ? p.alt : x?.lite;
    if (!mv || (device && !x)) return [];
    const s = device && x?.j ? x.j : p.s;
    const at = placed(s, mv, device ? null : (x?.s ?? null));
    if (!at) return [];
    const b = sorted(s);
    const gap = b.length > 1 ? (value(b[0]!) > 1 && value(b[1]!) <= 1 ? 100 * (1 - b[1]![1]) : 100 * (b[0]![1] - b[1]![1])) : 99;
    return [{ kind: p.skip === null ? "counted" : p.skip === "decided" ? "won" : "plain", gap, top: b[0]![1], keep: b.filter((y) => 100 * (b[0]![1] - y[1]) <= 1).length, ...at, person: chance(p, mv) }];
  });
}
const bin = (r: Read) => (r.kind === "won" ? 4 : 0) + (r.gap < 1 ? 0 : r.gap < 3 ? 1 : r.gap < 8 ? 2 : 3);
const person = (l: L) => l.id.slice(0, l.id.lastIndexOf(":"));
const people = [...new Set([...deep, ...near].map(person))].sort();
const half = new Map(people.map((p, i) => [p, i % 2]));
type Fit = number[][];
const fit = (not: number, who: Who[], device = false): Fit => {
  const c = Array.from({ length: 8 }, () => [3, 1, 1, 1]);
  for (const l of deep) if (half.get(person(l)) !== not) for (const w of who) for (const r of reads(l, w, device)) c[bin(r)]![Math.min(3, r.rank - 1)]!++;
  return c.map((r) => r.map((x, i) => x / r.reduce((a, b) => a + b, 0) / (i === 3 ? 3 : 1)));
};
const FLOOR = Number(process.env.FLOOR ?? 0.05);
const FITS = [fit(0, ["big", "small"]), fit(1, ["big", "small"])];
const DEVICE = [fit(0, ["big", "small"], true), fit(1, ["big", "small"], true)];
const odds = (r: Read, f: Fit) => Math.log(0.05 + 0.95 * (f[bin(r)]![Math.min(3, r.rank - 1)]! / Math.max(FLOOR, r.person)));
type Use = (r: Read) => boolean;
const USES: [string, Use, boolean][] = [
  ["today's moves", (r) => r.kind === "counted", false],
  ["+ only moves and recaptures", (r) => r.kind !== "won", false],
  ["+ won, to 98.5%", (r) => r.kind !== "won" || r.top <= 0.985, false],
  ["+ won, to 99.5%", (r) => r.kind !== "won" || r.top <= 0.995, false],
  ["+ won, where several moves keep it", (r) => r.kind !== "won" || r.keep >= 2, false],
  ["+ won, all", () => true, false],
  ["+ won, all, a device's numbers there", () => true, true],
];
const q3 = (x: number[]) => [0.1, 0.5, 0.9].map((y) => q(x, y).toFixed(1)).join(" / ");
function main(): void {
  console.log(`${deep.length} games of ${new Set(deep.map(person)).size} people; another engine's pass on ${deep.filter((l) => other.has(l.id)).length}; ${near.length} honest games nearest an engine's, of ${new Set(near.map(person)).size} people`);
  const done = deep.filter((l) => other.has(l.id));
  console.log("\n| position | moves a game | first / second / third choice: theirs | the big network's | the small one's | a person's chance of it, median: theirs | big | small | odds a move, mean: theirs | big | small |\n|---|---|---|---|---|---|---|---|---|---|---|");
  for (const k of ["counted", "plain", "won"] as Kind[]) {
    const rs = (["own", "big", "small"] as Who[]).map((w) => done.flatMap((l) => reads(l, w).filter((r) => r.kind === k).map((r) => ({ r, e: odds(r, FITS[half.get(person(l))!]!) }))));
    console.log(`| ${k} | ${(rs[0]!.length / done.length).toFixed(1)} | ${rs.map((x) => [1, 2, 3].map((n) => pct(x.filter((y) => y.r.rank === n).length, x.length)).join(" / ")).join(" | ")} | ${rs.map((x) => q(x.map((y) => y.r.person), 0.5).toFixed(2)).join(" | ")} | ${rs.map((x) => (x.reduce((t, y) => t + y.e, 0) / x.length).toFixed(2)).join(" | ")} |`);
  }
  for (const games of [1, 2]) {
    console.log(`\nAfter ${games} game${games > 1 ? "s" : ""} | moves read | big network, 10th / median / 90th | small | at 8+: big, small | at 6+ | honest, the same people: median, highest | honest, nearest an engine's: median, highest, second |\n|---|---|---|---|---|---|---|---|`);
    for (const [name, use, device] of USES) {
      const sum = (ls: L[], w: Who) => {
        const by = new Map<string, { n: number; v: number; c: number }[]>();
        for (const l of ls) {
          const r = reads(l, w, device).filter(use);
          (by.get(person(l)) ?? by.set(person(l), []).get(person(l))!).push({ n: l.n, v: r.reduce((t, x) => t + odds(x, (device ? DEVICE : FITS)[half.get(person(l))!]!), 0), c: r.length });
        }
        return [...by.values()].flatMap((g) => {
          const o = g.sort((a, b) => a.n - b.n);
          return games === 1 ? o : o.slice(1).flatMap((x, i) => (x.n === o[i]!.n + 1 ? [{ n: x.n, v: x.v + o[i]!.v, c: x.c + o[i]!.c }] : []));
        });
      };
      const [own, big, small, hon] = [sum(done, "own"), sum(done, "big"), sum(done, "small"), device ? [] : sum(near, "own")].map((x) => x.map((y) => y.v));
      const c = sum(done, "own").map((x) => x.c);
      const over = (b: number) => `${pct(big!.filter((x) => x >= b).length, big!.length)}, ${pct(small!.filter((x) => x >= b).length, small!.length)}`;
      const s = [...hon!].sort((a, b) => b - a);
      console.log(`| ${name} | ${q(c, 0.5)} | ${q3(big!)} | ${q3(small!)} | ${over(8)} | ${over(6)} | ${q(own!, 0.5).toFixed(1)}, ${Math.max(...own!).toFixed(1)} | ${s.length ? `${q(s, 0.5).toFixed(1)}, ${s[0]!.toFixed(1)}, ${(s[1] ?? NaN).toFixed(1)}` : "–"} |`);
    }
  }
}
main();
