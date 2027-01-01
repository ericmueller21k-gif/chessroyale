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
 * /api/admin/residents/deep): the full network on its own Stockfish process, about 7.6 s a position on one core, 2.5 minutes a side. Between
 * two of its positions it asks for sides to price again, `duel.deep.priceEvery` seconds after the last ask, so a game that just ended
 * doesn't wait for the whole side (Dec 31). One search runs at a time, each engine in its own process, and Stockfish's hash is cleared
 * before each search, so neither changes the other's numbers.
 */
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { HumanUciEngine, UciEngine, type EngineOptions } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { STOCKFISH_BUILD, STOCKFISH_FULL_BUILD, nodeTransport } from "@chessroyale/chess/node";
import { maiaProcess } from "../../packages/sim/src/maia-process.ts";
import { isPausedAnswer, type Api } from "./client.ts";
import { deepSide, type DeepAsk } from "./deep-check.ts";
import { priceSide, type HumanAsk, type QuickPrices } from "./human-price.ts";
import type { JudgeWorld } from "./judge.ts";

/** Sides asked for at once, and the wait between asks when nothing is waiting (ms). */
const ASK = 3;
const IDLE_MS = 10_000;
const RETRY_MS = 10 * 60_000;
/**
 * An engine that hasn't answered one search in this long is stuck: it's closed and a fresh one started (ms). One whose process ended
 * says so at once (UciTransport.onEnd).
 */
const ANSWER_MS = 120_000;

/** An engine that won't start: ours to fix, so the side it was for is never charged with it. */
export class EngineStart extends Error {}

/** `p`, or an error if it isn't done within `ms`: a stuck process never answers. */
export async function answered<T>(p: Promise<T>, what: string, ms = ANSWER_MS): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([p, new Promise<never>((_, no) => (t = setTimeout(() => no(new Error(`${what} didn't answer in ${ms / 1000} s`)), ms)))]);
  } finally {
    clearTimeout(t);
  }
}

/**
 * The quick moves' chances at the ask's lower level (logged only), asked once the side's prices are in: one question each, no second try, and
 * `quick.limitMs` for them all, so they never hold the side's post. Out of time between two questions (at four fifths of it): those
 * answered so far, so a fast player's long game isn't left out. A question that fails or is still open at the limit throws: Maia is stuck or
 * gone, and the caller closes her.
 */
export async function quickSide(maia: Pick<HumanUciEngine, "candidates">, ask: HumanAsk, limitMs: number = FAIRPLAY.duel.quick.limitMs): Promise<QuickPrices> {
  const out: QuickPrices = {};
  const plies = ask.low === undefined ? [] : ask.plies.filter((p) => p.quick && p.ply >= 0 && p.ply < ask.moves.length);
  if (!plies.length) return out;
  const fens = duelPositions(ask.moves);
  const from = Date.now();
  for (const { ply } of plies) {
    const spent = Date.now() - from;
    if (spent >= limitMs * 0.8) break;
    const a = await answered(maia.candidates(fens[ply]!, ask.low!, null, { temperature: 0, topP: 1, multipv: 20 }), "Maia", limitMs - spent);
    if (!a?.moves.length) throw new Error(`Maia didn't answer at ply ${ply}`);
    out[String(ply)] = Math.round((a.moves.find((c) => c.move === ask.moves[ply])?.p ?? 0) * 10_000) / 10_000;
  }
  return out;
}

/** The pricing's counts for the heartbeat (`quickLost`: sides whose quick moves Maia got stuck on, each a fresh Maia), and the deep check's. */
export const humanStats = { sides: 0, plies: 0, ms: 0, quickLost: 0 };
export const deepStats = { sides: 0, plies: 0, ms: 0 };

/**
 * The work one pass does beside the server: pricing a side (Maia, and the judge for its unscored moves) and reading a deep side (the full
 * network and Maia). `start` readies the engines a kind of work needs; it runs outside the per-side catch, so an engine that won't start
 * goes to the loop's catch, which idles and posts nothing (the #1127 delta review's D1: a side is never charged for our own engine). Each
 * work throws when it can't do that side, and `reset` drops the engines after a throw. The loop's are real; a test's stand in.
 */
