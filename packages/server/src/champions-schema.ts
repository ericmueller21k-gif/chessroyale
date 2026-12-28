import { isChroma, ownsChampion, type ChampionCopy, type ChampionWorn, type ChampionsState } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";

/**
 * Champions (champions.ts, Dec 21), in their own file so the schema's list (accounts.ts) needn't load the buy's code.
 *
 * `champions`: a champion in one of his colors, once per account (the primary key), so no buy can land one twice. A balance: only the
 * ledger writes it (leg.champion). `no_trade`: 1 for a copy never tradeable (as items.no_trade); a bought one is 0.
 *
 * `champion_on`: the one the account wears, in a chroma it owns or (`chroma` null) his own look; `colors`: "primary" or
 * "secondary", which of that look's two colorings. No row: the God King.
 */
export const CHAMPIONS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS champions (
    user_id TEXT NOT NULL,
    champion TEXT NOT NULL,
    chroma TEXT NOT NULL,
    got_at INTEGER NOT NULL,
    no_trade INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, champion, chroma)
  )`,
  `CREATE TABLE IF NOT EXISTS champion_on (
    user_id TEXT PRIMARY KEY,
    champion TEXT NOT NULL,
    chroma TEXT,
    colors TEXT NOT NULL
  )`,
];

/** An account's champions and the one it wears, in one read (the shop's state carries it, and home waits on that). */
export async function championsOf(sql: Sql, userId: string): Promise<ChampionsState> {
  const rows = await sql.all<{ worn: number; champion: string; chroma: string | null; n: number | string; no_trade: number }>(
    `SELECT 0 AS worn, champion, chroma, got_at AS n, no_trade FROM champions WHERE user_id = ?1
     UNION ALL SELECT 1, champion, chroma, colors, 0 FROM champion_on WHERE user_id = ?1 ORDER BY worn, n, champion, chroma`,
    userId,
  );
  const owned = rows.flatMap((r): ChampionCopy[] => (!r.worn && isChroma(r.chroma) ? [{ champion: r.champion, chroma: r.chroma, ...(r.no_trade ? { noTrade: true as const } : {}) }] : []));
  const on = rows.find((r) => r.worn);
  const chroma = isChroma(on?.chroma) ? on.chroma : null;
  return { owned, on: on && ownsChampion(owned, on.champion, chroma) ? { champion: on.champion, chroma, colors: on.n === "secondary" ? "secondary" : "primary" } : null };
}

/**
 * From the champion an account wears (`o`), only one it owns: in that chroma, or his own look with any copy of him (core's ownsChampion).
 * For a statement that reads what players wear into a 1 v 1.
 */
export const WORN_CHAMPION = `FROM champion_on o WHERE EXISTS (SELECT 1 FROM champions c WHERE c.user_id = o.user_id AND c.champion = o.champion AND (o.chroma IS NULL OR c.chroma = o.chroma))`;
export const championWorn = (r: { champion: string; chroma: string | null; colors: string }): ChampionWorn => ({
  champion: r.champion,
  chroma: isChroma(r.chroma) ? r.chroma : null,
  colors: r.colors === "secondary" ? "secondary" : "primary",
});
/** The champions several players wear, in one read. Missing from the map: the God King. */
export async function championsWornBy(sql: Sql, userIds: readonly string[]): Promise<Map<string, ChampionWorn>> {
  if (!userIds.length) return new Map();
  const rows = await sql.all<{ user_id: string; champion: string; chroma: string | null; colors: string }>(
    `SELECT o.user_id, o.champion, o.chroma, o.colors ${WORN_CHAMPION} AND o.user_id IN (SELECT value FROM json_each(?))`,
    JSON.stringify(userIds),
  );
  return new Map(rows.map((r) => [r.user_id, championWorn(r)]));
}
