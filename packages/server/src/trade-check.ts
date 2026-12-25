import { TRADES, checkNeeded, type TradeCheck } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";

/**
 * The emailed check on trades (Eric, Dec 25; docs/decisions/2026-12-25-trade-check.md; the rule: core trades.ts checkNeeded). An account that
 * trades and gifts brought TRADES.checkEvery copies in TRADES.checkDays days confirms with a code emailed to it before one brings it more.
 * trades.ts asks it at the offer, at Ready and each confirmation, and in the move's own batch.
 *
 * What was received is read from the ledger (a trade's legs into the account), so nothing keeps a count of its own. A copy an admin's
 * reversal took back out doesn't count. Each check passed is a row here, and only what came after the newest one counts.
 * (Only types come from accounts.ts: it imports this file's schema while it loads.)
 */
export const TRADE_CHECK_SCHEMA = [
  // One row a check passed: when, the copies received that week (`n`), and the trade that waited for it.
  `CREATE TABLE IF NOT EXISTS trade_checks (
    user_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    n INTEGER NOT NULL,
    trade_id TEXT NOT NULL,
    PRIMARY KEY (user_id, at)
  )`,
  `CREATE INDEX IF NOT EXISTS trade_checks_at ON trade_checks (at)`,
];

const DAY = 86_400_000;
const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

/**
 * The copies trades brought a user since a time, in SQL (`user`: a column or `?`; `since`: SQL). By the ledger's index on account, reason
 * and time. A copy the same trade's reversal took back out isn't one.
 */
const received = (user: string, since: string) =>
  `(SELECT COUNT(*) FROM ledger l WHERE l.account = (SELECT account FROM ledger_accounts WHERE user_id = ${user}) AND l.reason = 'trade' AND l.created_at > ${since} AND l.delta > 0
    AND NOT EXISTS (SELECT 1 FROM ledger r WHERE r.account = l.account AND r.reason = 'trade-reversal' AND r.created_at >= l.created_at AND r.source_id = l.source_id AND r.asset_id = l.asset_id AND r.delta < 0))`;
/** When the count began: the week's start, or the newest check passed in it. */
const countFrom = (user: string, week: string) => `MAX(${week}, COALESCE((SELECT MAX(at) FROM trade_checks WHERE user_id = ${user}), 0))`;

const weekStart = (now: number) => now - TRADES.checkDays * DAY;

/** The check each side of an open trade has to pass before the trade brings it its copies (null: none), in one read. */
export async function tradeChecks(sql: Sql, t: { id: string; a: string; b: string }, now: number): Promise<{ a: TradeCheck | null; b: TradeCheck | null }> {
  const side = (u: string) => `(SELECT COUNT(*) FROM trade_items WHERE trade_id = ?1 AND from_user <> ${u})`;
  const r = await sql.first<Record<"a_coming" | "b_coming" | "a_since" | "b_since" | "a_week" | "b_week", number>>(
    `SELECT ${side("?2")} AS a_coming, ${side("?3")} AS b_coming, ${received("?2", countFrom("?2", "?4"))} AS a_since, ${received("?3", countFrom("?3", "?4"))} AS b_since,
       ${received("?2", "?4")} AS a_week, ${received("?3", "?4")} AS b_week`,
    t.id,
    t.a,
    t.b,
    weekStart(now),
  );
  return { a: checkNeeded(r!.a_since, r!.a_week, r!.a_coming), b: checkNeeded(r!.b_since, r!.b_week, r!.b_coming) };
}

/** The check a user has to pass before an offer brings them `coming` copies, or null. */
export async function offerCheck(sql: Sql, userId: string, coming: number, now: number): Promise<TradeCheck | null> {
  if (!coming) return null;
  const r = await sql.first<{ since: number; week: number }>(`SELECT ${received("?1", countFrom("?1", "?2"))} AS since, ${received("?1", "?2")} AS week`, userId, weekStart(now));
  return checkNeeded(r!.since, r!.week, coming);
}

/**
 * The rule in the move's own batch (trades.ts moveStatements): each account's copies received since its count began, with the ones the
 * trade brings it (`coming`), stay within TRADES.checkEvery. And no check passed at this request's time or after it, or these copies would
 * be dated before the check and never counted: the confirmation is asked for again.
 */
export function withinChecks(coming: ReadonlyMap<string, number>, now: number): { sql: string; params: unknown[] } {
  const each = [...coming].filter(([, n]) => n > 0);
  return {
    sql: each.map(() => `${received("?", countFrom("?", "?"))} + ? <= ? AND NOT EXISTS (SELECT 1 FROM trade_checks WHERE user_id = ? AND at >= ?)`).join(" AND ") || "1",
    params: each.flatMap(([user, n]) => [user, weekStart(now), user, n, TRADES.checkEvery, user, now]),
  };
}

/**
 * Whether the emailed check holds a `trades` row for its side `x` (SQL in a statement over `trades`): the trade brings them copies, and with
 * those the ones received since their count began go past TRADES.checkEvery.
 */
export function heldByCheck(x: "a" | "b", now: number): { sql: string; params: unknown[] } {
  const coming = `(SELECT COUNT(*) FROM trade_items i WHERE i.trade_id = trades.id AND i.from_user <> trades.${x})`;
  return { sql: `(${coming} > 0 AND ${received(`trades.${x}`, countFrom(`trades.${x}`, "?"))} + ${coming} > ?)`, params: [weekStart(now), TRADES.checkEvery] };
}

