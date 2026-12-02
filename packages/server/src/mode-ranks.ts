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
 *     their 50 v 50 rating (lobby.ts giveSeat, core leaverBotSkill).
 */
import { LEAVES, MODE_RANKS_LIVE, crowdRankOf, ladderAfterFee, modeRankSettings, newModeRecord, rankView, type CrowdEntrant, type ModeDone, type ModeRankResult, type ModeRecord, type RankMode } from "@chessroyale/core";
import { recordResult, stmt, type MatchResult, type Sql, type Stmt } from "./accounts.ts";
import { isPaused } from "./kill-switches.ts";
import type { LobbyRecord, ModeSeat } from "./lobby.ts";
import { modeRankOf, modeRecordFromRow, type ModeRow } from "./mode-ranks-schema.ts";

/**
 * Whether a mode's rank is recorded here now: never while the kill switch PAUSE_MODE_RANKS rests it; else for players once the
 * director turns it on (MODE_RANKS_LIVE), and always on a test server (TEST_SWITCHES "1"), so the e2e suite runs the whole path.
 */
export function modeRanksOn(env: object & { TEST_SWITCHES?: string }, mode: RankMode, now?: number): boolean {
  return !isPaused(env, "mode-ranks", now) && (MODE_RANKS_LIVE[mode] || env.TEST_SWITCHES === "1");
}

/**
 * A lobby whose 50 v 50 counts for the mode rank: matchmade (not a private lobby), a 50 v 50 (not a raid), not a Boss Battle party's,
 * not one a test switch made. (Its people's records are read only here; a match resting on one device's word is left out at the end.)
 */
export const crowdRankedLobby = (rec: Pick<LobbyRecord, "auto" | "party" | "overrides">): boolean =>
  !!rec.auto && !rec.party && rec.overrides?.mode === "crowd" && !rec.overrides.raid && !rec.overrides.tested;

/**
 * A player's record in a mode, read for the lobby as they take their seat and again, fresh, as their result is written: their stored
 * row, or a new one seeded from their other ratings (core seedModeRating: 50 v 50 from the account's Rating, else the 1 v 1 rating).
 * One read. Null: no such account.
 */
export async function modeRecordOf(sql: Sql, userId: string, mode: RankMode): Promise<{ record: ModeRecord; stored: boolean } | null> {
  const row = await sql.first<{ account: number | null; duel: number | null; crowd: number | null } & { [K in keyof ModeRow]: ModeRow[K] | null }>(
    `SELECT u.rating AS account, d.rating AS duel, c.rating AS crowd, m.rating, m.rd, m.games, m.wins, m.ladder, m.peak, m.last_at, m.last_match
     FROM users u LEFT JOIN ranked_1v1 d ON d.user_id = u.id LEFT JOIN ranked_modes c ON c.user_id = u.id AND c.mode = 'crowd'
       LEFT JOIN ranked_modes m ON m.user_id = u.id AND m.mode = ?
     WHERE u.id = ?`,
    mode,
    userId,
  );
  if (!row) return null;
  if (row.rating !== null && row.rd !== null && row.games !== null && row.wins !== null) return { record: modeRecordFromRow(row as ModeRow), stored: true };
  return { record: newModeRecord(mode, { account: row.account, duel: row.duel, crowd: row.crowd }), stored: false };
}

export type { ModeSeat };

/** A person's 50 v 50 record as the lobby keeps it (LobbyRecord.modes): what the other players' expected results need, rounded. */
export const modeSeatOf = (r: ModeRecord): ModeSeat => ({ rating: Math.round(r.rating * 100) / 100, rd: Math.round(r.rd * 100) / 100, lastAt: r.lastAt });

/** How a person who left the match is placed for the rank: mid-match (a result was taken: the last place still open), or not at all. */
const LEFT_MID_MATCH = new Set(["resigned", "away", "kicked", "afk"]);

/**
 * The entrants of a public 50 v 50 for the mode ranks, from the lobby's own record (core CrowdEntrant): every person whose record was
 * read as they took their seat (LobbyRecord.modes; bots never), with
 *   - their place: as placed (a leaver's: the last place still open when they left, their result's); a person not placed yet (a leaver's
 *     write comes mid-match) is 0, ahead of every place there is, as they will be of the leaver's;
 *   - their windows (the runner's PlayerState.perMoveAt; a leaver's don't count);
 *   - their party (a matchmade party of 2 or more: its members aren't in each other's field);
 *   - whether they left mid-match. A person who left before move 1 was never in it, and isn't here; one who left once out keeps their place.
 * Their records carry only what the others' expected results need (each person's own is read fresh when their result is written).
 */
