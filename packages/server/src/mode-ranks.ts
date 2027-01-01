/**
 * The mode ranks recorded (PR 3, Nov 30: 50 v 50; docs/ideas/mode-ranks.md, sections 2 and 3; docs/areas/ranked.md, "Mode ranks"). The
 * math is core's (mode-ranks.ts); this is when it runs and how it's stored:
 *   - **Which matches:** a public 50 v 50 (matchmade, not a Boss Battle party's, not one a test switch made), while `modeRanksOn`
 *     (MODE_RANKS_LIVE for players, always on a test server, never while PAUSE_MODE_RANKS rests it).
 *   - **The join snapshot:** each person's 50 v 50 record is read as they take their seat (lobby-do.ts, `modeRecordOf`) and kept in the
 *     lobby's record (LobbyRecord.modes): the other players' ratings as the match saw them, never an app's word.
 *   - **One write:** each person's result row carries their rank's update in its own keyed batch (`recordCrowdResult`): their own row
 *     read fresh, the update worked from it (core crowdRankOf: everyone else from the snapshot), written only if that row's `games` and
 *     `ladder` are still what was read (compare-and-set, as ranked.ts recordDuel), and the result row only with it. On a miss it reads
 *     again and works it out again. So a retry never counts a match twice, and two matches of one player ending close together both
 *     count, in either order. Its time is the result's, never the retry's, and `last_at` never moves back.
 *   - **Leaving:** a person who leaves mid-match (resigns, is removed for being away) is placed in the last place still open (lobby.ts),
 *     their result the place part only (core), then LEAVES.leaveRp more (none in placements, the match that completes them included,
 *     nor while held) and a mark (ranked_conduct, mode "crowd"), unless PAUSE_LEAVE_PENALTIES; the bot that takes their seat plays at
 *     their 50 v 50 rating (lobby.ts giveSeat, core leaverBotSkill). Too many marks lock the mode's queue (`modeLockOf`), as 1 v 1's.
 */
import { CROWD_SHARED_DEVICE, LEAVES, MODE_API_NAMES, MODE_RANKS, MODE_RANKS_LIVE, SMALL_CROWD, crowdRankOf, isSmallCrowd, ladderAfterFee, lockedLine, modeRankSettings, newModeRecord, rankView, type CrowdEntrant, type ModeDone, type ModeRankResult, type ModeRecord, type LeaveMode, type RankMode, type RankedLeaves, type SquadEntrant } from "@chessroyale/core";
import { d1Sql, recordResult, stmt, type MatchResult, type ResultEtch, type Sql, type Stmt } from "./accounts.ts";
import { isPaused } from "./kill-switches.ts";
import type { ModeSeat } from "./lobby.ts";
import type { SquadsRecord } from "./squads-lobby.ts";
import { modeRankOf, modeRecordFromRow, type ModeRow } from "./mode-ranks-schema.ts";
import { rankedLeaves } from "./ranked-schema.ts";
import { readTogether } from "./reads.ts";

/**
 * Whether a mode's rank is recorded here now: never while the kill switch PAUSE_MODE_RANKS rests it; else for players while it's on
 * (MODE_RANKS_LIVE: both modes since Dec 5), and always on a test server (TEST_SWITCHES "1"), so the e2e suite runs the whole path.
 */
export function modeRanksOn(env: object & { TEST_SWITCHES?: string }, mode: RankMode, now?: number): boolean {
  return !isPaused(env, "mode-ranks", now) && (MODE_RANKS_LIVE[mode] || env.TEST_SWITCHES === "1");
}

/**
 * A player's lockout from a mode's ranked queue (Dec 5): ranked's leave rules from that mode's own marks (ranked-schema.ts rankedLeaves
 * with the mode; core leaveStanding, LEAVES: 1 v 1's code and numbers), so too many leaves among their last LEAVES.window counted
 * matches lock that mode for LEAVES.lockHours. Only while the mode's rank is recorded (modeRanksOn) and the leave rules aren't resting
 * (PAUSE_LEAVE_PENALTIES). Asked on every ask of the solo queue's PLAY, a ticket or not (index.ts), and as a party first asks for seats (squads-do.ts).
 * Null: not locked, or a read that failed (it locks nobody).
 */
