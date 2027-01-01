/**
 * Games until the check's watch and review, by rating band, for the tutorial's graph: real players' own games, and the same games with an
 * engine's moves planted, a career of 30 drawn again from each player's own. The live rules, on the devices' numbers (no deep check), and
 * the same review kept only when the later moves agree (life-read.ts), and one prototype read at the bar `GRAPH_BAR` (adding-read.ts's tables print it). Prints rates only.
 *
 *   ANTICHEAT_MONTH=2026-07 GRAPH_SLOT=<i>/<n> npx tsx packages/sim/scripts/anticheat-real/graph-read.ts        (one part, to the cache)
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/graph-read.ts tables <n>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { mulberry32 } from "@chessroyale/core";
import { CACHE, fnv1a } from "./common.ts";
import { gameInput, replay } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { addedEvidence, gameSum } from "./choice-model.ts";
import { agrees } from "./life-read.ts";
import { mixtureFit } from "@chessroyale/anticheat";
import { counted, own, plant, PLANTED, READS, valued } from "./adding-read.ts";

const GAMES = 30;
/** The counted moves of each game that can't make a review by themselves. */
const CUTS = [4, 8];
/** Every rating Maia reads: all the players in one line. */
const ALL = "all, under 2380";
const BANDS: [string, number, number][] = [["800", 600, 1000], ["1500", 1350, 1650], ["2000", 1850, 2150], ["2500", 2400, 2600]];
const KINDS = [
  { name: "every move", on: () => true },
  { name: "40% of moves", on: (_n: number, _m: unknown, r: number) => r < 0.4 },
  { name: "30% of moves", on: (_n: number, _m: unknown, r: number) => r < 0.3 },
  { name: "critical moments", on: (_n: number, m: { human?: readonly number[] | null }) => 1 - m.human![0]! - m.human![1]! >= 0.5 },
  { name: "2nd or 3rd choice, 4 moves in 5", on: (_n: number, _m: unknown, r: number) => r < 0.8, pick: (r: number) => 1 + Math.floor(r * 2) },
] as Parameters<typeof plant>[1][];