export interface HumanWork {
  start(kind: "price" | "deep"): Promise<void>;
  /** (`quick`: filled with the quick moves' chances at the lower level, posted beside the prices. Logged only.) */
  price(ask: HumanAsk, quick?: QuickPrices): Promise<Record<string, [number, number, number]>>;
  /** (`between`: the sides waiting priced between two of its positions. `topPrices`: an anchored side's group priced at its review level too, posted with the rest: the server refuses the read without them.) */
  deep(ask: DeepAsk, between: () => Promise<void>): Promise<{ scores: Record<string, [string, number][]>; prices: Record<string, [number, number, number]>; topPrices?: Record<string, [number, number, number]> }>;
  /** "maia": what the pricing uses (Maia and the judge); "deep": the full network. */
  reset(what: "maia" | "deep" | "all"): void;
}

/**
 * One pass: the sides waiting to be priced, then, when it priced nothing (none listed, or every one listed failed or was tried lately),
 * one side of the deep check (the #1127 review's M1: a side Maia can't price is listed last and stays listed, so waiting for an empty
 * list stopped the deep check for good). A deep post the server refuses as malformed (400) is posted again as failed, so the server
 * lists it after the rest and stops after `deep.failTries`; any other answer (a network error, a 5xx, a 409 for a side no longer waiting)
 * isn't held against the side (the delta review's D1). `tried`: what was asked lately (not again before RETRY_MS). Whether it did
 * anything. Throws when an engine won't start (the loop idles).
 */
export async function humanPass(api: Pick<Api, "request">, world: JudgeWorld, work: HumanWork, tried: Map<string, number>, slot = 0, slots = 1): Promise<boolean> {
  // (Here alone, never while a deep read runs: its own entry holds until it ends.)
  for (const [id, at] of tried) if (Date.now() - at > RETRY_MS) tried.delete(id);
  const priced = await pricePass(api, world, work, tried, slot, slots);
  let worked = priced;
  // (Nothing priced: one side of the deep check, the full network over each ply's group of moves.)
  if (!priced && !world.stopping()) {
    const q = await api.request("GET", `/api/admin/residents/deep?limit=1&slot=${slot}&slots=${slots}`, { admin: true });
    const asks = q.status === 200 ? ((q.body as { sides?: DeepAsk[] } | null)?.sides ?? []) : [];
    if (q.status !== 200) world.error(`deep-list-${q.status}`);
    for (const ask of asks) {
      const key = `${ask.game}:${ask.side}:d:${ask.level}`;
      if (tried.has(key)) continue;
      tried.set(key, Date.now());
      await started(work, "deep", tried, key);
      const t = Date.now();
      let asked = t;
      let pricing = 0;
      let noPricing = false;
      // (Whatever goes wrong in the pricing stays there: the deep read's work so far is kept, and it goes on. An engine that won't start
      // isn't tried again before the next pass.)
      const between = async (): Promise<void> => {
        const from = Date.now();
        if (noPricing || world.stopping() || from - asked < FAIRPLAY.duel.deep.priceEvery * 1000) return;
        try {
          await pricePass(api, world, work, tried, slot, slots);
        } catch (e) {
          world.error("human");
          world.log(`human: ${String(e)}`);
          noPricing = e instanceof EngineStart;
        }
        asked = Date.now();
        pricing += asked - from;
      };
      const failed = { game: ask.game, side: ask.side, level: ask.level, failed: true };
      let body: Record<string, unknown>;
      try {
        body = { game: ask.game, side: ask.side, level: ask.level, ...(await work.deep(ask, between)) };
      } catch (e) {
        // (An engine that won't start again: the loop idles, and the side isn't charged for it.)
        if (e instanceof EngineStart) {
          tried.delete(key);
          throw e;
        }
        world.error("deep");
        world.log(`deep: ${ask.game} ${ask.side}: ${String(e)}`);
        body = failed;
        work.reset("deep");
      }
      const p = await api.request("POST", "/api/admin/residents/deep", { admin: true, body });
      if (isPausedAnswer(p)) world.paused("POST /api/admin/residents/deep");
      if (p.status !== 200) {
        world.error(`deep-${p.status}`);
        // (Refused as malformed: counted as a failure, so it doesn't come back first on every pass.)
        if (p.status === 400 && body !== failed) await api.request("POST", "/api/admin/residents/deep", { admin: true, body: failed });
      }
      deepStats.sides++;
      deepStats.plies += ask.plies.length;
      deepStats.ms += Date.now() - t - pricing;
      worked = true;
    }
  }
  return worked;
}