export async function modeLockOf(env: object & { TEST_SWITCHES?: string }, sql: Sql, userId: string, mode: RankMode, now: number): Promise<RankedLeaves | null> {
  if (!modeRanksOn(env, mode, now) || isPaused(env, "leave-penalties", now)) return null;
  const leaves = await rankedLeaves(readTogether(sql), userId, now, mode).catch(() => null);
  return leaves?.lockedUntil && leaves.lockedUntil > now ? leaves : null;
}

/** What a player locked out of a mode is told, where they ask for a seat (the app shows the message). */
export type ModeRefusal = { message: string; lockedUntil: number | null; lock: RankedLeaves["lock"] };

export const lockRefusal = (leaves: RankedLeaves, mode: LeaveMode): ModeRefusal => ({ message: lockedLine(leaves.lock, LEAVES, mode), lockedUntil: leaves.lockedUntil, lock: leaves.lock });

/**
 * The lock check for a seat in a mode's public match, one function for PLAY (index.ts), a party's ask (squads-do.ts) and the lobby
 * (squads-do.ts, lobby-do.ts). Null: go ahead.
 */
export async function modeRefusal(env: object & { TEST_SWITCHES?: string; DB?: D1Database }, userId: string | undefined, mode: RankMode, now = Date.now()): Promise<ModeRefusal | null> {
  const leaves = userId && env.DB ? await modeLockOf(env, d1Sql(env.DB), userId, mode, now) : null;
  return leaves && lockRefusal(leaves, mode);
}

/**
 * A player's record in a mode, read for the lobby as they take their seat and again, fresh, as their result is written: their stored
 * row, or a new one seeded from their ranked records elsewhere (core seedModeRating: 50 v 50 from the 1 v 1 rating; Squads from the
 * 50 v 50 rating, else the 1 v 1 rating; else the start). Never from the account's Rating, which casual play moves (the audit's pass 3,
 * #2), nor from an admin's 1 v 1 rating while their test ladder is on (a climb against the server's bot, test-ladder.ts; the review's 3).
 * One read. Null: no such account.
 */
export async function modeRecordOf(sql: Sql, userId: string, mode: RankMode): Promise<{ record: ModeRecord; stored: boolean } | null> {
  const row = await sql.first<{ duel: number | null; crowd: number | null } & { [K in keyof ModeRow]: ModeRow[K] | null }>(
    `SELECT d.rating AS duel, c.rating AS crowd, m.rating, m.rd, m.games, m.wins, m.ladder, m.peak, m.last_at, m.last_match
     FROM users u LEFT JOIN ranked_1v1 d ON d.user_id = u.id AND u.test_ladder IS NULL LEFT JOIN ranked_modes c ON c.user_id = u.id AND c.mode = 'crowd'
       LEFT JOIN ranked_modes m ON m.user_id = u.id AND m.mode = ?
     WHERE u.id = ?`,
    mode,
    userId,
  );
  if (!row) return null;
  if (row.rating !== null && row.rd !== null && row.games !== null && row.wins !== null) return { record: modeRecordFromRow(row as ModeRow), stored: true };
  return { record: newModeRecord(mode, { duel: row.duel, crowd: row.crowd }), stored: false };
}

/**
 * The accounts that played from a device this one played from, both lately (fair play's device markers; CROWD_SHARED_DEVICE): read as
 * they take a seat in a public 50 v 50, and kept with it (ModeSeat.shares).
 */
