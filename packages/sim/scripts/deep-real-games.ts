/**
 * Real people's moves for deep-one-search.ts: one game each of players of every strength from a month of rated games (database.lichess.org,
 * CC0), their moves that fair play counts, scored by the judge as a match's are. No name, game id or date is kept. Beside each move, what
 * another engine plays there (Stockfish's light build), so the same positions are read for engine users too.
 *
 *   curl -s https://database.lichess.org/standard/lichess_db_standard_rated_2014-06.pgn.zst | zstd -dc | npx tsx packages/sim/scripts/deep-real-games.ts <players a band> <out.json>
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { createNodeEngine } from "@chessroyale/chess/node";
import { skipReason } from "@chessroyale/anticheat";

/** One counted move of a real player. `p`: a number of this run's. */
export interface RealPick {
  p: number;
  elo: number;
  ply: number;
  fen: string;
  legal: number;
  played: string;
  /** The judge's numbers, as a match keeps them (FairMove), for the move played and for another engine's. */
  best: string;
  bestExp: number;
  gap: number | null;
  near: number;
  loss: number;
  recapture: boolean;
  other: string[];
  otherLoss: number[];
}
const BANDS = [1000, 1200, 1400, 1600, 1800, 2000, 2200, 2350];
const PER_GAME = 14;
const each = Number(process.argv[2] ?? 12);
const seen = new Set<string>();
const got = new Map<number, { elo: number; white: boolean; sans: string[] }[]>(BANDS.map((b) => [b, []]));
let [w, b, we, be, ok] = ["", "", 0, 0, true];
for await (const line of createInterface({ input: process.stdin })) {
  if (line.startsWith("[")) {
    const v = line.slice(line.indexOf('"') + 1, line.lastIndexOf('"'));
    if (line.startsWith("[White ")) [w, ok] = [v, true];
    else if (line.startsWith("[Black ")) b = v;
    else if (line.startsWith("[WhiteElo")) we = Number(v) || 0;
    else if (line.startsWith("[BlackElo")) be = Number(v) || 0;
    else if (line.includes('Title "BOT"')) ok = false;
    else if (line.startsWith("[TimeControl") && !/^(180|300|600|900)\+/.test(v)) ok = false;
  } else if (line.startsWith("1.") && ok && we && be) {
    for (const [who, elo, white] of [[w, we, true], [b, be, false]] as const) {
      const band = BANDS.filter((x) => elo >= x).at(-1);
      const key = createHash("sha256").update(who).digest("hex").slice(0, 12);
      if (band === undefined || got.get(band)!.length >= each || seen.has(key) || parseInt(key.slice(0, 4), 16) % 8) continue;
      const sans = line.replace(/\{[^}]*\}/g, "").split(/\s+/).filter((x) => x && !/^\d+\./.test(x) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x)).map((x) => x.replace(/[?!]+$/, ""));
      if (sans.length < 50) continue;
      seen.add(key);
      got.get(band)!.push({ elo, white, sans });
    }
    if ([...got.values()].every((x) => x.length >= each)) break;
  }
}
const judge = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
const other = await createNodeEngine({ nodes: 1_000_000, hashMb: 64 });
const out: RealPick[] = [];
let p = 0;
// (A player of each band in turn, so a run cut short has every strength.)
for (let i = 0; i < each; i++)
  for (const band of BANDS) {
    const game = got.get(band)![i];
    if (!game) continue;
    p++;
    const chess = new Chess();
    let taken = 0;
    for (let ply = 0; ply < game.sans.length && taken < PER_GAME; ply++) {
      const fen = chess.fen();
      const last = chess.history({ verbose: true }).at(-1);
      const legal = chess.moves().length;
      const m = chess.move(game.sans[ply]!);
      if ((ply % 2 === 0) !== game.white || ply < 12 || legal <= 1) continue;
      const move = m.from + m.to + (m.promotion ?? "");
      const top = new Map((await judge.topMoves(fen, DEFAULT_SETTINGS.botCandidateMoves)).map((x) => [x.move, x.expected]));
      const own = (await other.topMoves(fen, 3)).map((x) => x.move);
      const rest = [...new Set([move, ...own])].filter((x) => !top.has(x));
      if (rest.length) for (const x of await judge.scoreMoves(fen, rest)) top.set(x.move, x.expected);
      const order = [...top].sort((x, y) => y[1] - x[1]);
      const [best, bestExp] = order[0]!;
      const loss = (x: string) => Math.max(0, (bestExp - top.get(x)!) * 100);
      const row: RealPick = { p, elo: game.elo, ply, fen, legal, played: move, best, bestExp, gap: order[1] ? (bestExp - order[1][1]) * 100 : null, near: order.filter(([x]) => loss(x) <= 3).length, loss: loss(move), recapture: !!last?.captured && best.slice(2, 4) === last.to, other: own, otherLoss: own.map(loss) };
      if (skipReason({ ...row, move, crowd: 0, crowdFound: 0, thinkMs: 5000, away: 0 }) !== null) continue;
      taken++;
      out.push(row);
    }
    writeFileSync(process.argv[3]!, JSON.stringify(out));
  }
console.log(`${p} players, ${out.length} counted moves`);
process.exit(0);
