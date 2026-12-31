/**
 * Fair play ideas: how much of the deep check's answer the few moves that carry a side's evidence give (data.ts's games). Each side is read
 * by the residents' own deep check (scripts/residents/deep-check.ts deepSide) on every counted move, once; then its evidence is worked out
 * with the deep numbers on every move, and on only the moves the devices' numbers say weigh most, the rest keeping the devices' numbers.
 * Half the sides are people's own (the ones whose evidence is highest, as the deep check meets them), half have a second engine's moves in
 * a share of theirs.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-ideas/deep.ts run <slot> <slots> [sides=40] | read
 */
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { duelMixture, duelMoveRatio, duelSkip, type DuelMove } from "@chessroyale/anticheat";
import { HumanUciEngine } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { duelMoveFromScores, duelPositions } from "@chessroyale/chess/duel";
import { deepSide } from "../../../../scripts/residents/deep-check.ts";
import { maiaProcess } from "../../src/maia-process.ts";
import { fnv1a } from "../anticheat-real/common.ts";
import { duelMove, replaced } from "../anticheat-real/analyze.ts";
import type { Judged, Side } from "../anticheat-real/judge.ts";
import { DIR } from "./data.ts";

type J = Judged & { other?: string[] };
const [mode, a, b, c] = process.argv.slice(2);
const WANT = Number(c ?? 40);

interface Row {
  id: string;
  kind: "people" | "part engine" | "engine";
  level: number;
  seconds: number;
  /** Each counted move: the devices' log ratio and critical mark, then the deep check's. */
  moves: { r: number; crit: boolean; dr: number; dcrit: boolean }[];
}

