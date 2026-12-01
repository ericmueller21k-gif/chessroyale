/**
 * The engine server's check, emulated on the fair-play bank (1 v 1 fair play, Dec 1, top players: core duel-fairplay.ts `above.server`,
 * `cheatServer`): every bank position that counts (core duelSkip on the judge's numbers) searched as engine/server.mjs does, the full
 * network at `deep.nodes` (2M), groups of at most 8 moves with searchmoves and MultiPV, each move's expected score from Stockfish's
 * win/draw/loss. The moves searched: the judge's top 8, the strong engine's top 3, Stockfish's own lines at every depth (the held-out
 * people's picks) and Maia's likeliest from 2000 to 2600 (1% or more): what fairplay-duel-sim.ts's players at the top pick and what the
 * human-move check prices. The server searches every legal move; a move outside these reads as a mistake there.
 *
 * Here it's Stockfish 19's WebAssembly build (node_modules/stockfish), single-threaded; the server runs 17.1 natively. Both the full
 * network at the same nodes, not the same numbers: reports/fairplay-duel.md says what that means.
 *
 *   npx tsx packages/sim/scripts/fairplay-duel-deep.ts <worker> <workers>   # resumable, one file per worker (about 45 min on 3 workers)
 *   npx tsx packages/sim/scripts/fairplay-duel-deep.ts pack                # -> packages/sim/data/fairplay-duel-deep.json.gz
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { FAIRPLAY, duelSkip } from "@chessroyale/core";
import { legalMoves } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, nodeTransport } from "@chessroyale/chess/node";
import type { BankGame } from "./fairplay-bank.ts";
import { loadDuelMaia } from "./fairplay-duel-maia.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
export const DUEL_DEEP_FILE = root + "packages/sim/data/fairplay-duel-deep.json.gz";
const dir = root + "packages/sim/data/fairplay-duel-deep/";

/** Per position (by FEN): each searched move's expected score (the mover's, 0-1) by the server's search. */
export type DuelDeep = Record<string, Record<string, number>>;

