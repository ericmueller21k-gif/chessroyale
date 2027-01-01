// The engine server as the lobby meets it, for every judges test and sim (the delta review 3 of #1194, M1). Four rounds of fakes answered
// any number of moves, while the container (engine/server.mjs) answers 400 to more than ENGINE_SERVER.movesMax, and so a request over 8
// went unseen in every test and sim. Here a lobby's request (ServerScoreRequest) goes through lobby-do.ts serve's own split (judges.ts
// judgeGroups and mergeGroups, as engine.ts serverJudgeAt uses them), and each group to a container holding the real rule: more than
// movesMax moves is rejected (its 400). Every judges test, judges-ring.ts, the boss checks' tests and the judges' sims answer through it.
//
// And with a clock (the delta review 4 of #1194, m2): the container is one queue for every lobby (`serial`), each search taking time by
// its nodes, and a request has engine.ts's 12 s (ENGINE_SERVER.requestMs) from when it's sent, its wait in the queue included. The fakes
// had no clock, so two grouped requests that ran out of time on the shared queue went unseen: the same kind of gap as the 8 moves, one
// level down. The judges tests (judges.test.ts, judges-audit.test.ts, judges-ring.ts) serve on one, and engine-queue.test.ts holds the
// real serverJudgeAt to the same queue.
//
// And the container's skip (Dec 4, the outside audit's finding 3; the review of #1246, E1): a search whose turn comes after its caller
// stopped waiting (`within`) is answered 503 with no search, so it takes none of the queue from the requests behind it.
import { ENGINE_SERVER } from "@chessroyale/core";
import type { JudgeJob, MoveScore, ServerMessage } from "@chessroyale/chess";
import { extraSearch, groupNodes, judgeGroups, mergeGroups, serveNodes, withExtra } from "../src/judges.ts";
import type { ServerScoreRequest } from "../src/lobby.ts";

/**
 * The container's time for one search: about 2.5 s for 2M nodes on its instance (engine-container.yml measures it on the image), and
 * 0.1 s more a search (a new game, its options).
 */
export const searchMs = (nodes: number) => 100 + (2500 * nodes) / 2_000_000;

/** engine/server.mjs's longest `within` (a longer wait is held to this). */
const WITHIN_CAP_MS = 120_000;

/** The engine container's one queue (engine/server.mjs `serial`): one search at a time, in the order they come, for every lobby. */
export class ContainerQueue {
  /** When it's next idle. */
  free = 0;
  /**
   * One search of `nodes` that reaches the container at `at`, its caller waiting `within` ms (containerScore's `within`; a judge's is
   * ENGINE_SERVER.requestMs): when it ends. Null when its turn comes at or after `at + within`: engine/server.mjs then answers 503 with no
   * search and takes no time (Dec 4), and `free` stays as it was, which is also when that 503 is sent. A search that starts in time runs to
   * its end, past `within` too. No `within` (an older Worker): searched whenever its turn comes.
   */
  search(at: number, nodes: number, within?: number): number | null {
    const start = Math.max(at, this.free);
    if (within !== undefined && within > 0 && start >= at + Math.min(within, WITHIN_CAP_MS)) return null;
    this.free = start + searchMs(nodes);
    return this.free;
  }
}

/**
 * A lobby's request on the queue, sent at `at` as lobby-do.ts serve sends it (serveNodes; over movesMax moves, judgeGroups's groups
 * together at groupNodes each, each with ENGINE_SERVER.requestMs as its `within`): how long until its last group ends (or, for a group
 * skipped, until its turn came), whether that's within ENGINE_SERVER.requestMs (engine.ts's wait, from when it was sent), and each
 * group's nodes. A group whose turn comes after the request's wait is skipped, as the container skips it (ContainerQueue.search), so the
 * request is out of time and the requests behind it don't wait for that group; a group that starts in time runs to its end.
 */