function sides(): { s: Side; js: J[]; kind: Row["kind"]; moves: Map<number, DuelMove> }[] {
  const judged = new Map<string, J[]>();
  for (const f of readdirSync(DIR).filter((x) => /^judged-\d+\.jsonl$/.test(x)))
    for (const l of readFileSync(DIR + f, "utf8").split("\n"))
      try {
        if (l) (({ key, g, plies }) => judged.set(key + ":" + g, plies))(JSON.parse(l) as { key: string; g: string; plies: J[] });
      } catch {
        // (A line still being written.)
      }
  const labels = JSON.parse(readFileSync(DIR + "labels.json", "utf8")) as Record<string, { tos: boolean; closed: boolean }>;
  const all = readFileSync(DIR + "sides.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Side)
    .filter((s) => judged.has(s.key + ":" + s.g) && labels[s.key] && !labels[s.key]!.tos && !labels[s.key]!.closed && !s.above)
    .sort((x, y) => fnv1a(x.g) - fnv1a(y.g));
  const read = (s: Side, kind: Row["kind"]) => {
    const rnd = mulberry32(fnv1a(s.g + kind));
    const js = judged.get(s.key + ":" + s.g)!;
    const moves = new Map<number, DuelMove>();
    for (const j of js) {
      const real = duelMove(s, j);
      if (!real || duelSkip(real) !== null || !j.other?.length) continue;
      const swap = kind === "engine" || (kind === "part engine" && rnd() < 0.4);
      moves.set(j.ply, swap ? (replaced(s, j, j.other[0]!) ?? real) : real);
    }
    return { s, js, kind, moves };
  };
  const ev = (x: ReturnType<typeof read>) => duelMixture([...x.moves.values()].map((m) => duelMoveRatio(m, x.s.level))).evidence;
  const solid = all.filter((s) => read(s, "people").moves.size >= 10);
  // (People's own: the ones today's reading finds highest. The rest from other games.)
  const people = solid.slice(0, 200).map((s) => read(s, "people")).sort((x, y) => ev(y) - ev(x)).slice(0, WANT / 2);
  const planted = solid.slice(200, 200 + WANT / 2).map((s, i) => read(s, i % 2 ? "engine" : "part engine"));
  return people.flatMap((p, i) => [p, planted[i]!]).filter(Boolean);
}

async function run(slot: number, slots: number): Promise<void> {
  const engine = await createNodeEngine({ nodes: FAIRPLAY.deep.nodes, hashMb: 128 }, STOCKFISH_FULL_BUILD);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  const list = sides();
  for (let i = slot; i < list.length; i += slots) {
    const { s, js, kind, moves } = list[i]!;
    // (The game as it stands before each move, with the move read there: a planted one takes the real one's place for that ply only.)
    const t0 = Date.now();
    const fens = duelPositions(s.moves);
    const rows: Row["moves"] = [];
    for (const [ply, m] of moves) {
      const line = [...s.moves.slice(0, ply), m.move];
      const d = await deepSide(maia, engine, { game: "", side: s.side, moves: line, level: s.level, plies: [{ ply, best: m.best }] });
      const scores = d.scores[String(ply)]!;
      const h = d.prices[String(ply)]!;
      const dm = deepMove(m, fens[ply]!, s.moves[ply - 1] ?? null, scores, h);
      const x = duelMoveRatio(m, s.level);
      const y = duelMoveRatio(dm, s.level);
      rows.push({ r: Math.log(x.ratio), crit: x.crit, dr: Math.log(y.ratio), dcrit: y.crit });
    }
    appendFileSync(DIR + `deep-${slot}.jsonl`, JSON.stringify({ id: String(i), kind, level: s.level, seconds: (Date.now() - t0) / 1000, moves: rows } satisfies Row) + "\n");
    console.log(`slot ${slot}: side ${i} (${kind}) ${((Date.now() - t0) / 1000).toFixed(0)} s, ${rows.length} moves`);
  }
  process.exit(0);
}

/** A move with the deep check's scores and prices in place of the devices', by the judge's own code. */
function deepMove(m: DuelMove, fen: string, prev: string | null, scores: [string, number][], h: [number, number, number]): DuelMove {
  const { classes: _c, ...d } = duelMoveFromScores(fen, m.move, m.ply, prev, scores.map(([move, expected]) => ({ move, expected })))!;
  return { ...m, ...d, human: [h[0], h[1]] };
}

function read(): void {
  const rows = readdirSync(DIR).filter((x) => /^deep-\d+\.jsonl$/.test(x)).flatMap((f) => readFileSync(DIR + f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row));
  const ev = (r: Row, deep: (i: number) => boolean) => duelMixture(r.moves.map((m, i) => (deep(i) ? { ratio: Math.exp(m.dr), crit: m.dcrit } : { ratio: Math.exp(m.r), crit: m.crit }))).evidence;
  // The moves in the order the devices' numbers weigh them.
  const order = (r: Row) => r.moves.map((m, i) => [Math.abs(m.r), i] as const).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
  const avg = (v: number[]) => (v.reduce((x, y) => x + y, 0) / Math.max(1, v.length)).toFixed(2);
  console.log(`${rows.length} sides, ${avg(rows.map((r) => r.moves.length))} counted moves and ${avg(rows.map((r) => r.seconds))} s a side`);
  console.log("| Sides | Devices' evidence | Deep, every counted move | Off by, no deep | Off by, deep on 3 | 5 | 8 |\n| --- | --- | --- | --- | --- | --- | --- |");
  for (const kind of ["people", "part engine", "engine"] as const) {
    const g = rows.filter((r) => r.kind === kind);
    const full = g.map((r) => ev(r, () => true));
    const off = (n: number) => avg(g.map((r, k) => Math.abs(ev(r, (i) => order(r).slice(0, n).includes(i)) - full[k]!)));
    console.log(`| ${kind} (${g.length}) | ${avg(g.map((r) => ev(r, () => false)))} | ${avg(full)} | ${off(0)} | ${off(3)} | ${off(5)} | ${off(8)} |`);
  }
}

if (mode === "run") await run(Number(a), Number(b));
else if (mode === "read" && existsSync(DIR)) read();
else throw new Error("run <slot> <slots> [sides] | read");