export async function sharedDeviceAccounts(sql: Sql, userId: string, now: number): Promise<string[]> {
  const rows = await sql.all<{ id: string }>(
    `SELECT DISTINCT o.user_id AS id FROM fairplay_devices d JOIN fairplay_devices o ON o.device = d.device AND o.user_id != d.user_id
     WHERE d.user_id = ?1 AND d.last_seen > ?2 AND o.last_seen > ?2 ORDER BY o.last_seen DESC LIMIT ?3`,
    userId,
    now - CROWD_SHARED_DEVICE.days * 86_400_000,
    CROWD_SHARED_DEVICE.read,
  );
  return rows.map((r) => r.id);
}

export type { ModeSeat };

/** A person's 50 v 50 record as the lobby keeps it (LobbyRecord.modes): what the other players' expected results need, rounded. */
export const modeSeatOf = (r: ModeRecord): ModeSeat => ({ rating: Math.round(r.rating * 100) / 100, rd: Math.round(r.rd * 100) / 100, lastAt: r.lastAt });

/** What `recordCrowdResult` needs for one person's rank: their id in the match, everyone's entrants, and how they left. */
export interface CrowdRankWork {
  playerId: string;
  entrants: readonly CrowdEntrant[];
  /** The accounts a shared device kept out of their field (core crowdApart; left out: none), kept on a result that lost points. */
  apart?: readonly string[];
  /** Left mid-match: LEAVES.leaveRp more and a mark (unless `penalties` is off: PAUSE_LEAVE_PENALTIES). */
  leave: boolean;
  penalties: boolean;
  /** Fair play holds their results (in review or banned): their rank doesn't move (a leave is still marked, as 1 v 1's). */
  held: boolean;
  /** Scoresheets' counts (Dec 17), written with the result row. */
  etch?: ResultEtch;
}

/** What `recordModeResult` needs for one person's rank in any mode: their change from their own row read fresh, and how they left. */
export interface ModeRankWork {
  /** Their change from `fresh`, their own row as read at write time (core crowdRankOf / squadsRankOf; null: nobody to compare with). */
  rankOf: (fresh: ModeRecord) => ModeDone | null | Promise<ModeDone | null>;
  /** Left mid-match: LEAVES.leaveRp more and a mark (unless `penalties` is off: PAUSE_LEAVE_PENALTIES). */
  leave: boolean;
  penalties: boolean;
  /** Fair play holds their results (in review or banned): their rank doesn't move (a leave is still marked, as 1 v 1's). */
  held: boolean;
  /** Their matchmade party in the lobby (a 50 v 50's, kept on the result for Rank Protection; null or left out: none). */
  party?: string | null;
  /** The accounts a shared device kept out of their 50 v 50 field (CrowdRankWork.apart). */
  apart?: readonly string[];
  /** Scoresheets' counts (Dec 17), written with the result row (accounts.ts recordResult). */
  etch?: ResultEtch;
}

/** The key of one person's mode result: its lobby code and its time (results.lobby and played_at), stored as their row's last_match. */
export const matchKey = (lobby: string, at: number): string => `${lobby}:${at}`;

/**
 * A lobby's code as results.lobby keeps it (accounts.ts recordResult's own test). Every 50 v 50 and Squads code passes (codes.ts: five
 * of A-Z less I, L, O, and 2-9); a write whose code didn't would have no key to guard it (#1111's review, N1).
 */
export const LOBBY_CODE = /^[A-Z2-9]{5}$/;

const isMine = (mode: RankMode) => `EXISTS (SELECT 1 FROM ranked_modes WHERE user_id = ? AND mode = '${mode}' AND last_match = ?)`;
const RESULT_IN = "EXISTS (SELECT 1 FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at >= ?)";
/** Their result from this lobby is in and its rank still to be written (results.rank_wait; recordModeRank). */
const RANK_WAITS = "EXISTS (SELECT 1 FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at >= ? AND rank_wait = 1)";

