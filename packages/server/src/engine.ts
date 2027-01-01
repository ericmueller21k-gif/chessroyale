import { Container, getContainer } from "@cloudflare/containers";
import { ENGINE_SERVER } from "@chessroyale/core";
import { legalMoves, recheckCloseCalls, stockfishRefuses, type EngineLike, type MoveScore, type RecheckSettings } from "@chessroyale/chess";
import { SERVER_NODES, extraSearch, groupNodes, judgeGroups, mergeGroups, moveGroups, withExtra } from "./judges.ts";

/**
 * The engine server: native Stockfish 17.1 (the full network) in a Cloudflare Container (engine/Dockerfile).
 * Phones and computers still do the routine scoring; the server re-checks the close calls that decide who's
 * cut (reports/judge-accuracy.md), with a much deeper search than any phone, and its numbers are the ones
 * used. One shared instance, asleep after 3 idle minutes. A daily budget caps the cost: past it (or with no
 * server), the players' devices' numbers stand, as before.
 */
export class EngineServer extends Container {
  defaultPort = 8080;
  sleepAfter = "3m";
}

export interface EngineEnv {
  ENGINE?: DurableObjectNamespace<EngineServer>;
  DB?: D1Database;
  /** Re-checks a day before the server stops (default 3000: well under $1 a day). */
  ENGINE_DAILY_SEARCHES?: string;
  /** "1": no engine server (local runs without its container, e.g. the e2e suite). */
  ENGINE_OFF?: string;
}

const engineOn = (env: EngineEnv) => !!env.ENGINE && env.ENGINE_OFF !== "1";

/** The server's re-check budget per search (about 3 s on one core, depth ~30). */
export const SERVER_RECHECK_NODES = SERVER_NODES;
const TIMEOUT_MS = ENGINE_SERVER.requestMs;

let tableReady = false;

/**
 * Whose search it is: a match's (its re-checks and verdicts, Squads' bot work), a solo game's (/api/engine/score), or the Hidden
 * Boss's own moves in his phase 2 online ("recluse"). Solo's are counted twice: against their own share
 * (ENGINE_SERVER.soloDailySearches, the row "<day>:solo") and the day's budget, so however busy solo is, matches always keep the
 * rest of the day (the outside review of Nov 10, finding 4). His are never refused (they're bounded by the fights, and a refusal
 * would end a fight with no result: the review of #683, M2): each position is counted on his own row alone ("<day>:recluse", the
 * health view), never the day's budget, so the judges can't starve him and he can't starve them. The judges' checks ("audit": the audits
 * of agreed jobs in public matches, and one judge's answer checked alone) have their own slice of the day's budget, on their own row
 * ("<day>:audit", checksCap) and never the day's: the rest of the day can't starve them, however busy solo and the matches' other searches
 * are, and they can't starve those (the review of #1194, M1). Squads' checks of one party's word ("squads": a lone party's samples and
 * spot checks, squads-do.ts squadsPool) have their own slice too, on their own row ("<day>:squads", squadsCap), never the audits' and
 * never the day's: a day of lone Squads lobbies can't starve 50 v 50's audits, nor the audits these (the outside review of Dec 17).
 * A refereed match's ("referee": Santa's at the end of the Holiday Dungeon, lobby.ts; docs/areas/santa-match.md) are his moves,
 * the scores of the player's turns and his Sleigh Ride's pick (about 54 positions a ride: bosses/santa-ride.ts), the whole match on
 * the server: never refused either, since a refusal mid-match would end it with
 * no result, and never the day's budget (Eric, Dec 18: "we can worry about the costs later"); each position is counted on its own row
 * ("<day>:referee"), so the cost can be read and a cap put here when Eric wants one.
 */
export type EnginePool = "match" | "solo" | "recluse" | "audit" | "squads" | "referee";

/** Solo's share of a day's `cap`: ENGINE_SERVER.soloDailySearches, and never more than `soloShare` of it (a lowered cap, staging). */
export const soloCap = (cap: number): number => Math.min(ENGINE_SERVER.soloDailySearches, Math.floor(cap * ENGINE_SERVER.soloShare));
/** The judges' checks' slice of a day's `cap` (ENGINE_SERVER.auditShare): theirs alone; the rest of the day's searches get the rest. */
export const checksCap = (cap: number): number => Math.floor(cap * ENGINE_SERVER.auditShare);
/** Squads' checks' slice of a day's `cap` (ENGINE_SERVER.squadsShare): theirs alone, out of the rest of the day, never the judges' checks'. */
export const squadsCap = (cap: number): number => Math.floor(cap * ENGINE_SERVER.squadsShare);