export function loadDuelDeep(): DuelDeep | null {
  return existsSync(DUEL_DEEP_FILE) ? (JSON.parse(gunzipSync(readFileSync(DUEL_DEEP_FILE)).toString()) as DuelDeep) : null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv[2] === "pack") {
    const out: DuelDeep = {};
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) Object.assign(out, JSON.parse(readFileSync(dir + f, "utf8")) as DuelDeep);
    for (const fen of Object.keys(out)) out[fen] = Object.fromEntries(Object.entries(out[fen]!).map(([m, e]) => [m, Math.round(e * 1e4) / 1e4]));
    writeFileSync(DUEL_DEEP_FILE, gzipSync(JSON.stringify(out)));
    console.log(`${Object.keys(out).length} positions -> ${DUEL_DEEP_FILE}`);
    process.exit(0);
  }
  const worker = Number(process.argv[2] ?? 0);
  const workers = Number(process.argv[3] ?? 1);
  const nodes = FAIRPLAY.deep.nodes;
  mkdirSync(dir, { recursive: true });
  const games = JSON.parse(gunzipSync(readFileSync(root + "packages/sim/data/fairplay-bank.json.gz")).toString()) as BankGame[];
  const maia = loadDuelMaia();
  if (!maia) throw new Error("No Maia grid: run packages/sim/scripts/fairplay-duel-maia.ts first");
  const positions = games.flatMap((g) => g.positions);
  const t = nodeTransport(STOCKFISH_FULL_BUILD);
  let waiting: { test: (l: string) => boolean; resolve: (l: string[]) => void; lines: string[] } | null = null;
  t.onLine((l) => {
    if (!waiting) return;
    waiting.lines.push(l);
    if (waiting.test(l)) {
      const w = waiting;
      waiting = null;
      w.resolve(w.lines);
    }
  });
  const until = (test: (l: string) => boolean) => new Promise<string[]>((resolve) => (waiting = { test, resolve, lines: [] }));
  let r = until((l) => l === "uciok");
  t.send("uci");
  await r;
  for (const c of ["setoption name Threads value 1", "setoption name Hash value 128", "setoption name UCI_ShowWDL value true"]) t.send(c);
  r = until((l) => l === "readyok");
  t.send("isready");
  await r;
  /** One search over some moves, as engine/server.mjs's `score`: each move's expected score from its line's win/draw/loss. */
  const score = async (fen: string, moves: string[]): Promise<Record<string, number>> => {
    t.send("ucinewgame");
    t.send(`setoption name MultiPV value ${moves.length}`);
    const ready = until((l) => l === "readyok");
    t.send("isready");
    await ready;
    t.send(`position fen ${fen}`);
    const done = until((l) => l.startsWith("bestmove"));
    t.send(`go nodes ${nodes} searchmoves ${moves.join(" ")}`);
    const out: Record<string, number> = {};
    for (const line of await done) {
      if (!line.startsWith("info ") || !line.includes(" wdl ") || !line.includes(" pv ") || / (lower|upper)bound/.test(line)) continue;
      const wdl = line.match(/ wdl (\d+) (\d+) (\d+)/);
      const pv = line.match(/ pv (\S+)/);
      if (wdl && pv) out[pv[1]!] = (Number(wdl[1]) + Number(wdl[2]) / 2) / (Number(wdl[1]) + Number(wdl[2]) + Number(wdl[3]) || 1000);
    }
    return out;
  };
  const file = `${dir}${worker}.json`;
  const done: DuelDeep = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as DuelDeep) : {};
  const t0 = Date.now();
  let k = 0;
  for (let i = worker; i < positions.length; i += workers) {
    const p = positions[i]!;
    if (done[p.fen]) continue;
    let legal: string[];
    try {
      legal = legalMoves(p.fen);
    } catch {
      continue;
    }
    if (legal.length < 2) continue;
    // (Only positions that count, as the judge reads them: the rest are never read.)
    const exp = new Map<string, number>([...p.top, ...Object.entries(p.extra)]);
    const top = p.top.map(([m]) => m);
    let best = top[0]!;
    for (const m of top) if (exp.get(m)! > exp.get(best)!) best = m;
    const bestExp = exp.get(best)!;
    const losses = top.map((m) => Math.max(0, (bestExp - exp.get(m)!) * 100)).sort((a, b) => a - b);
    const probe = { ply: p.ply, move: best, best, loss: 0, rank: 1, bestExp, gap: losses.length > 1 ? losses[1]! : null, near: losses.filter((l) => l <= FAIRPLAY.deep.nearBestLoss).length, legal: p.legal, recapture: !!p.last && best.slice(2, 4) === p.last.slice(2, 4), thinkMs: 0 };
    if (duelSkip(probe) !== null) continue;
    const want = new Set<string>([...top, ...p.cheat, ...Object.values(p.sh).flatMap((ls) => ls.map(([m]) => m))]);
    for (const lv of [2000, 2200, 2400, 2500, 2600]) for (const [m, q] of maia[p.fen]?.r[lv] ?? []) if (q >= 0.01) want.add(m);
    const order = legal.filter((m) => want.has(m));
    const count = Math.ceil(order.length / 8);
    const out: Record<string, number> = {};
    for (let g = 0, at = 0; g < count; g++) {
      const size = Math.floor(order.length / count) + (g < order.length % count ? 1 : 0);
      Object.assign(out, await score(p.fen, order.slice(at, at + size)));
      at += size;
    }
    done[p.fen] = out;
    if (++k % 10 === 0) {
      writeFileSync(file, JSON.stringify(done));
      console.log(`${worker}: ${k} positions, ${Math.round((Date.now() - t0) / 1000)} s`);
    }
  }
  writeFileSync(file, JSON.stringify(done));
  console.log(`${worker}: done, ${k} positions in ${Math.round((Date.now() - t0) / 1000)} s`);
  t.close();
  process.exit(0);
}