/** `work.start`; if it fails, the side it was for is free to be asked for again at once (`tried`). */
async function started(work: HumanWork, kind: "price" | "deep", tried: Map<string, number>, key: string): Promise<void> {
  try {
    await work.start(kind);
  } catch (e) {
    tried.delete(key);
    throw e;
  }
}

/** The sides waiting to be priced, a few of them (`ASK`), each posted as soon as it's done. Whether it priced any. */
async function pricePass(api: Pick<Api, "request">, world: JudgeWorld, work: HumanWork, tried: Map<string, number>, slot: number, slots: number): Promise<boolean> {
  let priced = false;
  const r = await api.request("GET", `/api/admin/residents/human?limit=${ASK}&slot=${slot}&slots=${slots}`, { admin: true });
  const sides = r.status === 200 ? ((r.body as { sides?: HumanAsk[] } | null)?.sides ?? []) : [];
  if (r.status !== 200) world.error(`human-list-${r.status}`);
  const now = Date.now();
  for (const ask of sides) {
    if (world.stopping()) break;
    const key = `${ask.game}:${ask.side}:h:${ask.level}`;
    // (Priced already and still listed: the server refused part of it. Not again before RETRY_MS.)
    if (tried.has(key)) continue;
    tried.set(key, now);
    await started(work, "price", tried, key);
    const t = Date.now();
    let prices: Record<string, [number, number, number]>;
    const quick: QuickPrices = {};
    try {
      prices = await work.price(ask, quick);
    } catch (e) {
      if (e instanceof EngineStart) {
        tried.delete(key);
        throw e;
      }
      // (Maia couldn't price it: the server marks the side and lists it after everything else, so it never holds up the rest. The
      // v2 review's S4. A fresh Maia process for the next one.)
      world.error("human-price");
      world.log(`human: ${ask.game} ${ask.side}: ${String(e)}`);
      await api.request("POST", "/api/admin/residents/human", { admin: true, body: { game: ask.game, side: ask.side, level: ask.level, fixed: ask.fixed ?? 0, failed: true } });
      work.reset("maia");
      continue;
    }
    const p = await api.request("POST", "/api/admin/residents/human", { admin: true, body: { game: ask.game, side: ask.side, level: ask.level, fixed: ask.fixed ?? 0, prices, ...(Object.keys(quick).length ? { quick, low: ask.low } : {}) } });
    if (isPausedAnswer(p)) world.paused("POST /api/admin/residents/human");
    if (p.status !== 200) world.error(`human-${p.status}`);
    // (Its moves or its level changed as it was priced: asked for afresh at once.)
    if (p.status === 409) tried.delete(key);
    // (Nothing left to price in that game: listed again, it's for new numbers (fairplay-duel.ts spotNumbers), so it's asked at once.)
    if ((p.body as { done?: boolean } | null)?.done) for (const k of tried.keys()) if (k.startsWith(`${ask.game}:`) && k.includes(":h:")) tried.delete(k);
    humanStats.sides++;
    humanStats.plies += Object.keys(prices).length;
    humanStats.ms += Date.now() - t;
    priced = true;
  }
  return priced;
}

/**
 * The loop's work on its real engines, each in its own process; `answerMs`: how long one position may take before its engine
 * counts as gone; `deepNodes`: the full network's budget (a test reads with less).
 */
