/**
 * Verify after for the judges' checks (Dec 4; server judge-replays.ts, docs/decisions/2026-12-04-judge-verify-after.md): once the day's
 * checks on the engine server are spent, a public match's audit (or one judge's answer used alone) goes on a queue, and this loop replays
 * it with the engine server's own program and Stockfish: `engine/server.mjs` on the same native Stockfish 17.1 file the engine container
 * runs (engine/Dockerfile), in a local process at low priority (`nice`), so the residents' moves never wait on it. The same file, the same
 * program, the same node count: the replay's numbers are the engine server's (reports/judge-replay-parity.md). The server works out the
 * verdict (a strike if the judges were JUDGES.soloBlame or more off); this loop only searches.
 *
 * A check whose numbers were found too far off comes back as a job to run as the devices did (`own`, Jan 1): the app's own build at the
 * game's node count, in a Node process of its own. The server strikes only if those numbers differ from the devices'.
 *
 * It asks the server for the oldest checks (GET /api/admin/residents/replay), runs each one's searches and posts them (POST). The
 * Stockfish file is fetched on the first job (about 80 MB, from Stockfish's release page, checked against its SHA-256) and kept under the
 * home directory, so the image stays Node and git; nothing is fetched while the queue is empty. A job it can't search is left to the
 * server, which lists it again later and drops it unreplayed past JUDGE_REPLAY.keepHours: a host that's down or behind strikes no one.
 */
import { spawn, execFile, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { DEFAULT_SETTINGS, JUDGE_REPLAY } from "@chessroyale/core";
import { deepCheck, runJudgeJob, type JudgeJob, type JudgeReport, type MoveScore, type UciEngine } from "@chessroyale/chess";
import { duelJudgeVersion } from "@chessroyale/chess/duel";
import { createNodeEngine } from "@chessroyale/chess/node";
import { isPausedAnswer, type Api } from "./client.ts";
import type { JudgeWorld } from "./judge.ts";

/**
 * The engine container's Stockfish (engine/Dockerfile's ADD: a test holds the two the same), and its SHA-256, so a changed download is
 * refused. The file inside the release's tar.
 */
export const STOCKFISH_RELEASE = "https://github.com/official-stockfish/Stockfish/releases/download/sf_17.1/stockfish-ubuntu-x86-64-avx2.tar";
export const STOCKFISH_SHA256 = "09e953222dbe80aaea5c33dab265413b295cb8376418445c877708c61e31987d";
const MEMBER = "stockfish/stockfish-ubuntu-x86-64-avx2";

/**
 * The local engine server's ports (inside the container: nothing outside reaches it; one drawn each start, so a server left from an earlier
 * run can't hold it); the wait when nothing is queued, after an engine that wouldn't start (no 80 MB fetch every minute), and the longest
 * a search may take (one is about 3 s) (ms).
 */
const PORTS = [18_080, 19_080] as const;
const IDLE_MS = 60_000;
const START_RETRY_MS = 15 * 60_000;
const SEARCH_MS = 60_000;

/** `work`'s answer, or an error once it has taken SEARCH_MS: a run that hangs never holds up the checks behind it. */
function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error(`no answer in ${SEARCH_MS / 1000} s`)), SEARCH_MS)));
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** The replays' counts for the log. */
export const replayStats = { jobs: 0, searches: 0, ms: 0 };

/** One check the server lists: its position and searches (judge-replays.ts ReplayAsk). */
export interface ReplayJob {
  id: string;
  fen: string;
  searches: { moves: string[]; nodes: number }[];
}

/** One job the server wants run again on the devices' own build (judge-replays.ts OwnAsk). */
export interface OwnJob {
  id: string;
  job: JudgeJob;
}

/** A device's report of a job, as the app makes it (net.ts: a re-check's job, `again`, is its search alone). */
export const ownReport = async (engine: UciEngine, job: JudgeJob): Promise<JudgeReport> =>
  job.again ? { top: [], extra: [], deep: (await deepCheck(engine, job, undefined)) ?? [] } : runJudgeJob(engine, job);

/** What answers a search: the engine server's own program, or a test's stand-in. */
export interface ReplayEngine {
  score(fen: string, moves: string[], nodes: number): Promise<MoveScore[]>;
  stop(): void;
}

/**
 * One pass: the oldest checks waiting, each searched and posted. Whether it replayed any. `start` makes the engine on the first job (and
 * after a failure); an engine that fails drops it (`engine.stop`) and ends the pass, the job left to the server to list again. `own`: the
 * devices' build, for the jobs run again on it, first as they're few and quick.
 */
