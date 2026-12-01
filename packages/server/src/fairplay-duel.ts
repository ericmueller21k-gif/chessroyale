/**
 * Ranked 1 v 1's fair play (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"; docs/areas/fairplay.md, "1 v 1";
 * docs/decisions/2026-12-01-duel-detection.md). Every ranked game is checked, and a player whose recent games read as an engine's is
 * flagged for a person: a review (their rank held), never a ban.
 *
 * Where the work runs (CLAUDE.md's computing priorities):
 *   - **Both players' devices**, once the game ends: each scores every position of the game after the book with the judge's search (the
 *     crowd's own job: chess duel/judge.ts) and posts its raw numbers (`acceptJudging`). A player's moves are taken from the other
 *     player's device, never their own; their own device's numbers check it (the browser engine is deterministic, so two honest answers
 *     are identical). A ply the two disagree on, or the other's device never scored, is left out of the signals and asks for the engine
 *     server.
 *   - **The engine server** (fair play's instance, fairplay-1), when the devices are missing or disagree, or the game is suspicious (the
 *     player at watch or more, reported, an upset, new or fast rising): every legal move in groups of at most 8, within the deep re-check's
 *     day budget (FAIRPLAY.deep.dailySearches) and at most FAIRPLAY.duel.server.daily of it a day, in core's order (duelServerOrder):
 *     reported games and players in review, upsets, new or fast-rising accounts, the rest. What the budget doesn't reach keeps the devices'
 *     numbers; a game waiting when it's purged (RANKED_1V1.gamesKeepDays) is never server-checked.
 * Each side's check is kept on the game's row (`checked`, compact: packDuelMove), the devices' raw numbers only until it settles
 * (`judged`). The player's level (core duelLevel) is worked out again after each check, kept for the review page (`fairplay_duel`), and
 * acted on as far as FAIRPLAY.enforcement lets detection: a watch, or a review.
 */
import { FAIRPLAY, duelLevel, duelServerOrder, duelServerTier, ratingForLoss, type DuelGameInput, type DuelMove, type DuelSource, type DuelVerdict } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves, stockfishRefuses } from "@chessroyale/chess";
import { duelJudgePlies, duelMoveFromReport, duelMoveFromScores, duelPositions, packDuelMove, unpackDuelMove, type DuelPacked } from "@chessroyale/chess/duel";
import type { JudgeReport } from "@chessroyale/chess";
import type { Sql, User } from "./accounts.ts";
import { caseOf, isResident, raiseCase } from "./fairplay.ts";
import { ENGINE_MOVES_MAX, dayBudget, giveBudget, moveGroups, searchPosition, takeBudget, type Budget, type DeepSearch } from "./fairplay-deep.ts";

export { ENGINE_MOVES_MAX, moveGroups };

type Color = "w" | "b";
const other = (c: Color): Color => (c === "w" ? "b" : "w");
const DAY = 86_400_000;

/** One checked move as the case page shows it. */
export interface DuelCheckedMove {
  ply: number;
  move: string;
  best: string;
  rank: number;
  loss: number;
  thinkMs: number;
}

/** The devices' plies for a side: agreed by both devices, the other player's device alone, disputed, never scored by the other's. */
export interface DuelCounts {
  agreed: number;
  alone: number;
  disputed: number;
  missing: number;
}

/**
 * A side's check as stored (`checked`, by side): who checked (`src`; missing: the engine server, a check from before Dec 1), whether it's
 * done, when, the moves (`m`, packed; before Dec 1 `moves`), the devices' counts, and why the engine server is wanted (`want`).
 */
interface Stored {
  src?: DuelSource;
  done: boolean;
  at: number;
  m?: DuelPacked[];
  moves?: DuelCheckedMove[];
  n?: DuelCounts;
  want?: string | null;
}
type Checks = Partial<Record<Color, Stored>>;

/** A game's check for one side, read: its moves in full. */
export interface DuelCheck {
  src: DuelSource;
  moves: DuelMove[];
  done: boolean;
  at: number;
  n: DuelCounts | null;
  want: string | null;
}

