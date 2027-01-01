import { JUDGES, JUDGE_REPLAY } from "@chessroyale/core";
import { againScores, distanceFrom, judgedBoard, quickPart, verdictBoard, type JudgeJob, type JudgeReport, type JudgedBoard, type MoveScore } from "@chessroyale/chess";
import { duelJudgeVersion } from "@chessroyale/chess/duel";
import type { Sql } from "./accounts.ts";
import { recordJudgeStrikes } from "./fairplay.ts";
import { CHECK_ID, groupNodes, judgeGroups, mergeGroups, scoresBoard, type JudgeReplay } from "./judges.ts";
import { countCall } from "./ops.ts";

export { JUDGE_REPLAYS_SCHEMA } from "./judge-replays-schema.ts";
export type { JudgeReplay } from "./judges.ts";

/**
 * Verify after for the judges' checks (Dec 4; docs/decisions/2026-12-04-judge-verify-after.md, notes/design-judge-verify-after.md on
 * claude/director-notes). Once the day's checks on the engine server are spent, a public match's audit (or one judge's answer used alone)
 * is no longer failed closed: the job settles on the devices' numbers and its check goes here (lobby.ts verifyAfter), to be replayed by
 * the residents' host (scripts/residents/replay.ts) with the engine server's own program and Stockfish 17.1 at the node count the live
 * check would have used. The host only searches: the verdict is worked out here, with the lobby's own code (judgeGroups, mergeGroups,
 * verdictBoard, distanceFrom), so a replay means exactly what the live audit would have. Numbers JUDGES.soloBlame or more off on any
 * move: the check becomes one of kind `own` (below).
 *
 * `own` (Jan 1; docs/decisions/2027-01-01-own-build-before-a-strike.md): distance from the engine server's deeper search accuses nobody by
 * itself, as an honest device's short search can be that far off. So the host runs the job again as the devices did (their build, their
 * node count: deterministic), and only numbers that differ from it are a strike on each judge's account (recordJudgeStrikes: a watch case,
 * a person looks), and nothing else. The lobby's own findings come here too (lobby.ts distant). Every check keeps the devices' build as it
 * was queued: another by its answer, and nothing is struck.
 *
 * A job waits at most JUDGE_REPLAY.keepHours: a host that's off, down or behind just leaves the queue waiting, and past that a job is
 * deleted unreplayed and strikes no one. Each job is deleted as its verdict is written.
 */

/**
 * What a check keeps beside the job (the `own` column): the devices' build as it was queued (another by its answer: dropped, no strike);
 * an `own` check's finding (`why`); any other's numbers as the devices sent them (`sent`), which `own` compares once it becomes one.
 */
interface Own {
  build: string;
  why?: string;
  sent?: JudgedBoard;
}

const HOUR = 3_600_000;
const keepFrom = (now: number) => now - JUDGE_REPLAY.keepHours * HOUR;

/** Puts a check on the queue (once: a lobby that sends one again changes nothing). Throws if the write fails. */
export async function queueReplay(sql: Sql, r: JudgeReplay, now: number): Promise<void> {
  await sql.run(
    "INSERT INTO judge_replays (id, kind, match, accounts, fen, moves, nodes, job, board, created_at, own) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
    r.id,
    r.kind,
    r.match,
    JSON.stringify(r.accounts),
    r.fen,
    JSON.stringify(r.moves),
    r.nodes,
    JSON.stringify(r.job),
    JSON.stringify(r.board),
    now,
    // (A re-check's board is as sent: nothing has changed it since.)
    JSON.stringify({ build: duelJudgeVersion(), ...(r.kind === "own" ? { why: r.why ?? "" } : { sent: r.kind === "recheck" ? r.board : r.sent }) } satisfies Own),
  );
}

/** One search the host runs: the engine container's request (engine/server.mjs POST /score). */
export interface ReplaySearch {
  moves: string[];
  nodes: number;
}

/** A replay the host is asked for: the position and its searches, in the groups the live check would have sent (serverJudgeAt). */
export interface ReplayAsk {
  id: string;
  fen: string;
  searches: ReplaySearch[];
}

