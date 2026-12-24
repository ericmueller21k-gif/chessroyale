/**
 * The town's and the 1 v 1 queue's bots without Maia (app duel.ts, BotDuel; docs/decisions/2026-12-24-town-bots-no-maia.md): plain games
 * from the start position, a bot meant to play at a rating against a player who is Maia at that rating, colors in turn. No clocks.
 *
 *   npx tsx packages/sim/scripts/town-bots.ts play <ratings> <brains> <games> <seed>   lists with commas, a line a game. SHARD=i/N plays
 *   every N-th. A brain is what plays the bot's moves:
 *     `maia`      Maia at the rating (she's loaded);
 *     `sf`        Stockfish at that strength, 1320 at least (without Maia, before Dec 24);
 *     `bot`       the stand-in as the app plays it (RANKED_1V1.bot.standIn), at any rating;
 *     `t<n>`      the stand-in's draw at `<n>`: a try. `900=t15`: at that rating alone.
 *     `@<nodes>` after any stand-in: its search's nodes (`t5@250000`).
 *   npx tsx packages/sim/scripts/town-bots.ts scores <dir>   the bot's score (a win 1, a draw a half) from the logs under <dir>
 */
import { readdirSync, readFileSync } from "node:fs";
import { BOSS_BRAIN, BOSS_STAND_IN, DEFAULT_SETTINGS, ENGINE_MAX_ELO, ENGINE_MIN_ELO, RANKED_1V1, mulberry32 } from "@chessroyale/core";
import { HumanUciEngine, easyDraw } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { Chess } from "chess.js";
import { maiaProcess } from "../src/maia-process.ts";

interface Row {
  rating: number;
  brain: string;
  bot: "w" | "b";
  /** The bot's score. */
  score: number;
  how: string;
  plies: number;
  sec: number;
}

/** Past this many plies the game is called by a search: won from 90%, else a draw. */
const CAP = 400;

async function play(ratings: number[], brains: string[], games: number, seed: number) {
  const engine = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: 16 });
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init())) throw new Error(`Maia didn't load: ${maia.error}`);
  const jobs = Array.from({ length: games }, (_, g) => ratings.flatMap((rating) => brains.map((brain) => ({ rating, brain, g })))).flat()
    // (`900=t15`: that brain at that rating alone.)
    .flatMap((j) => (j.brain.includes("=") ? (j.brain.startsWith(`${j.rating}=`) ? [{ ...j, brain: j.brain.split("=")[1]! }] : []) : [j]));
  const [shard, shards] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  // (A step further each time round, so a shard gets a mix of the cells.)
  for (const { rating, brain, g } of jobs.filter((_, n) => (n + Math.floor(n / shards)) % shards === shard)) {
    const rng = mulberry32(seed * 100_000 + g * 97 + rating);
    const human = async (fen: string) => (await maia.candidates(fen, rating, null, { temperature: BOSS_BRAIN.temperature, topP: BOSS_BRAIN.topP, multipv: BOSS_BRAIN.multipv, seed: Math.floor(rng() * 2 ** 31) + 1 }))!.best!;
    const [kind, at] = brain.split("@") as [string, string?];
    const nodes = Number(at ?? RANKED_1V1.bot.standIn.nodes);
    const t = kind.startsWith("t") ? Number(kind.slice(1)) : null;
    const settings = t === null ? BOSS_STAND_IN : { ...BOSS_STAND_IN, draw: [[0, t], [1, t]] as const };
    const theBot = async (fen: string) => {
      if (kind === "maia") return human(fen);
      if (kind === "sf") return engine.playAtElo(fen, Math.max(ENGINE_MIN_ELO, Math.min(ENGINE_MAX_ELO, rating)));
      return easyDraw(fen, await engine.topMovesAt(fen, settings.looks, nodes), rating, rng, settings as typeof BOSS_STAND_IN);
    };
    const bot = g % 2 ? "b" : "w";
    const chess = new Chess();
    const t0 = Date.now();
    while (!chess.isGameOver() && chess.history().length < CAP) chess.move(await (chess.turn() === bot ? theBot : human)(chess.fen()));
    let score = 0.5;
    let how = "draw";
    if (chess.isCheckmate()) [score, how] = [chess.turn() === bot ? 0 : 1, "mate"];
    else if (chess.isStalemate()) how = "stalemate";
    else if (!chess.isGameOver()) {
      const [best] = await engine.topMovesAt(chess.fen(), 1, 100_000);
      const his = chess.turn() === bot ? best!.expected : 1 - best!.expected;
      [score, how] = [his >= 0.9 ? 1 : his <= 0.1 ? 0 : 0.5, "cap"];
    }
    const row: Row = { rating, brain, bot, score, how, plies: chess.history().length, sec: Math.round((Date.now() - t0) / 1000) };
    console.log(JSON.stringify(row));
  }
  engine.close();
  process.exit(0);
}

function scores(dir: string) {
  const files = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".log"));
  const rows = files.flatMap((f) => readFileSync(`${dir}/${f}`, "utf8").split("\n").filter((l) => l.startsWith('{"rating"')).map((l) => JSON.parse(l) as Row));
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const cell = (rs: Row[]) => {
    if (!rs.length) return "–";
    const m = mean(rs.map((r) => r.score));
    return `${(100 * m).toFixed(0)}% ±${(100 * Math.sqrt(mean(rs.map((r) => (r.score - m) ** 2)) / rs.length)).toFixed(0)} (${rs.length})`;
  };
  const brains = [...new Set(rows.map((r) => r.brain))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  console.log(`| The bot's score | ${brains.join(" | ")} |\n| --- |${" ---: |".repeat(brains.length)}`);
  for (const rating of [...new Set(rows.map((r) => r.rating))].sort((a, b) => a - b)) console.log(`| ${rating} | ${brains.map((b) => cell(rows.filter((r) => r.rating === rating && r.brain === b))).join(" | ")} |`);
  const hows = [...new Set(rows.map((r) => r.how))].map((h) => `${h} ${rows.filter((r) => r.how === h).length}`).join(", ");
  console.log(`\n${rows.length} games (${hows}), ${mean(rows.map((r) => r.plies)).toFixed(0)} plies and ${mean(rows.map((r) => r.sec)).toFixed(0)} s a game`);
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "play") await play(args[0]!.split(",").map(Number), args[1]!.split(","), Number(args[2] ?? 2), Number(args[3] ?? 1));
else if (cmd === "scores") scores(args[0]!);
else console.log("usage: town-bots.ts play <ratings> <brains> <games> <seed> | scores <dir>");
