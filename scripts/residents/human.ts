/**
 * Fair play's 1 v 1 human-move check (v2; server fairplay-duel.ts, docs/areas/fairplay.md "1 v 1"): every ranked game's moves priced with
 * Maia-3, a model of how people at each level play, at the level the server reads each side against (who they were going in). For each
 * ply the server sends the moves the judge scored near the engine's best and good; this program sums Maia's chances over each and adds
 * its chance of the move played, and posts them back. Ours, on our host, in its own Maia process (the same box and build the residents
 * play with: one forward pass a position, about 80 ms; a game's side about 2 s): people's phones can't run Maia beside the next game, and
 * a player's own device can't price their own moves (docs/decisions/2026-12-01-duel-detection-v2.md).
 *
 * It asks the server for what's waiting (GET /api/admin/residents/human: the oldest first, so nothing is dropped across a restart), prices
 * a side at a time and posts it (POST /api/admin/residents/human). Maia's chances are read at temperature 0 over its 20 likeliest moves
 * (MultiPV 20: the rest are each under the 20th's chance), as the simulation reads them.
 */
import { HumanUciEngine } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../packages/sim/src/maia-process.ts";
import { isPausedAnswer, type Api } from "./client.ts";
import type { JudgeWorld } from "./judge.ts";

/** Sides asked for at once, and the wait between asks when nothing is waiting (ms). */
const ASK = 3;
const IDLE_MS = 30_000;
const RETRY_MS = 10 * 60_000;

/** The pricing's counts for the heartbeat. */
export const humanStats = { sides: 0, plies: 0, ms: 0 };

/** One side the server asks to price. */
export interface HumanAsk {
  game: string;
  side: "w" | "b";
  moves: string[];
  level: number;
  back: boolean;
  plies: { ply: number; near: string[]; good: string[] }[];
}

const r4 = (x: number) => Math.round(x * 10_000) / 10_000;

/** Maia's chances for a side's plies: [near the engine's best, good, the move played], each summed over Maia's 20 likeliest moves. */
export async function priceSide(maia: Pick<HumanUciEngine, "candidates">, ask: HumanAsk): Promise<Record<string, [number, number, number]>> {
  const fens = duelPositions(ask.moves);
  const out: Record<string, [number, number, number]> = {};
  for (const p of ask.plies) {
    if (p.ply < 0 || p.ply >= ask.moves.length) continue;
    const a = await maia.candidates(fens[p.ply]!, ask.level, null, { temperature: 0, topP: 1, multipv: 20 });
    if (!a?.moves.length) throw new Error(`Maia didn't answer at ply ${p.ply}`);
    const near = new Set(p.near);
    const good = new Set(p.good);
    let n = 0;
    let g = 0;
    let played = 0;
    for (const c of a.moves) {
      if (near.has(c.move)) n += c.p;
      else if (good.has(c.move)) g += c.p;
      if (c.move === ask.moves[p.ply]) played = c.p;
    }
    out[String(p.ply)] = [r4(Math.min(1, n)), r4(Math.min(1 - Math.min(1, n), g)), r4(played)];
  }
  return out;
}

/** The pricing loop (`slot` of `slots`), on its own Maia process: until the program stops. */
export async function humanLoop(api: Api, world: JudgeWorld, slot = 0, slots = 1): Promise<void> {
  let maia: HumanUciEngine | null = null;
  const tried = new Map<string, number>();
  while (!world.stopping()) {
    let worked = false;
    try {
      const r = await api.request("GET", `/api/admin/residents/human?limit=${ASK}&slot=${slot}&slots=${slots}`, { admin: true });
      const sides = r.status === 200 ? ((r.body as { sides?: HumanAsk[] } | null)?.sides ?? []) : [];
      if (r.status !== 200) world.error(`human-list-${r.status}`);
      const now = Date.now();
      for (const [id, at] of tried) if (now - at > RETRY_MS) tried.delete(id);
      for (const ask of sides) {
        if (world.stopping()) break;
        const key = `${ask.game}:${ask.side}:${ask.back ? "b" : "h"}:${ask.level}`;
        // (Priced already and still listed: the server refused part of it. Not again before RETRY_MS.)
        if (tried.has(key)) continue;
        tried.set(key, now);
        if (!maia?.ready()) {
          maia?.close();
          maia = new HumanUciEngine(maiaProcess());
          if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error ?? "no reason"}`);
        }
        const t = Date.now();
        const prices = await priceSide(maia, ask);
        const p = await api.request("POST", "/api/admin/residents/human", { admin: true, body: { game: ask.game, side: ask.side, level: ask.level, back: ask.back, prices } });
        if (isPausedAnswer(p)) world.paused("POST /api/admin/residents/human");
        if (p.status !== 200) world.error(`human-${p.status}`);
        humanStats.sides++;
        humanStats.plies += Object.keys(prices).length;
        humanStats.ms += Date.now() - t;
        worked = true;
      }
    } catch (e) {
      world.error("human");
      world.log(`human: ${String(e)}`);
      maia?.close();
      maia = null;
    }
    if (!worked) await new Promise((r) => setTimeout(r, IDLE_MS));
  }
  maia?.close();
}