const parseJson = <T>(s: string | null): T | null => {
  try {
    const v = s ? (JSON.parse(s) as T) : null;
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
};

function readCheck(s: Stored | undefined, moves: readonly string[], times: readonly number[]): DuelCheck | null {
  if (!s) return null;
  const list = s.m
    ? s.m.map((p) => unpackDuelMove(p, moves, times)).filter((m): m is DuelMove => !!m)
    : (s.moves ?? []).map((m) => ({ ply: m.ply, move: m.move, best: m.best, loss: m.loss, rank: m.rank, bestExp: 0.5, gap: null, near: 1, legal: 2, thinkMs: m.thinkMs }));
  return { src: s.src ?? "server", moves: list, done: !!s.done, at: s.at, n: s.n ?? null, want: s.want ?? null };
}

/** What the reviewer reads first: moves checked, how many were near the engine's best, the average loss and the strength it shows. */
export function duelCheckSummary(c: DuelCheck | null): { checked: number; best: number; avgLoss: number | null; strength: number | null } {
  if (!c?.moves.length) return { checked: 0, best: 0, avgLoss: null, strength: null };
  const avg = c.moves.reduce((s, m) => s + m.loss, 0) / c.moves.length;
  return { checked: c.moves.length, best: c.moves.filter((m) => m.rank === 1 || m.loss <= FAIRPLAY.deep.nearBestLoss).length, avgLoss: Math.round(avg * 10) / 10, strength: ratingForLoss(avg) };
}

/** Each side's rating, deviation and games before the game (recordDuel's `pre`). */
type Pre = Partial<Record<Color, { r: number; rd: number; g: number }>>;

interface GameRow {
  id: string;
  white_id: string;
  black_id: string;
  result: string;
  moves: string;
  times: string;
  ended_at: number;
  checked: string | null;
  pre: string | null;
}
const GAME_COLS = "id, white_id, black_id, result, moves, times, ended_at, checked, pre";
const splitMoves = (r: Pick<GameRow, "moves">) => (r.moves ? r.moves.split(" ") : []);
const splitTimes = (r: Pick<GameRow, "times">) => (r.times ? r.times.split(",").map(Number) : []);
const scoreOf = (result: string, c: Color): number | null => (result === "1/2-1/2" ? 0.5 : result === "1-0" ? (c === "w" ? 1 : 0) : result === "0-1" ? (c === "b" ? 1 : 0) : null);

// ---------------- The devices ----------------

/** What the devices are asked to score once a ranked game ends (its outcome's `judge`): the game and the plies. */
export function judgeRequest(gameId: string, moves: readonly string[]): { game: string; plies: number[] } | null {
  const plies = duelJudgePlies(moves);
  return plies.length ? { game: gameId, plies } : null;
}

/** The most a device posts at once (POST /api/1v1/judge): its body's size and plies. */
export const JUDGE_BODY_MAX = 600_000;

/**
 * A device's numbers for some of a finished game's plies (POST /api/1v1/judge, `{ game, reports: { [ply]: JudgeReport } }`): only a
 * player in the game, only while it hasn't settled; each report worked out by the judge's own code (a report that doesn't hold together
 * is dropped), kept under the poster's side. Once both devices have every ply, the game settles at once (else the schedule settles it
 * `duel.settleMinutes` after it ended). Returns what it kept, or why not.
 */
export async function acceptJudging(sql: Sql, user: Pick<User, "id">, body: unknown, now: number): Promise<{ ok: true; kept: number; dropped: number; settled: boolean } | { ok: false; status: number; message: string }> {
  const b = body as { game?: unknown; reports?: unknown } | null;
  if (!b || typeof b.game !== "string" || !b.reports || typeof b.reports !== "object") return { ok: false, status: 400, message: "Bad request" };
  const row = await sql.first<GameRow & { fair_at: number | null; judged: string | null }>(`SELECT ${GAME_COLS}, fair_at, judged FROM ranked_1v1_games WHERE id = ?`, b.game);
  const side: Color | null = row?.white_id === user.id ? "w" : row?.black_id === user.id ? "b" : null;
  if (!row || !side) return { ok: false, status: 404, message: "Not found" };
  // (Settled already, or from before the checks: nothing more is taken.)
  if (row.fair_at !== null || row.pre === null) return { ok: true, kept: 0, dropped: 0, settled: true };
  const moves = splitMoves(row);
  const wanted = new Set(duelJudgePlies(moves));
  const fens = duelPositions(moves);
  const patch: Record<string, DuelPacked> = {};
  let dropped = 0;
  for (const [key, report] of Object.entries(b.reports as Record<string, unknown>).slice(0, FAIRPLAY.duel.maxPlies)) {
    const ply = Number(key);
    if (!Number.isInteger(ply) || !wanted.has(ply)) {
      dropped++;
      continue;
    }
    let m: ReturnType<typeof duelMoveFromReport> = null;
    try {
      m = duelMoveFromReport(fens[ply]!, moves[ply]!, ply, moves[ply - 1] ?? null, report as JudgeReport);
    } catch {
      m = null;
    }
    if (!m) {
      dropped++;
      continue;
    }
    patch[String(ply)] = packDuelMove(m);
  }
  const kept = Object.keys(patch).length;
  if (kept) await sql.run("UPDATE ranked_1v1_games SET judged = json_patch(COALESCE(judged, '{}'), ?) WHERE id = ? AND fair_at IS NULL", JSON.stringify({ [side]: patch }), row.id);
  // Both devices have every ply: settled now.
  const now2 = await sql.first<{ judged: string | null; fair_at: number | null }>("SELECT judged, fair_at FROM ranked_1v1_games WHERE id = ?", row.id);
  const judged = parseJson<Partial<Record<Color, Record<string, DuelPacked>>>>(now2?.judged ?? null) ?? {};
  const all = [...wanted].every((p) => judged.w?.[String(p)] && judged.b?.[String(p)]);
  const settled = now2?.fair_at === null && all ? await settleGame(sql, row.id, now) : false;
  return { ok: true, kept, dropped, settled };
}

/**
 * A game's check from its devices' numbers, for each side: the other player's device's number for each of their plies, agreed or alone;
 * a ply both scored differently (disputed) or the other's never did (missing) is left out and asks for the engine server. Then each
 * player's level again, and whether the engine server is wanted for their side (core's tiers decide when). False if it had settled.
 */
export async function settleGame(sql: Sql, id: string, now: number): Promise<boolean> {
  const row = await sql.first<GameRow & { fair_at: number | null; judged: string | null }>(`SELECT ${GAME_COLS}, fair_at, judged FROM ranked_1v1_games WHERE id = ?`, id);
  if (!row || row.fair_at !== null) return false;
  const moves = splitMoves(row);
  const judged = parseJson<Partial<Record<Color, Record<string, DuelPacked>>>>(row.judged) ?? {};
  const checks = parseJson<Checks>(row.checked) ?? {};
  const plies = duelJudgePlies(moves);
  for (const c of ["w", "b"] as const) {
    // (A side the engine server checked already keeps its check.)
    if (checks[c]?.src === "server" || checks[c]?.src === undefined && checks[c]) continue;
    const mine = plies.filter((p) => p % 2 === (c === "w" ? 0 : 1));
    const n: DuelCounts = { agreed: 0, alone: 0, disputed: 0, missing: 0 };
    const m: DuelPacked[] = [];
    for (const p of mine) {
      const theirs = judged[other(c)]?.[String(p)];
      const own = judged[c]?.[String(p)];
      if (!theirs) n.missing++;
      else if (own && JSON.stringify(own) !== JSON.stringify(theirs)) n.disputed++;
      else {
        n[own ? "agreed" : "alone"]++;
        m.push(theirs);
      }
    }
    checks[c] = { src: "devices", done: true, at: now, m, n, want: n.disputed ? "the devices disagreed" : n.missing ? "a device's numbers missing" : null };
  }
  const stamped = await sql.first<{ id: string }>("UPDATE ranked_1v1_games SET checked = ?, judged = NULL, fair_at = ? WHERE id = ? AND fair_at IS NULL RETURNING id", JSON.stringify(checks), now, id);
  if (!stamped) return false;
  // Each player's level again; then whether the engine server is wanted for their side.
  for (const c of ["w", "b"] as const) {
    const uid = c === "w" ? row.white_id : row.black_id;
    const verdict = (await duelRelevel(sql, uid, now))?.verdict ?? null;
    const why = checks[c]?.want ?? (await suspicious(sql, row, c, verdict, now));
    if (why) await want(sql, id, c, why);
  }
  return true;
}

/** Why a side of a settled game is suspicious enough for the engine server, or null (its tier then says when). */
async function suspicious(sql: Sql, row: GameRow, c: Color, verdict: DuelVerdict | null, now: number): Promise<string | null> {
  const cand = await candidateOf(sql, row, c, now);
  if (!cand) return null;
  if (cand.reported) return "reported, or the player is in review";
  if (verdict && verdict.level !== "none") return `the player's 1 v 1 level: ${verdict.level}`;
  const tier = duelServerTier(cand);
  return tier === 1 ? "an upset" : tier === 2 ? "a new or fast-rising account" : null;
}

/** Marks a side as waiting for the engine server, and why. */
async function want(sql: Sql, id: string, c: Color, why: string): Promise<void> {
  await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}.want', ?), server_wait = 1 WHERE id = ?`, why, id);
}

