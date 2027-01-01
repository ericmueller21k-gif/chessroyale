/**
 * Real people's own games as the crowd's room model reads them (nothing here ships): players of each strength from one month of rated
 * games (database.lichess.org, CC0), about ten games each, every other move of theirs through the whole game. Each position is scored as
 * the crowd's bank is (the judge's top 8 and the moves people play, the full network's top 3), priced by Maia at every other level (so a
 * room can answer it) and answered by three separately run engines. No name or game id is kept or printed, and what a runner uploads is
 * sealed (anticheat-real/seal.ts) under the public key in `ROOM_PUB`. ROOM_OTHERS=0 leaves the other engines out.
 *
 *   npx tsx packages/sim/scripts/crowd-real-games.ts <month, e.g. 2014-06> <minutes>      # SHARD=i/N, OUT=folder (scripts/batch.sh)
 *   npx tsx packages/sim/scripts/crowd-real-games.ts keys <folder>                         # a key pair: prints the public key
 *   npx tsx packages/sim/scripts/crowd-real-games.ts open <folder> <key.pem> <out.jsonl>   # every sealed file under a folder, joined
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { HumanUciEngine } from "@chessroyale/chess";
import { isTheory } from "@chessroyale/chess/duel";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../src/maia-process.ts";
import { Sealed, makeKeys, sealedFiles, unseal } from "./anticheat-real/seal.ts";

/** One position a real player answered. `p`: the player (a number of this run's), `g`: which of their games, in order. */
export interface RealMove {
  p: number;
  band: string;
  g: number;
  ply: number;
  fen: string;
  legal: number;
  last: string;
  theory: boolean;
  elo: number;
  move: string;
  top: [string, number][];
  extra: Record<string, number>;
  cheat: string[];
  /** Other engines' best: the full network's 1M nodes in one line, the light one's 1M, the light one's 100k (every fourth position; else empty). */
  others: string[];
  maia: Record<number, [string, number][]>;
}
/** Maia's levels: every `ROOM_STEP` from 1000 to 2600 (200, or 400 for a faster run). */
const STEP = Number(process.env.ROOM_STEP ?? 200);
export const LEVELS = Array.from({ length: 1600 / STEP + 1 }, (_, i) => 1000 + STEP * i);

const GAMES = 10;
const PER_GAME = 14;
/** The strengths, one player of each in turn; `climb`: whose rating rose 300 or more over the month (new accounts, and people improving). */
const BANDS = [1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400];
const PER_BAND = 48;
interface Raw {
  white: boolean;
  elo: number;
  sans: string[];
}

/** The month's rated games as text, line by line (`ROOM_CAT`: a command that prints them, else curl and zstd). */
async function games(month: string, on: (w: string, b: string, we: number, be: number, moves: string) => void): Promise<void> {
  const cmd = process.env.ROOM_CAT ?? `curl -sS --retry 5 https://database.lichess.org/standard/lichess_db_standard_rated_${month}.pgn.zst | zstd -dc`;
  const child = spawn("bash", ["-c", cmd], { stdio: ["ignore", "pipe", "inherit"] });
  let [w, b, we, be, ok] = ["", "", 0, 0, true];
  for await (const line of createInterface({ input: child.stdout })) {
    if (line.startsWith("[")) {
      const v = line.slice(line.indexOf('"') + 1, line.lastIndexOf('"'));
      if (line.startsWith("[White ")) [w, ok] = [v, true];
      else if (line.startsWith("[Black ")) b = v;
      else if (line.startsWith("[WhiteElo")) we = Number(v) || 0;
      else if (line.startsWith("[BlackElo")) be = Number(v) || 0;
      else if (line.includes('Title "BOT"')) ok = false;
      else if (line.startsWith("[TimeControl")) {
        const [a, i] = v.split("+").map(Number);
        const t = (a ?? 0) + 40 * (i ?? 0);
        if (!(t >= 180 && t <= 1800)) ok = false;
      }
    } else if (line.startsWith("1.") && ok && we && be) on(w, b, we, be, line);
  }
}
const hash = (s: string) => createHash("sha256").update("room:" + s).digest("hex").slice(0, 16);

