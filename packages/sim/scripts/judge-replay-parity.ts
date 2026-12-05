/**
 * Verify after for the judges' audits (docs/decisions/2026-12-04-judge-verify-after.md): once the day's checks are spent, an audit's job
 * is replayed minutes later on the residents' host. Does the host's replay give the engine server's numbers, so the live audit's line
 * (JUDGES.soloBlame, 60 points since Dec 5) means the same after the fact? Measured on recorded jobs, as notes/design-solo-pay-server-bosses.md
 * section 15.2 did for boss requests:
 *
 *   record: realistic jobs (judge-determinism.ts's builder: a library opening, 0 to 30 plies of good-but-varied play, 3 to 10 people's
 *           picks with some blunders, 6 bots), each answered by an honest device (the app's Stockfish 19 lite at engineNodes, the job's
 *           quick part, as the lobby compares it), and the audit request the lobby would send (verdictMoves, anchored on the board's best,
 *           2M nodes for one board, split into the container's groups of 8: judgeGroups, groupNodes).
 *   score native: every request answered by the engine container's own program (engine/server.mjs) on native Stockfish 17.1 (the
 *           Dockerfile's release file, STOCKFISH=<path>), in a process of its own; `shuffled`: in another order, with an unrelated
 *           search before each (the engine's own history), as the host's copy would meet them.
 *   score wasm: the same requests on the host's own full-network build (Stockfish 19 WebAssembly, the 1 v 1 deep check's), at the same
 *           nodes: could the host do without a native Stockfish?
 *   summary: reports/judge-replay-parity.md.
 *
 *   npx tsx packages/sim/scripts/judge-replay-parity.ts record <jobs> <seed>
 *   STOCKFISH=/path/to/stockfish-ubuntu-x86-64-avx2 npx tsx packages/sim/scripts/judge-replay-parity.ts score native <name> [shuffled]
 *   npx tsx packages/sim/scripts/judge-replay-parity.ts score wasm <name>
 *   npx tsx packages/sim/scripts/judge-replay-parity.ts summary
 */
import { DEFAULT_SETTINGS, JUDGES, mulberry32, shuffle } from "@chessroyale/core";
import {
  applyMove,
  distanceFrom,
  fenAfter,
  gameEnd,
  judgedBoard,
  legalMoves,
  quickPart,
  runQuickJob,
  verdictBoard,
  verdictMoves,
  type JudgeJob,
  type JudgeReport,
  type JudgedBoard,
  type MoveScore,
  type Opening,
} from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { groupNodes, judgeGroups, mergeGroups, serveNodes } from "../../server/src/judges.ts";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const out = root + "reports/judge-replay-parity/";
const jobsFile = out + "jobs.jsonl";

interface Recorded {
  id: string;
  job: JudgeJob;
  report: JudgeReport;
  board: JudgedBoard;
  moves: string[];
  groups: string[][];
  nodes: number;
}

const read = <T>(file: string): T[] => (existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as T) : []);

async function record(count: number, seed: number) {
  const rng = mulberry32(seed);
  const library = JSON.parse(readFileSync(root + "packages/chess/data/openings.json", "utf8")) as Opening[];
  const gen = await createNodeEngine({ nodes: 60_000, hashMb: 16 });
  const device = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
  mkdirSync(out, { recursive: true });
  let done = 0;
  for (const o of shuffle(rng, library.filter((x) => x.moves.length >= 6))) {
    if (done >= count) break;
    let fen = fenAfter(o.moves.slice(0, 4 + Math.floor(rng() * Math.min(10, o.moves.length - 3))));
    const plies = Math.floor(rng() * 31);
    for (let i = 0; i < plies && !gameEnd(fen, []); i++) {
      const top = await gen.topMoves(fen, 3);
      if (!top.length) break;
      fen = applyMove(fen, top[Math.floor(rng() * top.length)]!.move);
    }
    const legal = legalMoves(fen);
    if (gameEnd(fen, []) || legal.length < 3) continue;
    const good = (await gen.topMoves(fen, 6)).map((m) => m.move);
    const pool = [...good, ...good, ...shuffle(rng, legal).slice(0, 3)];
    const picks = Array.from({ length: 3 + Math.floor(rng() * 8) }, () => pool[Math.floor(rng() * pool.length)]!).sort();
    const job: JudgeJob = {
      id: `s${seed}-${done}`,
      fen,
      picks,
      bots: Array.from({ length: 6 }, () => ({ skill: 1 + Math.floor(rng() * 12), powerUps: rng() < 0.3 ? 1 : 0 })),
      seed: Math.floor(rng() * 2 ** 31),
      rules: { botCandidateMoves: DEFAULT_SETTINGS.botCandidateMoves, botRandomMoveChance: DEFAULT_SETTINGS.botRandomMoveChance, botPowerUpLoss: DEFAULT_SETTINGS.botPowerUpLoss },
      recheck: DEFAULT_SETTINGS,
    };
    // (The lobby compares a device's quick part: its board from quickPart(job), the deep re-check apart.)
    const report = await runQuickJob(device, quickPart(job));
    const board = judgedBoard(quickPart(job), report);
    if (!board) throw new Error("an honest report didn't hold together");
    // (lobby.ts accept: the audit's moves, anchored on the agreed board's best; one board's request, 2M nodes: lobby-do.ts serve.)
    const listed = verdictMoves(job, [report, report], [board, board]);
    const moves = listed.includes(board.bestMove) ? [board.bestMove, ...listed.filter((m) => m !== board.bestMove)] : listed;
    const groups = judgeGroups(moves);
    const row: Recorded = { id: job.id, job, report, board, moves, groups, nodes: groupNodes(serveNodes(1), groups.length) };
    appendFileSync(jobsFile, JSON.stringify(row) + "\n");
    done++;
    console.log(`${done}/${count} ${moves.length} moves in ${groups.length} group(s)`);
  }
  gen.close();
  device.close();
}