/**
 * After a move (its own batch, `ours`): each open trade the check now holds for one of `receivers` loses their Ready, and both confirmations
 * as when anyone takes Ready back. So passing the check in one trade never goes on with another by what was pressed before it.
 */
export const clearHeld = (receivers: readonly string[], now: number, ours: { sql: string; params: unknown[] }): Stmt[] =>
  (["a", "b"] as const).map((x) => {
    const held = heldByCheck(x, now);
    return stmt(
      `UPDATE trades SET ${x}_ready = 0, a_ok = 0, b_ok = 0 WHERE status = 'open' AND ${x} IN (SELECT value FROM json_each(?)) AND ${x}_ready > 0 AND ${held.sql} AND ${ours.sql}`,
      JSON.stringify(receivers),
      ...held.params,
      ...ours.params,
    );
  });

/** The code's row in email_codes: its own purpose, never an address (a space), so a sign-in code and this one never work for each other. */
const CODE_ROW = "trade check ";
export const checkCodeRow = (email: string): string => CODE_ROW + email;

/** The code already emailed for a user's check, if it still works: how long ago it was sent, and whether it's a long one. */
export async function codeOut(sql: Sql, userId: string, now: number): Promise<Pick<TradeCheck, "sent" | "long">> {
  const c = await sql.first<{ sent_at: number; code_long: number | null }>(
    "SELECT sent_at, code_long FROM email_codes WHERE email = (SELECT ? || email FROM users WHERE id = ?) AND code_seed IS NOT NULL AND expires_at >= ?",
    CODE_ROW,
    userId,
    now,
  );
  return c ? { sent: Math.max(0, now - c.sent_at), ...(c.code_long === 1 ? { long: true as const } : {}) } : {};
}

/** Whether an account has a password (its check's email says to change it, or not: code-mail.ts checkMail). */
export const hasPassword = async (sql: Sql, userId: string): Promise<boolean> => !!(await sql.first("SELECT 1 FROM passwords WHERE user_id = ?", userId));

/** The copies trades and gifts brought an account in the last TRADES.checkDays days. */
export const receivedThisWeek = async (sql: Sql, userId: string, now: number): Promise<number> =>
  (await sql.first<{ n: number }>(`SELECT ${received("?1", "?2")} AS n`, userId, weekStart(now)))!.n;

/** Keeps a check passed: the count starts again from now. */
export const checkPassed = (sql: Sql, userId: string, tradeId: string, now: number): Promise<void> =>
  sql.run(`INSERT INTO trade_checks (user_id, at, n, trade_id) SELECT ?1, ?3, ${received("?1", "?2")}, ?4 WHERE 1 ON CONFLICT (user_id, at) DO NOTHING`, userId, weekStart(now), now, tradeId);

/** Checks kept as long as a finished trade's record (TRADES.keepDays), for pruneTrades' batch. */
export const pruneChecks = (now: number): Stmt => stmt("DELETE FROM trade_checks WHERE at < ?", now - TRADES.keepDays * DAY);

/** "Download my data": each check passed, and when the newest code was sent (never the code). */
export const checksDownload = async (sql: Sql, u: { id: string; email: string | null }) => ({
  passed: await sql.all("SELECT at, n AS items FROM trade_checks WHERE user_id = ? ORDER BY at", u.id),
  code: u.email ? await sql.first("SELECT sent_at, expires_at, attempts FROM email_codes WHERE email = ?", checkCodeRow(u.email)) : null,
});
export const checksErase = (u: { id: string; email: string | null }): Stmt[] => [
  stmt("DELETE FROM trade_checks WHERE user_id = ?", u.id),
  ...(u.email ? [stmt("DELETE FROM email_codes WHERE email = ?", checkCodeRow(u.email))] : []),
];

/** An account on the Payments tab's list, with its checks' trades (newest first). */
export interface CheckedRow {
  user_id: string;
  name: string | null;
  checks: number;
  latest: number;
  trades: string[];
}

/** The accounts that passed TRADES.checkListed checks or more in TRADES.checkListDays days, the newest check first. A list only. */
export async function checkedAccounts(sql: Sql, now: number, limit: number, offset: number): Promise<CheckedRow[]> {
  const since = now - TRADES.checkListDays * DAY;
  const rows = await sql.all<Omit<CheckedRow, "trades">>(
    // (`+`: read by the index on `at`, those days' rows only, never every check kept in the primary key's order.)
    `SELECT c.user_id, u.name, COUNT(*) AS checks, MAX(c.at) AS latest FROM trade_checks c LEFT JOIN users u ON u.id = c.user_id
     WHERE c.at > ? GROUP BY +c.user_id HAVING COUNT(*) >= ? ORDER BY latest DESC, c.user_id LIMIT ? OFFSET ?`,
    since,
    TRADES.checkListed,
    limit,
    offset,
  );
  const trades = await sql.all<{ user_id: string; trade_id: string }>(
    "SELECT user_id, trade_id FROM trade_checks WHERE user_id IN (SELECT value FROM json_each(?)) AND at > ? ORDER BY at DESC",
    JSON.stringify(rows.map((r) => r.user_id)),
    since,
  );
  return rows.map((r) => ({ ...r, trades: [...new Set(trades.filter((t) => t.user_id === r.user_id).map((t) => t.trade_id))] }));
}