interface Line {
  /** The half of the players: the held-out one's engine moves come from another engine than the judge (choice.ts `alt`), as a real one's do. */
  split: 0 | 1;
  band: string;
  kind: string;
  watch: number | null;
  review: number | null;
  /** The first review at which the later moves agree. */
  agreed: Record<string, number | null>;
  best: number[];
  /** Each game as the tutorial tells it: engine moves of all judged ones, and whether that game alone says an engine at 20 to 1. */
  games: { engine: number; judged: number; odd: boolean }[];
}
const ODD = 3;
const HALF = process.env.GRAPH_HALF;
async function part(i: number, n: number): Promise<void> {
  // (GRAPH_EXTRA: a local module's own kinds, `KINDS`.)
  const extra = process.env.GRAPH_EXTRA ? ((await import(process.env.GRAPH_EXTRA)) as { KINDS: { name: string; moves: (p: Person, seed: number) => ReturnType<typeof own> }[] }).KINDS : [];
  const read = READS[process.env.GRAPH_READ ?? Object.keys(READS).at(-1)!]!;
  const out: Line[] = [];
  for (const p of load().filter((x) => x.group === "clean" && x.set === "R" && x.games.length >= 10 && (fnv1a(x.key + "#graph") >>> 16) % n === i)) {
    const bands = [...BANDS.filter(([, a, b]) => p.rating >= a && p.rating < b).map(([x]) => x), ...(p.rating < 2380 ? [ALL] : [])];
    if (!bands.length) continue;
    [null, ...KINDS, ...extra].forEach((k, j) => {
      const seed = (fnv1a(p.key) % 1e6) + 104729 * j;
      const moves = !k ? own(p) : "moves" in k ? k.moves(p, seed) : plant(p, k, seed);
      const each = p.games.map((g, x) => ({ input: gameInput(g.side, moves[x]!), sum: gameSum(counted(moves[x]!).map((m) => valued(m, g.side.level)), read) }));
      const rnd = mulberry32(seed);
      const at = each[0]!.input.at;
      // (Their own games in order first, then drawn again, so the honest line isn't one lucky game many times over.)
      const career = Array.from({ length: GAMES }, (_, t) => {
        const g = each[t] ?? each[Math.floor(rnd() * each.length)]!;
        return { ...g, input: { ...g.input, at: at + t * 3_600_000, id: String(t) } };
      });
      const r = replay(career.map((g) => g.input));
      const agreed: Line["agreed"] = Object.fromEntries(CUTS.map((c) => [c, null]));
      for (let t = r.review ?? GAMES; t < GAMES && CUTS.some((c) => agreed[c] === null); t++) {
        if (r.levels[t] !== "review") continue;
        const w = career.slice(0, t + 1).map((g) => ({ input: g.input }));
        for (const c of CUTS) if (agreed[c] === null && agrees(w, c)) agreed[c] = t;
      }
      const games = career.map((g) => {
        const ms = counted([...g.input.moves]);
        return { engine: ms.filter((m) => PLANTED.has(m)).length, judged: ms.length, odd: mixtureFit(ms.map((m) => valued(m, g.input.level!)).map((v) => v.first / v.person[v.outcome])).evidence >= ODD };
      });
      for (const band of bands) out.push({ split: p.split, band, games, kind: k?.name ?? "honest", watch: r.watch, review: r.review, agreed, best: addedEvidence(career.map((g) => g.sum), read) });
    });
  }
  writeFileSync(CACHE + `graph-${i}of${n}.json`, JSON.stringify(out));
  console.log(`part ${i}: ${out.length} lines`);
}
function tables(n: number): void {
  const rows = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(CACHE + `graph-${i}of${n}.json`, "utf8")) as Line[]).flat().filter((r) => HALF === undefined || r.split === Number(HALF));
  const bar = Number(process.env.GRAPH_BAR ?? Infinity);
  console.log(`| band | who | players | watch by 10 / 30, median | review by 10 / 30, median | ${CUTS.map((c) => `review, moves after ${c} agreeing`).join(" | ")} | prototype by 10 / 30, median |\n|---|---|---|---|---|---|---|---|---|`);
  for (const band of [ALL, ...BANDS.map(([x]) => x)])
    for (const kind of new Set(["honest", ...rows.map((x) => x.kind)])) {
      const ls = rows.filter((r) => r.band === band && r.kind === kind);
      if (!ls.length) continue;
      const cell = (f: (l: Line) => number | null) => {
        const s = ls.map((l) => f(l) ?? Infinity).map((x) => x + 1).sort((a, b) => a - b);
        const by = (k: number) => `${Math.round((100 * s.filter((x) => x <= k).length) / s.length)}%`;
        const mid = s[Math.floor(s.length / 2)]!;
        return `${by(10)} / ${by(30)}, ${mid === Infinity ? "–" : mid}`;
      };
      console.log(`| ${band} | ${kind} | ${ls.length} | ${cell((l) => l.watch)} | ${cell((l) => l.review)} | ${CUTS.map((c) => cell((l) => l.agreed[c]!)).join(" | ")} | ${cell((l) => { const i = l.best.findIndex((e) => e >= bar); return i < 0 ? null : i; })} |`);
    }
}
/** The middle players by the game of their pooling (the median one and the two on each side), each game up to it. */
function stories(n: number, cut: string): void {
  const rows = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(CACHE + `graph-${i}of${n}.json`, "utf8")) as Line[]).flat().filter((r) => HALF === undefined || r.split === Number(HALF)).filter((r) => r.band === ALL);
  for (const kind of ["every move", "40% of moves"]) {
    const ls = rows.filter((r) => r.kind === kind).sort((a, b) => (a.agreed[cut] ?? Infinity) - (b.agreed[cut] ?? Infinity));
    const mid = Math.floor(ls.length / 2);
    for (const l of ls.slice(Math.max(0, mid - 2), mid + 3)) {
      const end = l.agreed[cut] ?? GAMES - 1;
      console.log(`${kind}${l === ls[mid] ? " (the middle one)" : ""}, ${ls.length} players: watch at game ${l.watch === null ? "–" : l.watch + 1}, pool at game ${l.agreed[cut] === null ? "–" : end + 1}: ${l.games.slice(0, end + 1).map((g) => `${g.engine}/${g.judged}${g.odd ? " odd" : ""}`).join(", ")}`);
    }
  }
}
if (process.argv[1]?.endsWith("graph-read.ts")) {
  if (process.argv[2] === "tables") tables(Number(process.argv[3] ?? 4));
  else if (process.argv[2] === "stories") stories(Number(process.argv[3] ?? 4), process.argv[4] ?? "8");
  else await part(...((process.env.GRAPH_SLOT ?? "0/1").split("/").map(Number) as [number, number]));
}