/** A leave's mark (ranked_conduct, this mode; no fee: rp 0), keyed by the match: only for an account, and only where `guard` holds. */
const leaveMark = (mode: RankMode, userId: string, key: string, at: number, games: number, rp: number, guard: string, ...params: unknown[]): Stmt =>
  stmt(
    `INSERT OR IGNORE INTO ranked_conduct (user_id, match_id, at, mode, kind, games, rp, nonce)
     SELECT ?, ?, ?, '${mode}', 'leave', ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) AND ${guard}`,
    userId,
    key,
    at,
    games,
    rp,
    key,
    userId,
    ...params,
  );

/**
 * Their rank's write, naming this match its last_match: only for an account, only where `guard` holds, and only if their row's games
 * and ladder are still `before`'s (compare-and-set, as ranked.ts recordDuel).
 */
const rankWrite = (mode: RankMode, userId: string, key: string, next: ModeRecord, before: ModeRecord, guard: string, ...params: unknown[]): Stmt =>
  stmt(
    `INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at, last_match)
     SELECT ?, '${mode}', ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) AND ${guard}
       AND COALESCE((SELECT games FROM ranked_modes WHERE user_id = ? AND mode = '${mode}'), 0) = ?
       AND (SELECT ladder FROM ranked_modes WHERE user_id = ? AND mode = '${mode}') IS ?
     ON CONFLICT (user_id, mode) DO UPDATE SET rating = excluded.rating, rd = excluded.rd, games = excluded.games, wins = excluded.wins,
       ladder = excluded.ladder, peak = excluded.peak, last_at = excluded.last_at, last_match = excluded.last_match`,
    userId,
    next.rating,
    next.rd,
    next.games,
    next.wins,
    next.ladder,
    next.peak,
    next.lastAt,
    key,
    userId,
    ...params,
    userId,
    before.games,
    userId,
    before.ladder,
  );

/** A change with a leave's fee (LEAVES.leaveRp more off the ladder; none in placements, the match that completes them included). */
function withLeaveFee(mode: RankMode, fresh: ModeRecord, done: ModeDone, leaving: boolean): ModeDone & { fee: number } {
  let { next, change } = done;
  let fee = 0;
  if (leaving && next.ladder !== null && !change.placed) {
    const ladder = ladderAfterFee(next.ladder, LEAVES.leaveRp)!;
    fee = next.ladder - ladder;
    next = { ...next, ladder, peak: Math.max(fresh.peak ?? 0, ladder) };
    change = { ...change, points: change.points === null ? null : change.points - fee, after: rankView(next, modeRankSettings(mode)) };
  }
  return { next, change, fee };
}

/** SQL: a result's real opponents as the daily limit counts them: those who stayed (rows from before it was kept: all of them). */
const STAYED = "COALESCE(rp_stayed, rp_opponents)";

/**
 * The rank points this player's small 50 v 50s (core isSmallCrowd) moved in the window before a match that ended `at`, losses and leaves'
 * fees taken off: what the daily limit (SMALL_CROWD) has already given. Never the match itself (its lobby and time); one of theirs that ended after
 * it but was written first counts, so the order they're written in never lets more through.
 */
export async function smallCrowdNet(sql: Sql, userId: string, lobby: string, at: number): Promise<number> {
  const row = await sql.first<{ net: number }>(
    `SELECT COALESCE(SUM(rp), 0) AS net FROM results
     WHERE user_id = ? AND played_at > ? AND mode = 'crowd' AND online = 1 AND rp IS NOT NULL AND ${STAYED} < ? AND NOT (lobby = ? AND played_at = ?)`,
    userId,
    at - SMALL_CROWD.windowHours * 3_600_000,
    SMALL_CROWD.opponents,
    lobby,
    at,
  );
  return row?.net ?? 0;
}

/**
 * One person's 50 v 50 result with its rank (recordModeResult, mode "crowd"; core crowdRankOf from the entrants). A gain in a small match
 * is worked out again within the daily limit, from what was given by then: read after their own row, so a match of theirs written in
 * between fails this try's write and is counted on the next.
 */
