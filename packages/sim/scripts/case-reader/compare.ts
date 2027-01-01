/**
 * The case reader's parts against each other on the same players: the plain sum, then the stories switched on one at a time, each at the
 * same honest rate. Every version's bar is its own: the real honest players' evidence at `--rate` per 1,000 when there are enough of them,
 * else their highest. So a version wins only by telling people and engine users apart, never by being stricter.
 *
 *   npx tsx packages/sim/scripts/case-reader/compare.ts <players.jsonl[.gz]> <numbers.json | -> <answers…> [--set learn] [--games 30] [--rate 10]
 *
 * Last, the first gate: Maia prices only the game's own level for everybody, and the two others only for players that first reading doesn't
 * call clearly honest. For a few gates: how many honest players still need the others, and the engine users caught with all three who'd be lost.
 *
 * Its tables go to the director by message.
 */
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import type { CasePlayer, CaseStory } from "../../../anticheat/src/case-reader/format.ts";
import { plainReading } from "../../../anticheat/src/case-reader/plain.ts";
import { caseTables, STORY_START, storyEvidence, storyLogs, type StoryNumbers } from "../../../anticheat/src/case-reader/stories.ts";
import { answersIn, playersIn, type CaseAnswer } from "./lines.ts";

/** Each version: the stories it has. Each one adds to the one before. */
const VERSIONS: [name: string, stories: readonly CaseStory[]][] = [
  ["strength from the moves", ["honest", "every", "some"]],
  ["+ improver", ["honest", "improver", "every", "some"]],
  ["+ prepared", ["honest", "improver", "prepared", "every", "some"]],
  ["+ hard moments", ["honest", "improver", "prepared", "every", "some", "hard"]],
  ["+ 2nd/3rd choice", ["honest", "improver", "prepared", "every", "some", "hard", "hidden"]],
  ["+ spikes (all)", ["honest", "improver", "prepared", "every", "some", "hard", "hidden", "spikes"]],
];
const NAMES = ["plain sum", ...VERSIONS.map(([name]) => name)];

interface Row extends CaseAnswer {
  p: string;
  evidence: number[];
  /** Every story, from Maia at the game's own level alone. */
  first: number;
  moves: number;
}
type Load = { players: CasePlayer[]; numbers: StoryNumbers };

/** The player as Maia's first call alone leaves them: the game's own level, no others. */
const ownLevel = (p: CasePlayer): CasePlayer => ({
  ...p,
  games: p.games.map(({ top: _, ...g }) => ({ ...g, levels: [g.levels[g.own]!], own: 0, moves: g.moves.map((m) => (m.maia ? { ...m, maia: [m.maia[g.own]!] } : m)) })),
});

function read(p: CasePlayer, n: StoryNumbers): Pick<Row, "p" | "evidence" | "first" | "moves"> {
  const plain = plainReading(p, undefined, 0);
  const { tables, rd } = caseTables(p, n);
  const logs = storyLogs(tables, rd, n);
  const prior = (on: readonly CaseStory[]) => Object.fromEntries(Object.entries(n.prior).map(([s, x]) => [s, on.includes(s as CaseStory) ? x : 0])) as StoryNumbers["prior"];
  const one = caseTables(ownLevel(p), n);
  return { p: p.id, moves: plain.moves, first: storyEvidence(storyLogs(one.tables, one.rd, n), n), evidence: [plain.evidence, ...VERSIONS.map(([, on]) => storyEvidence(logs, { trust: n.trust, prior: prior(on) }))] };
}

