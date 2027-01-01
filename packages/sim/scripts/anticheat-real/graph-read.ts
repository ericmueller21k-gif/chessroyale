/**
 * Games until the check's watch and review, by rating band, for the tutorial's graph: real players' own games, and the same games with an
 * engine's moves planted, a career of 30 drawn again from each player's own. The live rules, on the devices' numbers (no deep check), and
 * the same review kept only when the later moves agree (life-read.ts). Prints rates only.
 *   ANTICHEAT_MONTH=2026-07 GRAPH_SLOT=<i>/<n> npx tsx packages/sim/scripts/anticheat-real/graph-read.ts        (one part, to the cache)
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/graph-read.ts tables <n>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { mulberry32 } from "@chessroyale/core";
import { CACHE, fnv1a } from "./common.ts";
import { NO_GUARD } from "./before.ts";
import { gameInput, replay } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { agrees } from "./life-read.ts";
import { duelLevel, mixtureFit } from "@chessroyale/anticheat";
import { counted, own, plant, PLANTED, valued } from "./adding-read.ts";

const GAMES = 30;
/** The counted moves of each game that can't make a review by themselves. */
const CUTS = [4, 8];
/** Every rating Maia reads: all the players in one line. */
const ALL = "all, under 2380";
const BANDS: [string, number, number][] = [["800", 600, 1000], ["1500", 1350, 1650], ["2000", 1850, 2150], ["2500", 2400, 2600]];
const KINDS = [
  { name: "every move", on: () => true },
  ...[90, 80, 70, 60, 50, 40, 30].map((x) => ({ name: `${x}% of moves`, on: (_n: number, _m: unknown, r: number) => r < x / 100 })),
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
  /** Each game as the tutorial tells it: engine moves of all judged ones, and whether that game alone says an engine at 20 to 1. */
  games: { engine: number; judged: number; odd: boolean; alone: number; near?: number }[];
  /** How many of the career's games are their own in a row, before any is drawn again. */
  own: number;
}
/** GRAPH_ONLY=<kinds, ;>: just these, with how close each game brought them to a review (`near`, 1: there). */
const ONLY = process.env.GRAPH_ONLY?.split(";");
const NAME = ONLY ? "graph-only" : "graph";
const D = NO_GUARD;
/** The strongest path's evidence over its own review bar. */
function near(w: ReturnType<typeof gameInput>[]): number {
  const v = duelLevel(w, w.at(-1)!.rating, w.at(-1)!.at + 1000, D);
  const x = v.signals;
  return Math.max(0, x.solid >= D.minGames ? Math.max(x.reviewEvidence / D.levels.review, x.second.reviewEvidence / D.second.review) : 0, x.fast ? x.fast.evidence / x.fast.bar : 0, x.aboveRun ? x.aboveRun.evidence / x.aboveRun.bar : 0);
}
const ODD = 3;
const HALF = process.env.GRAPH_HALF;
async function part(i: number, n: number): Promise<void> {
  // (GRAPH_EXTRA: a local module's own kinds, `KINDS`.)
  const extra = process.env.GRAPH_EXTRA ? ((await import(process.env.GRAPH_EXTRA)) as { KINDS: { name: string; moves: (p: Person, seed: number) => ReturnType<typeof own> }[] }).KINDS : [];
  const out: Line[] = [];
  for (const p of load().filter((x) => x.group === "clean" && x.set === "R" && x.games.length >= 10 && (fnv1a(x.key + "#graph") >>> 16) % n === i)) {
    const bands = [...BANDS.filter(([, a, b]) => p.rating >= a && p.rating < b).map(([x]) => x), ...(p.rating < 2380 ? [ALL] : [])];
    if (!bands.length) continue;
    // (An engine's moves only on the held-out half; GRAPH_HALF=0 in a part too, for both.)
    [null, ...(p.split === 1 || HALF === "0" ? [...KINDS, ...extra] : [])].forEach((k, j) => {
      if (ONLY && !ONLY.includes(k?.name ?? "honest")) return;
      const seed = (fnv1a(p.key) % 1e6) + 104729 * j;
      const moves = !k ? own(p) : "moves" in k ? k.moves(p, seed) : plant(p, k, seed);
      const each = p.games.map((g, x) => ({ input: gameInput(g.side, moves[x]!)}));
      const rnd = mulberry32(seed);
      const at = each[0]!.input.at;
      // (Their own games in order first, then drawn again, so the honest line isn't one lucky game many times over.)
      const career = Array.from({ length: GAMES }, (_, t) => {
        const g = each[t] ?? each[Math.floor(rnd() * each.length)]!;
        return { ...g, input: { ...g.input, at: at + t * 3_600_000, id: String(t) } };
      });
      const r = replay(career.map((g) => g.input), D);
      const agreed: Line["agreed"] = Object.fromEntries(CUTS.map((c) => [c, null]));
      for (let t = r.review ?? GAMES; t < GAMES && CUTS.some((c) => agreed[c] === null); t++) {
        if (r.levels[t] !== "review") continue;
        const w = career.slice(0, t + 1).map((g) => ({ input: g.input }));
        for (const c of CUTS) if (agreed[c] === null && agrees(w, c)) agreed[c] = t;
      }
      const end = agreed[CUTS[0]!] ?? GAMES - 1;
      const games: Line["games"] = career.map((g, t) => {
        const ms = counted([...g.input.moves]);
        const alone = mixtureFit(ms.map((m) => valued(m, g.input.level!)).map((v) => v.first / v.person[v.outcome])).evidence;
        // (Past its bar but not agreed by the later moves: as close as it gets without being there.)
        const close = ONLY && t <= end ? (t === agreed[CUTS[0]!] ? 1 : Math.min(0.99, near(career.slice(0, t + 1).map((x) => x.input)))) : undefined;
        return { alone: Math.round(alone * 10) / 10, ...(close === undefined ? {} : { near: Math.round(close * 100) / 100 }), engine: ms.filter((m) => PLANTED.has(m)).length, judged: ms.length, odd: alone >= ODD };
      });
      for (const band of bands) out.push({ split: p.split, band, games, own: p.games.length, kind: k?.name ?? "honest", watch: r.watch, review: r.review, agreed });
    });
  }
  writeFileSync(CACHE + `${NAME}-${i}of${n}.json`, JSON.stringify(out));
  console.log(`part ${i}: ${out.length} lines`);
}
function tables(n: number): void {
  const rows = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(CACHE + `${NAME}-${i}of${n}.json`, "utf8")) as Line[]).flat().filter((r) => HALF === undefined || r.split === Number(HALF));
  console.log(`| band | who | players | watch by 10 / 20 / 30, median | review by 10 / 20 / 30, median | ${CUTS.map((c) => `review, moves after ${c} agreeing`).join(" | ")} |\n|---|---|---|---|---|---|---|---|`);
  for (const band of [ALL, ...BANDS.map(([x]) => x)])
    for (const kind of new Set(["honest", ...rows.map((x) => x.kind)])) {
      const ls = rows.filter((r) => r.band === band && r.kind === kind);
      if (!ls.length) continue;
      const cell = (f: (l: Line) => number | null) => {
        const s = ls.map((l) => f(l) ?? Infinity).map((x) => x + 1).sort((a, b) => a - b);
        const by = (k: number) => `${Math.round((100 * s.filter((x) => x <= k).length) / s.length)}%`;
        const mid = s[Math.floor(s.length / 2)]!;
        return `${by(10)} / ${by(20)} / ${by(30)}, ${mid === Infinity ? "–" : mid}`;
      };
      console.log(`| ${band} | ${kind} | ${ls.length} | ${cell((l) => l.watch)} | ${cell((l) => l.review)} | ${CUTS.map((c) => cell((l) => l.agreed[c]!)).join(" | ")} |`);
    }
}
/** Every run pooled at exactly the median game, all its games the player's own in a row, each game up to it. */
function stories(n: number, cut: string): void {
  const rows = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(CACHE + `${NAME}-${i}of${n}.json`, "utf8")) as Line[]).flat().filter((r) => HALF === undefined || r.split === Number(HALF)).filter((r) => r.band === ALL);
  for (const kind of (process.env.GRAPH_STORY ?? "every move;50% of moves").split(";")) {
    const ls = rows.filter((r) => r.kind === kind).sort((a, b) => (a.agreed[cut] ?? Infinity) - (b.agreed[cut] ?? Infinity));
    const end = ls[Math.floor(ls.length / 2)]!.agreed[cut] ?? null;
    const at = ls.filter((l) => l.agreed[cut] === end && end !== null && l.own > end);
    console.log(`\n${kind}: ${ls.length} players, the median pooled at game ${end === null ? "–" : end! + 1}; ${at.length} runs at exactly that game, all their own games in order`);
    for (const l of at) console.log(`watch ${l.watch! + 1}: ${l.games.slice(0, end! + 1).map((g) => `${g.engine}/${g.judged} ${g.odd ? "odd" : "-"} ${g.alone} near ${g.near ?? "?"}`).join(" | ")}`);
  }
}
if (process.argv[1]?.endsWith("graph-read.ts")) {
  if (process.argv[2] === "tables") tables(Number(process.argv[3] ?? 4));
  else if (process.argv[2] === "stories") stories(Number(process.argv[3] ?? 4), process.argv[4] ?? "8");
  else await part(...((process.env.GRAPH_SLOT ?? "0/1").split("/").map(Number) as [number, number]));
}