export const recordCrowdResult = (sql: Sql, userId: string, r: MatchResult & { lobby: string }, at: number, since: number, work: CrowdRankWork, tries = 4): Promise<ModeDone | null> =>
  recordModeResult(
    sql,
    userId,
    "crowd",
    r,
    at,
    since,
    {
      rankOf: async (fresh) => {
        const done = crowdRankOf(work.playerId, fresh, work.entrants, at);
        if (!done || !((done.change.points ?? 0) > 0) || !isSmallCrowd(done.change.stayed ?? done.change.opponents)) return done;
        return crowdRankOf(work.playerId, fresh, work.entrants, at, MODE_RANKS.crowd, await smallCrowdNet(sql, userId, r.lobby, at));
      },
      leave: work.leave,
      penalties: work.penalties,
      held: work.held,
      // (Their matchmade party in this lobby, kept on the result: Rank Protection never pays a banned player's own party.)
      party: work.entrants.find((e) => e.id === work.playerId)?.party ?? null,
      ...(work.apart?.length ? { apart: work.apart } : {}),
      ...(work.etch ? { etch: work.etch } : {}),
    },
    tries,
  );

/**
 * One person's mode result (50 v 50 or Squads), with their rank's update in the same batch (docs/ideas/mode-ranks.md 3, "One write";
 * as ranked.ts recordDuel). Each try reads their own row fresh, works out their change from it (`work.rankOf`; null: nobody to compare
 * with), and writes, in one batch: their rank, only if their row's games and ladder are still what was read and their result isn't in
 * yet (it then names this match as its last_match); a leave's mark, only with that write; their result row (recordResult, keyed by the
 * lobby since `since`), only with that write, carrying the rank points it moved. A try whose rank didn't go in (another match of theirs
 * landed in between) wrote nothing: read again, worked out again, `tries` times. Held, or nobody to compare with: their result alone
 * (and, held with someone to compare with, a leave's mark, rp 0, only with it). Once the result is in it returns the change this try worked out (null: nothing to move); a
 * call after one whose answer was lost finds the result in and writes nothing more. A lobby code that fails LOBBY_CODE: the result
 * alone, once, unranked (it has no key to guard a rank or a retry: #1111's review, N1).
 */
export async function recordModeResult(sql: Sql, userId: string, mode: RankMode, r: MatchResult & { lobby: string }, at: number, since: number, work: ModeRankWork, tries = 4): Promise<ModeDone | null> {
  if (!LOBBY_CODE.test(r.lobby)) {
    console.log(`mode ranks: ${userId}'s result in "${r.lobby}" has no lobby code to key it: written unranked`);
    // (Not "Ranked" on the profile: nothing moved. The review of #1116, N2.)
    await recordResult(sql, userId, { ...r, ranked: false }, at, { since }, undefined, work.etch);
    return null;
  }
  const key = matchKey(r.lobby, at);
  const IS_MINE = isMine(mode);
  const resultIn = () => sql.first<{ n: number }>(`SELECT 1 AS n FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at >= ?`, userId, r.lobby, since);
  for (let attempt = 0; attempt < tries; attempt++) {
    const fresh = await modeRecordOf(sql, userId, mode);
    // (No account: recordResult writes nothing for it either.)
    // (`counted`: the match had someone to compare with, held or not. Only such a match marks a leave, since only counted matches clear
    // the window: a leave among friends in otherwise-bot lobbies would mark and never clear. #1252's review, F2.)
    const counted = fresh ? await work.rankOf(fresh.record) : null;
    const done = work.held ? null : counted;
    const leaving = work.leave && work.penalties;
    if (!done || !fresh) {
      // Nothing to move: the result alone, and a leave's mark (no fee) only with it.
      const pre = leaving && fresh && counted ? [leaveMark(mode, userId, key, at, fresh.record.games, 0, `NOT ${RESULT_IN}`, userId, r.lobby, since)] : [];
      await recordResult(sql, userId, r, at, { since }, { pre, rp: null, party: work.party ?? null }, work.etch);
      return null;
    }
    const { next, change, fee } = withLeaveFee(mode, fresh.record, done, leaving);
    const write = rankWrite(mode, userId, key, next, fresh.record, `NOT ${RESULT_IN}`, userId, r.lobby, since);
    const pre = [write, ...(leaving ? [leaveMark(mode, userId, key, at, next.games, fee, IS_MINE, userId, key)] : [])];
    await recordResult(sql, userId, r, at, { since }, { pre, guard: stmt(IS_MINE, userId, key), rp: change.points, opponents: change.opponents, party: work.party ?? null, stayed: change.stayed ?? null, apart: (change.points ?? 0) < 0 ? (work.apart ?? null) : null }, work.etch);
    // In: this try's (or, its answer lost, an earlier one's: nothing more to do either way).
    if (await resultIn()) return { next, change };
    // (The account went meanwhile: nothing will go in.)
    if (!(await sql.first("SELECT 1 AS n FROM users WHERE id = ?", userId))) return null;
  }
  throw new Error(`mode ranks: ${userId}'s result in ${r.lobby} couldn't be written (their record kept changing)`);
}

