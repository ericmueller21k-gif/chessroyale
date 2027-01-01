/**
 * The crowd's deep re-check both ways on the same positions, by the engine container's own program (engine/server.mjs) on its own Stockfish:
 * every legal move in groups of at most 8 (as it was until Dec 31), and one search listing the engine's own best 8 with a second for a
 * pick outside them (fairplay-deep.ts). Every counted position of the fair-play bank; fairplay-sim.ts then plays the same matches with each
 * table (FAIRPLAY_DEEP_BOTH).
 *
 *   npx tsx packages/sim/scripts/deep-one-search.ts <worker> <workers> <out.json> <stockfish>
 *
 * About 20 s a position. A pick outside the 8 is searched again only where the groups put it within `NEAR` points of the best (and one move
 * further off a position, to check that): beyond that its loss is the groups'.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { FAIRPLAY } from "@chessroyale/core";
import { legalMoves } from "@chessroyale/chess";
import { skipReason, type FairMove } from "@chessroyale/anticheat";
import { moveGroups } from "../../server/src/judges.ts";
import type { BankGame } from "./fairplay-bank.ts";

type Scores = { move: string; expected: number }[];
/** One position read both ways: the groups' scores, the one search's, and the picks outside it (`two`: that search's answer). */
export interface BothWays {
  fen: string;
  groups: Scores;
  searches: number;
  top: Scores;
  more: { move: string; two: Scores }[];
}

const NEAR = 5;
// (Its type is read by fairplay-sim.ts: the work runs only as a command.)
const [worker, workers] = process.argv.slice(2, 4).map(Number) as [number, number];
const [file, stockfish] = process.argv.slice(4) as [string, string];
const bank = JSON.parse(gunzipSync(readFileSync(fileURLToPath(new URL("../data/fairplay-bank.json.gz", import.meta.url)))).toString()) as BankGame[];
const counted = bank.flatMap((g) => g.positions).filter((p) => {
  const exp = new Map<string, number>([...p.top, ...Object.entries(p.extra)]);
  const best = Math.max(...exp.values());
  const gap = [...exp.values()].map((e) => (best - e) * 100).sort((a, b) => a - b)[1] ?? null;
  // (Counted for somebody: as if the crowd missed the best move, so an obvious or only move isn't left out.)
  return skipReason({ ply: p.ply, fen: p.fen, move: p.top[0]![0], best: p.top[0]![0], loss: 0, bestExp: best, gap, near: 1, crowd: 40, crowdFound: 0, thinkMs: 1, away: 0, legal: p.legal }) === null;
});
const port = 31_000 + Math.floor(Math.random() * 20_000);
const child = spawn(process.execPath, [fileURLToPath(new URL("../../../engine/server.mjs", import.meta.url))], { env: { PATH: process.env.PATH ?? "", STOCKFISH: stockfish, ENGINE_PORT: String(port) }, stdio: ["ignore", "pipe", "inherit"] });
process.once("exit", () => void child.kill());
await new Promise<void>((ready) => child.stdout.on("data", (c: Buffer) => c.toString().includes("ready") && ready()));
const search = async (fen: string, body: { moves: readonly string[] } | { top: number }): Promise<Scores> => {
  const r = await fetch(`http://127.0.0.1:${port}/score`, { method: "POST", body: JSON.stringify({ fen, nodes: FAIRPLAY.deep.nodes, ...body }) });
  if (!r.ok) throw new Error(`the engine server answered ${r.status}`);
  return ((await r.json()) as { moves: Scores }).moves;
};
const out: BothWays[] = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as BothWays[]) : [];
const had = new Set(out.map((x) => x.fen));
for (let i = worker; i < counted.length; i += workers) {
  const p = counted[i]!;
  if (had.has(p.fen)) continue;
  const legal = legalMoves(p.fen);
  const split = moveGroups(legal, p.played);
  const groups: Scores = [];
  for (const g of split) groups.push(...(await search(p.fen, { moves: g })));
  const top = legal.length > 8 ? await search(p.fen, { top: 8 }) : groups;
  const listed = new Set(top.map((x) => x.move));
  const best = Math.max(...groups.map((x) => x.expected));
  const left = groups.filter((x) => !listed.has(x.move)).sort((a, b) => b.expected - a.expected);
  const near = left.filter((x) => (best - x.expected) * 100 <= NEAR);
  const first = [...top].sort((a, b) => b.expected - a.expected).slice(0, 7).map((x) => x.move);
  const more: BothWays["more"] = [];
  for (const x of [...near, ...left.slice(near.length, near.length + 1)]) more.push({ move: x.move, two: await search(p.fen, { moves: [x.move, ...first] }) });
  out.push({ fen: p.fen, groups, searches: split.length, top, more });
  writeFileSync(file, JSON.stringify(out));
}
process.exit(0);
