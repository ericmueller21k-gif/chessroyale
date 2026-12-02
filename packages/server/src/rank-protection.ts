/**
 * Rank Protection's points back (Eric, Dec 1: "If a cheater was detected ... we need to give back points lost to players"; Dec 2: "we
 * promise all points lost through ill ways will be rewarded back"; docs/decisions/2026-12-02-rank-protection.md; docs/areas/fairplay.md).
 *
 *   - **When:** a person bans a player (fairplay.ts setCase, `by` "admin:…"; never a flag, the pool or an automatic ban). The list of what
 *     each opponent lost goes in the ban's own write (`listOwed`), so it's never lost; paying it (`payPointsBack`) follows at once and
 *     again on the 15-minute schedule until it's done. A ban lifted takes back nothing paid; what wasn't paid yet goes (`forgetOwed`).
 *   - **Which matches:** every ranked match of theirs we still keep (1 v 1's games, kept 30 days and while their case is open; 50 v 50's
 *     results with their rank points; Squads once its rank is recorded). An account deleted while its case is open lists its opponents
 *     as it goes (account-data.ts), paid if a person bans it later.
 *   - **What comes back:** each opponent who lost rank points there gets exactly the points the match's own row says they lost (1 v 1:
 *     the game's `white_points` / `black_points`; 50 v 50: their result's `rp`, if they finished behind the banned player), once a
 *     match (the key: the player, the mode, the match), so a second ban decision, two cheaters in one match or a retry pay nothing more.
 *     Not to a banned opponent, nor for a game they played while in the silent pool (a release puts their whole rank back, and a ban
 *     means they're a cheater too). Their hidden rating, record and placements stay as played. A pooled player paid for an earlier game
 *     keeps it through a release (the pool's saved rank gains it too).
 *   - **The notice:** the player's next visit, once (`pointsBackNotice`, with the profile; `pointsBackSeen`).
 * PAUSE_POINTS_BACK rests the paying (index.ts, admin.ts).
 */
import { RANK_PROTECTION } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { isPaused } from "./kill-switches.ts";

// (Nothing of accounts.ts at run time, so its profile can read the notice here without a cycle, as ranked-schema.ts.)
const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
/** A deleted account in its games (accounts.ts DELETED_ID). */
const DELETED_ID = "deleted";

/** A mode with rank points, as rank_protection stores it (the same names as ranked_modes and ranked_conduct). */
export type PointsMode = "1v1" | "crowd" | "squads";

/** SQL: the opponent `opp` was in the silent pool when the game ending at `at` was played (pooled since before it, or a release undid it). */
const pooledThen = (opp: string, at: string, game: string) =>
  `(EXISTS (SELECT 1 FROM anticheat_pool p WHERE p.user_id = ${opp} AND p.since < ${at})
    OR EXISTS (SELECT 1 FROM anticheat_events e WHERE e.user_id = ${opp} AND e.kind = 'undone' AND e.game = ${game}))`;
/** SQL: `who` is an account now and not banned. */
const honest = (who: string) =>
  `EXISTS (SELECT 1 FROM users WHERE id = ${who}) AND NOT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = ${who} AND c.status = 'banned')`;

/**
 * The statements that list what a banned player's opponents lost to them (INSERT OR IGNORE: a match already listed stays as it is),
 * for the ban's own write. 1 v 1: each kept game where the other side's stored points are below 0. 50 v 50: each result of the same
 * match (its lobby code, within RANK_PROTECTION.crowdMatchMs of theirs) that finished behind them and moved its player's rank points
 * down. Squads keeps no rank points yet (its rank is PR 4): its listing comes with them.
 */
export function listOwed(cheater: string, now: number): Stmt[] {
  return [
    stmt(
      `INSERT OR IGNORE INTO rank_protection (user_id, mode, match, points, cheater, listed_at)
       SELECT o.opp, '1v1', o.id, -o.pts, ?1, ?2 FROM (
         SELECT id, ended_at, CASE WHEN white_id = ?1 THEN black_id ELSE white_id END AS opp, CASE WHEN white_id = ?1 THEN black_points ELSE white_points END AS pts
         FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND white_id != black_id
       ) o
       WHERE o.pts < 0 AND o.opp != ?1 AND o.opp != '${DELETED_ID}' AND ${honest("o.opp")} AND NOT ${pooledThen("o.opp", "o.ended_at", "o.id")}`,
      cheater,
      now,
    ),
    stmt(
      `INSERT OR IGNORE INTO rank_protection (user_id, mode, match, points, cheater, listed_at)
       SELECT r.user_id, 'crowd', r.lobby || ':' || r.played_at, -r.rp, ?1, ?2
       FROM results c JOIN results r ON r.lobby = c.lobby AND r.rp IS NOT NULL AND r.played_at BETWEEN c.played_at - ?3 AND c.played_at + ?3
       WHERE c.user_id = ?1 AND c.mode = 'crowd' AND c.online = 1 AND c.lobby IS NOT NULL
         AND r.mode = 'crowd' AND r.online = 1 AND r.user_id != ?1 AND r.rp < 0 AND r.placement > c.placement
         AND ${honest("r.user_id")} AND NOT ${pooledThen("r.user_id", "r.played_at", "''")}`,
      cheater,
      now,
      RANK_PROTECTION.crowdMatchMs,
    ),
  ];
}