/** A job the host runs again as a device did (its own build and node count): kind `own`. */
export interface OwnAsk {
  id: string;
  job: JudgeJob;
}

/** A request's searches: its moves in the container's groups (at most ENGINE_SERVER.movesMax each, the anchor in every one), each at its share of the nodes. */
export function replaySearches(moves: readonly string[], nodes: number): ReplaySearch[] {
  const groups = judgeGroups(moves);
  const each = groupNodes(nodes, groups.length);
  return groups.map((g) => ({ moves: g, nodes: each }));
}

/**
 * The oldest checks waiting (GET /api/admin/residents/replay), at most `limit` (JUDGE_REPLAY.listMax): none past its keep, none taken in
 * the last JUDGE_REPLAY.retryMinutes (each listed is marked taken, so a second loop or a retry doesn't search it again meanwhile; not when
 * `take` is false, an admin looking).
 */
export async function replayList(sql: Sql, limit: number, now: number, take = true): Promise<{ jobs: ReplayAsk[]; own: OwnAsk[] }> {
  const want = Math.max(1, Math.min(JUDGE_REPLAY.listMax, Math.floor(limit) || 1));
  const rows = await sql.all<{ id: string; kind: string; fen: string; moves: string; nodes: number; job: string }>(
    "SELECT id, kind, fen, moves, nodes, job FROM judge_replays WHERE created_at >= ? AND (taken_at IS NULL OR taken_at < ?) ORDER BY created_at LIMIT ?",
    keepFrom(now),
    now - JUDGE_REPLAY.retryMinutes * 60_000,
    want,
  );
  if (take && rows.length) await sql.run(`UPDATE judge_replays SET taken_at = ? WHERE id IN (${rows.map(() => "?").join(", ")})`, now, ...rows.map((r) => r.id));
  return {
    jobs: rows.filter((r) => r.kind !== "own").map((r) => ({ id: r.id, fen: r.fen, searches: replaySearches(JSON.parse(r.moves) as string[], r.nodes) })),
    own: rows.filter((r) => r.kind === "own").map((r) => ({ id: r.id, job: JSON.parse(r.job) as JudgeJob })),
  };
}

const isScores = (v: unknown, asked: ReadonlySet<string>): v is MoveScore[] =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.length <= asked.size &&
  v.every((m) => !!m && typeof m === "object" && asked.has((m as MoveScore).move) && typeof (m as MoveScore).expected === "number" && (m as MoveScore).expected >= 0 && (m as MoveScore).expected <= 1);

interface ReplayRow {
  id: string;
  kind: string;
  match: string;
  accounts: string;
  fen: string;
  moves: string;
  nodes: number;
  job: string;
  board: string;
  created_at: number;
  own: string | null;
}

/** `again`: too far off, so the host runs the job again on the devices' own build next (kind `own`). */
export type ReplayOutcome =
  | { ok: true; off: number | null; struck: number; again?: true }
  | { ok: false; status: number; message: string };

/**
 * A replay's numbers (POST /api/admin/residents/replay: `{ id, answers }`, one list of scores a search, in the order listed). The groups
 * merged and judged as the live check is (mergeGroups, verdictBoard, distanceFrom); JUDGES.soloBlame or more off: the row becomes an `own`
 * check, whose answer (`{ id, report, engine }`) decides (ownVerdict). A check past its keep, or gone already, strikes no one. Numbers no
 * verdict can be built from: deleted, no strike (an empty answer is our engine's failing, never the judges').
 */