export function crowdEntrantsOf(rec: Pick<LobbyRecord, "modes" | "left" | "runner" | "placements" | "crowdParties">): CrowdEntrant[] {
  const out: CrowdEntrant[] = [];
  const players = new Map((rec.runner?.state.players ?? []).map((p) => [p.id, p]));
  const parties = Object.entries(rec.crowdParties ?? {}).filter(([, p]) => p.ids.length >= 2);
  for (const [id, seat] of Object.entries(rec.modes ?? {})) {
    const record: ModeRecord = { rating: seat.rating, rd: seat.rd, games: 0, wins: 0, ladder: null, peak: null, lastAt: seat.lastAt };
    const party = parties.find(([, p]) => p.ids.includes(id))?.[0] ?? null;
    const left = rec.left?.find((l) => l.id === id);
    if (left?.how === "early") continue;
    if (left?.result && LEFT_MID_MATCH.has(left.how)) {
      // (Half a place behind their result's: behind anyone who stayed and was placed the same at a later cut, equal with another leaver
      // there. The review of #1111, S2: a stayer cut last at the next cut would otherwise tie the one who quit.)
      out.push({ id, record, party, place: left.result.placement + 0.5, perMoveAt: [], left: true });
      continue;
    }
    const p = players.get(id);
    if (!p || p.isBot) continue;
    out.push({ id, record, party, place: rec.placements?.[id] ?? p.placement ?? 0, perMoveAt: p.perMoveAt ?? [], left: false });
  }
  return out;
}

/** What `recordCrowdResult` needs for one person's rank: their id in the match, everyone's entrants, and how they left. */
export interface CrowdRankWork {
  playerId: string;
  entrants: readonly CrowdEntrant[];
  /** Left mid-match: LEAVES.leaveRp more and a mark (unless `penalties` is off: PAUSE_LEAVE_PENALTIES). */
  leave: boolean;
  penalties: boolean;
  /** Fair play holds their results (in review or banned): their rank doesn't move (a leave is still marked, as 1 v 1's). */
  held: boolean;
}

/** The key of one person's 50 v 50 result: its lobby code and its time (results.lobby and played_at), stored as their row's last_match. */
export const matchKey = (lobby: string, at: number): string => `${lobby}:${at}`;

const IS_MINE = "EXISTS (SELECT 1 FROM ranked_modes WHERE user_id = ? AND mode = 'crowd' AND last_match = ?)";
const RESULT_IN = "EXISTS (SELECT 1 FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at >= ?)";

/**
 * One person's 50 v 50 result, with their rank's update in the same batch (docs/ideas/mode-ranks.md 3, "One write"; as ranked.ts
 * recordDuel). Each try reads their own row fresh, works out their change from it (core crowdRankOf; null: nobody to compare with),
 * and writes, in one batch: their rank, only if their row's games and ladder are still what was read and their result isn't in yet
 * (it then names this match as its last_match); a leave's mark, only with that write; their result row (recordResult, keyed by the
 * lobby since `since`), only with that write, carrying the rank points it moved. A try whose rank didn't go in (another match of theirs
 * landed in between) wrote nothing: read again, worked out again, `tries` times. Held, or nobody to compare with: their result alone
 * (and a leave's mark, rp 0, only with it). Once the result is in it returns the change this try worked out (null: nothing to move); a
 * call after one whose answer was lost finds the result in and writes nothing more.
 */
