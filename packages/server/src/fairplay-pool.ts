/**
 * HunChess AntiCheat's silent pool on the server (Eric, Dec 2; docs/decisions/2026-12-02-anticheat-unify.md; the rules: core anticheat
 * decide.ts; every number: FAIRPLAY.anticheat). A pooled player's case is `pool` (fairplay.ts setCase; matchmaking reads it); this module
 * keeps the pool's own row beside it:
 *   - `since` (pooled at), `again` (a pooling within `againDays` of a release: a person decides, no automatic release), `locked_at` (the
 *     lock: pooled until a person removes them, their own moves no longer scored);
 *   - `snap`: their ranked 1 v 1 record when pooled (rating, deviation, rank points, peak, streak; null: none yet), which any way out of
 *     the pool but a ban puts back (the pool's rating changes undone), and the level their pool games are read at (`level`, `above`: who
 *     they were when pooled, set as their first pool game settles: fairplay-duel.ts).
 * And the events Rank Protection will read (the next job: points back): `undone` for each ranked 1 v 1 pool game a release undid,
 * `confirmed` for each ban (a person's), `lifted` for each ban lifted. Nothing here pays anyone.
 */
import { pooledAgain } from "@chessroyale/anticheat";
import { stmt, type Sql, type Stmt } from "./accounts.ts";

/** How a person's (or the automatic) decision that takes a case out of the engine pool starts its log line (fairplay.ts RELEASE_WATCH reads it). */
export const RELEASED = "released from the engine pool";

/** A ranked 1 v 1 record as it stood when they were pooled. */
export interface PoolSnap {
  rating: number;
  rd: number;
  ladder: number | null;
  peak: number | null;
  streak: number;
}

/** A pooled player's row. */
export interface PoolRow {
  since: number;
  again: boolean;
  lockedAt: number | null;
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
  snap: string | null;
  level: number | null;
  above: number | null;
}

/** A pooled player's row (null: not pooled, or pooled before rows were kept: read as `since` their case's last change, never again or locked). */
export async function poolOf(sql: Sql, userId: string): Promise<PoolRow | null> {
  const r = await sql.first<Row>("SELECT since, again, locked_at, snap, level, above FROM anticheat_pool WHERE user_id = ?", userId);
  if (!r) return null;
  let snap: PoolSnap | null = null;
  try {
    snap = r.snap ? (JSON.parse(r.snap) as PoolSnap) : null;
  } catch {
    snap = null;
  }
  return { since: r.since, again: r.again === 1, lockedAt: r.locked_at, snap, level: r.level, above: r.above === 1 };
}

/** When their last release from the pool was (anyone's: the log's line), or null. */
export async function lastRelease(sql: Sql, userId: string): Promise<number | null> {
  return (await sql.first<{ at: number | null }>(`SELECT MAX(at) AS at FROM fairplay_log WHERE user_id = ? AND reason LIKE '${RELEASED}%'`, userId))?.at ?? null;
}

/**
 * Opens a player's pool row as their case enters the pool (setCase): their 1 v 1 record now, and whether this is a second pooling (within
 * `againDays` of a release). Answers `again`.
 */
export async function openPool(sql: Sql, userId: string, now: number): Promise<{ again: boolean }> {
  const again = pooledAgain(await lastRelease(sql, userId), now);
  const r = await sql.first<PoolSnap>("SELECT rating, rd, ladder, peak, streak FROM ranked_1v1 WHERE user_id = ?", userId);
  const snap = r ? JSON.stringify({ rating: r.rating, rd: r.rd, ladder: r.ladder, peak: r.peak, streak: r.streak }) : null;
  await sql.run(
    "INSERT OR REPLACE INTO anticheat_pool (user_id, since, again, locked_at, snap, level, above) VALUES (?, ?, ?, NULL, ?, NULL, NULL)",
    userId,
    now,
    again ? 1 : 0,
    snap,
  );
  return { again };
}

/**
 * A pooled player's row, made now if they have none (pooled before rows were kept, Dec 2: `since` their case's last change, their 1 v 1
 * record now as the one a release restores). The row as it stands.
 */
