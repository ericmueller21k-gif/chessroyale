/**
 * Honest people with openings prepared at home, the lane's hardest honest player: the first 0, 2, 4 and 6 counted moves of every one of a
 * real honest player's games become the judge's best, the rest stays theirs. How much evidence of an engine each version then reads: the
 * whole reader, the same with the preparation story off, and the plain sum. The preparation is put in where that story looks for it (from
 * the first move, one stretch, then the person alone), so this is its best case; players tagged prepared are the real test.
 *
 *   npx tsx packages/sim/scripts/case-reader/prepared.ts <players.jsonl[.gz]> <numbers.json | -> <answers…> [--set learn] [--over 1]
 */
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import type { CaseMove, CasePlayer } from "../../../anticheat/src/case-reader/format.ts";
import { caseCounts, plainReading } from "../../../anticheat/src/case-reader/plain.ts";
import { caseTables, STORY_START, storyEvidence, storyLogs, type StoryNumbers } from "../../../anticheat/src/case-reader/stories.ts";
import { answersIn, playersIn } from "./lines.ts";

const GAMES = [10, 30];
const PREPARED = [0, 2, 4, 6];
const NAMES = ["whole reader", "no preparation story", "plain sum"];
type Load = { players: CasePlayer[]; numbers: StoryNumbers };
type Row = { games: number; prepared: number; evidence: number[] };

const counts = (m: CaseMove) => !!m.maia && caseCounts(m);
function prepare(p: CasePlayer, games: number, prepared: number): CasePlayer {
  return {
    ...p,
    games: p.games.slice(0, games).map((g) => {
      let seen = 0;
      return { ...g, moves: g.moves.map((m) => (counts(m) && seen++ < prepared ? { ...m, at: 0 } : m)) };
    }),
  };
}

if (!isMainThread) {
  const { players, numbers: n } = workerData as Load;
  const rows: Row[] = [];
  for (const one of players)
    for (const games of GAMES)
      for (const prepared of PREPARED) {
        const p = prepare(one, games, prepared);
        const { tables, rd } = caseTables(p, n);
        const logs = storyLogs(tables, rd, n);
        rows.push({ games, prepared, evidence: [storyEvidence(logs, n), storyEvidence(logs, { trust: n.trust, prior: { ...n.prior, prepared: 0 } }), plainReading(p, undefined, 0).evidence] });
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
    for (const prepared of PREPARED) {
      console.log(`${games} games, ${prepared} prepared moves in each`);
      NAMES.forEach((name, k) => {
        const e = rows.filter((r) => r.games === games && r.prepared === prepared).map((r) => r.evidence[k]!).sort((a, b) => a - b);
        const at = (f: number) => e[Math.floor(f * (e.length - 1))]!.toFixed(1).padStart(6);
        console.log(`   ${name.padEnd(21)} over ${String(e.filter((x) => x > over).length).padStart(4)}   median ${at(0.5)}   95th ${at(0.95)}   highest ${at(1)}`);
      });
    }
}
