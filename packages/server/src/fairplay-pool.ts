/**
 * HunChess AntiCheat's silent pool on the server (Eric, Dec 2; docs/decisions/2026-12-02-anticheat-unify.md; the rules: core anticheat
 * decide.ts; every number: FAIRPLAY.anticheat). A pooled player's case is `pool` (fairplay.ts setCase; matchmaking reads it); this module
 * keeps the pool's own row beside it:
 *   - `since` (pooled at), `again` (a pooling within `againDays` of a release: a person decides, no automatic release), `locked_at` (the
 *     lock: pooled until a person removes them, their own moves no longer scored);
 *   - `mode`: the detection that pooled them, whose own rule may release them (the #1139 review's M1): "1v1" (1 v 1's review level: its
 *     pool games' read, fairplay-duel.ts poolAct), "crowd" (the crowd's ban level or the new-account rule, over 50 v 50, raids and Squads:
 *     "Looks human now", fairplay.ts crowdPoolAct); null for a person (a pooling from a review, evasion, a row adopted from before Dec 2).
 *     The lock is any mode's;
 *   - `snap`: their ranked 1 v 1 record when pooled (rating, deviation, rank points, peak, streak; null: none yet), taken at `snap_at`, which
 *     any way out of the pool but a ban puts back (the pool's rating changes undone), and the level their pool games are read at (`level`,
 *     `above`: who they were when pooled, set as their first pool game settles: fairplay-duel.ts).
 * And the events Rank Protection reads (server rank-protection.ts, #1143): `undone` for each ranked 1 v 1 game a release undid (a pool
 * game's opponent there is never paid: the release gave the points back). Nothing here pays anyone.
 */
import { stmt, type Sql, type Stmt } from "./accounts.ts";

/** How a person's (or the automatic) decision that takes a case out of the engine pool starts its log line (fairplay.ts RELEASE_WATCH reads it). */
export const RELEASED = "released from the engine pool";
/** What the log's line starts with once a pooled player has played `release.personAfterGames` read pool games with no lock or release. */
export const STILL_POOLED = "still pooled after";

/** A ranked 1 v 1 record as it stood when they were pooled. */
export interface PoolSnap {
  rating: number;
  rd: number;
  ladder: number | null;
  peak: number | null;
  streak: number;
}

/** The detection that pooled a player (its own rule may release them), or null: a person decides. */
export type PoolMode = "1v1" | "crowd";

/** A pooled player's row. */
export interface PoolRow {
  since: number;
  again: boolean;
  lockedAt: number | null;
  mode: PoolMode | null;
  /** Their 1 v 1 record when pooled (null: they had none). */
  snap: PoolSnap | null;
  /** The level their pool games are read at, and whether it's past Maia's range (null: not set yet). */
  level: number | null;
  above: boolean;
}

interface Row {
  since: number;
  again: number;
  locked_at: number | null;
  mode: string | null;
  snap: string | null;
  level: number | null;
  above: number | null;
}

/** A pooled player's row (null: not pooled, or pooled before rows were kept: read as `since` their case's last change, never again or locked). */
export async function poolOf(sql: Sql, userId: string): Promise<PoolRow | null> {
  const r = await sql.first<Row>("SELECT since, again, locked_at, mode, snap, level, above FROM anticheat_pool WHERE user_id = ?", userId);
  if (!r) return null;
  let snap: PoolSnap | null = null;
  try {
    snap = r.snap ? (JSON.parse(r.snap) as PoolSnap) : null;
  } catch {
    snap = null;
  }
  const mode = r.mode === "1v1" || r.mode === "crowd" ? r.mode : null;
  return { since: r.since, again: r.again === 1, lockedAt: r.locked_at, mode, snap, level: r.level, above: r.above === 1 };
}

/** When their last release from the pool was (anyone's: the log's line), or null. */
export async function lastRelease(sql: Sql, userId: string): Promise<number | null> {
  return (await sql.first<{ at: number | null }>(`SELECT MAX(at) AS at FROM fairplay_log WHERE user_id = ? AND reason LIKE '${RELEASED}%'`, userId))?.at ?? null;
}

const SNAP = "(SELECT json_object('rating', rating, 'rd', rd, 'ladder', ladder, 'peak', peak, 'streak', streak) FROM ranked_1v1 WHERE user_id = ?1)";

/**
 * Opens a player's pool row as their case enters the pool (in setCase's batch): the detection that pooled them (`mode`; null: a person
 * decides), their 1 v 1 record now, and whether this is a second pooling (within `againDays` of a release).
 */
export const openPoolWrite = (userId: string, now: number, mode: PoolMode | null, again: boolean): Stmt =>
  stmt(
    `INSERT OR REPLACE INTO anticheat_pool (user_id, since, again, locked_at, mode, snap, snap_at, level, above) SELECT ?1, ?2, ?3, NULL, ?4, ${SNAP}, ?2, NULL, NULL`,
    userId,
    now,
    again ? 1 : 0,
    mode,
  );

/**
 * A pooled player's row, made now if they have none (pooled before rows were kept, Dec 2: `since` their case's last change, no mode (a
 * person releases them, as before), their 1 v 1 record now as the one a release restores, `snap_at` now). The row as it stands; null once
 * their case has left the pool.
 */
