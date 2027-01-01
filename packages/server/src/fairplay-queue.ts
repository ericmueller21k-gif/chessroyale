/**
 * The deep check's queue of 1 v 1 games (fairplay-duel.ts), as the games' rows keep it: each waiting side's tier (`checked.<side>.t`, core
 * duelDeepTier: 0 first) and the row's place, `server_wait`. Its own module, so a case or a report that moves a player's waiting games up
 * (fairplay.ts) and the queue itself share one piece of SQL.
 */
import { stmt, type Stmt } from "./accounts.ts";

/** The values `server_wait` takes for a waiting side: its tier (core duelDeepTier, 0 to 3) + 1. */
export const WAIT_TIERS = [1, 2, 3, 4] as const;

/** A row's `server_wait` from its sides: the most urgent waiting side's tier + 1, 0 when neither waits. */
export const SERVER_WAIT_SQL = `CASE WHEN json_extract(checked, '$.w.want') IS NULL AND json_extract(checked, '$.b.want') IS NULL THEN 0 ELSE MIN(
  CASE WHEN json_extract(checked, '$.w.want') IS NULL THEN 9 ELSE COALESCE(json_extract(checked, '$.w.t'), 3) END,
  CASE WHEN json_extract(checked, '$.b.want') IS NULL THEN 9 ELSE COALESCE(json_extract(checked, '$.b.t'), 3) END) + 1 END`;

/**
 * Moves a player's waiting sides up to `tier` (a side already there or above keeps its own): every one of them, or only `match`'s. For what
 * comes after a game settled: a case (0 for review and the pool, 1 for watch) or a report (0). The deep check's list looks through the
 * newest games of each tier alone, so a waiting game is found by its tier, whatever its age.
 */
export const raiseWaits = (userId: string, tier: 0 | 1, match: string | null = null): Stmt[] =>
  (["w", "b"] as const).map((c) =>
    stmt(
      `UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}.t', ${tier}), server_wait = MIN(server_wait, ${tier + 1})
       WHERE ${c === "w" ? "white_id" : "black_id"} = ?1 AND server_wait > 0 AND json_extract(checked, '$.${c}.want') IS NOT NULL
         AND COALESCE(json_extract(checked, '$.${c}.t'), 3) > ${tier} AND (?2 IS NULL OR substr(id, 1, 5) = ?2)`,
      userId,
      match,
    ),
  );