/** The statement that forgets what a player's ban listed and hasn't paid yet (the ban lifted, or a kept case decided their way). */
export const forgetOwed = (cheater: string): Stmt => stmt("DELETE FROM rank_protection WHERE cheater = ? AND paid_at IS NULL", cheater);

/** SQL: the ladder table and row for a mode's rank. */
const ladderOf = (mode: PointsMode): { table: string; where: string } =>
  mode === "1v1" ? { table: "ranked_1v1", where: "user_id = ?" } : { table: "ranked_modes", where: `user_id = ? AND mode = '${mode}'` };

/**
 * One give-back's statements, as one batch: the row marked paid by this try (its `nonce`; its points 0 if the player has no ladder to
 * give them to), then, only with that, the ladder up by the points (the peak too, if it passes it) and, for 1 v 1, the rank the silent
 * pool saved for them if they're pooled now (a release puts that back: it keeps the points). A row paid before changes nothing.
 */
function payStatements(r: { user_id: string; mode: PointsMode; match: string; points: number }, now: number, nonce: string): Stmt[] {
  const { table, where } = ladderOf(r.mode);
  const key = "user_id = ? AND mode = ? AND match = ?";
  const mine = `EXISTS (SELECT 1 FROM rank_protection WHERE ${key} AND nonce = ? AND points > 0)`;
  const k = [r.user_id, r.mode, r.match] as const;
  const out = [
    stmt(
      `UPDATE rank_protection SET paid_at = ?, nonce = ?, points = CASE WHEN EXISTS (SELECT 1 FROM ${table} WHERE ${where} AND ladder IS NOT NULL) THEN points ELSE 0 END
       WHERE ${key} AND paid_at IS NULL`,
      now,
      nonce,
      r.user_id,
      ...k,
    ),
    stmt(`UPDATE ${table} SET ladder = ladder + ?, peak = MAX(COALESCE(peak, ladder), ladder + ?) WHERE ${where} AND ladder IS NOT NULL AND ${mine}`, r.points, r.points, r.user_id, ...k, nonce),
  ];
  if (r.mode === "1v1")
    out.push(
      stmt(
        `UPDATE anticheat_pool SET snap = json_set(snap, '$.ladder', json_extract(snap, '$.ladder') + ?,
           '$.peak', MAX(COALESCE(json_extract(snap, '$.peak'), json_extract(snap, '$.ladder')), json_extract(snap, '$.ladder') + ?))
         WHERE user_id = ? AND snap IS NOT NULL AND json_extract(snap, '$.ladder') IS NOT NULL AND ${mine}`,
        r.points,
        r.points,
        r.user_id,
        ...k,
        nonce,
      ),
    );
  return out;
}

/**
 * Pays what's owed for every ban that stands (the banned player's case still `banned`), oldest first, at most RANK_PROTECTION.payBatch
 * give-backs a run; each in its own batch, so one that fails leaves the rest paid and itself for the next run. Answers how many were
 * paid and how many points. The caller checks PAUSE_POINTS_BACK.
 */
export async function payPointsBack(sql: Sql, now: number, limit: number = RANK_PROTECTION.payBatch): Promise<{ paid: number; points: number; failed: number }> {
  const due = await sql.all<{ user_id: string; mode: PointsMode; match: string; points: number }>(
    `SELECT p.user_id, p.mode, p.match, p.points FROM rank_protection p JOIN fairplay_cases c ON c.user_id = p.cheater AND c.status = 'banned'
     WHERE p.paid_at IS NULL ORDER BY p.listed_at, p.user_id LIMIT ?`,
    limit,
  );
  let paid = 0;
  let points = 0;
  let failed = 0;
  for (const r of due) {
    const nonce = crypto.randomUUID();
    try {
      await sql.batch(payStatements(r, now, nonce));
      const row = await sql.first<{ nonce: string | null; points: number }>("SELECT nonce, points FROM rank_protection WHERE user_id = ? AND mode = ? AND match = ?", r.user_id, r.mode, r.match);
      if (row?.nonce === nonce && row.points > 0) {
        paid++;
        points += row.points;
      }
    } catch (e) {
      failed++;
      console.log(`rank protection: paying ${r.user_id} for ${r.mode} ${r.match} failed (${String(e)}); the next run tries again`);
    }
  }
  return { paid, points, failed };
}