// ---------------- The engine server ----------------

/** 1 v 1's share of the day's budget: FAIRPLAY.duel.server.daily of FAIRPLAY.deep.dailySearches, both counted. */
export const duelBudget = (sql: Sql, now: number): Budget => ({
  async take(n) {
    if (!(await takeBudget(sql, now, n, ":1v1", FAIRPLAY.duel.server.daily))) return false;
    if (await takeBudget(sql, now, n)) return true;
    await giveBudget(sql, now, n, ":1v1");
    return false;
  },
  async give(n) {
    await giveBudget(sql, now, n, ":1v1");
    await giveBudget(sql, now, n);
  },
});

/**
 * One side of a game on the engine server: each of the player's moves after the book against every legal move (groups of at most 8, the
 * played move's first), the searches within `maxSearches` and `budget`. A position whose groups can't all be searched waits for the next
 * try, whole; a side half checked carries on from where it stopped. Kept as the side's check (`src` "server", the devices' counts kept).
 */
async function serverCheckSide(sql: Sql, search: DeepSearch, row: GameRow, c: Color, now: number, maxSearches: number, budget: Budget): Promise<{ searches: number; done: boolean }> {
  const all = parseJson<Checks>(row.checked) ?? {};
  const had = all[c];
  if (had && (had.src ?? "server") === "server" && had.done) return { searches: 0, done: true };
  const moves = splitMoves(row);
  const prior = had?.src === "server" ? (had.m ?? []) : [];
  const done = new Set(prior.map((p) => p[0]));
  const out = [...prior];
  const mine = c === "w" ? 0 : 1;
  let searches = 0;
  let complete = true;
  let fen = START_FEN;
  for (let ply = 0; ply < moves.length; ply++) {
    const move = moves[ply]!;
    if (ply % 2 === mine && ply >= FAIRPLAY.signals.bookPlies && !done.has(ply)) {
      const legal = legalOf(fen);
      // (A forced move tells nothing; a position Stockfish refuses is never sent: engine.ts.)
      if (legal.length > 1 && !stockfishRefuses(fen)) {
        const groups = moveGroups(legal, move);
        if (searches + groups.length > maxSearches) {
          complete = false;
          break;
        }
        const { scores, made } = await searchPosition(sql, search, fen, groups, now, budget);
        searches += made;
        if (!scores) {
          complete = false;
          break;
        }
        const m = duelMoveFromScores(fen, move, ply, moves[ply - 1] ?? null, scores);
        if (m) out.push(packDuelMove(m));
      }
    }
    fen = applyMove(fen, move);
  }
  const check: Stored = { src: "server", done: complete, at: now, m: out.sort((a, b) => a[0] - b[0]), n: had?.n, want: complete ? null : (had?.want ?? "asked") };
  await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(COALESCE(checked, '{}'), '$.${c}', json(?)) WHERE id = ?`, JSON.stringify(check), row.id);
  if (complete) await sql.run(`UPDATE ranked_1v1_games SET server_wait = CASE WHEN json_extract(checked, '$.${other(c)}.want') IS NULL THEN 0 ELSE 1 END WHERE id = ?`, row.id);
  return { searches, done: complete };
}

function legalOf(fen: string): string[] {
  try {
    return legalMoves(fen);
  } catch {
    return [];
  }
}

/** What the candidates of one pass read about their players, in a few bulk reads (D1's queries per run are few: about 1,000 for every job). */
interface Lookup {
  resident: Map<string, boolean>;
  status: Map<string, string>;
  rating: Map<string, number>;
  reported: Set<string>;
  rise: Map<string, number | null>;
}

async function lookup(sql: Sql, rows: readonly GameRow[]): Promise<Lookup> {
  const ids = [...new Set(rows.flatMap((r) => [r.white_id, r.black_id]))];
  const codes = [...new Set(rows.map((r) => r.id.slice(0, 5)))];
  const marks = (n: number) => Array.from({ length: n }, () => "?").join(", ");
  const none = !ids.length;
  const users = none ? [] : await sql.all<{ id: string; resident: number | null }>(`SELECT id, resident FROM users WHERE id IN (${marks(ids.length)})`, ...ids);
  const cases = none ? [] : await sql.all<{ user_id: string; status: string }>(`SELECT user_id, status FROM fairplay_cases WHERE user_id IN (${marks(ids.length)})`, ...ids);
  const ratings = none ? [] : await sql.all<{ user_id: string; rating: number }>(`SELECT user_id, rating FROM ranked_1v1 WHERE user_id IN (${marks(ids.length)})`, ...ids);
  const reports = codes.length ? await sql.all<{ target: string; match: string }>(`SELECT DISTINCT target, match FROM reports WHERE match IN (${marks(codes.length)})`, ...codes) : [];
  return {
    resident: new Map(users.map((u) => [u.id, u.resident === 1])),
    status: new Map(cases.map((c) => [c.user_id, c.status])),
    rating: new Map(ratings.map((r) => [r.user_id, r.rating])),
    reported: new Set(reports.map((r) => `${r.target}:${r.match}`)),
    rise: new Map(),
  };
}

/** A side waiting for the engine server as core's order reads it (null: a resident's or a deleted player's). */
async function candidateOf(sql: Sql, row: GameRow, c: Color, now: number, look?: Lookup): Promise<(Parameters<typeof duelServerTier>[0] & { userId: string }) | null> {
  const userId = c === "w" ? row.white_id : row.black_id;
  const l = look ?? (await lookup(sql, [row]));
  if (!l.resident.has(userId) || l.resident.get(userId)) return null;
  const pre = parseJson<Pre>(row.pre) ?? {};
  const reported = l.reported.has(`${userId}:${row.id.slice(0, 5)}`) || l.status.get(userId) === "review";
  const games = pre[c]?.g ?? null;
  const won = scoreOf(row.result, c) === 1;
  const rating = pre[c]?.r ?? null;
  const opp = pre[other(c)]?.r ?? null;
  const cand = { userId, reported, won, rating, opp, games, rise: null as number | null, endedAt: row.ended_at };
  // (The rise only when it could change the tier: one read a player, once a pass.)
  if (duelServerTier(cand) === 3) {
    if (!l.rise.has(userId)) l.rise.set(userId, await riseOf(sql, userId, now, l.rating.get(userId)));
    cand.rise = l.rise.get(userId) ?? null;
  }
  return cand;
}

/** A player's hidden rating gained over their last `duel.server.riseGames` games (their rating now less before the oldest of them). */
async function riseOf(sql: Sql, userId: string, now: number, rating: number | undefined): Promise<number | null> {
  if (rating === undefined) return null;
  const back = await sql.first<{ white_id: string; pre: string | null }>(
    "SELECT white_id, pre FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at <= ?2 ORDER BY ended_at DESC LIMIT 1 OFFSET ?3",
    userId,
    now,
    FAIRPLAY.duel.server.riseGames - 1,
  );
  const then = parseJson<Pre>(back?.pre ?? null)?.[back?.white_id === userId ? "w" : "b"]?.r;
  return then === undefined ? null : Math.round(rating - then);
}

/**
 * One scheduled run of the engine server's 1 v 1 checks: the sides waiting (the newest `limit` games), in core's order (duelServerOrder),
 * each checked until this run's `perRun` searches or the day's 1 v 1 budget run out; the player's level after each side done. Returns the
 * searches made and the sides done.
 */
export async function duelServerRun(sql: Sql, search: DeepSearch, now: number, opts: { perRun?: number; limit?: number } = {}): Promise<{ searches: number; sides: number }> {
  const perRun = opts.perRun ?? FAIRPLAY.duel.server.perRun;
  const limit = opts.limit ?? FAIRPLAY.duel.server.candidates;
  // (The waiting games that are reported or of a player in review, whatever their age, then the newest: each pass reads a few.)
  const first = await sql.all<GameRow>(
    `SELECT ${GAME_COLS.split(", ").map((c) => `g.${c}`).join(", ")} FROM ranked_1v1_games g WHERE g.server_wait = 1 AND (
       EXISTS (SELECT 1 FROM reports r WHERE r.match = substr(g.id, 1, 5) AND r.target IN (g.white_id, g.black_id))
       OR EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id IN (g.white_id, g.black_id) AND c.status = 'review'))
     ORDER BY g.ended_at DESC LIMIT ?`,
    limit,
  );
  const newest = await sql.all<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE server_wait = 1 ORDER BY ended_at DESC LIMIT ?`, limit);
  const rows = [...first, ...newest.filter((r) => !first.some((f) => f.id === r.id))];
  const look = await lookup(sql, rows);
  const cands: (NonNullable<Awaited<ReturnType<typeof candidateOf>>> & { row: GameRow; c: Color })[] = [];
  for (const row of rows) {
    const checks = parseJson<Checks>(row.checked) ?? {};
    for (const c of ["w", "b"] as const) {
      if (!checks[c]?.want) continue;
      const cand = await candidateOf(sql, row, c, now, look);
      if (cand) cands.push({ ...cand, row, c });
      // (A side nobody acts on: its wait ends.)
      else await sql.run(`UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.${c}.want') WHERE id = ?`, row.id);
    }
  }
  const budget = duelBudget(sql, now);
  let searches = 0;
  let sides = 0;
  for (const cand of duelServerOrder(cands)) {
    if (searches >= perRun) break;
    const fresh = await sql.first<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE id = ?`, cand.row.id);
    if (!fresh) continue;
    const r = await serverCheckSide(sql, search, fresh, cand.c, now, perRun - searches, budget);
    searches += r.searches;
    if (r.done) {
      sides++;
      await duelRelevel(sql, cand.userId, now);
    } else break;
  }
  // (Rows whose sides no longer want anything leave the queue.)
  await sql.run("UPDATE ranked_1v1_games SET server_wait = 0 WHERE server_wait = 1 AND json_extract(checked, '$.w.want') IS NULL AND json_extract(checked, '$.b.want') IS NULL");
  return { searches, sides };
}

/**
 * The schedule's 1 v 1 pass: games whose devices had `duel.settleMinutes` settle with what came (the oldest `duel.settlePerRun` a run:
 * most settle as their devices' last numbers come in), then, with an engine server, its checks in order. Games from before the checks
 * (no `pre`) are left as they were. A few hundred queries a run at most, beside the schedule's other jobs.
 */
export async function duelRun(sql: Sql, search: DeepSearch | null, now: number, opts: { limit?: number } = {}): Promise<{ settled: number; searches: number; sides: number }> {
  const due = await sql.all<{ id: string }>(
    "SELECT id FROM ranked_1v1_games WHERE fair_at IS NULL AND pre IS NOT NULL AND ended_at < ? ORDER BY ended_at LIMIT ?",
    now - FAIRPLAY.duel.settleMinutes * 60_000,
    opts.limit ?? FAIRPLAY.duel.settlePerRun,
  );
  let settled = 0;
  for (const { id } of due) if (await settleGame(sql, id, now)) settled++;
  const r = search ? await duelServerRun(sql, search, now) : { searches: 0, sides: 0 };
  return { settled, ...r };
}

/**
 * The case page's press (admin.ts, "Check the counted moves with the engine server"): the player's kept games, reported ones first, then
 * the newest, each side of theirs not yet checked by the server, until `maxSearches` searches or the day's budget (the day's, not 1 v 1's
 * share: a person is waiting). Their level after. Returns the searches made and the games finished.
 */
export async function checkDuelGames(sql: Sql, search: DeepSearch, userId: string, now: number, maxSearches: number): Promise<{ searches: number; games: number }> {
  const reported = new Set((await sql.all<{ match: string }>("SELECT DISTINCT match FROM reports WHERE target = ? AND match IS NOT NULL", userId)).map((r) => r.match));
  const rows = await sql.all<GameRow>(`SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE white_id = ?1 OR black_id = ?1 ORDER BY ended_at DESC LIMIT 20`, userId);
  const queue = [...rows.filter((r) => reported.has(r.id.slice(0, 5))), ...rows.filter((r) => !reported.has(r.id.slice(0, 5)))];
  let searches = 0;
  let games = 0;
  for (const row of queue) {
    const c: Color = row.white_id === userId ? "w" : "b";
    const had = (parseJson<Checks>(row.checked) ?? {})[c];
    if (had && (had.src ?? "server") === "server" && had.done) continue;
    if (searches >= maxSearches) break;
    const r = await serverCheckSide(sql, search, row, c, now, maxSearches - searches, dayBudget(sql, now));
    searches += r.searches;
    if (r.done) games++;
    else break;
  }
  if (games) await duelRelevel(sql, userId, now);
  return { searches, games };
}

// ---------------- The level ----------------

/** A player's checked games as core's duelLevel reads them: the newest first, ended after `since` (the case's last decision weighed the rest). */
export async function duelInputs(sql: Sql, userId: string, now: number, since = 0): Promise<DuelGameInput[]> {
  const d = FAIRPLAY.duel;
  const rows = await sql.all<GameRow>(
    `SELECT ${GAME_COLS} FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 AND ended_at <= ?3 AND checked IS NOT NULL ORDER BY ended_at DESC LIMIT ?4`,
    userId,
    Math.max(since, now - d.windowDays * DAY),
    now,
    d.windowGames * 2,
  );
  const out: DuelGameInput[] = [];
  for (const row of rows) {
    const c: Color = row.white_id === userId ? "w" : "b";
    const check = readCheck((parseJson<Checks>(row.checked) ?? {})[c], splitMoves(row), splitTimes(row));
    if (!check?.done || !check.moves.length) continue;
    const pre = parseJson<Pre>(row.pre) ?? {};
    out.push({ at: row.ended_at, moves: check.moves, source: check.src, score: scoreOf(row.result, c), rating: pre[c]?.r ?? null, opp: pre[other(c)]?.r ?? null });
    if (out.length >= d.windowGames) break;
  }
  return out;
}

/** A player's 1 v 1 level now from their checked games since their case's last decision (null for a resident or an unknown account). */
export async function duelVerdict(sql: Sql, userId: string, now: number): Promise<DuelVerdict | null> {
  if (!(await sql.first("SELECT 1 AS n FROM users WHERE id = ?", userId)) || (await isResident(sql, userId))) return null;
  const c = await caseOf(sql, userId);
  const rating = (await sql.first<{ rating: number }>("SELECT rating FROM ranked_1v1 WHERE user_id = ?", userId))?.rating ?? null;
  return duelLevel(await duelInputs(sql, userId, now, c?.decided_at ?? 0), rating, now);
}

const rankOf = (s: string | null | undefined) => (s === "banned" ? 4 : s === "pool" ? 3 : s === "review" ? 2 : s === "watch" ? 1 : 0);

/**
 * A player's 1 v 1 level worked out again (after a check of theirs), kept for the review page while it's watch or review, and acted on
 * as far as FAIRPLAY.enforcement lets detection: a watch, or a review (their online results and rank held: fairplay.ts setCase,
 * eligibleForRanked); "watch" enforcement holds a review to a watch, saying so. Only ever raises a case, and adds no line when it's
 * already there; never a ban, never the engine pool. Null for a resident or an unknown account.
 */
export async function duelRelevel(sql: Sql, userId: string, now: number): Promise<{ verdict: DuelVerdict; acted: "none" | "watch" | "review" } | null> {
  const verdict = await duelVerdict(sql, userId, now);
  if (!verdict) return null;
  if (verdict.level === "none") {
    await sql.run("DELETE FROM fairplay_duel WHERE user_id = ?", userId);
    return { verdict, acted: "none" };
  }
  await sql.run(
    `INSERT INTO fairplay_duel (user_id, level, score, verdict, at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET level = excluded.level, score = excluded.score, verdict = excluded.verdict, at = excluded.at`,
    userId,
    verdict.level,
    verdict.score,
    JSON.stringify({ reasons: verdict.reasons, signals: verdict.signals, parts: verdict.parts }),
    now,
  );
  const watchOnly = (FAIRPLAY.enforcement as string) === "watch";
  const aim = verdict.level === "review" && !watchOnly ? "review" : "watch";
  const c = await caseOf(sql, userId);
  if (rankOf(c?.status) >= rankOf(aim)) return { verdict, acted: "none" };
  const why = verdict.reasons.join("; ");
  await raiseCase(sql, userId, aim, "detection", verdict.level === "review" && watchOnly ? `1 v 1 level review, not acted on (watch only): ${why}` : why, now);
  return { verdict, acted: aim };
}

/** The review page's 1 v 1 tab: players at watch or review, the highest score first, with their numbers (none a person has decided on since: their next check says). */
export async function duelFlagList(sql: Sql, limit = 200): Promise<{ userId: string; name: string | null; level: string; score: number; at: number; status: string | null; reasons: string[]; signals: DuelVerdict["signals"] | null; parts: DuelVerdict["parts"] | null }[]> {
  const rows = await sql.all<{ user_id: string; level: string; score: number; verdict: string; at: number; name: string | null; status: string | null }>(
    `SELECT d.user_id, d.level, d.score, d.verdict, d.at, u.name, c.status FROM fairplay_duel d LEFT JOIN users u ON u.id = d.user_id
     LEFT JOIN fairplay_cases c ON c.user_id = d.user_id WHERE c.decided_at IS NULL OR c.decided_at <= d.at ORDER BY d.score DESC LIMIT ?`,
    limit,
  );
  return rows.map((r) => {
    const v = parseJson<{ reasons: string[]; signals: DuelVerdict["signals"]; parts: DuelVerdict["parts"] }>(r.verdict);
    return { userId: r.user_id, name: r.name, level: r.level, score: r.score, at: r.at, status: r.status, reasons: v?.reasons ?? [], signals: v?.signals ?? null, parts: v?.parts ?? null };
  });
}

// ---------------- The case page ----------------

/** One kept 1 v 1 game as the case page shows it. */
export type DuelEvidence = {
    id: string;
    color: Color;
    opponent: { id: string; name: string };
    control: string;
    result: string;
    reason: string;
    endedAt: number;
    moves: number;
    reported: boolean;
    check: (Omit<DuelCheck, "moves"> & { moves: DuelCheckedMove[] }) | null;
    summary: ReturnType<typeof duelCheckSummary>;
    rating: number | null;
    opp: number | null;
};

/**
 * A player's kept 1 v 1 games for the case page (the newest 30: each with its opponent, whether it was reported, and its check), and the
 * same games as core's duelLevel reads them (`inputs`, newest first; the case page's level comes from these, with no read of its own).
 */
export async function duelEvidence(sql: Sql, userId: string): Promise<{ games: DuelEvidence[]; inputs: DuelGameInput[] }> {
  const reported = new Set((await sql.all<{ match: string }>("SELECT DISTINCT match FROM reports WHERE target = ? AND match IS NOT NULL", userId)).map((r) => r.match));
  const rows = await sql.all<GameRow & { black_id: string; control: string; reason: string; name: string | null }>(
    `SELECT g.id, g.white_id, g.black_id, g.control, g.result, g.reason, g.moves, g.times, g.ended_at, g.checked, g.pre, u.name FROM ranked_1v1_games g
     LEFT JOIN users u ON u.id = CASE WHEN g.white_id = ?1 THEN g.black_id ELSE g.white_id END
     WHERE g.white_id = ?1 OR g.black_id = ?1 ORDER BY g.ended_at DESC LIMIT 30`,
    userId,
  );
  const inputs: DuelGameInput[] = [];
  const games = rows.map((r) => {
    const color: Color = r.white_id === userId ? "w" : "b";
    const check = readCheck((parseJson<Checks>(r.checked) ?? {})[color], splitMoves(r), splitTimes(r));
    const pre = parseJson<Pre>(r.pre) ?? {};
    if (check?.done && check.moves.length)
      inputs.push({ at: r.ended_at, moves: check.moves, source: check.src, score: scoreOf(r.result, color), rating: pre[color]?.r ?? null, opp: pre[other(color)]?.r ?? null });
    return {
      id: r.id,
      color,
      opponent: { id: color === "w" ? r.black_id : r.white_id, name: r.name ?? "Deleted player" },
      control: r.control,
      result: r.result,
      reason: r.reason,
      endedAt: r.ended_at,
      moves: r.moves ? r.moves.split(" ").length : 0,
      reported: reported.has(r.id.slice(0, 5)),
      check: check && { ...check, moves: check.moves.map((m) => ({ ply: m.ply, move: m.move, best: m.best, rank: m.rank, loss: m.loss, thinkMs: m.thinkMs })) },
      summary: duelCheckSummary(check),
      rating: pre[color]?.r ?? null,
      opp: pre[other(color)]?.r ?? null,
    };
  });
  return { games, inputs };
}
