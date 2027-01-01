/**
 * Honest people with openings prepared at home, the lane's hardest honest player: in every one of a real honest player's games some early
 * moves become the judge's best, the rest stays theirs. How much evidence of an engine each version then reads: the whole reader, the same
 * with the preparation story off, and the plain sum. The ways (WAYS): the first 2, 4 or 6 counted moves; 90% of the moves to another depth
 * each game; 60 or 40% of the moves to move 20 (loose: the hardest to tell from an engine now and then). The first four are where that
 * story looks for preparation, so they're its best case; players tagged prepared are the real test.
 *
 *   npx tsx packages/sim/scripts/case-reader/prepared.ts <players.jsonl[.gz]> <numbers.json | -> <answers…> [--set learn] [--over 1]
 */
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { mulberry32 } from "@chessroyale/core";
import type { CaseMove, CasePlayer } from "../../../anticheat/src/case-reader/format.ts";
import { caseCounts, plainReading } from "../../../anticheat/src/case-reader/plain.ts";
import { caseTables, STORY_START, storyEvidence, storyLogs, type StoryNumbers } from "../../../anticheat/src/case-reader/stories.ts";
import { answersIn, playersIn } from "./lines.ts";

const GAMES = [10, 30];
/** Which of a game's moves are prepared: `seen`, the counted moves before it; `game`, the game's place; `r`, a random number. */
const WAYS: [name: string, prepared: (m: CaseMove, seen: number, game: number, r: number) => boolean][] = [
  ["nothing prepared", () => false],
  ["the first 2 counted moves", (_, seen) => seen < 2],
  ["the first 4 counted moves", (_, seen) => seen < 4],
  ["the first 6 counted moves", (_, seen) => seen < 6],
  ["90%, another depth each game", (m, _, game, r) => m.ply < [12, 20, 28, 36, 44][game % 5]! && r < 0.9],
  ["60% to move 20", (m, _, __, r) => m.ply < 40 && r < 0.6],
  ["40% to move 20", (m, _, __, r) => m.ply < 40 && r < 0.4],
];
const NAMES = ["whole reader", "no preparation story", "plain sum"];
type Load = { players: CasePlayer[]; numbers: StoryNumbers };
type Row = { games: number; way: number; evidence: number[] };

const counts = (m: CaseMove) => !!m.maia && caseCounts(m);
function prepare(p: CasePlayer, games: number, way: number): CasePlayer {
  const rand = mulberry32(Number(p.id) + way);
  return {
    ...p,
    games: p.games.slice(0, games).map((g, i) => {
      let seen = 0;
      return { ...g, moves: g.moves.map((m) => (counts(m) && WAYS[way]![1](m, seen++, i, rand()) ? { ...m, at: 0 } : m)) };
    }),
  };
}

if (!isMainThread) {
  const { players, numbers: n } = workerData as Load;
  const rows: Row[] = [];
  for (const one of players)
    for (const games of GAMES)
      for (const way of WAYS.keys()) {
        const p = prepare(one, games, way);
        const { tables, rd } = caseTables(p, n);
        const logs = storyLogs(tables, rd, n);
        rows.push({ games, way, evidence: [storyEvidence(logs, n), storyEvidence(logs, { trust: n.trust, prior: { ...n.prior, prepared: 0 } }), plainReading(p, undefined, 0).evidence] });
      }
  parentPort!.postMessage(rows);
} else {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { set: { type: "string", default: "learn" }, over: { type: "string", default: "1" } } });
  const [input, numbersFile, ...answerFiles] = positionals;
  if (!input || !numbersFile || !answerFiles.length) throw new Error("prepared.ts <players> <numbers.json | -> <answers…> [--set learn] [--over 1]");
  const numbers = numbersFile === "-" ? STORY_START : (JSON.parse(readFileSync(numbersFile, "utf8")) as { numbers: StoryNumbers }).numbers;
  const answers = answersIn(answerFiles);
  const loads: Load[] = Array.from({ length: availableParallelism() }, () => ({ players: [], numbers }));
  let i = 0;
  for await (const p of playersIn(input)) {
    const a = answers.get(p.id);
    if (a?.set === values.set && a.truth === "real") loads[i++ % loads.length]!.players.push(p);
  }
  const rows = (await Promise.all(loads.map((workerData) => new Promise<Row[]>((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData, execArgv: process.execArgv }).once("message", ok).once("error", no))))).flat();
  const over = Number(values.over);
  console.log(`${i} real honest players; "over": evidence above ${over}`);
  for (const games of GAMES)
    for (const [way, [what]] of WAYS.entries()) {
      console.log(`${games} games: ${what}`);
      NAMES.forEach((name, k) => {
        const e = rows.filter((r) => r.games === games && r.way === way).map((r) => r.evidence[k]!).sort((a, b) => a - b);
        const at = (f: number) => e[Math.floor(f * (e.length - 1))]!.toFixed(1).padStart(6);
        console.log(`   ${name.padEnd(21)} over ${String(e.filter((x) => x > over).length).padStart(4)}   median ${at(0.5)}   95th ${at(0.95)}   highest ${at(1)}`);
      });
    }
}