export async function replayVerdict(sql: Sql, body: unknown, now: number): Promise<ReplayOutcome> {
  const b = body as { id?: unknown; answers?: unknown; report?: unknown; engine?: unknown } | null;
  if (!b || typeof b.id !== "string" || (!Array.isArray(b.answers) && !b.report)) return { ok: false, status: 400, message: "id and answers" };
  const row = await sql.first<ReplayRow>(
    "SELECT id, kind, match, accounts, fen, moves, nodes, job, board, created_at, own FROM judge_replays WHERE id = ?",
    b.id,
  );
  if (!row) return { ok: false, status: 409, message: "Not waiting (done, or past its keep)." };
  if (row.created_at < keepFrom(now)) {
    await sql.run("DELETE FROM judge_replays WHERE id = ?", row.id);
    countCall("judges.replayExpired");
    await noteDropped(sql, 1, now).catch(() => undefined);
    return { ok: false, status: 409, message: "Past its keep: deleted unreplayed." };
  }
  if (row.kind === "own") return ownVerdict(sql, row, b.report, b.engine, now);
  const searches = replaySearches(JSON.parse(row.moves) as string[], row.nodes);
  const answers = Array.isArray(b.answers) ? (b.answers as unknown[]) : [];
  if (answers.length !== searches.length || !answers.every((a, i) => isScores(a, new Set(searches[i]!.moves)))) return { ok: false, status: 400, message: "One list of scores a search, of its moves." };
  const job = JSON.parse(row.job) as JudgeJob;
  const board = JSON.parse(row.board) as JudgedBoard;
  const merged = mergeGroups(searches[0]?.moves[0], answers as MoveScore[][]);
  const verdict = merged ? verdictBoard(job, merged, board) : null;
  const done = () => sql.run("DELETE FROM judge_replays WHERE id = ?", row.id);
  if (!verdict) {
    await done();
    countCall("judges.replayEmpty");
    return { ok: true, off: null, struck: 0 };
  }
  const off = distanceFrom(verdict, board);
  console.log(`judges: replay of ${row.id} (${row.kind}): ${off.toFixed(1)} points off the engine server's`);
  if (off < JUDGES.soloBlame) {
    await done();
    countCall("judges.replayAlike");
    return { ok: true, off, struck: 0 };
  }
  countCall("judges.replayFailed");
  const why =
    row.kind === "lone"
      ? `its answer alone on ${job.id}, replayed after the day's checks were spent: ${off.toFixed(1)} points off the engine server's`
      : row.kind === "recheck"
        ? `its re-check of close calls on ${job.id.replace(CHECK_ID, "")}, agreed with another device and replayed after: ${off.toFixed(1)} points off the engine server's`
        : `failed audit on ${job.id}, replayed after the day's checks were spent: the agreed numbers ${off.toFixed(1)} points off the engine server's`;
  // (Our own run is compared with the numbers as the devices sent them, `sent`, on the build they were queued with. None kept, or a deploy
  // of another build since: nothing to compare with, no strike.)
  const { sent, build } = JSON.parse(row.own ?? "{}") as Partial<Own>;
  if (!sent || build !== duelJudgeVersion()) {
    await done();
    countCall("judges.ownStale");
    return { ok: true, off, struck: 0 };
  }
  // (The quick part is what the board came from; a re-check's job, its `again`, is run whole.)
  await sql.run(
    "UPDATE judge_replays SET kind = 'own', own = ?, job = ?, board = ?, moves = '[]', created_at = ?, taken_at = NULL WHERE id = ?",
    JSON.stringify({ build, why } satisfies Own),
    JSON.stringify(row.kind === "recheck" ? job : quickPart(job)),
    JSON.stringify(sent),
    now,
    row.id,
  );
  return { ok: true, off, struck: 0, again: true };
}

/** A device's numbers from a report of its job: its board, or a re-check's moves (`again`) alone. */
function boardFrom(job: JudgeJob, report: JudgeReport): JudgedBoard | null {
  if (!job.again) return judgedBoard(job, report);
  const scores = Array.isArray(report?.deep) ? againScores(job.fen, job.again, report.deep) : null;
  return scores?.length ? scoresBoard(scores) : null;
}

/**
 * The host's own run of a job whose numbers were found too far off (kind `own`): theirs are the devices' too if they're honest, so within
 * JUDGES.blameMargin on every move, no strike. Further on any, or a move the same job never scores: a strike on each account, once. A
 * build that isn't the devices' any more (a deploy since) proves nothing: dropped, no strike.
 */