export async function adoptPool(sql: Sql, userId: string, since: number): Promise<PoolRow> {
  await sql.run(
    `INSERT OR IGNORE INTO anticheat_pool (user_id, since, again, locked_at, snap, level, above)
     SELECT ?1, ?2, 0, NULL, (SELECT json_object('rating', rating, 'rd', rd, 'ladder', ladder, 'peak', peak, 'streak', streak) FROM ranked_1v1 WHERE user_id = ?1), NULL, NULL`,
    userId,
    since,
  );
  return (await poolOf(sql, userId))!;
}

/** The level a pooled player's pool games are read at, set once (the first pool game to settle sets it). */
export async function setPoolLevel(sql: Sql, userId: string, level: number, above: boolean): Promise<void> {
  await sql.run("UPDATE anticheat_pool SET level = ?, above = ? WHERE user_id = ? AND level IS NULL", level, above ? 1 : 0, userId);
}

/** Locks a pooled player: pooled until a person removes them, their own moves no longer scored. Whether it locked them now. */
export async function lockPool(sql: Sql, userId: string, now: number): Promise<boolean> {
  return !!(await sql.first("UPDATE anticheat_pool SET locked_at = ? WHERE user_id = ? AND locked_at IS NULL RETURNING user_id", now, userId));
}

/** One event for Rank Protection (the next job). */
const event = (kind: "undone" | "confirmed" | "lifted", userId: string, now: number, o: { game?: string; opp?: string | null; points?: number | null; detail?: unknown } = {}): Stmt =>
  stmt(
    "INSERT INTO anticheat_events (at, kind, user_id, game, opp, points, detail) VALUES (?, ?, ?, ?, ?, ?, ?)",
    now,
    kind,
    userId,
    o.game ?? null,
    o.opp ?? null,
    o.points ?? null,
    o.detail === undefined ? null : JSON.stringify(o.detail),
  );

/**
 * Closes a player's pool row as their case leaves the pool (setCase). Any way out but a ban undoes the pool's rating changes: their ranked
 * 1 v 1 record goes back to the one they had when pooled (none: it goes), and each ranked game since is an `undone` event (its opponent and
 * the rank points it moved for them), in one batch. A ban keeps everything as it is (setCase's `confirmed` event names it).
 */
export async function closePool(sql: Sql, userId: string, now: number, how: "release" | "ban"): Promise<void> {
  const p = await poolOf(sql, userId);
  const writes: Stmt[] = [];
  if (p && how === "release") {
    const games = await sql.all<{ id: string; white_id: string; black_id: string; white_points: number | null; black_points: number | null; result: string }>(
      "SELECT id, white_id, black_id, white_points, black_points, result FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND ended_at > ?2 ORDER BY ended_at",
      userId,
      p.since,
    );
    for (const g of games) {
      const white = g.white_id === userId;
      writes.push(event("undone", userId, now, { game: g.id, opp: white ? g.black_id : g.white_id, points: white ? g.white_points : g.black_points, detail: { result: g.result, color: white ? "w" : "b" } }));
    }
    // (The record put back is read from the pool row inside this batch, before it goes: a Rank Protection give-back paid since the read
    // above raised the saved ladder, and is kept. The review of #1143, 9.)
    const snap = (k: string) => `(SELECT json_extract(snap, '$.${k}') FROM anticheat_pool WHERE user_id = ?1)`;
    writes.push(
      stmt(
        `UPDATE ranked_1v1 SET rating = ${snap("rating")}, rd = ${snap("rd")}, ladder = ${snap("ladder")}, peak = ${snap("peak")}, streak = ${snap("streak")}
         WHERE user_id = ?1 AND EXISTS (SELECT 1 FROM anticheat_pool WHERE user_id = ?1 AND snap IS NOT NULL)`,
        userId,
      ),
      stmt("DELETE FROM ranked_1v1 WHERE user_id = ?1 AND EXISTS (SELECT 1 FROM anticheat_pool WHERE user_id = ?1 AND snap IS NULL)", userId),
    );
  }
  writes.push(stmt("DELETE FROM anticheat_pool WHERE user_id = ?", userId));
  await sql.batch(writes);
}

/** The ban events (setCase): a ban is `confirmed` (with whether they were pooled or locked), lifting one `lifted`. */
export async function banEvent(sql: Sql, userId: string, kind: "confirmed" | "lifted", now: number, detail: unknown): Promise<void> {
  const e = event(kind, userId, now, { detail });
  await sql.run(e.sql, ...e.params);
}
