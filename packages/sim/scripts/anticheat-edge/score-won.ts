/**
 * The passed-over moves: each honest person's own moves after the book that score-edge.ts left without Maia's prices, read again in the form
 * the 1 v 1 lane's new reading needs (anticheat-real/FIRST-GAMES.md): moves in won positions (the best at 97% or more), only moves and
 * recaptures. Lost positions (3% or less) and forced moves are left out. For each move: the judge's job as the game runs it (its top 8 and
 * the move played), with the raw centipawns or mate beside the expected score, which levels off near 1; and Maia's 20 likeliest moves at
 * each level the side is read at (`lv`: one-speed people at their own and their weaker speed's rating). Each side keeps `above`, so a
 * reading can leave out the games past Maia's range or keep them.
 *
 *   npx tsx …/score-won.ts plan <work dir> <dirs of sealed files>                                  # won-even and won-odd.json.gz (random numbers only)
 *   SHARD=i/N EDGE_PUB=… [EDGE_MINUTES=240] npx tsx …/score-won.ts even|odd [out dir]              # sealed
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { HumanUciEngine, UciEngine, runQuickJob, type MoveScore, type UciTransport } from "@chessroyale/chess";
import { STOCKFISH_BUILD, nodeTransport } from "@chessroyale/chess/node";
import { duelJudgeJob, duelMoveFromReport, duelPositions, type DuelScored } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { ROOT, fnv1a } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { Sealed, sealedFiles, unseal } from "../anticheat-real/seal.ts";
import type { Planned, Ply } from "../anticheat-people/score.ts";
import type { EdgeRow } from "./score-edge.ts";

/** A plan's row: score-edge.ts's, and the plies to read. */
export type WonRow = [...EdgeRow, number[]];
/** A move read: the judge's numbers, [move, expected, centipawns or null, mate or null] for each scored, and Maia's 20 likeliest by level (`lv`). */
export interface WonPly {
  ply: number;
  m: DuelScored;
  scores: [string, number, number | null, number | null][];
  maia: [string, number][][];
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
      const skip = (p: Ply) => p.decided || (p.m && !p.human && p.m.legal > 1 && p.m.bestExp > FAIRPLAY.signals.decided);
      const at = (plies.get(`${s.p}|${s.n}`) ?? []).filter(skip).map((p) => p.ply);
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
const mine = planOf<WonRow>(`won-${mode}`).filter((_, i) => i % n === k);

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
const maia = new HumanUciEngine(maiaProcess());
if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);

/** A quick look first: most passed-over plies were decided, and the lost ones aren't read. (judge.ts's pre-search, which marked them.) */
const PRE_NODES = 12_000;
let lost = 0;
async function readSide(s: Planned, moves: string[], plies: number[]): Promise<WonPly[]> {
  const fens = duelPositions(moves);
  const done: WonPly[] = [];
  for (const ply of plies) {
    const fen = fens[ply]!;
    const move = moves[ply]!;
    const [pre] = await engine.topMovesAt(fen, 1, PRE_NODES);
    if (pre && pre.expected <= 0.01) {
      lost++;
      continue;
    }
    raw.clear();
    const report = await runQuickJob(engine, duelJudgeJob(fen, move, ply));
    const m = duelMoveFromReport(fen, move, ply, ply > 0 ? moves[ply - 1]! : null, report);
    if (!m || m.legal <= 1 || m.bestExp <= FAIRPLAY.signals.decided) {
      lost++;
      continue;
    }
    const scores = [...report.top, ...(report.extra ?? [])].map((x): WonPly["scores"][number] => [x.move, r5(x.expected), raw.get(x.move)?.[0] ?? null, x.mate ?? raw.get(x.move)?.[1] ?? null]);
    const row: WonPly = { ply, m, scores, maia: [] };
    for (const level of s.lv) {
      const a = await maia.candidates(fen, level, null, { temperature: 0, topP: 1, multipv: 20 });
      if (!a?.moves.length) throw new Error(`Maia didn't answer at ply ${ply}`);
      row.maia.push(a.moves.map((c): [string, number] => [c.move, r5(c.p)]));
    }
    done.push(row);
  }
  return done;
}

const t0 = Date.now();
const until = t0 + Number(process.env.EDGE_MINUTES ?? 240) * 60_000;
let sides = 0;
let count = 0;
const say = (what: string) => console.log(`shard ${k}/${n} ${what}: ${sides} of ${mine.length} sides, ${count} moves read, ${lost} lost or forced, ${((Date.now() - t0) / 1000 / Math.max(1, count + lost)).toFixed(2)} s a move`);
for (const [s, , san, , plies] of mine) {
  if (Date.now() > until) break;
  const moves = toUci(san.split(" "));
  if (!moves) continue;
  const read = await readSide(s, moves, plies);
  file.line(JSON.stringify({ p: s.p, n: s.n, above: s.above, lv: s.lv, plies: read }));
  count += read.length;
  if (++sides % 25 === 0) say("at");
}
say("done");
process.exit(0);
