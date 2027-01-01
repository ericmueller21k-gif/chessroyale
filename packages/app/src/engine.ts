import { EngineGone, UciEngine, silentMs, type EngineLike, type MoveScore, type UciTransport } from "@chessroyale/chess";
import { DEFAULT_SETTINGS, DEVICE_ENGINES, JUDGES } from "@chessroyale/core";
import { captureWorkerError } from "./problems.ts";
import { limitedGuest } from "./account.ts";

const ENGINE_JS = "/engine/stockfish-19-lite-single.js";
const ENGINE_WASM = "/engine/stockfish-19-lite-single.wasm";

/**
 * Stockfish in a Web Worker, spoken to over UCI text (the same protocol as the simulation). Restartable: `restart` ends
 * the worker (its WebAssembly memory with it) and the next command starts a fresh one (UciEngine.pause).
 */
function workerTransport(): UciTransport {
  const listeners: ((line: string) => void)[] = [];
  const start = () => {
    const w = new Worker(`${ENGINE_JS}#${encodeURIComponent(ENGINE_WASM)}`);
    w.onmessage = (e: MessageEvent) => {
      // (A worker already ended is never heard: its late lines would read as its successor's.)
      if (w !== worker || typeof e.data !== "string") return;
      for (const line of e.data.split("\n")) for (const l of listeners) l(line.trim());
    };
    // An error in the worker (Stockfish ending its process: its exit is thrown as an "ExitStatus") stays in the worker:
    // handled here, it never reaches the page as an error of its own (Oct 15), and is reported (problems.ts). The
    // engine answers on afterwards; positions it would refuse aren't sent at all (stockfishRefuses).
    w.onerror = (e) => {
      e.preventDefault();
      console.warn(`Stockfish worker: ${e.message || "error"}`);
      captureWorkerError("stockfish", e);
    };
    return w;
  };
  let worker: Worker | null = null;
  worker = start();
  const end = () => {
    worker?.terminate();
    worker = null;
  };
  return {
    send: (c) => (worker ??= start()).postMessage(c),
    onLine: (l) => listeners.push(l),
    close: end,
    restart: end,
  };
}