/** Today's day (UTC), the key of the day's rows in engine_usage. */
const today = () => new Date().toISOString().slice(0, 10);

/** One more on a row of engine_usage (the day's budget, a share, a count): its new total. Throws if counting fails. */
async function bump(env: EngineEnv, key: string): Promise<number | null> {
  if (!tableReady) {
    await env.DB!.prepare("CREATE TABLE IF NOT EXISTS engine_usage (day TEXT PRIMARY KEY, searches INTEGER NOT NULL)").run();
    tableReady = true;
  }
  const row = await env
    .DB!.prepare("INSERT INTO engine_usage (day, searches) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET searches = searches + 1 RETURNING searches")
    .bind(key)
    .first<{ searches: number }>();
  return row?.searches ?? null;
}

/**
 * Counts one search against today's budget (and solo's share); false once it's spent, null if counting fails (no search either: a
 * failure, never read as a spent budget; the delta review of #1194, N2). His ("recluse"): on his own row only, and always true (never
 * refused, even if counting fails); a refereed match's ("referee") the same, on its own row. The judges' checks ("audit"): on their own row only, within checksCap. Squads' checks ("squads"): on
 * their own row only, within squadsCap. Every other search within the rest of the day's budget.
 */
async function takeBudget(env: EngineEnv, pool: EnginePool = "match"): Promise<boolean | null> {
  if (!env.DB) return true;
  try {
    const day = today();
    if (pool === "recluse" || pool === "referee") {
      await bump(env, `${day}:${pool}`);
      return true;
    }
    const cap = Number(env.ENGINE_DAILY_SEARCHES ?? 3000);
    if (pool === "audit") return ((await bump(env, `${day}:audit`)) ?? Infinity) <= checksCap(cap);
    if (pool === "squads") return ((await bump(env, `${day}:squads`)) ?? Infinity) <= squadsCap(cap);
    if (pool === "solo" && ((await bump(env, `${day}:solo`)) ?? Infinity) > soloCap(cap)) return false;
    return ((await bump(env, day)) ?? 0) <= cap - checksCap(cap) - squadsCap(cap);
  } catch {
    return pool === "recluse" || pool === "referee" ? true : null;
  }
}

/**
 * A Hidden Boss's fight ended with no result (his move never came from the engine server, phase 1 or 2): counted on today's row
 * "<day>:recluse-none", for the health view (the review of #683, M2). Never throws.
 */
export async function countRecluseNoResult(env: EngineEnv): Promise<void> {
  if (!env.DB) return;
  try {
    await bump(env, `${today()}:recluse-none`);
  } catch {
    // (The health view just shows one fewer.)
  }
}

/** When this instance last wrote the engine server's last answer and last failure (meta "engine.ok", "engine.fail"). */
const marked = { ok: 0, fail: 0 };

/**
 * The health view's "last success" and "last failure" (ops-admin.ts): times in D1's `meta`, written at most once a
 * minute (a success) or every 10 s (a failure) per instance, so a busy server costs a write a minute. Never throws.
 * Only the match engine's instance ("engine-1") is marked, never waited on (`containerScore`): best effort, so a mark
 * cut short is just an older time.
 */