export function onQueue(queue: ContainerQueue, req: Pick<ServerScoreRequest, "moves" | "boards" | "extra">, at: number): { ms: number; inTime: boolean; nodes: number[] } {
  const groups = judgeGroups(req.moves);
  const nodes = groups.map(() => groupNodes(serveNodes(req.boards), groups.length));
  let end = at;
  let skipped = false;
  for (const n of nodes) {
    const ends = queue.search(at, n, ENGINE_SERVER.requestMs);
    if (ends === null) skipped = true;
    end = Math.max(end, ends ?? queue.free);
  }
  // (The added moves' search, sent once the listed are in, with ENGINE_SERVER.extraMs or what's left of the request's time: out of time,
  // the request's answer is the listed moves' alone; engine.ts serverJudgeAt.)
  const added = extraSearch(groups[0]?.[0], req.extra ?? [], serveNodes(req.boards));
  const left = Math.min(ENGINE_SERVER.extraMs, ENGINE_SERVER.requestMs - (end - at));
  const inTime = !skipped && end - at <= ENGINE_SERVER.requestMs;
  if (added && inTime && left > 0) {
    const ends = queue.search(end, added.nodes, left);
    nodes.push(added.nodes);
    end = Math.min(end + left, ends ?? queue.free);
  }
  return { ms: end - at, inTime, nodes };
}

/**
 * A test's clock for serveAll: the container's queue, when each request was sent (LobbyIO.serverScore's time), and the harness's way to
 * move its clock on to when an answer comes (its `advance`, which runs the lobby's alarms on the way). An answer delivered before its time
 * would let the lobby ask its next request early, as no container could answer, and pile them up on the queue.
 */
export interface Clock {
  queue: ContainerQueue;
  at: (req: ServerScoreRequest) => number;
  advanceTo?: (t: number) => void;
}

/** A harness's engine server on a clock: `ask` is its LobbyIO.serverScore (it notes when), `clock` goes to serveAll. */
export function clockedAsks(now: () => number, advanceTo?: (t: number) => void): { asks: ServerScoreRequest[]; ask: (req: ServerScoreRequest) => void; clock: Clock } {
  const asks: ServerScoreRequest[] = [];
  const sentAt = new WeakMap<ServerScoreRequest, number>();
  return {
    asks,
    ask: (req) => {
      sentAt.set(req, now());
      asks.push(req);
    },
    clock: { queue: new ContainerQueue(), at: (req) => sentAt.get(req) ?? now(), ...(advanceTo ? { advanceTo } : {}) },
  };
}

/** How the engine server answers: honestly, not at all (no answer in time, an error), refused for the day's budget, or rejected (a 400). */
export type ServerMode = "honest" | "none" | "refused" | "rejected";
/** A move's expected score in a position, as the fake container's Stockfish gives it. */
export type Score = (fen: string, move: string) => number;
/** One request the fake served: its id, its moves, and the groups the container was sent; on a clock, each group's nodes and its time. */
export interface Served {
  id: string;
  moves: number;
  groups: number[];
  nodes?: number[];
  ms?: number;
}

/** One search on the container: each move scored, or null past its limit (as containerScore reads its 400). */
export function containerAnswer(fen: string, group: readonly string[], score: Score): MoveScore[] | null {
  const unique = [...new Set(group)];
  if (!unique.length || unique.length > ENGINE_SERVER.movesMax) return null;
  return unique.map((move) => ({ move, expected: score(fen, move) }));
}

/** What lobby-do.ts serve hands the lobby for `req`, the container scoring with `score`: its groups searched and merged. */
export function serverAnswer(req: Pick<ServerScoreRequest, "fen" | "moves" | "extra">, score: Score): MoveScore[] | null {
  const groups = judgeGroups(req.moves);
  const anchor = groups[0]?.[0];
  const added = extraSearch(anchor, req.extra ?? [], 0);
  return withExtra(anchor, mergeGroups(anchor, groups.map((g) => containerAnswer(req.fen, g, score))), added && containerAnswer(req.fen, added.moves, score));
}