/** The players: enough games in the month, by strength, whoever comes first by a hash; their first ten or so games (the last ten of a climber's too). */
async function choose(month: string): Promise<{ band: string; games: Raw[] }[]> {
  const seen = new Map<string, { n: number; first: number; last: number }>();
  const note = (who: string, elo: number) => {
    const s = seen.get(who);
    if (s) {
      s.n++;
      s.last = elo;
    } else seen.set(who, { n: 1, first: elo, last: elo });
  };
  await games(month, (w, b, we, be) => {
    note(w, we);
    note(b, be);
  });
  const bands = new Map<string, string[]>();
  for (const [who, s] of seen) {
    if (s.n < GAMES + 6) continue;
    const band = s.last - s.first >= 300 ? "climb" : String(BANDS.filter((x) => s.last >= x).at(-1) ?? BANDS[0]);
    bands.set(band, [...(bands.get(band) ?? []), who]);
  }
  const chosen = new Map<string, { band: string; games: Raw[]; n: number }>();
  const lists = [...BANDS.map(String), "climb"].map((band) => [band, (bands.get(band) ?? []).map((x) => [hash(x), x] as const).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, PER_BAND).map((x) => x[1])] as const);
  const order: string[] = [];
  for (let i = 0; i < PER_BAND; i++) for (const [band, who] of lists) if (who[i]) {
    order.push(who[i]!);
    chosen.set(who[i]!, { band, games: [], n: 0 });
  }
  await games(month, (w, b, we, be, text) => {
    for (const [who, white] of [[w, true], [b, false]] as const) {
      const c = chosen.get(who);
      if (!c) continue;
      const total = seen.get(who)!.n;
      const at = c.n++;
      // (Spread over the month, so a climber's games cover the climb.)
      if (Math.floor((at * GAMES) / total) !== c.games.length) continue;
      const sans = text.replace(/\{[^}]*\}/g, "").split(/\s+/).filter((x) => x && !/^\d+\./.test(x) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x)).map((x) => x.replace(/[?!]+$/, ""));
      if (sans.length < 30) continue;
      c.games.push({ white, elo: white ? we : be, sans });
    }
  });
  return order.map((who) => ({ band: chosen.get(who)!.band, games: chosen.get(who)!.games }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [a, b, c, d] = process.argv.slice(2);
  if (a === "keys") console.log(makeKeys(b!));
  else if (a === "open") {
    const lines = sealedFiles(b!, "room").flatMap((f) => unseal(f, c!));
    writeFileSync(d!, lines.join("\n") + "\n");
    console.log(`${lines.length} positions`);
  } else await judge(a ?? "2014-06", Number(b ?? 60));
  process.exit(0);
}

async function judge(month: string, minutes: number): Promise<void> {
  const [shard, shards] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  const out = (process.env.OUT ?? "batch-out") + "/";
  mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  // (The runner's shards share one reading of the month: the first to start reads it, the others wait for its file.)
  const dir = `${tmpdir()}/room-${month}`;
  const file = `${dir}/players.json`;
  let first = true;
  try {
    mkdirSync(dir);
  } catch {
    first = false;
  }
  if (first) {
    writeFileSync(file + ".part", JSON.stringify(await choose(month)));
    renameSync(file + ".part", file);
  }
  while (!existsSync(file)) await new Promise((r) => setTimeout(r, 5000));
  const players = JSON.parse(readFileSync(file, "utf8")) as { band: string; games: Raw[] }[];
  console.log(`${players.length} players, ${Math.round((Date.now() - t0) / 1000)} s`);
  const sealed = new Sealed(`${out}room-${shard}.sealed`, process.env.ROOM_PUB!);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error ?? "no reason"}`);
  const judges = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
  const deep = await createNodeEngine({ nodes: 1_000_000, hashMb: 64 }, STOCKFISH_FULL_BUILD);
  const others = [
    await createNodeEngine({ nodes: 1_000_000, hashMb: 32 }, STOCKFISH_FULL_BUILD),
    await createNodeEngine({ nodes: 1_000_000, hashMb: 32 }),
    await createNodeEngine({ nodes: 100_000, hashMb: 16 }),
  ];
  let n = 0;
  let who = 0;
  for (let p = shard; p < players.length; p += shards) {
    who++;
    for (const [g, game] of players[p]!.games.entries()) {
      const chess = new Chess();
      let taken = 0;
      for (let ply = 0; ply < game.sans.length && taken < PER_GAME; ply++) {
        const fen = chess.fen();
        const last = chess.history({ verbose: true }).at(-1);
        const legal = chess.moves().length;
        let m;
        try {
          m = chess.move(game.sans[ply]!);
        } catch {
          break;
        }
        // (Every other move of theirs, from their third on.)
        const own = Math.floor(ply / 2);
        if ((ply % 2 === 0) !== game.white || own < 2 || own % 2 || legal <= 1) continue;
        if ((Date.now() - t0) / 60_000 > minutes) {
          console.log(`time: ${who} players, ${n} positions`);
          return;
        }
        const move = m.from + m.to + (m.promotion ?? "");
        const top = (await judges.topMoves(fen, DEFAULT_SETTINGS.botCandidateMoves)).map((x) => [x.move, x.expected] as [string, number]);
        const best = Math.max(...top.map((x) => x[1]));
        if (best >= 1 - FAIRPLAY.signals.decided || best <= FAIRPLAY.signals.decided) continue;
        taken++;
        const prices: RealMove["maia"] = {};
        for (const r of LEVELS) {
          const ans = await maia.candidates(fen, r, null, { temperature: 0, topP: 1, multipv: 20 });
          prices[r] = (ans?.moves ?? []).filter((x, i) => i === 0 || x.p >= 0.003).map((x) => [x.move, Math.round(x.p * 1e4) / 1e4]);
        }
        const have = new Set(top.map((x) => x[0]));
        const rest = [...new Set([move, ...Object.values(prices).flatMap((ms) => ms.map((x) => x[0]))])].filter((x) => !have.has(x));
        const extra = rest.length ? Object.fromEntries((await judges.scoreMoves(fen, rest)).map((x) => [x.move, x.expected])) : {};
        const cheat = (await deep.topMoves(fen, 3)).map((x) => x.move);
        const more: string[] = [];
        if (n % 4 === 0 && process.env.ROOM_OTHERS !== "0") for (const e of others) more.push((await e.topMoves(fen, 1))[0]!.move);
        const row: RealMove = { p, band: players[p]!.band, g, ply, fen, legal, last: last ? last.from + last.to : "", theory: isTheory(fen), elo: game.elo, move, top, extra, cheat, others: more, maia: prices };
        sealed.line(JSON.stringify(row));
        if (++n % 50 === 0) console.log(`${n} positions, ${Math.round((Date.now() - t0) / 1000)} s`);
      }
    }
  }
  console.log(`all: ${who} players, ${n} positions`);
}