export async function adoptPool(sql: Sql, userId: string, since: number, now: number): Promise<PoolRow | null> {
  await sql.run(
    `INSERT OR IGNORE INTO anticheat_pool (user_id, since, again, locked_at, mode, snap, snap_at, level, above)
     SELECT ?1, ?2, 0, NULL, NULL, ${SNAP}, ?3, NULL, NULL WHERE EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ?1 AND status = 'pool')`,
    userId,
    since,
    now,
  );
  return poolOf(sql, userId);
}

/** The level a pooled player's pool games are read at, set once (the first pool game to settle sets it). */
export async function setPoolLevel(sql: Sql, userId: string, level: number, above: boolean): Promise<void> {
  await sql.run("UPDATE anticheat_pool SET level = ?, above = ? WHERE user_id = ? AND level IS NULL", level, above ? 1 : 0, userId);
}

/** Logs, once a stay, that a pooled player's games have settled nothing either way (`games` read): a person looks (admin.ts longPooled). */
export async function notePooled(sql: Sql, userId: string, since: number, games: number, now: number): Promise<void> {
  await sql.run(
    `INSERT INTO fairplay_log (user_id, at, action, by, reason) SELECT ?1, ?2, 'note', 'anticheat', ?3
     WHERE EXISTS (SELECT 1 FROM anticheat_pool WHERE user_id = ?1 AND locked_at IS NULL) AND NOT EXISTS (SELECT 1 FROM fairplay_log WHERE user_id = ?1 AND at >= ?4 AND reason LIKE '${STILL_POOLED}%')`,
    userId,
    now,
    `${STILL_POOLED} ${games} games read, neither locked nor released: a person decides`,
    since,
  );
}

/** Locks a pooled player: pooled until a person removes them, their own moves no longer scored. Whether it locked them now. */
export async function lockPool(sql: Sql, userId: string, now: number): Promise<boolean> {
  const locked = !!(await sql.first("UPDATE anticheat_pool SET locked_at = ? WHERE user_id = ? AND locked_at IS NULL RETURNING user_id", now, userId));
  // (Their moves are no longer scored, so the two-game rule's note, whose next games our program reads first, goes.)
  if (locked) await sql.run("DELETE FROM fairplay_duel_noticed WHERE user_id = ?", userId);
  return locked;
}

/**
 * Closes a player's pool row as their case leaves the pool (setCase), in one batch whose every write needs the row (the #1139 review's m1:
 * two ways out at once, a device's post and a deep read, say, undo the pool once). Any way out but a ban undoes the pool's rating changes:
 * their ranked 1 v 1 record goes back to the one they had at `snap_at` (none: it goes), and each ranked game since is an `undone` event (its
 * opponent and the rank points it moved for them; only games after `snap_at`, whose rating it puts back: the review's n1). A ban keeps
 * everything as it is (Rank Protection lists what they took, server rank-protection.ts).
 */
export const closePool = (sql: Sql, userId: string, now: number, how: "release" | "ban"): Promise<void> => sql.batch(closePoolWrites(userId, now, how));
export function closePoolWrites(userId: string, now: number, how: "release" | "ban"): Stmt[] {
  const row = "EXISTS (SELECT 1 FROM anticheat_pool WHERE user_id = ?1)";
  const snap = (k: keyof PoolSnap) => `(SELECT json_extract(snap, '$.${k}') FROM anticheat_pool WHERE user_id = ?1)`;
  const writes: Stmt[] =
    how === "ban"
      ? []
      : [
          stmt(
            `INSERT INTO anticheat_events (at, kind, user_id, game, opp, points, detail)
             SELECT ?2, 'undone', ?1, g.id, CASE WHEN g.white_id = ?1 THEN g.black_id ELSE g.white_id END, CASE WHEN g.white_id = ?1 THEN g.white_points ELSE g.black_points END,
               json_object('result', g.result, 'color', CASE WHEN g.white_id = ?1 THEN 'w' ELSE 'b' END)
             FROM ranked_1v1_games g JOIN anticheat_pool p ON p.user_id = ?1
             WHERE (g.white_id = ?1 OR g.black_id = ?1) AND g.event IS NULL AND g.unrated IS NULL AND g.ended_at > MAX(p.since, COALESCE(p.snap_at, p.since)) ORDER BY g.ended_at`,
            userId,
            now,
          ),
          stmt(
            `UPDATE ranked_1v1 SET rating = ${snap("rating")}, rd = ${snap("rd")}, ladder = ${snap("ladder")}, peak = ${snap("peak")}, streak = ${snap("streak")}
             WHERE user_id = ?1 AND EXISTS (SELECT 1 FROM anticheat_pool WHERE user_id = ?1 AND snap IS NOT NULL)`,
            userId,
          ),
          stmt(`DELETE FROM ranked_1v1 WHERE user_id = ?1 AND ${row} AND (SELECT snap FROM anticheat_pool WHERE user_id = ?1) IS NULL`, userId),
        ];
  return [...writes, stmt("DELETE FROM anticheat_pool WHERE user_id = ?1", userId)];
}