/** The engine container's own program on a local port, its Stockfish the file named by STOCKFISH. */
async function nativeServer(port: number): Promise<{ score: (fen: string, moves: string[], nodes: number) => Promise<MoveScore[]>; stop: () => void }> {
  if (!process.env.STOCKFISH) throw new Error("STOCKFISH=<path to the native Stockfish 17.1 file> first");
  const child = spawn(process.execPath, [root + "engine/server.mjs"], { env: { ...process.env, ENGINE_PORT: String(port) }, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise<void>((done) => child.stdout!.on("data", (c: Buffer) => c.toString().includes("ready") && done()));
  return {
    score: async (fen, moves, nodes) => {
      const r = await fetch(`http://127.0.0.1:${port}/score`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fen, moves, nodes }) });
      if (r.status !== 200) throw new Error(`engine server ${r.status}`);
      return ((await r.json()) as { moves: MoveScore[] }).moves;
    },
    stop: () => child.kill(),
  };
}

async function score(kind: "native" | "wasm", name: string, shuffled: boolean) {
  const jobs = read<Recorded>(jobsFile);
  const file = `${out}${name}.jsonl`;
  const done = new Set(read<{ id: string }>(file).map((r) => r.id));
  const rng = mulberry32(7);
  const order = shuffled ? shuffle(rng, jobs) : jobs;
  const native = kind === "native" ? await nativeServer(8100 + Math.floor(Math.random() * 800)) : null;
  const wasm = kind === "wasm" ? await createNodeEngine({ nodes: serveNodes(1), hashMb: 128 }, STOCKFISH_FULL_BUILD) : null;
  const search = (fen: string, moves: string[], nodes: number) => (native ? native.score(fen, moves, nodes) : wasm!.scoreMovesAt(fen, moves, nodes));
  for (const j of order) {
    if (done.has(j.id)) continue;
    // (Shuffled: an unrelated search first, so the engine has just done something else, as a host taking jobs from many lobbies has.)
    if (shuffled) {
      const other = jobs[Math.floor(rng() * jobs.length)]!;
      await search(other.job.fen, legalMoves(other.job.fen).slice(0, 3), 300_000);
    }
    const t = performance.now();
    const answers: MoveScore[][] = [];
    for (const g of j.groups) answers.push(await search(j.job.fen, g, j.nodes));
    appendFileSync(file, JSON.stringify({ id: j.id, answers, ms: Math.round(performance.now() - t) }) + "\n");
    console.log(`${name} ${j.id} ${Math.round(performance.now() - t)} ms`);
  }
  native?.stop();
  wasm?.close();
}