/**
 * Pays what's owed now unless PAUSE_POINTS_BACK rests it (a person's ban on the review page; the 15-minute schedule). Never throws: what
 * isn't paid now waits for the next run.
 */
export async function payPointsBackNow(sql: Sql, env: object, now: number): Promise<void> {
  if (isPaused(env, "points-back", now)) return;
  const r = await payPointsBack(sql, now).catch((e: unknown) => (console.log(`rank protection: the run failed (${String(e)}); the next one tries again`), null));
  if (r?.paid) console.log(`rank protection: ${r.points} points given back in ${r.paid} matches`);
}

/** What a player was given back and hasn't been told yet: the points by mode (1 v 1 first), and the newest give-back's time. */
export interface PointsBackNotice {
  modes: { mode: PointsMode; points: number }[];
  /** The newest give-back shown (POST /api/rank-protection/seen marks up to it, so one paid meanwhile still shows next time). */
  upTo: number;
}

const ORDER: Record<PointsMode, number> = { "1v1": 0, crowd: 1, squads: 2 };

/** The player's notice, or null: their give-backs paid and not yet shown, summed by mode. */
export async function pointsBackNotice(sql: Sql, userId: string): Promise<PointsBackNotice | null> {
  const rows = await sql.all<{ mode: PointsMode; points: number; up_to: number }>(
    "SELECT mode, SUM(points) AS points, MAX(paid_at) AS up_to FROM rank_protection WHERE user_id = ? AND paid_at IS NOT NULL AND seen_at IS NULL AND points > 0 GROUP BY mode",
    userId,
  );
  if (!rows.length) return null;
  return { modes: rows.map((r) => ({ mode: r.mode, points: r.points })).sort((a, b) => ORDER[a.mode] - ORDER[b.mode]), upTo: Math.max(...rows.map((r) => r.up_to)) };
}

/** The player read their notice (its OK): every give-back paid by `upTo` is shown. */
export async function pointsBackSeen(sql: Sql, userId: string, upTo: number, now: number): Promise<void> {
  await sql.run("UPDATE rank_protection SET seen_at = ? WHERE user_id = ? AND paid_at IS NOT NULL AND paid_at <= ? AND seen_at IS NULL", now, userId, upTo);
}

/** A case's points back, for its page on /admin/fairplay: what's been given back and to how many players, and what waits. */
export async function pointsBackOf(sql: Sql, cheater: string): Promise<{ points: number; players: number; matches: number; waiting: number }> {
  const r = await sql.first<{ points: number | null; players: number; matches: number; waiting: number | null }>(
    `SELECT SUM(CASE WHEN paid_at IS NOT NULL THEN points ELSE 0 END) AS points, COUNT(DISTINCT CASE WHEN paid_at IS NOT NULL AND points > 0 THEN user_id END) AS players,
       SUM(CASE WHEN paid_at IS NOT NULL AND points > 0 THEN 1 ELSE 0 END) AS matches, SUM(CASE WHEN paid_at IS NULL THEN points ELSE 0 END) AS waiting
     FROM rank_protection WHERE cheater = ?`,
    cheater,
  );
  return { points: r?.points ?? 0, players: r?.players ?? 0, matches: r?.matches ?? 0, waiting: r?.waiting ?? 0 };
}

/** The player's give-backs for their download: when, which mode, how many points (never the match or who it was). */
export const pointsBackDownload = (sql: Sql, userId: string) =>
  sql.all<{ at: number; mode: PointsMode; points: number }>(
    "SELECT paid_at AS at, mode, points FROM rank_protection WHERE user_id = ? AND paid_at IS NOT NULL AND points > 0 ORDER BY paid_at, mode, match",
    userId,
  );

/**
 * Deleting an account (account-data.ts, before the ranked games and results lose its name): its own give-backs go. If fair play keeps
 * its case (banned, in review or pooled), what its opponents lost to it is listed first, paid if a person bans it; otherwise what it
 * owed and wasn't paid goes, and the give-backs paid already stop naming it.
 */
export function pointsBackErase(userId: string, keepCase: boolean, now: number): Stmt[] {
  return [
    ...(keepCase ? listOwed(userId, now) : [forgetOwed(userId), stmt("UPDATE rank_protection SET cheater = NULL WHERE cheater = ?", userId)]),
    stmt("DELETE FROM rank_protection WHERE user_id = ?", userId),
  ];
}