if (!isMainThread) {
  const { players, numbers } = workerData as Load;
  parentPort!.postMessage(players.map((p) => read(p, numbers)));
} else {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { set: { type: "string", default: "learn" }, games: { type: "string", default: "30" }, rate: { type: "string", default: "10" } } });
  const [input, numbersFile, ...answerFiles] = positionals;
  if (!input || !numbersFile || !answerFiles.length) throw new Error("compare.ts <players> <numbers.json | -> <answers…> [--set learn] [--games 30] [--rate 10]");
  const numbers = numbersFile === "-" ? STORY_START : (JSON.parse(readFileSync(numbersFile, "utf8")) as { numbers: StoryNumbers }).numbers;
  const answers = answersIn(answerFiles);
  const loads: Load[] = Array.from({ length: availableParallelism() }, () => ({ players: [], numbers }));
  let i = 0;
  for await (const p of playersIn(input)) if (answers.get(p.id)?.set === values.set) loads[i++ % loads.length]!.players.push({ ...p, games: p.games.slice(0, Number(values.games)) });
  const done = await Promise.all(loads.map((workerData) => new Promise<ReturnType<typeof read>[]>((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData, execArgv: process.execArgv }).once("message", ok).once("error", no))));
  const rows: Row[] = done.flat().map((r) => ({ ...r, ...answers.get(r.p)! }));
  const real = rows.filter((r) => r.truth === "real");
  if (!real.length) throw new Error("no real honest players in this set");
  const rate = Number(values.rate) / 1000;
  const allowed = Math.floor(rate * real.length);
  const bars = NAMES.map((_, v) => real.map((r) => r.evidence[v]!).sort((a, b) => b - a)[allowed]!);
  console.log(`${real.length} real honest players, ${rows.filter((r) => r.truth === "out").length} marked or unknown (in no row below but their own), ${rows.length} in all; moves read a player: ${Math.round(rows.reduce((t, r) => t + r.moves, 0) / rows.length)}`);
  console.log(`each version's bar lets ${allowed} of the real honest players past it${allowed ? "" : " (their highest)"}\n`);
  const q = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.floor(p * (xs.length - 1))]!;
  const groups: [string, Row[]][] = [["real honest", real]];
  for (const tag of [...new Set(real.flatMap((r) => r.tags))].sort()) groups.push([`  tagged ${tag}`, real.filter((r) => r.tags.includes(tag))]);
  groups.push(["marked", rows.filter((r) => r.truth === "out")]);
  groups.push(["real honest, read by the second engine as the simulated are", real.filter((r) => r.alt)]);
  const cheats = rows.filter((r) => r.truth !== "real" && r.truth !== "out");
  const kindOf = (r: Row) => `${r.truth}: ${r.kind ?? "all"}`;
  const users = [...new Set(cheats.map(kindOf))].sort().map((k): [string, Row[]] => [k, cheats.filter((r) => kindOf(r) === k)]);
  for (const [name, rs] of [...groups, ...users]) {
    if (!rs.length) continue;
    console.log(`${name} (${rs.length})`);
    NAMES.forEach((v, k) => {
      const e = rs.map((r) => r.evidence[k]!);
      console.log(`   ${v.padEnd(26)} past the bar ${String(e.filter((x) => x > bars[k]!).length).padStart(4)}   median ${q(e, 0.5).toFixed(1).padStart(7)}   95th ${q(e, 0.95).toFixed(1).padStart(7)}   highest ${q(e, 1).toFixed(1).padStart(7)}`);
    });
  }
  const last = NAMES.length - 1;
  const caught = users.map(([name, rs]): [string, Row[]] => [name, rs.filter((r) => r.evidence[last]! > bars[last]!)]).filter(([, rs]) => rs.length);
  console.log("\nthe first gate (Maia's other levels only for a first reading above it)");
  for (const share of [0.5, 0.6, 0.7, 0.8, 0.9]) {
    const gate = q(real.map((r) => r.first), share);
    const over = real.filter((r) => r.first > gate).length;
    console.log(`   gate ${gate.toFixed(1).padStart(6)}: ${over} of ${real.length} honest need the others; lost of those caught: ${caught.map(([name, rs]) => `${name} ${rs.filter((r) => r.first <= gate).length}/${rs.length}`).join(", ") || "nobody was caught"}`);
  }
}