function makeEngine(late?: (end: () => void) => void): Promise<UciEngine> {
  return (async () => {
    const engine = new UciEngine(workerTransport(), { nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
    late?.(() => engine.close());
    await engine.init();
    return engine;
  })();
}

/** `p`'s engine, or null when it hasn't started within DEVICE_ENGINES.startLateMs (a phone short of memory: it may never). */
function startedSoon(p: Promise<UciEngine>): Promise<UciEngine | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((done) => (timer = setTimeout(() => done(null), DEVICE_ENGINES.startLateMs)));
  return Promise.race([p.catch(() => null), late]).finally(() => clearTimeout(timer));
}

let first: Promise<UciEngine> | null = null;
/** Ends the first engine's worker, started or not. */
let endFirst = () => {};
let pool: Promise<UciEngine[]> | null = null;

/**
 * The pool's first engine alone, warmed on home so play starts at once (Nov 10, phone load: one Stockfish on home, not
 * three or four, about 56 MB each). The rest start with `enginePool`, when play is near (a match, the queue, the boss menu).
 */
export function warmEngine(): Promise<UciEngine> {
  first ??= makeEngine((end) => (endFirst = end));
  return first;
}

const wait = (ms: number) => new Promise<null>((done) => setTimeout(() => done(null), ms));

/**
 * Settles once this device's engine is taken as never starting (`on`: still none): giveUpMs, then its whole file here (each piece of a slow
 * download is a sign of life; the browser gives the file it has, or is fetching), then startLateMs more (a page asleep wakes with its time up).
 */
async function noEngine(on: () => boolean): Promise<void> {
  const { giveUpMs, startLateMs } = DEVICE_ENGINES;
  await wait(giveUpMs);
  if (!on()) return;
  try {
    const file = (await Promise.race([fetch(ENGINE_WASM), wait(giveUpMs)]))?.body?.getReader();
    while (file && on()) {
      const piece = await Promise.race([file.read(), wait(giveUpMs)]);
      if (!piece || piece.done) break;
    }
  } catch {
    // (Offline: nothing more is coming.)
  }
  await wait(startLateMs);
}

/**
 * Several engines in separate workers so boards are scored in parallel (the first is `warmEngine`'s): all of them, or, startLateMs after one
 * has started, those that have. One that never starts (a phone short of memory) is ended, its memory freed, and no match waits for it.
 * None at all (noEngine): refused, as every caller expects of a device with no engine (a battle's start says "Couldn't load the game"), and
 * the next ask starts them afresh. One given up since (silent in the middle of a search, and again once started afresh: uci.ts `gone`)
 * is left out; all of them, and they start afresh too.
 */
export async function enginePool(): Promise<UciEngine[]> {
  const asked = startPool();
  const here = (await asked).filter((e) => !e.gone);
  if (here.length) return here;
  if (pool === asked) first = pool = speedCheck = null;
  return enginePool();
}

function startPool(): Promise<UciEngine[]> {
  pool ??= (async () => {
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    const ends: (() => void)[] = [];
    const all = [warmEngine(), ...Array.from({ length: n - 1 }, (_, i) => makeEngine((end) => (ends[i + 1] = end)))];
    ends[0] = endFirst;
    let waiting = true;
    const one = await Promise.race([Promise.any(all).catch(() => null), noEngine(() => waiting)]);
    waiting = false;
    if (!one) {
      for (const end of ends) end();
      first = pool = speedCheck = null;
      throw new Error("no engine started");
    }
    const got = await Promise.all(all.map(startedSoon));
    got.forEach((e, i) => e ?? ends[i]!());
    return got.filter((e): e is UciEngine => !!e);
  })();
  return pool;
}

let own: Promise<UciEngine> | null = null;

/**
 * An engine of its own, outside the pool (Squads' cheat lines, a test control): never queued behind the bot work the
 * pool does for a lobby. Made the first time it's asked for.
 */
export async function ownEngine(): Promise<UciEngine> {
  const asked = (own ??= makeEngine());
  const engine = await asked;
  if (!engine.gone) return engine;
  // (Given up, uci.ts `gone`: a new one.)
  if (own === asked) own = null;
  return ownEngine();
}

/** An engine's searches. */
export const SEARCHES = new Set<PropertyKey>(["topMoves", "topMovesAt", "scoreMoves", "scoreMovesAt", "analyse", "playAtElo"]);

/**
 * Solo's engines, each handing a search it refuses (it's gone, uci.ts) to the next one here. None left, or none of them finishing a
 * search for the longest handed search's own first wait and DEVICE_ENGINES.sparesMs more (a slow phone's healthy engine; one started
 * afresh meanwhile): `none` is told, once, and the search waits forever, so whatever awaits it ends there.
 */
export function withSpares<E extends object>(engines: readonly E[], none: (e: EngineGone) => void): E[] {
  let told = false;
  /** Seconds this page was awake with a search handed on and none finished (as uci.ts counts), and how many are handed on. */
  let quiet = 0;
  let handed = 0;
  let limit = 0;
  let tick: ReturnType<typeof setInterval> | undefined;
  const over = (e: EngineGone) => {
    clearInterval(tick);
    if (!told) none(e);
    told = true;
  };
  const handOn = (e: EngineGone, waitMs: number) => {
    limit = Math.max(handed++ ? limit : 0, waitMs + DEVICE_ENGINES.sparesMs);
    if (handed > 1 || told) return;
    quiet = 0;
    tick = setInterval(() => (quiet += 1000) >= limit && over(e), 1000);
  };
  return engines.map(
    (engine, i) =>
      new Proxy(engine, {
        get(t, k, r) {
          const v: unknown = Reflect.get(t, k, r);
          if (typeof v !== "function" || !SEARCHES.has(k)) return v;
          return async (...a: unknown[]) => {
            let gone: EngineGone | null = null;
            try {
              for (const e of [engine, ...engines.slice(i + 1), ...engines.slice(0, i)])
                try {
                  const answer = await (Reflect.get(e, k) as (...a: unknown[]) => unknown).apply(e, a);
                  quiet = 0;
                  return answer;
                } catch (err) {
                  if (!(err instanceof EngineGone)) throw err;
                  // (The searches with a budget of their own have it third, and their longest time fourth.)
                  if (!gone) handOn(err, silentMs(typeof a[2] === "number" ? a[2] : 0, typeof a[3] === "number" ? a[3] : undefined));
                  gone = err;
                }
            } finally {
              if (gone && !--handed) clearInterval(tick);
            }
            over(gone!);
            return new Promise(() => undefined);
          };
        },
      }),
  );
}

/**
 * This device's Stockfish paused until `until` settles (a solo boss battle's loading step: Maia loads alone, Eric's
 * iPhone, Oct 14): every engine's worker ends once the work already asked for is done, and starts afresh after; work
 * asked for meanwhile waits for it. Resolves once they've all ended. `revive`: called if a fresh engine doesn't answer
 * within `reviveMs` (to free memory for it: Maia closed), before it's started once more. An engine of its own that hasn't started
 * (Wrangler's scout's) is waited for startLateMs at most.
 */
export async function pauseEngines(until: Promise<unknown>, revive?: () => void, reviveMs?: number): Promise<void> {
  const engines = [...(pool ? await pool : first ? [await first] : []), ...(own ? [await startedSoon(own)] : [])].filter((e): e is UciEngine => !!e && !e.gone);
  let revived = false;
  const once = () => {
    if (revived) return;
    revived = true;
    revive?.();
  };
  await Promise.all(engines.map((e) => e.pause(until, once, reviveMs)));
}

let speedCheck: Promise<number> | null = null;

/**
 * This page's engine speed check (nodes per second), run once and reported to every lobby it joins (Crowd's many
 * judges, Squads' bot work), so the lobby gives faster devices more of the work.
 */
export function engineSpeed(): Promise<number> {
  if (speedCheck) return speedCheck;
  const asked = (speedCheck = (async () => {
    // (One given up, uci.ts `gone`: the next one's speed.)
    for (const engine of await enginePool())
      try {
        return await engine.speed(JUDGES.benchNodes);
      } catch (e) {
        if (!(e instanceof EngineGone)) throw e;
      }
    throw new EngineGone("no engine left");
  })());
  // (Refused: the next lobby asks afresh.)
  asked.catch(() => speedCheck === asked && (speedCheck = null));
  return asked;
}

/**
 * This device's engine, with its re-checks (the close calls before a cut) done by the engine server's much
 * deeper search when it answers in time, else by this device as before.
 */
export function withServerRecheck(engine: UciEngine, boards: () => number = () => 1): EngineLike {
  return {
    topMoves: (fen, n) => engine.topMoves(fen, n),
    scoreMoves: (fen, moves) => engine.scoreMoves(fen, moves),
    playAtElo: (fen, elo, nodes, moveMs) => engine.playAtElo(fen, elo, nodes, moveMs),
    topMovesAt: (fen, n, nodes, moves) => engine.topMovesAt(fen, n, nodes, moves),
    scoreMovesAt: async (fen, moves, nodes) => (await serverScoreAt(fen, moves, boards())) ?? engine.scoreMovesAt(fen, moves, nodes),
  };
}

/**
 * The engine server said no for this game: none here (404, e.g. the dev server), not signed in (401; 403 from the guest gate since Dec 14, a session ended
 * elsewhere) or today's calls used up (429), or it didn't answer in time twice (once can be the container still starting; without this
 * every close call waited the full limit when it had gone silent, and then for this device's own search).
 * This device re-checks for the rest of the game, asking nothing more (the review of #610, m5); a new game asks again.
 */
let serverDown = false;
let lateAnswers = 0;
const LATE_ANSWERS = 2;
const refusal = (status: number) => status === 404 || status === 401 || status === 403 || status === 429;

async function serverScoreAt(fen: string, moves: readonly string[], boards: number): Promise<MoveScore[] | null> {
  // (A guest where sign-in is set up never asks the engine server, Dec 14: its boss battle is this device's alone.)
  if (serverDown || limitedGuest()) return null;
  const ctl = new AbortController();
  try {
    const t = setTimeout(() => ctl.abort(), 9000);
    const res = await fetch("/api/engine/score", { method: "POST", body: JSON.stringify({ fen, moves, boards }), signal: ctl.signal });
    clearTimeout(t);
    if (refusal(res.status)) serverDown = true;
    if (!res.ok) return null;
    const body = (await res.json()) as { moves?: MoveScore[] };
    return Array.isArray(body.moves) && body.moves.length ? body.moves : null;
  } catch {
    if (ctl.signal.aborted && ++lateAnswers >= LATE_ANSWERS) serverDown = true;
    return null;
  }
}

/** Wakes the engine server as a game starts (so the first re-check doesn't wait for it to boot); its refusal holds for the game. */
export function warmEngineServer() {
  serverDown = false;
  lateAnswers = 0;
  if (limitedGuest()) return;
  void fetch("/api/engine/ping", { method: "POST" })
    .then((res) => void (refusal(res.status) && (serverDown = true)))
    .catch(() => undefined);
}
