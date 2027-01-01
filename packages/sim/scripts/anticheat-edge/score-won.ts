/**
 * The passed-over moves, step 1: each honest person's own moves in positions already won or lost, which score-edge.ts left without scores
 * and without Maia. One line a side: for each such move the judge's job as the game runs it (its top 8 and the move played, with the raw
 * centipawns or mate beside the expected score, which levels off near 1), Maia's chances and her 20 likeliest moves at each level the side
 * is read at, and for the people a second engine reads, its three best. Nothing is left out here for the range: each side keeps `above`, so
 * a reading can leave out the games past Maia's range or keep them.
 *
 *   npx tsx …/score-won.ts plan <work dir> <dirs of sealed files>                                  # won-even and won-odd.json.gz (random numbers only)
 *   SHARD=i/N EDGE_PUB=… [EDGE_MINUTES=240] [LIMIT=n] npx tsx …/score-won.ts even|odd [out dir]    # sealed
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { duelSkip } from "@chessroyale/anticheat";
import { HumanUciEngine, UciEngine, runQuickJob, type MoveScore, type UciTransport } from "@chessroyale/chess";
import { STOCKFISH_BUILD, STOCKFISH_FULL_BUILD, createNodeEngine, nodeTransport } from "@chessroyale/chess/node";
import { duelJudgeJob, duelMoveFromReport, duelPositions, type DuelScored } from "@chessroyale/chess/duel";
import { priceSide } from "../../../../scripts/residents/human-price.ts";
import { maiaProcess } from "../../src/maia-process.ts";
import { ROOT, fnv1a } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { Sealed, sealedFiles, unseal } from "../anticheat-real/seal.ts";
import { OTHER_NODES, type Planned, type Ply } from "../anticheat-people/score.ts";
import type { EdgeRow } from "./score-edge.ts";

/** A plan's row: score-edge.ts's, and the plies to read. */
export type WonRow = [...EdgeRow, number[]];
/** A move read: the judge's numbers, [move, expected, centipawns or null, mate or null] for each scored, and Maia by level (`lv`). */
export interface WonPly {
  ply: number;
  m: DuelScored;
  scores: [string, number, number | null, number | null][];
  human: [number, number, number][];
  maia: [string, number][][];
  other?: string[];
}
const DATA = ROOT + "packages/sim/data/anticheat-real-batch/";
const planOf = <T,>(name: string): T[] => JSON.parse(gunzipSync(readFileSync(DATA + name + ".json.gz")).toString("utf8")) as T[];
const r5 = (x: number) => Math.round(x * 1e5) / 1e5;

const [mode, ...rest] = process.argv.slice(2) as [string, ...string[]];
if (mode === "plan") {
  const [dir, ...from] = rest as [string, ...string[]];
  const plies = new Map<string, Ply[]>();
  for (const d of from) for (const f of sealedFiles(d, "edge-")) for (const l of unseal(f, `${dir}/key/key.pem`)) {
    const o = JSON.parse(l) as { p: number; n: number; plies: Ply[] };
    plies.set(`${o.p}|${o.n}`, o.plies);
  }
  const rows = ["edge-a", "edge-b", "edge-c"].flatMap((n) => planOf<EdgeRow>(n));
  for (const [name, rest] of [["even", 0], ["odd", 1]] as const) {
    const mine = rows.filter(([s]) => s.p % 2 === rest).flatMap(([s, alt, san, clk]): WonRow[] => {
      const at = (plies.get(`${s.p}|${s.n}`) ?? []).filter((p) => p.decided || (p.m && duelSkip({ ...p.m, thinkMs: 0 }) === "decided")).map((p) => p.ply);
      return at.length ? [[s, alt, san, clk, at]] : [];
    });
    // (Everybody's earliest games first, so a stop leaves all read about equally far.)
    const at = (r: WonRow) => Math.floor(r[0].n / 6) * 1e6 + (fnv1a(`won|${r[0].p}|${r[0].n}`) % 1e6);
    mine.sort((a, b) => at(a) - at(b));
    writeFileSync(DATA + `won-${name}.json.gz`, gzipSync(JSON.stringify(mine), { level: 9 }));
    console.log(`${name}: ${new Set(mine.map((r) => r[0].p)).size} people, ${mine.length} sides, ${mine.reduce((t, r) => t + r[4].length, 0)} moves`);
  }
  process.exit(0);
}