/**
 * One person's mode rank written after its result (Squads; the review of #1116, S1): the result row went in already, its XP and coins
 * with it, waiting for its rank (results.rank_wait 1: ResultRankPart's `waits`), because its place couldn't be compared yet. As
 * recordModeResult's write, from their own row read fresh, in one batch: their rank, only if their row's games and ladder are still
 * what was read and that result still waits (it then names this match as its last_match); a leave's mark, only with that write; and
 * the result row's rank points and `ranked`, its wait over, only with that write. Held, or nobody to compare with: the row's wait over
 * (`ranked` as given, rp null), and, held with someone to compare with, a leave's mark (rp 0) only with it. A try whose rank didn't go in (another match of theirs landed in
 * between) wrote nothing: read again, `tries` times. Nothing waits (a call after one whose answer was lost, or the row gone with its
 * account): nothing more is written. `ranked`: the row's label on the profile once its rank is written (core: another squad with a
 * person to compare with, and not held).
 */
export async function recordModeRank(sql: Sql, userId: string, mode: RankMode, lobby: string, at: number, since: number, ranked: boolean, work: ModeRankWork, tries = 4): Promise<ModeDone | null> {
  const key = matchKey(lobby, at);
  const IS_MINE = isMine(mode);
  const waits = async () => !!(await sql.first<{ n: number }>(`SELECT 1 AS n WHERE ${RANK_WAITS}`, userId, lobby, since));
  /** The row's rank points and label, its wait over: only while it waits, and where `guard` holds. */
  const settle = (rp: number | null, guard: string, ...params: unknown[]): Stmt =>
    stmt(
      `UPDATE results SET rp = ?, ranked = ?, rank_wait = NULL WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at >= ? AND rank_wait = 1 AND ${guard}`,
      rp,
      ranked ? 1 : 0,
      userId,
      lobby,
      since,
      ...params,
    );
  for (let attempt = 0; attempt < tries; attempt++) {
    if (!(await waits())) return null;
    const fresh = await modeRecordOf(sql, userId, mode);
    // (`counted`: the match had someone to compare with, held or not. Only such a match marks a leave, since only counted matches clear
    // the window: a leave among friends in otherwise-bot lobbies would mark and never clear. #1252's review, F2.)
    const counted = fresh ? await work.rankOf(fresh.record) : null;
    const done = work.held ? null : counted;
    const leaving = work.leave && work.penalties;
    if (!done || !fresh) {
      // Nothing to move: the wait over, and a leave's mark (no fee) only with it (both only while it waits).
      const mark = leaving && fresh && counted ? [leaveMark(mode, userId, key, at, fresh.record.games, 0, RANK_WAITS, userId, lobby, since)] : [];
      await sql.batch([...mark, settle(null, "1")]);
      return null;
    }
    const { next, change, fee } = withLeaveFee(mode, fresh.record, done, leaving);
    await sql.batch([
      rankWrite(mode, userId, key, next, fresh.record, RANK_WAITS, userId, lobby, since),
      ...(leaving ? [leaveMark(mode, userId, key, at, next.games, fee, IS_MINE, userId, key)] : []),
      settle(change.points, IS_MINE, userId, key),
    ]);
    // Written: this try's (or, its answer lost, an earlier one's).
    if (!(await waits())) return { next, change };
    if (!(await sql.first("SELECT 1 AS n FROM users WHERE id = ?", userId))) return null;
  }
  throw new Error(`mode ranks: ${userId}'s rank in ${lobby} couldn't be written (their record kept changing)`);
}

