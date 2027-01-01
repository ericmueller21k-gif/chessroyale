/**
 * Real people's moves for the Squads reading (nothing here ships): players of every strength from one month of rated Lichess games
 * (database.lichess.org, CC0; clocks from 3 to 30 minutes), each move of theirs past the book scored by the judge's search (its top 8, and
 * the move played), and the full network's best for planting engine users. No name is written: a player is a number of this run's.
 *
 *   npx tsx packages/sim/scripts/anticheat-squads/real.ts choose <month, e.g. 2016-03> <out.json> [megabytes of the month to read]
 *   npx tsx packages/sim/scripts/anticheat-squads/real.ts judge <chosen.json> <out.jsonl> <worker> <workers> <minutes>
 *   npx tsx packages/sim/scripts/anticheat-squads/real.ts room <chosen.json> <judged.jsonl> <out.jsonl> <worker> <workers>   # what a 50 v 50's others would play (Maia)
 */
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { HumanUciEngine } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";

/** One judged move of a real player: `p` the player, `g` their game, `e` the full network's first choice. */
export interface RealMove {
  p: number;
  elo: number;
  g: number;
  ply: number;
  legal: number;
  move: string;
  /** The move before it landed here (a recapture's square). */
  last: string;
  top: [string, number][];
  /** The played move's expected score. */
  mine: number;
  e: string;
  /** Maia's chances of each move for a person at their rating + 120 (1 v 1's level for a settled rating), down to 0.5%. */
  h: [string, number][];
  /** What people of each of `ROOM` play here, by Maia (the `room` step). */
  room?: [string, number][][];
}
/** The ratings a 50 v 50's others are drawn at (nearest to N(1500, 350)). */
export const ROOM = [1150, 1500, 1850];
const BANDS = [1000, 1200, 1400, 1600, 1800, 2000, 2200];
const PER_BAND = 40;
const GAMES = 14;
/** Counted picks read of each player: three Squads matches' worth, and a few more. */
const PER_PLAYER = 64;
interface Raw {
  white: boolean;
  elo: number;
  sans: string[];
}

async function choose(month: string, out: string, mb: number): Promise<void> {
  const seen = new Map<string, { n: number; elo: number; games: Raw[] }>();
  const hash = (s: string) => createHash("sha256").update("squads:" + s).digest("hex");
  // (Only the month's first part is read: zstd stops at the cut, and says so.)
  const read = spawn("bash", ["-c", `curl -sS --retry 5 -r 0-${mb * 1_000_000} https://database.lichess.org/standard/lichess_db_standard_rated_${month}.pgn.zst | zstd -dcq 2>/dev/null`], { stdio: ["ignore", "pipe", "inherit"] });
  let [w, b, we, be, ok] = ["", "", 0, 0, true];
  let lines = 0;
  for await (const line of createInterface({ input: read.stdout })) {
    if (++lines % 2_000_000 === 0) console.log(`${lines / 1e6} million lines, ${seen.size} names`);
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
    } else if (line.startsWith("1.") && ok && we && be) {
      for (const [who, white, elo] of [[w, true, we], [b, false, be]] as const) {
        // (An eighth of the names, by a hash: enough people, and the file stays small.)
        if (parseInt(hash(who).slice(0, 2), 16) >= 32) continue;
        const s = seen.get(who) ?? { n: 0, elo: 0, games: [] };
        s.n++;
        s.elo = elo;
        if (s.games.length < GAMES) {
          const sans = line.replace(/\{[^}]*\}/g, "").split(/\s+/).filter((x) => x && !/^\d+\./.test(x) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x)).map((x) => x.replace(/[?!]+$/, ""));
          if (sans.length >= 30) s.games.push({ white, elo, sans });
        }
        seen.set(who, s);
      }
    }
  }
  const lists = BANDS.map((lo, i) => [...seen].filter(([, s]) => s.games.length >= GAMES && s.elo >= lo && s.elo < (BANDS[i + 1] ?? 9999)).sort((x, y) => (hash(x[0]) < hash(y[0]) ? -1 : 1)).slice(0, PER_BAND));
  const players: Raw[][] = [];
  for (let i = 0; i < PER_BAND; i++) for (const l of lists) if (l[i]) players.push(l[i]![1].games);
  writeFileSync(out, JSON.stringify(players));
  console.log(`${seen.size} names seen, ${players.length} players kept: ${BANDS.map((b, i) => `${b}: ${lists[i]!.length}`).join(", ")}`);
}