const [k, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
const pub = process.env.EDGE_PUB;
if (!pub) throw new Error("EDGE_PUB is not set");
const out = rest[0] ?? ROOT + "reports/anticheat-edge/";
mkdirSync(out, { recursive: true });
const file = new Sealed(`${out}/won-${mode}-${k}.sealed`, pub);
const mine = planOf<WonRow>(`won-${mode}`).filter((_, i) => i % n === k).slice(0, Number(process.env.LIMIT ?? 1e9));

// The judge's engine, with the last centipawns (or mate) it gave each move of a search kept beside the expected score.
const raw = new Map<string, [number | null, number | null]>();
const inner = nodeTransport(STOCKFISH_BUILD);
const tapped: UciTransport = { ...inner, send: (l) => inner.send(l), onLine: (cb) => inner.onLine((l) => {
  const hit = / score (cp|mate) (-?\d+)(?! (?:lower|upper)bound).* pv (\S+)/.exec(l);
  if (hit && !/ (?:lower|upper)bound/.test(l)) raw.set(hit[3]!, hit[1] === "cp" ? [Number(hit[2]), null] : [null, Number(hit[2])]);
  cb(l);
}) };
const engine = new UciEngine(tapped, { nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
await engine.init();
const second = await createNodeEngine({ nodes: OTHER_NODES, hashMb: 32 }, STOCKFISH_FULL_BUILD);
const maia = new HumanUciEngine(maiaProcess());
if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);

async function readSide(s: Planned, alt: 0 | 1, moves: string[], plies: number[]): Promise<WonPly[]> {
  const fens = duelPositions(moves);
  const done: WonPly[] = [];
  for (const ply of plies) {
    const fen = fens[ply]!;
    const move = moves[ply]!;
    const scored = new Map<string, WonPly["scores"][number]>();
    const keep = (v: readonly MoveScore[]) => { for (const x of v) if (!scored.has(x.move)) { const c = raw.get(x.move); scored.set(x.move, [x.move, r5(x.expected), c?.[0] ?? null, x.mate ?? c?.[1] ?? null]); } };
    raw.clear();
    const report = await runQuickJob(engine, duelJudgeJob(fen, move, ply));
    const m = duelMoveFromReport(fen, move, ply, ply > 0 ? moves[ply - 1]! : null, report);
    if (!m) continue;
    keep([...report.top, ...(report.extra ?? [])]);
    // (What the pricing and the second engine ask for on top is scored once and kept too.)
    const scorer = { scoreMoves: async (f: string, v: readonly string[]) => {
      const fresh = v.filter((x) => !scored.has(x));
      if (fresh.length) { raw.clear(); keep(await engine.scoreMoves(f, fresh)); }
      return v.flatMap((x) => { const y = scored.get(x); return y ? [{ move: x, expected: y[1] }] : []; });
    } };
    const { near, good } = m.classes;
    const full = FAIRPLAY.duel.human.fullTop;
    const row: WonPly = { ply, m, scores: [], human: [], maia: [] };
    for (const level of s.lv) {
      const all = new Map<number, Awaited<ReturnType<HumanUciEngine["candidates"]>>>();
      const once = { candidates: async (...a: Parameters<HumanUciEngine["candidates"]>) => { if (!all.has(a[1])) all.set(a[1], await maia.candidates(...a)); return all.get(a[1])!; } };
      const price = await priceSide(once, { game: "", side: s.side, moves, level, plies: [{ ply, near, good, ...(near.length + good.length >= full && m.legal > full ? { best: m.bestExp } : {}) }] }, scorer);
      row.human.push(price[String(ply)]!);
      row.maia.push((all.get(level)?.moves ?? []).map((c): [string, number] => [c.move, r5(c.p)]));
    }
    if (alt) {
      row.other = (await second.topMovesAt(fen, 3, OTHER_NODES)).map((x) => x.move);
      await scorer.scoreMoves(fen, row.other);
    }
    row.scores = [...scored.values()];
    done.push(row);
  }
  return done;
}

const t0 = Date.now();
const until = t0 + Number(process.env.EDGE_MINUTES ?? 240) * 60_000;
let sides = 0;
let count = 0;
const say = (what: string) => console.log(`shard ${k}/${n} ${what}: ${sides} of ${mine.length} sides, ${count} moves, ${((Date.now() - t0) / 1000 / Math.max(1, count)).toFixed(2)} s a move`);
for (const [s, alt, san, , plies] of mine) {
  if (Date.now() > until) break;
  const moves = toUci(san.split(" "));
  if (!moves) continue;
  const read = await readSide(s, alt, moves, plies);
  file.line(JSON.stringify({ p: s.p, n: s.n, above: s.above, lv: s.lv, plies: read }));
  count += read.length;
  if (++sides % 25 === 0) say("at");
}
say("done");
process.exit(0);
