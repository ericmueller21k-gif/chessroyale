/**
 * Fair play's 1 v 1 check of the residents' games (the review of #1120, M3; server fairplay-duel.ts, docs/areas/fairplay.md "1 v 1"):
 * a person who queues meets a resident within seconds, and a resident's client is no person's device, so this program scores the
 * person's moves itself, with the judge's own job (chess duel/judge.ts: the top 8 at the game's engine budget, then the pick) on the
 * same Stockfish build the app runs (the WebAssembly lite build, deterministic on any machine: reports/judge-determinism.md), in its own
 * process beside Maia's. Its numbers are ours, so the server counts them as agreed.
 *
 * It asks the server for what's waiting (GET /api/admin/residents/judge: the oldest games first, so a game is never dropped across a
 * restart: one it never got to is still listed until it settles), scores a game at a time and posts the numbers a dozen plies at a time
 * (POST /api/admin/residents/judge). About 0.4 s a ply on one core, 10 to 20 s a game.
 */
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { runQuickJob, type JudgeReport, type UciEngine } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { duelJudgeJob, duelPositions } from "@chessroyale/chess/duel";
import { isPausedAnswer, type Api } from "./client.ts";

/** Plies posted at once, games asked for at once, and the wait between asks when nothing is waiting (ms). */
const CHUNK = 12;
const ASK = 3;
const IDLE_MS = 30_000;

export interface JudgeWorld {
  /** Whether the program is stopping (the loop ends). */
  stopping: () => boolean;
  /** A count of what went wrong, by kind (the heartbeat's errors), and a line for the log. */
  error: (kind: string) => void;
  log: (line: string) => void;
  /** The program's pause (PAUSE_RESIDENTS): every resident stops. */
  paused: (where: string) => void;
}

/** The judge's counts for the heartbeat and the summary. */
export const judgeStats = { games: 0, plies: 0, ms: 0 };

let engine: UciEngine | null = null;

async function ownEngine(): Promise<UciEngine> {
  engine ??= await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
  return engine;
}

/** Scores one game's plies and posts them; false if the server refused (it's then asked again later). */
async function scoreGame(api: Api, world: JudgeWorld, g: { game: string; moves: string[]; plies: number[] }): Promise<boolean> {
  const e = await ownEngine();
  const fens = duelPositions(g.moves);
  let batch: Record<string, JudgeReport> = {};
  const send = async (): Promise<boolean> => {
    if (!Object.keys(batch).length) return true;
    const r = await api.request("POST", "/api/admin/residents/judge", { admin: true, body: { game: g.game, reports: batch } });
    batch = {};
    if (isPausedAnswer(r)) world.paused("POST /api/admin/residents/judge");
    if (r.status !== 200) world.error(`judge-${r.status}`);
    return r.status === 200 && !(r.body as { settled?: boolean } | null)?.settled;
  };
  const t = Date.now();
  for (const ply of g.plies) {
    if (world.stopping()) return false;
    if (ply < 0 || ply >= g.moves.length) continue;
    batch[String(ply)] = await runQuickJob(e, duelJudgeJob(fens[ply]!, g.moves[ply]!, ply));
    judgeStats.plies++;
    if (Object.keys(batch).length >= CHUNK && !(await send())) break;
  }
  await send();
  judgeStats.games++;
  judgeStats.ms += Date.now() - t;
  return true;
}

/** The judge's loop: until the program stops. */
export async function judgeLoop(api: Api, world: JudgeWorld): Promise<void> {
  while (!world.stopping()) {
    let worked = false;
    try {
      const r = await api.request("GET", `/api/admin/residents/judge?limit=${ASK}`, { admin: true });
      const games = r.status === 200 ? ((r.body as { games?: { game: string; moves: string[]; plies: number[] }[] } | null)?.games ?? []) : [];
      if (r.status !== 200) world.error(`judge-list-${r.status}`);
      for (const g of games) {
        if (world.stopping()) break;
        worked = (await scoreGame(api, world, g)) || worked;
      }
    } catch (e) {
      world.error("judge");
      world.log(`judge: ${String(e)}`);
      engine?.close();
      engine = null;
    }
    if (!worked) await new Promise((r) => setTimeout(r, IDLE_MS));
  }
  engine?.close();
  engine = null;
}
