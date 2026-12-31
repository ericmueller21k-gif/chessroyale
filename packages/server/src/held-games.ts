/**
 * What an account's games earned while it was on hold (Eric, Dec 31; docs/decisions/2026-12-31-held-games.md; FAIRPLAY.anticheat.holdFrom).
 * A game played then pays nothing: its facts are kept here, one row a game and kind, and held-pay.ts pays them, once, when a person's
 * decision ends the hold. A review holds a game's coins only, the same way.
 *   - `game`: what xp.ts grantXp pays from (XP, coins, the daily reward, the streak, levels, quests);
 *   - `reward`: a placement's or a tower floor's crates (accounts.ts grantReward);
 *   - `drop`: a boss battle that could have dropped a token (boss-tokens.ts countBossBattle);
 *   - `etch`: what the game added to the etchings worn in it (scoresheets-store.ts countStatements).
 * This half only writes; nothing here pays, so the paying modules can include it without a cycle.
 */
import type { Sql, Stmt } from "./accounts.ts";
import { ON_HOLD } from "./fairplay-schema.ts";
import { ledgerAccount, type LedgerAccount } from "./ledger.ts";

export type HeldKind = "game" | "reward" | "drop" | "etch";

/** Thrown when a held game's pay finds the account on hold again: nothing was paid, and its rows wait. */
export class StillHeld extends Error {}

/** Whether what this account's games earn is held now. */
export const onHold = async (sql: Sql, userId: string): Promise<boolean> => !!(await sql.first<{ n: number }>(`SELECT ${ON_HOLD("?1")} AS n`, userId))?.n;

/** The account's ledger id (ledger.ts ledgerAccount) and whether it's on hold, in the one read. Null: no such account. */
export async function holdAccount(sql: Sql, userId: string): Promise<(LedgerAccount & { held: boolean }) | null> {
  const r = await sql.first<{ account: string; held: number }>(`SELECT account, ${ON_HOLD("?1")} AS held FROM ledger_accounts WHERE user_id = ?1`, userId);
  if (r) return { user: userId, account: r.account, held: !!r.held };
  const me = await ledgerAccount(sql, userId);
  return me && { ...me, held: await onHold(sql, userId) };
}

/** A held row, once per account, kind and key (`key`: the game's, or the ledger op it would have been). An account that's gone gets none. */
export const holdStatement = (userId: string, kind: HeldKind, key: string, at: number, facts: object): Stmt => ({
  sql: `INSERT INTO held_games (user_id, kind, key, at, facts) SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM users WHERE id = ?1) ON CONFLICT (user_id, kind, key) DO NOTHING`,
  params: [userId, kind, key, at, JSON.stringify(facts)],
});

export async function hold(sql: Sql, userId: string, kind: HeldKind, key: string, at: number, facts: object): Promise<void> {
  const s = holdStatement(userId, kind, key, at, facts);
  await sql.run(s.sql, ...s.params);
}

/** An account's held games, for its case page: how many, and since when. Null: none. */
export async function heldGamesOf(sql: Sql, userId: string): Promise<{ games: number; since: number } | null> {
  const r = await sql.first<{ n: number; since: number | null }>("SELECT SUM(kind = 'game') AS n, MIN(at) AS since FROM held_games WHERE user_id = ?", userId);
  return r?.since ? { games: r.n, since: r.since } : null;
}
