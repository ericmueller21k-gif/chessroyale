/**
 * What a limited account can't do (Eric, Dec 31: "everything still looks the same for them"; "We just disable trading on their account, just
 * plain and simple"; docs/decisions/2026-12-31-account-limits.md): trade or gift, be in a party or a private lobby (or the Hidden Boss's room's fight), or join
 * a Weekly Cup, from the stage FAIRPLAY.anticheat.limitsFrom names. Alone, with bots and in the open queues it plays and earns as anyone. Each refusal reads the account's state as it's asked (LIMITED), so a
 * lift turns everything back on by itself, with nothing to give back. The refusals are counted on the pool's row for the case page, and go
 * with it.
 */
import { stmt, type Sql, type Stmt } from "./accounts.ts";
import { LIMITED } from "./fairplay-schema.ts";
import { heldTradesOff } from "./trades.ts";

/** What was refused: a trade, or playing with chosen people (a party, a private lobby, the Hidden Boss's room). */
export type LimitKind = "trade" | "party";

/** Which of these accounts are limited now. */
export async function limitedAmong(sql: Sql, userIds: string[]): Promise<string[]> {
  if (!userIds.length) return [];
  return (await sql.all<{ id: string }>(`SELECT value AS id FROM json_each(?) WHERE ${LIMITED("value")}`, JSON.stringify(userIds))).map((r) => r.id);
}

/** Counts one refusal on the account's case page. */
export const countRefused = (sql: Sql, userId: string, kind: LimitKind): Promise<unknown> =>
  sql.run(`UPDATE anticheat_pool SET no_${kind} = COALESCE(no_${kind}, 0) + 1 WHERE user_id = ?`, userId);

/** Whether this account is refused playing with chosen people now, counted when it is. */
export async function partyLimited(sql: Sql, userId: string): Promise<boolean> {
  if (!(await limitedAmong(sql, [userId])).length) return false;
  await countRefused(sql, userId, "party");
  return true;
}

/**
 * As the limits begin (fairplay-pool.ts lockPool): the account's open trades end the usual way, both people's items where they were, and its
 * sign-ups for a Weekly Cup that hasn't started go. (A cup it's playing goes on: events.ts strikeLimited. A party: squads-do.ts, once its game
 * is over.)
 */
export const limitsBegin = (userId: string, now: number): Stmt[] => [
  heldTradesOff(userId, now),
  stmt(`DELETE FROM event_entries WHERE user_id = ?1 AND ${LIMITED("?1")} AND event_id IN (SELECT id FROM events WHERE status = 'scheduled' AND starts_at > ?2)`, userId, now),
];

/** The case page's line: since when the account is limited, and how often a trade, a party or a private lobby was refused. Null: it isn't. */
export async function limitsOf(sql: Sql, userId: string): Promise<{ since: number; trades: number; parties: number } | null> {
  const r = await sql.first<{ since: number; no_trade: number | null; no_party: number | null }>(
    `SELECT COALESCE(locked_at, since) AS since, no_trade, no_party FROM anticheat_pool WHERE user_id = ?1 AND ${LIMITED("?1")}`,
    userId,
  );
  return r && { since: r.since, trades: r.no_trade ?? 0, parties: r.no_party ?? 0 };
}

/** The trades and gifts a pooled account finished since its pooling (the case page's), newest first, 50 at most: with whom, and the copies each way. */
export const tradesSincePool = (sql: Sql, userId: string): Promise<{ at: number; id: string; name: string | null; gave: number; got: number }[]> =>
  sql.all(
    `SELECT t.ended_at AS at, CASE WHEN t.a = ?1 THEN t.b ELSE t.a END AS id, (SELECT name FROM users WHERE id = CASE WHEN t.a = ?1 THEN t.b ELSE t.a END) AS name,
       (SELECT COUNT(*) FROM trade_items i WHERE i.trade_id = t.id AND i.from_user = ?1) AS gave, (SELECT COUNT(*) FROM trade_items i WHERE i.trade_id = t.id AND i.from_user <> ?1) AS got
     FROM trades t WHERE t.status = 'done' AND (t.a = ?1 OR t.b = ?1) AND t.ended_at >= (SELECT since FROM anticheat_pool WHERE user_id = ?1) ORDER BY t.ended_at DESC LIMIT 50`,
    userId,
  );