export function humanWork(answerMs = ANSWER_MS, deepNodes: number = FAIRPLAY.deep.nodes): { work: HumanWork; eng: { maia: HumanUciEngine | null; deep: UciEngine | null; judge: UciEngine | null } } {
  // (The engines kept on one object: the work's closures set them, and `reset` closes them.)
  const eng: { maia: HumanUciEngine | null; deep: UciEngine | null; judge: UciEngine | null } = { maia: null, deep: null, judge: null };
  const stockfish = async (options: EngineOptions, build: string, what: string): Promise<UciEngine> => {
    const e = new UciEngine(nodeTransport(build), options);
    try {
      await answered(e.init(), what);
    } catch (err) {
      e.close();
      throw new EngineStart(String(err));
    }
    return e;
  };
  const maiaReady = async (): Promise<HumanUciEngine> => {
    if (!eng.maia?.ready()) {
      eng.maia?.close();
      const m = new HumanUciEngine(maiaProcess());
      eng.maia = m;
      if (!(await m.init(180_000))) throw new EngineStart(`Maia didn't load: ${m.error ?? "no reason"}`);
    }
    return eng.maia!;
  };
  // (The judge's own build and budget, for the moves Maia would play that the judge didn't score: Fable's point 7.)
  const judgeReady = async (): Promise<UciEngine> => (eng.judge ??= await stockfish({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb }, STOCKFISH_BUILD, "the judge"));
  const deepReady = async (): Promise<UciEngine> => (eng.deep ??= await stockfish({ nodes: deepNodes, hashMb: 128 }, STOCKFISH_FULL_BUILD, "the full network"));
  /**
   * One question to one of the engines, asked once more of a fresh one if it fails: an engine that died is ours, so a side is charged only
   * when the fresh one fails on the same position too, and the positions read so far are kept. `ready` starts it if it isn't running (its
   * own time, never the question's); `ok`: whether an answer is one.
   */
  const ask = async <E, T>(which: "maia" | "judge" | "deep", what: string, ready: () => Promise<E>, question: (e: E) => Promise<T>, ok: (a: T) => boolean, ms: number): Promise<T> => {
    for (let last = false; ; last = true) {
      try {
        const a = await answered(question(await ready()), what, ms);
        if (last || ok(a)) return a;
      } catch (e) {
        if (last || e instanceof EngineStart) throw e;
      }
      eng[which]?.close();
      eng[which] = null;
    }
  };
  const maia: Pick<HumanUciEngine, "candidates"> = {
    async candidates(...q) {
      return ask("maia", "Maia", maiaReady, (m) => m.candidates(...q), (a) => !!a?.moves.length, answerMs);
    },
  };
  // (A search over the moves, then one more, far quicker, for each it left out: time for them all.)
  const scorer = (which: "judge" | "deep", what: string, ready: () => Promise<UciEngine>) => ({
    scoreMoves: (fen: string, moves: readonly string[]) => ask(which, what, ready, (e) => e.scoreMoves(fen, moves), () => true, answerMs * (1 + moves.length / 4)),
  });
  const work: HumanWork = {
    async start(kind) {
      await maiaReady();
      await (kind === "price" ? judgeReady() : deepReady());
    },
    async price(side, quick) {
      const prices = await priceSide(maia, side, scorer("judge", "the judge", judgeReady));
      // (Her own process, never `ask`'s second try, which would outlive the limit and close the next side's Maia. Stuck: a fresh one next.)
      if (quick && eng.maia)
        try {
          Object.assign(quick, await quickSide(eng.maia, side));
        } catch {
          humanStats.quickLost++;
          eng.maia?.close();
          eng.maia = null;
        }
      return prices;
    },
    async deep(side, between) {
      return deepSide(maia, scorer("deep", "the full network", deepReady), side, between);
    },
    reset(what) {
      if (what !== "deep") {
        eng.maia?.close();
        eng.maia = null;
        eng.judge?.close();
        eng.judge = null;
      }
      if (what !== "maia") {
        eng.deep?.close();
        eng.deep = null;
      }
    },
  };
  return { work, eng };
}

/** The pricing loop (`slot` of `slots`), on its own Maia process: until the program stops. */
export async function humanLoop(api: Api, world: JudgeWorld, slot = 0, slots = 1): Promise<void> {
  const { work } = humanWork();
  const tried = new Map<string, number>();
  while (!world.stopping()) {
    let worked = false;
    try {
      worked = await humanPass(api, world, work, tried, slot, slots);
    } catch (e) {
      world.error("human");
      world.log(`human: ${String(e)}`);
      work.reset("all");
    }
    if (!worked) await new Promise((r) => setTimeout(r, IDLE_MS));
  }
  work.reset("all");
}