function summary() {
  const jobs = new Map(read<Recorded>(jobsFile).map((j) => [j.id, j]));
  const runs = (name: string) => new Map(read<{ id: string; answers: MoveScore[][]; ms: number }>(`${out}${name}.jsonl`).map((r) => [r.id, r]));
  const a = runs("native-a");
  const b = runs("native-b");
  const w = runs("wasm");
  const both = [...jobs.keys()].filter((id) => a.has(id) && b.has(id));
  const identical = both.filter((id) => JSON.stringify(a.get(id)!.answers) === JSON.stringify(b.get(id)!.answers)).length;
  const ids = [...jobs.keys()].filter((id) => a.has(id));
  const verdictOf = (id: string, answers: MoveScore[][]) => {
    const j = jobs.get(id)!;
    const merged = mergeGroups(j.groups[0]?.[0], answers);
    return merged ? verdictBoard(j.job, merged, j.board) : null;
  };
  const distances = (run: Map<string, { answers: MoveScore[][] }>) =>
    ids.filter((id) => run.has(id)).map((id) => distanceFrom(verdictOf(id, run.get(id)!.answers)!, jobs.get(id)!.board)).sort((x, y) => x - y);
  const native = distances(a);
  const wasmD = distances(w);
  // (The host's build against the engine server's: the worst difference between their verdicts' losses, a job.)
  const apart = ids.filter((id) => w.has(id)).map((id) => distanceFrom(verdictOf(id, a.get(id)!.answers)!, verdictOf(id, w.get(id)!.answers))).sort((x, y) => x - y);
  const pct = (xs: number[], p: number) => (xs.length ? xs[Math.min(xs.length - 1, Math.floor(p * xs.length))]!.toFixed(1) : "-");
  const row = (label: string, xs: number[]) => `| ${label} | ${xs.length} | ${pct(xs, 0.5)} | ${pct(xs, 0.9)} | ${pct(xs, 0.99)} | ${xs.length ? xs[xs.length - 1]!.toFixed(1) : "-"} | ${xs.filter((x) => x >= JUDGES.soloBlame).length} |`;
  const ms = (run: Map<string, { ms: number }>) => [...run.values()].map((r) => r.ms).sort((x, y) => x - y);
  const groups = ids.map((id) => jobs.get(id)!.groups.length);
  const searches = groups.reduce((s, g) => s + g, 0);
  const md = `# Judges' audits replayed after the fact: parity with the engine server

\`packages/sim/scripts/judge-replay-parity.ts\` (docs/decisions/2026-12-04-judge-verify-after.md). ${ids.length} recorded jobs (the job
builder of \`judge-determinism.ts\`; an honest device's quick part on the app's Stockfish 19 lite at ${DEFAULT_SETTINGS.engineNodes.toLocaleString("en")} nodes), each with
the audit request the lobby sends (verdictMoves anchored on the agreed best; ${serveNodes(1).toLocaleString("en")} nodes for one board, split into
the container's groups of 8: ${groups.filter((g) => g > 1).length} of ${ids.length} jobs in 2 or more groups, ${searches} searches). Recorded as
\`record 50 1\`, \`record 50 2\`, \`record 50 3\`, \`record 75 4\`, \`record 75 5\` (seeded: the same jobs again); the raw files
(\`reports/judge-replay-parity/\`, 1.3 MB) stay out of the repository. The WebAssembly run covers the first 150.

## The host's copy of the engine server against the engine server

Both run the engine container's own program (\`engine/server.mjs\`) on the Dockerfile's native Stockfish 17.1 file, each in its own
process; B in another order, with an unrelated search before every request.

| Comparison | Jobs | Identical |
|---|---:|---:|
| A (in order) against B (shuffled, the engine busy first) | ${both.length} | ${identical} |

## How far an honest device is from each reference

The worst difference in any move's loss between the device's board and the verdict built from the reference's numbers (points; what an
audit compares with \`JUDGES.soloBlame\`, ${JUDGES.soloBlame}):

| Reference | Jobs | Median | 90th | 99th | Max | ${JUDGES.soloBlame} or more |
|---|---:|---:|---:|---:|---:|---:|
${row("Native Stockfish 17.1, 2M nodes (the engine server, and the host's copy)", native)}
${row("Stockfish 19 WebAssembly, full network, 2M nodes (the host's own build)", wasmD)}

And the two references against each other (the worst difference between their verdicts' losses, a job):

| Comparison | Jobs | Median | 90th | 99th | Max | ${JUDGES.soloBlame} or more |
|---|---:|---:|---:|---:|---:|---:|
${row("Native 17.1 against WebAssembly 19, both 2M", apart)}

## Time a job (this box: Xeon 2.3 GHz, three runs at once on its 4 cores)

Native: median ${pct(ms(a), 0.5)} ms, 90th ${pct(ms(a), 0.9)} ms. WebAssembly: median ${pct(ms(w), 0.5)} ms, 90th ${pct(ms(w), 0.9)} ms.
`;
  writeFileSync(root + "reports/judge-replay-parity.md", md);
  console.log(md);
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "record") await record(Number(args[0] ?? 50), Number(args[1] ?? 1));
else if (cmd === "score") await score(args[0] as "native" | "wasm", args[1] ?? args[0]!, args[2] === "shuffled");
else if (cmd === "summary") summary();
else console.log("record <jobs> <seed> | score native|wasm <name> [shuffled] | summary");