async function ownVerdict(sql: Sql, row: ReplayRow, report: unknown, engine: unknown, now: number): Promise<ReplayOutcome> {
  const { why, build } = JSON.parse(row.own ?? "{}") as Partial<Own>;
  const done = () => sql.run("DELETE FROM judge_replays WHERE id = ?", row.id);
  if (build !== duelJudgeVersion()) {
    await done();
    countCall("judges.ownStale");
    return { ok: true, off: null, struck: 0 };
  }
  if (engine !== build) return { ok: false, status: 409, message: `The devices' build is ${build}.` };
  const ours = boardFrom(JSON.parse(row.job) as JudgeJob, report as JudgeReport);
  if (!ours) return { ok: false, status: 400, message: "A report of the job." };
  const board = JSON.parse(row.board) as JudgedBoard;
  const off = Object.keys(board.expectedAfter).some((m) => ours.expectedAfter[m] === undefined) ? 100 : distanceFrom(ours, board);
  console.log(`judges: ${row.id} run again on the devices' own build: ${off.toFixed(1)} points apart${off < JUDGES.blameMargin ? ", no strike" : ""}`);
  if (off < JUDGES.blameMargin) {
    await done();
    countCall("judges.ownAlike");
    return { ok: true, off, struck: 0 };
  }
  countCall("judges.ownDiffered");
  const reason = `${why}; our own run of the job on the devices' build differs too (${off.toFixed(1)} points)`;
  // (The strikes first, the row after: a write that fails leaves the check to be listed and replayed again, and a strike already written
  // isn't written twice, as recordJudgeStrikes keeps one note per reason.)
  let struck = 0;
  for (const account of JSON.parse(row.accounts) as string[]) {
    // (An account deleted since the match is gone, its fair-play record with it: nothing to strike.)
    if (!(await sql.first<{ x: number }>("SELECT 1 AS x FROM users WHERE id = ?", account))) continue;
    await recordJudgeStrikes(sql, account, row.match, [reason], now);
    struck++;
  }
  await done();
  return { ok: true, off, struck };
}

/** The Worker's 15-minute schedule: checks past their keep deleted unreplayed (no strike). How many. */
export async function purgeReplays(sql: Sql, now: number): Promise<number> {
  const n = (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM judge_replays WHERE created_at < ?", keepFrom(now)))?.n ?? 0;
  if (n) {
    await sql.run("DELETE FROM judge_replays WHERE created_at < ?", keepFrom(now));
    countCall("judges.replayExpired", n);
    await noteDropped(sql, n, now);
  }
  return n;
}

/**
 * Checks dropped unreplayed, for the alerts (alerts.ts, Dec 5: the review of #1249, V1): one small row in D1's `meta`, each drop's time
 * and count over the last two days (the counters on the ops page reset with the instance). Written only when checks expire.
 */
const DROPPED = "judge_replays_dropped";
type Drops = { at: number; n: number }[];

async function noteDropped(sql: Sql, n: number, now: number): Promise<void> {
  const drops = [...(await replayDrops(sql, now - 2 * 24 * HOUR)), { at: now, n }];
  await sql.run("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", DROPPED, JSON.stringify(drops));
}

/** The drops since `since` (oldest first). */
export async function replayDrops(sql: Sql, since: number): Promise<Drops> {
  const row = await sql.first<{ value: string }>("SELECT value FROM meta WHERE key = ?", DROPPED);
  try {
    const drops = row ? (JSON.parse(row.value) as Drops) : [];
    return Array.isArray(drops) ? drops.filter((d) => typeof d?.at === "number" && typeof d.n === "number" && d.at >= since) : [];
  } catch {
    return [];
  }
}

/** The queue for the residents' report and the ops page: how many wait, and the oldest's age (ms). */
export async function replayQueue(sql: Sql, now: number): Promise<{ waiting: number; oldestMs: number | null }> {
  const r = await sql.first<{ n: number; oldest: number | null }>("SELECT COUNT(*) AS n, MIN(created_at) AS oldest FROM judge_replays WHERE created_at >= ?", keepFrom(now));
  return { waiting: r?.n ?? 0, oldestMs: r?.oldest != null ? now - r.oldest : null };
}