/** serverAnswer with a real engine's search for each group (a sim's Stockfish): the same split, the same rule. */
export async function serverAnswerAsync(req: Pick<ServerScoreRequest, "fen" | "moves" | "extra">, search: (fen: string, group: string[]) => Promise<MoveScore[]>): Promise<MoveScore[] | null> {
  const groups = judgeGroups(req.moves);
  const answers: (MoveScore[] | null)[] = [];
  for (const g of groups) answers.push(g.length > ENGINE_SERVER.movesMax ? null : await search(req.fen, g));
  const added = extraSearch(groups[0]?.[0], req.extra ?? [], 0);
  return withExtra(groups[0]?.[0], mergeGroups(groups[0]?.[0], answers), added && (await search(req.fen, added.moves)));
}

/** The lobby's side of an answer (LobbyCore.serverScored, or anything shaped like it). */
interface Scored {
  serverScored(id: string, moves: MoveScore[] | null, refused?: boolean, rejected?: boolean): void;
}

/**
 * Answers every request in `asks` (emptied first, so answers that ask again wait for the next call) as lobby-do.ts serve does: `mode` for
 * all, or per request. A request the split can't make fit (none can) is rejected, as the container's 400. With `clock`, an honest answer
 * comes only if the request's groups end within engine.ts's 12 s on the container's queue (onQueue); else it's no answer in time (null:
 * the lobby rests). Each comes when the container would give it (its end, or its 12 s), the harness's clock moved on to then
 * (Clock.advanceTo). Returns what it served.
 */
export function serveAll(core: Scored, asks: ServerScoreRequest[], score: Score, mode: ServerMode | ((req: ServerScoreRequest) => ServerMode) = "honest", clock?: Clock): Served[] {
  const out: Served[] = [];
  for (const req of asks.splice(0)) {
    const m = typeof mode === "function" ? mode(req) : mode;
    const groups = judgeGroups(req.moves);
    const timed = clock && m === "honest" ? onQueue(clock.queue, req, clock.at(req)) : undefined;
    out.push({ id: req.id, moves: new Set(req.moves).size, groups: groups.map((g) => g.length), ...(timed ? { nodes: timed.nodes, ms: timed.ms } : {}) });
    if (timed) clock!.advanceTo?.(clock!.at(req) + Math.min(timed.ms, ENGINE_SERVER.requestMs));
    if (m !== "honest") core.serverScored(req.id, null, m === "refused", m === "rejected");
    else if (timed && !timed.inTime) core.serverScored(req.id, null);
    else {
      const moves = serverAnswer(req, score);
      core.serverScored(req.id, moves, false, !moves);
    }
  }
  return out;
}

/** One re-check a device was asked for (lobby.ts deviceCheck: a judge job with `again`). */
export interface DeviceAsk {
  id: string;
  key: string;
  job: JudgeJob;
}

/**
 * The devices' side of a re-check the engine server couldn't make: `caught` takes such a request out of a harness's `send` (kept in
 * `asks`), `flush` answers them all as today's app does (net.ts judge: the moves asked, searched again, "judgedDeep" alone), the ones that
 * brings too. A test about the re-check itself reads `asks` and answers by hand; any other flushes, its devices being honest.
 */
export function deviceRechecks(score: Score) {
  const asks: DeviceAsk[] = [];
  return {
    asks,
    caught: (id: string, msg: { t: string }): boolean => {
      const m = msg as Extract<ServerMessage, { t: "judge" }>;
      if (m.t !== "judge" || !m.jobs.every((j) => j.again)) return false;
      for (const job of m.jobs) asks.push({ id, key: m.key, job });
      return true;
    },
    flush: (core: { message(id: string, msg: { t: "judgedDeep"; key: string; id: string; deep: MoveScore[] }): void }) => {
      for (let a = asks.shift(); a; a = asks.shift()) core.message(a.id, { t: "judgedDeep", key: a.key, id: a.job.id, deep: a.job.again!.map((move) => ({ move, expected: score(a!.job.fen, move) })) });
    },
  };
}
