/**
 * Fair play's 1 v 1 second scorer (the review of #1120, M3; Dec 1, simplified: no side is left alone; server fairplay-duel.ts,
 * docs/areas/fairplay.md "1 v 1"): in a game against a resident (a resident's client is no person's device) the person's moves, and in a
 * game between two people every ply their devices didn't agree on, this program scores itself, with the judge's own job (chess duel/judge.ts: the top 8 at the game's engine budget, then the pick) on the
 * same Stockfish build the app runs (the WebAssembly lite build, deterministic on any machine: reports/judge-determinism.md), in its own
 * process beside Maia's. Its numbers are ours, so the server counts them as agreed.
 *
 * It asks the server for what's waiting (GET /api/admin/residents/judge: the oldest games first, so a game is never dropped across a
 * restart: one it never got to is still listed until it settles), scores a game at a time and posts the numbers a dozen plies at a time
 * (POST /api/admin/residents/judge). About 0.4 s a ply on one core, 10 to 20 s a game. One loop per core but one (the residents' own Maia
 * keeps that one: the delta review of #1120, N-a), each with its own engine and its own share of the games (`slot` of `slots`); a game
 * whose numbers the server didn't take is asked for again only after `RETRY_MS` (a report it refuses is never re-scored in a tight loop).
 */
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { runQuickJob, type JudgeReport, type UciEngine } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { duelJudgeJob, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import { isPausedAnswer, type Api } from "./client.ts";

/** Plies posted at once, games asked for at once, and the wait between asks when nothing is waiting (ms). */
const CHUNK = 12;
const ASK = 3;
const IDLE_MS = 10_000;
const RETRY_MS = 10 * 60_000;

export interface JudgeWorld {
  /** Whether the program is stopping (the loop ends). */
  stopping: () => boolean;
  /** A count of what went wrong, by kind (the heartbeat's errors), and a line for the log. */
  error: (kind: string) => void;
  log: (line: string) => void;
  /** The program's pause (PAUSE_RESIDENTS): every resident stops. */
  paused: (where: string) => void;
}

/** The judge's counts for the heartbeat and the summary (every loop's together). */
export const judgeStats = { games: 0, plies: 0, ms: 0 };

/** The judge loops to run: one per core but one, at least one. */
export const judgeLoops = (cores: number) => Math.max(1, cores - 1);

/** Scores one game's plies and posts them; false if the server refused (it's then asked again later). */
async function scoreGame(api: Pick<Api, "request">, world: JudgeWorld, e: UciEngine, g: { game: string; moves: string[]; plies: number[] }): Promise<boolean> {
  const fens = duelPositions(g.moves);
  let batch: Record<string, JudgeReport> = {};
  const send = async (): Promise<boolean> => {
    if (!Object.keys(batch).length) return true;
    const r = await api.request("POST", "/api/admin/residents/judge", { admin: true, body: { game: g.game, reports: batch, version: { engine: duelJudgeVersion() } } });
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

/** One judge loop (`slot` of `slots`), on its own engine: until the program stops. `idleMs`: its wait once nothing was listed (a test's is shorter). */
export async function judgeLoop(api: Pick<Api, "request">, world: JudgeWorld, slot = 0, slots = 1, idleMs = IDLE_MS): Promise<void> {
  let engine: UciEngine | null = null;
  const tried = new Map<string, number>();
  while (!world.stopping()) {
    let worked = false;
    try {
      const r = await api.request("GET", `/api/admin/residents/judge?limit=${ASK}&slot=${slot}&slots=${slots}`, { admin: true });
      const games = r.status === 200 ? ((r.body as { games?: { game: string; moves: string[]; plies: number[] }[] } | null)?.games ?? []) : [];
      if (r.status !== 200) world.error(`judge-list-${r.status}`);
      const now = Date.now();
      for (const [id, at] of tried) if (now - at > RETRY_MS) tried.delete(id);
      for (const g of games) {
        if (world.stopping()) break;
        // (Scored already and still listed for the same plies: the server refused them. Not again before RETRY_MS. Other plies of the game
        // are new work: one of those drawn differed, fairplay-duel.ts spotWanted.)
        const key = `${g.game}:${g.plies.join()}`;
        if (tried.has(key)) continue;
        tried.set(key, now);
        engine ??= await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
        worked = (await scoreGame(api, world, engine, g)) || worked;
        // (A long one: the list is read again after it, as something more urgent may be waiting.)
        if (g.plies.length > CHUNK) break;
      }
    } catch (e) {
      world.error("judge");
      world.log(`judge: ${String(e)}`);
      engine?.close();
      engine = null;
    }
    if (!worked) await new Promise((r) => setTimeout(r, idleMs));
  }
  engine?.close();
}
