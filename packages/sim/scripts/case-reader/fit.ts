/**
 * The case reader's learning: its few numbers fitted on the learn players, one at a time, each step kept only when the learn players'
 * stories are told better by it. The bar and the trust in the percentages come from the choose players, never from these.
 *
 *   npx tsx packages/sim/scripts/case-reader/fit.ts <players.jsonl[.gz]> <out.json> <answers…> [--games 30] [--rounds 3]
 *
 * It scores a set of numbers by the chance it gives each player's true story (a real honest player: any of the honest stories), each
 * story's players weighing the same in all. Every core reads its share of the players. The output is never committed.
 */
import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { CASE_ENGINE_STORIES, CASE_STORIES, type CasePlayer, type CaseStory } from "../../../anticheat/src/case-reader/format.ts";
import { logSumExp } from "../../../anticheat/src/case-reader/plain.ts";
import { caseTables, priorLog, STORY_START, storyLogs, type StoryNumbers } from "../../../anticheat/src/case-reader/stories.ts";
import { answersIn, playersIn } from "./lines.ts";

const HONEST = CASE_STORIES.filter((s) => !CASE_ENGINE_STORIES.includes(s));
/** What a player is known to be: a simulated player's story, or "real" (any honest story). */
type Truth = CaseStory | "real";
/** The numbers fitted here, each tried a step up and down (a factor), and the step's least size. */
const FITTED = ["engineSpread", "strongSpread", "strongOver", "slip", "strengthSd", "improverUp", "gameSd", "streakRate", "preparedFade", "engineDown", "trust"] as const;
const FIRST_STEP = 1.35;
const LAST_STEP = 1.06;

/** The log chance the numbers give the truth, with the engine and the honest halves of the crowd as likely as each other. */
function score(p: CasePlayer, truth: Truth, n: StoryNumbers): number {
  const { tables, rd } = caseTables(p, n);
  const logs = storyLogs(tables, rd, n);
  const part = Object.fromEntries(CASE_STORIES.map((s) => [s, n.trust * logs[s] + priorLog(s, n)])) as Record<CaseStory, number>;
  const mine = truth === "real" ? logSumExp(HONEST.map((s) => part[s])) : part[truth];
  return mine - logSumExp(CASE_STORIES.map((s) => part[s]));
}

type Load = { players: [CasePlayer, Truth][] };
type Sums = Record<string, [sum: number, count: number]>;

if (!isMainThread) {
  const { players } = workerData as Load;
  parentPort!.on("message", (n: StoryNumbers) => {
    const sums: Sums = {};
    for (const [p, truth] of players) {
      const s = (sums[truth] ??= [0, 0]);
      s[0] += score(p, truth, n);
      s[1]++;
    }
    parentPort!.postMessage(sums);
  });
} else {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { games: { type: "string", default: "30" }, rounds: { type: "string", default: "3" } } });
  const [input, output, ...answerFiles] = positionals;
  if (!input || !output || !answerFiles.length) throw new Error("fit.ts <players> <out.json> <answers…> [--games 30] [--rounds 3]");
  const answers = answersIn(answerFiles);
  const cores = availableParallelism();
  const loads: Load[] = Array.from({ length: cores }, () => ({ players: [] }));
  let i = 0;
  let left = 0;
  for await (const p of playersIn(input)) {
    const a = answers.get(p.id);
    // (Only the learn set, and of its real players only those never marked.)
    if (a?.set !== "learn" || a.truth === "out") {
      left++;
      continue;
    }
    loads[i++ % cores]!.players.push([{ ...p, games: p.games.slice(0, Number(values.games)) }, a.truth]);
  }
  console.log(`${i} players to learn from, ${left} left out`);
  const workers = loads.map((workerData) => new Worker(fileURLToPath(import.meta.url), { workerData, execArgv: process.execArgv }));
  const ask = (w: Worker, n: StoryNumbers) => new Promise<Sums>((ok, no) => {
      w.once("error", no);
      w.once("message", (sums: Sums) => {
        w.off("error", no);
        ok(sums);
      });
      w.postMessage(n);
    });
  const total = async (n: StoryNumbers): Promise<{ score: number; by: Record<string, number> }> => {
    const all: Sums = {};
    for (const s of await Promise.all(workers.map((w) => ask(w, n))))
      for (const [k, [sum, count]] of Object.entries(s)) {
        const a = (all[k] ??= [0, 0]);
        a[0] += sum;
        a[1] += count;
      }
    const by = Object.fromEntries(Object.entries(all).map(([k, [sum, count]]) => [k, sum / count]));
    // (Real people weigh as much as all the engine stories together: they are what a wrong reading hurts.)
    const engine = Object.entries(by).filter(([k]) => CASE_ENGINE_STORIES.includes(k as CaseStory)).map(([, x]) => x);
    const honest = Object.entries(by).filter(([k]) => !CASE_ENGINE_STORIES.includes(k as CaseStory)).map(([, x]) => x);
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    return { score: avg(engine) + avg(honest), by };
  };
  let best: StoryNumbers = { ...STORY_START };
  let at = await total(best);
  const show = (t: typeof at) => `${t.score.toFixed(4)} (${Object.entries(t.by).map(([k, x]) => `${k} ${x.toFixed(3)}`).join(", ")})`;
  console.log(`start ${show(at)}`);
  let step = FIRST_STEP;
  for (let round = 0; round < Number(values.rounds) && step > LAST_STEP; round++, step = Math.sqrt(step)) {
    for (const k of FITTED)
      for (const f of [step, 1 / step]) {
        const tried = { ...best, [k]: Math.min(k === "trust" ? 1 : k === "slip" ? 0.2 : k === "streakRate" ? 0.5 : Infinity, best[k] * f) };
        const t = await total(tried);
        if (t.score > at.score + 1e-4) {
          [best, at] = [tried, t];
          break;
        }
      }
    console.log(`round ${round + 1} ${show(at)}`);
  }
  for (const w of workers) await w.terminate();
  best.version = `learn-${i}`;
  // (No bar yet: the choose players set it. Until then nobody is flagged: JSON has no infinity, so a bar no evidence reaches.)
  writeFileSync(output, JSON.stringify({ numbers: best, bar: 1e9 }, null, 1));
  console.log(`written to ${output}`);
}
