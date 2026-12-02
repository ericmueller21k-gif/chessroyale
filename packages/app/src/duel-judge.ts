import { runQuickJob, type JudgeReport } from "@chessroyale/chess";
import { duelJudgeJob, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import { ownEngine } from "./engine.ts";
import { APP_VERSION, crumb } from "./problems.ts";

/**
 * Fair play's check of a finished ranked 1 v 1 game (Dec 1; server fairplay-duel.ts, docs/areas/fairplay.md "1 v 1"): the game's
 * outcome names the plies to score, and this device scores each with the judge's own job (the crowd's: the top moves at the game's engine
 * budget, then the pick), one position at a time on its own engine (never the pool's, so a match's judging never waits behind it), and
 * posts the raw numbers a few plies at a time, so a page closed halfway still leaves what it scored. Both players' devices do the same;
 * the server takes each player's moves from the other's. Each post names this app's build and the judge's (chess duelJudgeVersion): two
 * devices' numbers are compared only on the same build. Nothing is shown: it runs quietly in the background, once per game per page.
 */

/** Plies posted at once. */
const CHUNK = 12;
const started = new Set<string>();

/** Scores a finished game's plies on this device and posts them (once per game per page; nothing on failure: the server checks without it). */
export function judgeDuel(req: { game: string; plies: readonly number[] }, moves: readonly string[]): void {
  if (started.has(req.game) || !req.plies.length) return;
  started.add(req.game);
  void run(req, moves).catch((e: unknown) => crumb(`1v1 judge stopped: ${String(e)}`));
}

async function run(req: { game: string; plies: readonly number[] }, moves: readonly string[]): Promise<void> {
  const engine = await ownEngine();
  const fens = duelPositions(moves);
  let batch: Record<string, JudgeReport> = {};
  const send = async () => {
    const reports = batch;
    batch = {};
    if (!Object.keys(reports).length) return;
    const res = await fetch("/api/1v1/judge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ game: req.game, reports, version: { app: APP_VERSION, engine: duelJudgeVersion() } }) });
    // (Settled already, or not this account's game: nothing more to send.)
    if (!res.ok || ((await res.json().catch(() => ({}))) as { settled?: boolean }).settled) throw new Error(`answered ${res.status}`);
  };
  for (const ply of req.plies) {
    if (ply < 0 || ply >= moves.length) continue;
    batch[String(ply)] = await runQuickJob(engine, duelJudgeJob(fens[ply]!, moves[ply]!, ply));
    if (Object.keys(batch).length >= CHUNK) await send();
  }
  await send();
}