/** A result waiting for its rank, written without one (the ranks paused or turned off meanwhile, or the rank failing for good). */
export const endRankWait = (sql: Sql, userId: string, lobby: string, since: number): Promise<unknown> =>
  sql.run("UPDATE results SET ranked = 0, rank_wait = NULL WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at >= ? AND rank_wait = 1", userId, lobby, since);

/**
 * Your 50 v 50 or Squads match's rank for its results screen (core ModeRankResult; `GET /api/xp?game=CODE`'s `rank`, beside the XP):
 * null unless that result is a mode rank's (`on`: whose ranks are recorded now) and written. `counted`: the match is the one your rank
 * in that mode last counted (its last_match), so it reads true from the write until your next counted match; `rp` the result's own.
 * `waiting`: the result is in and its rank still to come (results.rank_wait: Squads, until its place can be compared).
 * `limited`: a small 50 v 50 that brought them to the daily limit, or came after it (smallCrowdNet); never on a loss.
 */
export async function gameRankOf(sql: Sql, userId: string, code: unknown, since: number, now = Date.now(), on: (mode: RankMode) => boolean = () => true): Promise<ModeRankResult | null> {
  if (typeof code !== "string" || !LOBBY_CODE.test(code)) return null;
  const res = await sql.first<{ mode: string; played_at: number; rp: number | null; stayed: number | null; rank_wait: number | null }>(
    `SELECT mode, played_at, rp, ${STAYED} AS stayed, rank_wait FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at > ? ORDER BY played_at DESC, id DESC LIMIT 1`,
    userId,
    code,
    since,
  );
  const mode = res?.mode === "crowd" || res?.mode === "squads" ? res.mode : null;
  if (!res || !mode || !on(mode)) return null;
  const row = await sql.first<{ games: number; ladder: number | null; last_match: string | null }>("SELECT games, ladder, last_match FROM ranked_modes WHERE user_id = ? AND mode = ?", userId, mode);
  const counted = row?.last_match === matchKey(code, res.played_at);
  const small = counted && mode === "crowd" && res.rp !== null && res.rp >= 0 && res.stayed !== null && isSmallCrowd(res.stayed);
  const limited = small && (await smallCrowdNet(sql, userId, code, res.played_at)) + res.rp! >= SMALL_CROWD.pointsPerDay;
  return { mode: MODE_API_NAMES[mode], counted, rp: counted ? res.rp : null, rank: await modeRankOf(sql, mode, row, now), ...(limited ? { limited: true as const } : {}), ...(res.rank_wait === 1 ? { waiting: true as const } : {}) };
}

// ---------------- Squads (PR 4) ----------------

/**
 * Whether a person's Squads result can be worked out now: every other squad with people is either placed, or still in the bracket
 * beyond the place being written (so certainly ahead of it), or the lobby is over. Squads' places are decided match by match, not in
 * order: a squad out in round 1 while another round-1 match is still on can't yet tell whether that squad finishes level with it or
 * ahead, so its result (and its reward, which carries it) waits for the rest of its round. Nothing to compare with: ready at once.
 */
export function squadsSettled(rec: Pick<SquadsRecord, "phase" | "placed">, entrants: readonly SquadEntrant[], squadId: number, place: number): boolean {
  if (rec.phase === "results") return true;
  return entrants.every((q) => q.id === String(squadId) || !q.people.length || rec.placed[Number(q.id)] !== undefined || q.place < place);
}