export async function recordCrowdResult(sql: Sql, userId: string, r: MatchResult & { lobby: string }, at: number, since: number, work: CrowdRankWork, tries = 4): Promise<ModeDone | null> {
  const key = matchKey(r.lobby, at);
  const resultIn = () => sql.first<{ n: number }>(`SELECT 1 AS n FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at >= ?`, userId, r.lobby, since);
  // (Their matchmade party in this lobby, kept on the result: Rank Protection never pays a banned player's own party.)
  const party = work.entrants.find((e) => e.id === work.playerId)?.party ?? null;
  for (let attempt = 0; attempt < tries; attempt++) {
    const fresh = await modeRecordOf(sql, userId, "crowd");
    // (No account: recordResult writes nothing for it either.)
    const done = fresh && !work.held ? crowdRankOf(work.playerId, fresh.record, work.entrants, at) : null;
    const mark = (rp: number, games: number, guard: string, ...params: unknown[]): Stmt =>
      stmt(
        `INSERT OR IGNORE INTO ranked_conduct (user_id, match_id, at, mode, kind, games, rp, nonce)
         SELECT ?, ?, ?, 'crowd', 'leave', ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) AND ${guard}`,
        userId,
        key,
        at,
        games,
        rp,
        key,
        userId,
        ...params,
      );
    const leaving = work.leave && work.penalties;
    if (!done || !fresh) {
      // Nothing to move: the result alone, and a leave's mark (no fee) only with it.
      const pre = leaving && fresh ? [mark(0, fresh.record.games, `NOT ${RESULT_IN}`, userId, r.lobby, since)] : [];
      await recordResult(sql, userId, r, at, { since }, { pre, rp: null, party });
      return null;
    }
    // A leave: LEAVES.leaveRp more off the ladder (none in placements, the match that completes them included).
    let { next, change } = done;
    let fee = 0;
    if (leaving && next.ladder !== null && !change.placed) {
      const ladder = ladderAfterFee(next.ladder, LEAVES.leaveRp)!;
      fee = next.ladder - ladder;
      next = { ...next, ladder, peak: Math.max(fresh.record.peak ?? 0, ladder) };
      change = { ...change, points: change.points === null ? null : change.points - fee, after: rankView(next, modeRankSettings("crowd")) };
    }
    const before = fresh.record;
    const write = stmt(
      `INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at, last_match)
       SELECT ?, 'crowd', ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) AND NOT ${RESULT_IN}
         AND COALESCE((SELECT games FROM ranked_modes WHERE user_id = ? AND mode = 'crowd'), 0) = ?
         AND (SELECT ladder FROM ranked_modes WHERE user_id = ? AND mode = 'crowd') IS ?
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
      userId,
      r.lobby,
      since,
      userId,
      before.games,
      userId,
      before.ladder,
    );
    const pre = [write, ...(leaving ? [mark(fee, next.games, IS_MINE, userId, key)] : [])];
    await recordResult(sql, userId, r, at, { since }, { pre, guard: stmt(IS_MINE, userId, key), rp: change.points, opponents: change.opponents, party });
    // In: this try's (or, its answer lost, an earlier one's: nothing more to do either way).
    if (await resultIn()) return { next, change };
    // (The account went meanwhile: nothing will go in.)
    if (!(await sql.first("SELECT 1 AS n FROM users WHERE id = ?", userId))) return null;
  }
  throw new Error(`mode ranks: ${userId}'s result in ${r.lobby} couldn't be written (their record kept changing)`);
}

/**
 * Your 50 v 50 match's rank for its results screen (core ModeRankResult; `GET /api/xp?game=CODE`'s `rank`, beside the XP): null unless
 * that result is a 50 v 50's and written. `counted`: the match is the one your 50 v 50 rank last counted (its last_match), so it read
 * true from the write until your next counted match; `rp` the result's own.
 */
export async function gameRankOf(sql: Sql, userId: string, code: unknown, since: number, now = Date.now()): Promise<ModeRankResult | null> {
  if (typeof code !== "string" || !/^[A-Z2-9]{5}$/.test(code)) return null;
  const res = await sql.first<{ mode: string; played_at: number; rp: number | null }>(
    "SELECT mode, played_at, rp FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at > ? ORDER BY played_at DESC, id DESC LIMIT 1",
    userId,
    code,
    since,
  );
  if (res?.mode !== "crowd") return null;
  const row = await sql.first<{ games: number; ladder: number | null; last_match: string | null }>("SELECT games, ladder, last_match FROM ranked_modes WHERE user_id = ? AND mode = 'crowd'", userId);
  const counted = row?.last_match === matchKey(code, res.played_at);
  return { mode: "50v50", counted, rp: counted ? res.rp : null, rank: await modeRankOf(sql, "crowd", row, now) };
}
