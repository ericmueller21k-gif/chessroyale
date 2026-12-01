/**
 * Fair play's 1 v 1 human-move check (v2; server fairplay-duel.ts, docs/areas/fairplay.md "1 v 1"): every ranked game's moves priced with
 * Maia-3, a model of how people at each level play, at the level the server reads each side against (who they were going in). For each
 * ply the server sends the moves the judge scored near the engine's best and good; this program sums Maia's chances over each and adds
 * its chance of the move played, and posts them back (where the judge's top moves are all sound, Maia's likely others are scored first by
 * the judge's own search: human-price.ts). Ours, on our host, in its own Maia process (the same box and build the residents
 * play with: one forward pass a position, about 80 ms; a game's side about 2 s): people's phones can't run Maia beside the next game, and
 * a player's own device can't price their own moves (docs/decisions/2026-12-01-duel-detection-v2.md).
 *
 * It asks the server for what's waiting (GET /api/admin/residents/human: sides' prices first, those it failed on last, the oldest first
 * in each, so nothing is dropped across a restart), prices a side at a time and posts it (POST /api/admin/residents/human); a side it can't
 * price is posted as failed, and the server lists it last. Maia's chances are read at temperature 0 over its 20 likeliest moves (MultiPV
 * 20: the rest are each under the 20th's chance), as the simulation reads them.
 *
 * With nothing to price, the same loop runs the deep check on one side (Dec 1, simplified: deep-check.ts; GET and POST
 * /api/admin/residents/deep): the full network on its own Stockfish process, about 7.6 s a position on one core, 2.5 minutes a side.
 */
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { HumanUciEngine, type UciEngine } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../packages/sim/src/maia-process.ts";
import { isPausedAnswer, type Api } from "./client.ts";
import { deepSide, type DeepAsk } from "./deep-check.ts";
import { priceSide, type HumanAsk } from "./human-price.ts";
import type { JudgeWorld } from "./judge.ts";

/** Sides asked for at once, and the wait between asks when nothing is waiting (ms). */
const ASK = 3;
const IDLE_MS = 30_000;
const RETRY_MS = 10 * 60_000;

/** The pricing's counts for the heartbeat, and the deep check's. */
export const humanStats = { sides: 0, plies: 0, ms: 0 };
export const deepStats = { sides: 0, plies: 0, ms: 0 };

/** The pricing loop (`slot` of `slots`), on its own Maia process: until the program stops. */
export async function humanLoop(api: Api, world: JudgeWorld, slot = 0, slots = 1): Promise<void> {
  // (Both engines kept on one object: a closure sets them, and the loop closes them.)
  const eng: { maia: HumanUciEngine | null; deep: UciEngine | null; judge: UciEngine | null } = { maia: null, deep: null, judge: null };
  const tried = new Map<string, number>();
  const maiaReady = async (): Promise<HumanUciEngine> => {
    if (!eng.maia?.ready()) {
      eng.maia?.close();
      const m = new HumanUciEngine(maiaProcess());
      eng.maia = m;
      if (!(await m.init(180_000))) throw new Error(`Maia didn't load: ${m.error ?? "no reason"}`);
    }
    return eng.maia!;
  };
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
        const key = `${ask.game}:${ask.side}:h:${ask.level}`;
        // (Priced already and still listed: the server refused part of it. Not again before RETRY_MS.)
        if (tried.has(key)) continue;
        tried.set(key, now);
        const m = await maiaReady();
        // (The judge's own build and budget, for the moves Maia would play that the judge didn't score: Fable's point 7.)
        const judge = (eng.judge ??= await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb }));
        const t = Date.now();
        let prices: Awaited<ReturnType<typeof priceSide>>;
        try {
          prices = await priceSide(m, ask, judge);
        } catch (e) {
          // (Maia couldn't price it: the server marks the side and lists it after everything else, so it never holds up the rest. The
          // v2 review's S4. A fresh Maia process for the next one.)
          world.error("human-price");
          world.log(`human: ${ask.game} ${ask.side}: ${String(e)}`);
          await api.request("POST", "/api/admin/residents/human", { admin: true, body: { game: ask.game, side: ask.side, level: ask.level, failed: true } });
          m.close();
          eng.maia = null;
          continue;
        }
        const p = await api.request("POST", "/api/admin/residents/human", { admin: true, body: { game: ask.game, side: ask.side, level: ask.level, prices } });
        if (isPausedAnswer(p)) world.paused("POST /api/admin/residents/human");
        if (p.status !== 200) world.error(`human-${p.status}`);
        humanStats.sides++;
        humanStats.plies += Object.keys(prices).length;
        humanStats.ms += Date.now() - t;
        worked = true;
      }
      // (Nothing to price: one side of the deep check, the full network over each ply's group of moves.)
      if (!sides.length && !world.stopping()) {
        const q = await api.request("GET", `/api/admin/residents/deep?limit=1&slot=${slot}&slots=${slots}`, { admin: true });
        const asks = q.status === 200 ? ((q.body as { sides?: DeepAsk[] } | null)?.sides ?? []) : [];
        if (q.status !== 200) world.error(`deep-list-${q.status}`);
        for (const ask of asks) {
          const key = `${ask.game}:${ask.side}:d:${ask.level}`;
          if (tried.has(key)) continue;
          tried.set(key, Date.now());
          const m = await maiaReady();
          const deep = (eng.deep ??= await createNodeEngine({ nodes: FAIRPLAY.deep.nodes, hashMb: 128 }, STOCKFISH_FULL_BUILD));
          const t = Date.now();
          let body: Record<string, unknown>;
          try {
            body = { game: ask.game, side: ask.side, level: ask.level, ...(await deepSide(m, deep, ask)) };
          } catch (e) {
            world.error("deep");
            world.log(`deep: ${ask.game} ${ask.side}: ${String(e)}`);
            body = { game: ask.game, side: ask.side, level: ask.level, failed: true };
            deep.close();
            eng.deep = null;
          }
          const p = await api.request("POST", "/api/admin/residents/deep", { admin: true, body });
          if (isPausedAnswer(p)) world.paused("POST /api/admin/residents/deep");
          if (p.status !== 200) world.error(`deep-${p.status}`);
          deepStats.sides++;
          deepStats.plies += ask.plies.length;
          deepStats.ms += Date.now() - t;
          worked = true;
        }
      }
    } catch (e) {
      world.error("human");
      world.log(`human: ${String(e)}`);
      eng.maia?.close();
      eng.maia = null;
      eng.deep?.close();
      eng.deep = null;
      eng.judge?.close();
      eng.judge = null;
    }
    if (!worked) await new Promise((r) => setTimeout(r, IDLE_MS));
  }
  eng.maia?.close();
  eng.deep?.close();
  eng.judge?.close();
}