export async function replayPass(api: Pick<Api, "request">, world: JudgeWorld, engine: { get(): Promise<ReplayEngine>; reset(): void }, own: { get(): Promise<UciEngine>; reset(): void }): Promise<boolean> {
  const r = await api.request("GET", `/api/admin/residents/replay?limit=${JUDGE_REPLAY.listMax}`, { admin: true });
  if (r.status !== 200) world.error(`replay-list-${r.status}`);
  const jobs = r.status === 200 ? ((r.body as { jobs?: ReplayJob[] } | null)?.jobs ?? []) : [];
  let did = false;
  const post = async (body: object, searches: number, t: number) => {
    const p = await api.request("POST", "/api/admin/residents/replay", { admin: true, body });
    if (isPausedAnswer(p)) world.paused("POST /api/admin/residents/replay");
    if (p.status !== 200) world.error(`replay-${p.status}`);
    replayStats.jobs++;
    replayStats.searches += searches;
    replayStats.ms += Date.now() - t;
    did = true;
  };
  for (const { id, job } of r.status === 200 ? ((r.body as { own?: OwnJob[] } | null)?.own ?? []) : []) {
    if (world.stopping()) break;
    const t = Date.now();
    let report: JudgeReport;
    try {
      report = await inTime(own.get().then((e) => ownReport(e, job)));
    } catch (e) {
      world.error("replay-own");
      world.log(`replay: ${id}: ${String(e)}`);
      own.reset();
      break;
    }
    await post({ id, report, engine: duelJudgeVersion() }, 1, t);
  }
  for (const job of jobs) {
    if (world.stopping()) break;
    const t = Date.now();
    let answers: MoveScore[][];
    try {
      const e = await engine.get();
      answers = [];
      for (const s of job.searches) answers.push(await e.score(job.fen, s.moves, s.nodes));
    } catch (e) {
      world.error("replay-engine");
      world.log(`replay: ${job.id}: ${String(e)}`);
      engine.reset();
      break;
    }
    await post({ id: job.id, answers }, job.searches.length, t);
  }
  return did;
}

/** The Stockfish file under the home directory: fetched and checked the first time, then kept. */
async function stockfishFile(log: (line: string) => void): Promise<string> {
  const dir = join(homedir(), ".cache", "hunchess");
  const file = join(dir, `stockfish-17.1-${STOCKFISH_SHA256.slice(0, 12)}`);
  if (existsSync(file)) return file;
  mkdirSync(dir, { recursive: true });
  log("replay: fetching the engine server's Stockfish 17.1");
  const res = await fetch(STOCKFISH_RELEASE);
  if (!res.ok) throw new Error(`Stockfish's release answered ${res.status}`);
  const tar = Buffer.from(await res.arrayBuffer());
  const sha = createHash("sha256").update(tar).digest("hex");
  if (sha !== STOCKFISH_SHA256) throw new Error(`Stockfish's release isn't the engine server's (SHA-256 ${sha})`);
  const work = join(dir, "sf-unpack");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work);
  writeFileSync(join(work, "sf.tar"), tar);
  await promisify(execFile)("tar", ["-xf", join(work, "sf.tar"), "-C", work, MEMBER]);
  chmodSync(join(work, MEMBER), 0o755);
  renameSync(join(work, MEMBER), file);
  rmSync(work, { recursive: true, force: true });
  return file;
}

/** The engine container's own program on a local port, at low priority (nice 10: the residents' engines first), its Stockfish `file`. */
export async function engineServer(file: string): Promise<ReplayEngine> {
  const program = fileURLToPath(new URL("../../engine/server.mjs", import.meta.url));
  const port = PORTS[0] + Math.floor(Math.random() * (PORTS[1] - PORTS[0]));
  const env = { PATH: process.env.PATH ?? "", STOCKFISH: file, ENGINE_PORT: String(port) };
  const child: ChildProcess = spawn("nice", ["-n", "10", process.execPath, program], { env, stdio: ["ignore", "pipe", "inherit"] });
  // (Node leaves a child running when it exits, and the program exits after every deploy (lifecycle.ts): it goes with the program.)
  const kill = () => void child.kill();
  process.once("exit", kill);
  child.once("exit", () => process.off("exit", kill));
  await new Promise<void>((ready, failed) => {
    const timer = setTimeout(() => failed(new Error("the engine server didn't start in 30 s")), 30_000);
    child.once("error", failed);
    child.once("exit", (code) => failed(new Error(`the engine server exited (${code})`)));
    child.stdout!.on("data", (c: Buffer) => {
      if (!c.toString().includes("ready")) return;
      clearTimeout(timer);
      ready();
    });
  }).catch((e: unknown) => {
    child.kill();
    throw e;
  });
  return {
    score: async (fen, moves, nodes) => {
      const r = await fetch(`http://127.0.0.1:${port}/score`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fen, moves, nodes }),
        signal: AbortSignal.timeout(SEARCH_MS),
      });
      if (r.status !== 200) throw new Error(`the engine server answered ${r.status}`);
      return ((await r.json()) as { moves: MoveScore[] }).moves;
    },
    stop: () => void child.kill(),
  };
}

/** The replay loop: until the program stops. The engine starts on the first job, and again after it fails (not for START_RETRY_MS after a start that failed). */
export async function replayLoop(api: Api, world: JudgeWorld): Promise<void> {
  let engine: ReplayEngine | null = null;
  let startFailedAt = -Infinity;
  const slot = {
    get: async () => {
      if (engine) return engine;
      try {
        return (engine = await engineServer(await stockfishFile(world.log)));
      } catch (e) {
        startFailedAt = Date.now();
        throw e;
      }
    },
    reset: () => {
      engine?.stop();
      engine = null;
    },
  };
  let device: UciEngine | null = null;
  const own = {
    get: async () => (device ??= await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb })),
    reset: () => {
      device?.close();
      device = null;
    },
  };
  while (!world.stopping()) {
    if (Date.now() - startFailedAt < START_RETRY_MS) {
      await new Promise((r) => setTimeout(r, IDLE_MS));
      continue;
    }
    let did = false;
    try {
      did = await replayPass(api, world, slot, own);
    } catch (e) {
      world.error("replay");
      world.log(`replay: ${String(e)}`);
    }
    if (!did) await new Promise((r) => setTimeout(r, IDLE_MS));
  }
  slot.reset();
  own.reset();
}