export async function markEngine(env: EngineEnv, ok: boolean, why = ""): Promise<void> {
  const now = Date.now();
  if (!env.DB || now - marked[ok ? "ok" : "fail"] < (ok ? 60_000 : 10_000)) return;
  marked[ok ? "ok" : "fail"] = now;
  try {
    await env.DB.prepare("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
      .bind(ok ? "engine.ok" : "engine.fail", ok ? String(now) : JSON.stringify({ at: now, why }))
      .run();
  } catch {
    // (The health view just shows an older time.)
  }
}

/**
 * The one way into the engine server's searches: `serverScoreAt` (every match's re-checks, the judges' verdicts, Squads'
 * bot work, `/api/engine/score`) and fair play's deep re-check (`fairplay-engine.ts`) all search through here. A
 * position Stockfish refuses (`stockfishRefuses`) is never sent: Stockfish ends its process on one, and the container
 * goes down with it until it restarts, taking every lobby's re-checks along. It's "no answer" instead (null), which
 * every caller already handles (DECISIONS.md, "The engine server never gets a position Stockfish refuses", Oct 15).
 * `rejected`: called when the search will never be answered however often it's asked: such a position, or the container's 400 (more
 * than ENGINE_SERVER.movesMax moves, a move or position it can't read). The judges fail that job closed at once rather than rest (the
 * delta review 3 of #1194, M1: a 400 read as a blip rested the lobby, and an owed audit asked it again after every rest).
 */
export async function containerScore(
  env: EngineEnv,
  instance: string,
  fen: string,
  moves: readonly string[],
  nodes: number,
  timeoutMs: number,
  rejected?: () => void,
): Promise<MoveScore[] | null> {
  if (!engineOn(env) || !moves.length) return null;
  const refused = stockfishRefuses(fen);
  if (refused) {
    console.log(`engine server: not sent, a position Stockfish refuses (${refused}): ${fen}`);
    rejected?.();
    return null;
  }
  // The health view's marks are the match engine's alone (fair play's instance would blur them), and never awaited.
  const mark = (ok: boolean, why: string) => {
    if (instance === "engine-1") void markEngine(env, ok, why);
  };
  try {
    const stub = getContainer(env.ENGINE!, instance);
    const res = await Promise.race([
      // (`within`: how long this waits, so the container skips the search once nobody waits for it: engine/server.mjs.)
      stub.fetch("http://engine/score", { method: "POST", body: JSON.stringify({ fen, moves: [...new Set(moves)], nodes, within: timeoutMs }) }),
      new Promise<null>((r) => setTimeout(() => r(null), timeoutMs)),
    ]);
    if (!res || !res.ok) {
      mark(false, res ? `answered ${res.status}` : "no answer in time");
      if (res?.status === 400) rejected?.();
      return null;
    }
    const body = (await res.json()) as { moves?: MoveScore[] };
    mark(Array.isArray(body.moves), "an answer without moves");
    return Array.isArray(body.moves) ? body.moves : null;
  } catch (e) {
    mark(false, String(e).slice(0, 120));
    return null;
  }
}

/**
 * The engine server today, for the health view: searches used of the day's budget, its last answer and last failure; and the
 * Hidden Boss's fights today (`recluse`): his positions searched (his own row, outside the budget: phase 2's moves, and phase 1's no
 * device answered) and the fights that ended with no result (his move never came: the review of #683, M2), today and yesterday (UTC
 * days: the morning digest names both, the delta review of #683, m2).
 */
export async function engineHealth(
  env: EngineEnv,
  now: number,
): Promise<{ on: boolean; searches: number; cap: number; lastOk: number | null; lastFail: { at: number; why: string } | null; recluse: { searches: number; noResults: number; noResultsYesterday: number }; referee: { searches: number } }> {
  const day = new Date(now).toISOString().slice(0, 10);
  const yesterday = new Date(now - 86_400_000).toISOString().slice(0, 10);
  const read = async <T>(sql: string, ...params: unknown[]) => (env.DB ? await env.DB.prepare(sql).bind(...params).first<T>().catch(() => null) : null);
  const used = await read<{ searches: number }>("SELECT SUM(searches) AS searches FROM engine_usage WHERE day IN (?, ?, ?)", day, `${day}:audit`, `${day}:squads`);
  const his = await read<{ searches: number }>("SELECT searches FROM engine_usage WHERE day = ?", `${day}:recluse`);
  const none = await read<{ searches: number }>("SELECT searches FROM engine_usage WHERE day = ?", `${day}:recluse-none`);
  // (A refereed match's searches, Santa's since Dec 18: their own row, outside the budget as his.)
  const referee = await read<{ searches: number }>("SELECT searches FROM engine_usage WHERE day = ?", `${day}:referee`);
  const noneBefore = await read<{ searches: number }>("SELECT searches FROM engine_usage WHERE day = ?", `${yesterday}:recluse-none`);
  const ok = await read<{ value: string }>("SELECT value FROM meta WHERE key = 'engine.ok'");
  const fail = await read<{ value: string }>("SELECT value FROM meta WHERE key = 'engine.fail'");
  let lastFail: { at: number; why: string } | null = null;
  try {
    lastFail = fail ? (JSON.parse(fail.value) as { at: number; why: string }) : null;
  } catch {
    // An unreadable mark: none.
  }
  return {
    on: engineOn(env),
    searches: used?.searches ?? 0,
    cap: Number(env.ENGINE_DAILY_SEARCHES ?? 3000),
    lastOk: ok ? Number(ok.value) : null,
    lastFail,
    recluse: { searches: his?.searches ?? 0, noResults: none?.searches ?? 0, noResultsYesterday: noneBefore?.searches ?? 0 },
    referee: { searches: referee?.searches ?? 0 },
  };
}

/**
 * One restricted search on the engine server; null if there's no server, no budget left, or no answer in time. `pool`: whose. `refused`:
 * called when the day's budget for `pool` is spent (the search never went), so the judges can tell a spent budget from a failing server
 * (the review of #1194, S3). Counting that fails isn't a refusal: no search, and a plain null, as a failing server's (its delta review, N2).
 */
export async function serverScoreAt(
  env: EngineEnv,
  fen: string,
  moves: readonly string[],
  nodes = SERVER_RECHECK_NODES,
  pool: EnginePool = "match",
  refused?: () => void,
  rejected?: () => void,
): Promise<MoveScore[] | null> {
  if (!engineOn(env) || !moves.length) return null;
  const budget = await takeBudget(env, pool);
  if (budget === false) refused?.();
  if (!budget) return null;
  return containerScore(env, "engine-1", fen, moves, nodes, TIMEOUT_MS, rejected);
}

/**
 * The judges' search (lobby-do.ts serve: a verdict, an audit, a lone check, a re-check, a late answer's check), `moves[0]` its anchor (the
 * board's best). Up to ENGINE_SERVER.movesMax moves: one search, as serverScoreAt. More (the delta review 3 of #1194, M1: the container
 * answers 400 to them): in groups it takes, every one with the anchor (judges.ts judgeGroups), the whole request counted once against `pool`
 * (as serverAllMovesAt counts a position), the groups sharing ENGINE_SERVER.splitSearches searches' nodes (groupNodes), and sent together,
 * each with TIMEOUT_MS from now: the container searches one at a time for every lobby, so another request's searches never queue between a
 * request's groups, and two split requests at once both fit (the delta review 4 of #1194, M1). The answers put on the first group's scale
 * through the anchor (mergeGroups). Null when serverScoreAt's would be, or any group goes unanswered; `refused` and `rejected` as
 * serverScoreAt's. `extra`: moves no device listed (judges.ts extraMoves), in a last search of their own (extraSearch), part of the same
 * request on the budget, sent once the listed moves are in, so it never holds up another lobby's check, and waited for at most
 * ENGINE_SERVER.extraMs; unanswered, the answer is the listed moves' alone.
 */
export async function serverJudgeAt(
  env: EngineEnv,
  fen: string,
  moves: readonly string[],
  nodes: number,
  pool: EnginePool,
  refused?: () => void,
  rejected?: () => void,
  extra: readonly string[] = [],
): Promise<MoveScore[] | null> {
  const groups = judgeGroups(moves);
  if (!engineOn(env) || !groups.length) return null;
  const budget = await takeBudget(env, pool);
  if (budget === false) refused?.();
  if (!budget) return null;
  const each = groupNodes(nodes, groups.length);
  const anchor = groups[0]![0];
  const added = extraSearch(anchor, extra, nodes);
  const began = Date.now();
  const listed = mergeGroups(anchor, await Promise.all(groups.map((group) => containerScore(env, "engine-1", fen, group, each, TIMEOUT_MS, rejected))));
  const left = Math.min(ENGINE_SERVER.extraMs, TIMEOUT_MS - (Date.now() - began));
  const more = listed && added && left > 0 ? await containerScore(env, "engine-1", fen, added.moves, added.nodes, left) : null;
  return withExtra(anchor, listed, more);
}

/**
 * Every legal move of a position scored on the engine server (the Hidden Boss's phase 2 online, bosses/recluse.ts: his moves, a
 * bot's no device played, a person's fair-play numbers): the moves in groups of at most 8 (its limit; judges.ts moveGroups),
 * one search a group at `nodes`, one after another, the whole position counted once against `pool`'s budget (its groups together
 * search fewer nodes than one re-check; his: "recluse", never refused, so never waited on: counted beside the search, handed to
 * `background` (the Durable Object's waitUntil) to finish, the delta review of #683, m1) unless `uncounted` (a try again at a position
 * already counted: the review of #683, m2). The first group is tried twice (a container still waking answers the second: the review of
 * #677, M2). The whole try takes at most `withinMs` (from its start, every group's wait included; a group still running then is
 * left to the container, nothing more is sent), so a try's worst case is known and the caller never sends a new one while an earlier
 * one could still be running (the review of #683, M1). `instance`: the match engine's ("engine-1", his queue) or fair play's
 * ("fairplay-1": phase 2's fair-play numbers, never in his queue). Null when there's no server, no budget left, a position
 * Stockfish refuses, or any group without an answer in time.
 */
export async function serverAllMovesAt(
  env: EngineEnv,
  fen: string,
  nodes: number,
  o: { pool?: EnginePool; instance?: "engine-1" | "fairplay-1"; withinMs: number; uncounted?: boolean; background?: (p: Promise<unknown>) => void },
): Promise<MoveScore[] | null> {
  if (!engineOn(env)) return null;
  const end = Date.now() + o.withinMs;
  let legal: string[];
  try {
    legal = legalMoves(fen);
  } catch {
    return null;
  }
  if (!legal.length) return null;
  if (!o.uncounted) {
    // (His: the groups go at once, the count beside them: a slow or hung D1 never holds up his move. The others: the budget decides.)
    if (o.pool === "recluse" || o.pool === "referee") {
      const counting = takeBudget(env, o.pool);
      if (o.background) o.background(counting);
      else void counting.catch(() => undefined);
    } else if (!(await takeBudget(env, o.pool))) return null;
  }
  const out: MoveScore[] = [];
  for (const group of moveGroups(legal, legal[0]!)) {
    const search = (atLeast: number) => {
      const left = end - Date.now();
      return left > atLeast ? containerScore(env, o.instance ?? "engine-1", fen, group, nodes, left) : Promise.resolve(null);
    };
    // (A second try for the first group only, and only with real time left: see ENGINE_SERVER.retryMinMs.)
    const got = (await search(0)) ?? (out.length ? null : await search(ENGINE_SERVER.retryMinMs));
    if (!got) return null;
    out.push(...got);
  }
  return out;
}

/** Wakes the engine server (a match is starting), so the first re-check doesn't wait for it to boot. */
export async function warmEngine(env: EngineEnv): Promise<boolean> {
  if (!engineOn(env)) return false;
  try {
    const res = await Promise.race([getContainer(env.ENGINE!, "engine-1").fetch("http://engine/ping"), new Promise<null>((r) => setTimeout(() => r(null), 20_000))]);
    return !!res?.ok;
  } catch {
    return false;
  }
}

/** The engine server as an engine for the re-check (only `scoreMovesAt`; it throws when the server can't answer). `refused`: serverScoreAt's. */
export function serverEngine(env: EngineEnv, nodes = SERVER_RECHECK_NODES, refused?: () => void): EngineLike {
  const unsupported = () => Promise.reject(new Error("engine server: re-check only"));
  return {
    topMoves: unsupported,
    scoreMoves: unsupported,
    scoreMovesAt: async (fen, moves) => {
      const out = await serverScoreAt(env, fen, moves, nodes, "match", refused);
      if (!out) throw new Error("engine server unavailable");
      return out;
    },
  };
}

/**
 * Re-checks one board's close calls on the server. With several boards (Classic) the budget per board shrinks, so the whole round
 * still takes a few seconds. The server can't: the host's numbers come back as they were, and `failed` hears why (`refused`: the day's
 * budget is spent; else no answer), so a fast host does its own from the next round (lobby.ts hostUnchecked).
 */
export async function serverRecheck(
  env: EngineEnv,
  fen: string,
  evaluation: { bestMove: string; bestExpected: number; expectedAfter: Record<string, number> },
  picks: readonly (string | null)[],
  settings: RecheckSettings,
  boards = 1,
  priority: readonly string[] = [],
  /** Sawyer's Saw Swap: the host's look past the moves that set it off (on the final numbers; those moves are never sent: recheckView). */
  swapped?: Readonly<Record<string, number>>,
  failed?: (refused: boolean) => void,
): Promise<{ bestMove: string; bestExpected: number; expectedAfter: Record<string, number> }> {
  const nodes = Math.max(400_000, Math.round(SERVER_RECHECK_NODES / Math.max(1, boards)));
  let refused = false;
  try {
    const out = await recheckCloseCalls(serverEngine(env, nodes, () => void (refused = true)), fen, evaluation, picks, { ...settings, recheckNodes: nodes }, priority, swapped);
    return { bestMove: out.bestMove, bestExpected: out.bestExpected, expectedAfter: out.expectedAfter };
  } catch {
    failed?.(refused);
    return evaluation;
  }
}