async function judge(file: string, out: string, w: number, n: number, minutes: number): Promise<void> {
  const players = JSON.parse(readFileSync(file, "utf8")) as Raw[][];
  const light = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
  const full = await createNodeEngine({ nodes: 50_000, hashMb: 32 }, STOCKFISH_FULL_BUILD);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error ?? "no reason"}`);
  const t0 = Date.now();
  let all = 0;
  for (let p = w; p < players.length; p += n) {
    let count = 0;
    for (let g = 0; g < GAMES && count < PER_PLAYER; g++) {
      const game = players[p]![g]!;
      const chess = new Chess();
      for (let ply = 0; ply < game.sans.length; ply++) {
        const fen = chess.fen();
        const last = chess.history({ verbose: true }).at(-1);
        const legal = chess.moves().length;
        let m;
        try {
          m = chess.move(game.sans[ply]!);
        } catch {
          break;
        }
        // (Every other move of theirs past the book: a Squads player makes one of their board's moves in two to four.)
        if ((ply % 2 === 0) !== game.white || ply < FAIRPLAY.signals.bookPlies || Math.floor(ply / 2) % 2 !== g % 2 || legal <= 1) continue;
        if (count >= PER_PLAYER) break;
        if (Date.now() - t0 > minutes * 60_000) {
          console.log(`time: player ${p}, ${all} moves`);
          process.exit(0);
        }
        const move = m.from + m.to + (m.promotion ?? "");
        const top = (await light.topMoves(fen, DEFAULT_SETTINGS.botCandidateMoves)).map((x) => [x.move, x.expected] as [string, number]);
        const best = Math.max(...top.map((x) => x[1]));
        if (best >= 1 - FAIRPLAY.signals.decided || best <= FAIRPLAY.signals.decided) continue;
        // (Only what fair play counts, its rule for an only move and a recapture asked at once: skipReason.)
        const [first, second] = [...top].sort((x, y) => y[1] - x[1]);
        if (!second || (first![1] - second[1]) * 100 >= FAIRPLAY.signals.onlyGap || first![0].slice(2, 4) === last?.to) continue;
        const mine = top.find((x) => x[0] === move)?.[1] ?? (await light.scoreMoves(fen, [move]))[0]!.expected;
        const e = (await full.topMoves(fen, 1))[0]!.move;
        const ans = await maia.candidates(fen, Math.min(2500, Math.max(1000, game.elo + 120)), null, { temperature: 0, topP: 1, multipv: 20 });
        const h = (ans?.moves ?? []).filter((x, i) => i === 0 || x.p >= 0.005).map((x) => [x.move, Math.round(x.p * 1e4) / 1e4] as [string, number]);
        const row: RealMove = { p, elo: game.elo, g, ply, legal, move, last: last?.to ?? "", top, mine, e, h };
        // (The planted move's own score, when the judge's list lacks it.)
        if (!top.some((x) => x[0] === e) && e !== move) row.top = [...top, ...(await light.scoreMoves(fen, [e])).map((x) => [x.move, x.expected] as [string, number])];
        appendFileSync(out, JSON.stringify(row) + "\n");
        count++;
        if (++all % 100 === 0) console.log(`player ${p}, ${all} moves, ${Math.round((Date.now() - t0) / 1000)} s`);
      }
    }
  }
  console.log(`all: ${all} moves`);
}

async function room(file: string, judged: string, out: string, w: number, n: number): Promise<void> {
  const players = JSON.parse(readFileSync(file, "utf8")) as Raw[][];
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error ?? "no reason"}`);
  const rows = readFileSync(judged, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as RealMove);
  for (const r of rows.filter((_, i) => i % n === w)) {
    const chess = new Chess();
    for (const san of players[r.p]![r.g]!.sans.slice(0, r.ply)) chess.move(san);
    r.room = [];
    for (const level of ROOM) r.room.push(((await maia.candidates(chess.fen(), level, null, { temperature: 0, topP: 1, multipv: 20 }))?.moves ?? []).filter((x, i) => i === 0 || x.p >= 0.005).map((x) => [x.move, Math.round(x.p * 1e4) / 1e4]));
    appendFileSync(out, JSON.stringify(r) + "\n");
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(3);
  if (process.argv[2] === "choose") await choose(a[0]!, a[1]!, Number(a[2] ?? 300));
  else if (process.argv[2] === "room") await room(a[0]!, a[1]!, a[2]!, Number(a[3]), Number(a[4]));
  else await judge(a[0]!, a[1]!, Number(a[2]), Number(a[3]), Number(a[4]));
  process.exit(0);
}
