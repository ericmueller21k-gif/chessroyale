import { SIGN_IN } from "@chessroyale/core";
import { getUser, guardRefused, keptIdentities, randomToken, sessionEnded, sha256, stillSo, stmt, typedGone, type SignInExtra, type Sql, type User } from "./accounts.ts";
import { fillNameKeys } from "./names.ts";
import { restoreCounts } from "./purchases.ts";
import { passwordOnlySql } from "./signed-in.ts";
import { foldName } from "./text-filter.ts";

/**
 * The way back in by an email typed at sign-up and never confirmed (Dec 24; docs/decisions/2026-12-24-sign-up.md). The address is kept on the
 * account (`typed_emails`) and opens nothing by itself. Once someone proves it's theirs (an emailed code, or Google), and no account has it
 * confirmed, they're asked for the username of the account that gave it, which we never show: an address can be mistyped, and then its real
 * holder is a stranger. The right one signs in, confirms the address, and ends the password and every session the account had.
 *
 * The step (`email_claims`) is one browser's, for SIGN_IN.claimMinutes, once. Wrong usernames are counted by address for a day.
 */

const DAY = 86_400_000;
const LIVE = SIGN_IN.claimMinutes * 60_000;

/** An account a typed address can open: a username and a password alone, neither closed nor banned. */
const CAN = `${passwordOnlySql("u.")} AND u.closed_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = u.id AND c.status = 'banned')`;

export interface EmailClaim {
  token_hash: string;
  email: string;
  /** The Google account that proved it, or null: an emailed code did. */
  google_sub: string | null;
  at: number;
}

/** Whether the username is to be asked for: an account gave the address, and none has it. */
export const claimable = async (sql: Sql, email: string): Promise<boolean> =>
  !!(await sql.first(
    `SELECT 1 AS x FROM typed_emails t JOIN users u ON u.id = t.user_id WHERE t.email = ?1 AND ${CAN} AND NOT EXISTS (SELECT 1 FROM users o WHERE o.email = ?1) LIMIT 1`,
    email,
  ));

/** Starts the step for the browser that proved the address: its token. */
export async function startClaim(sql: Sql, email: string, googleSub: string | null, now: number): Promise<string> {
  const token = randomToken();
  await sql.run("INSERT INTO email_claims (token_hash, email, google_sub, at) VALUES (?, ?, ?, ?)", await sha256(token), email, googleSub, now);
  return token;
}

/** The browser's step, while it lasts. */
export async function claimOf(sql: Sql, token: string | null, now: number): Promise<EmailClaim | null> {
  return token ? sql.first<EmailClaim>("SELECT token_hash, email, google_sub, at FROM email_claims WHERE token_hash = ? AND at > ?", await sha256(token), now - LIVE) : null;
}

/** Whether the address's wrong usernames for the day are used. */
export const claimCapped = async (sql: Sql, email: string, now: number): Promise<boolean> =>
  !!(await sql.first("SELECT 1 AS x FROM claim_tries WHERE email = ? AND since > ? AND n >= ?", email, now - DAY, SIGN_IN.claimWrongPerDay));

/** Counts a try before it's checked, in one statement, so tries at once can't share one. False: the day's are used. */
async function countClaimTry(sql: Sql, email: string, now: number): Promise<boolean> {
  return !!(await sql.first(
    `INSERT INTO claim_tries (email, n, since) VALUES (?1, 1, ?2)
     ON CONFLICT (email) DO UPDATE SET n = CASE WHEN since <= ?3 THEN 1 ELSE n + 1 END, since = CASE WHEN since <= ?3 THEN ?2 ELSE since END
     WHERE since <= ?3 OR n < ?4 RETURNING n`,
    email,
    now,
    now - DAY,
    SIGN_IN.claimWrongPerDay,
  ));
}

/**
 * The username typed at the step: its account, now the address's own, or why not. One batch: the address (and the Google account) joins it,
 * its password and sessions end, the address comes off every other account, and the step is spent.
 */
export async function claimByName(sql: Sql, claim: EmailClaim, name: string, now: number, db?: object): Promise<User | "wrong" | "capped" | "over"> {
  await fillNameKeys(sql, now, db);
  if (!(await countClaimTry(sql, claim.email, now))) return "capped";
  const found = await sql.first<{ id: string }>(
    `SELECT u.id FROM name_keys k JOIN typed_emails t ON t.user_id = k.user_id JOIN users u ON u.id = k.user_id WHERE k.key = ? AND t.email = ? AND ${CAN}`,
    foldName(name),
    claim.email,
  );
  if (!found) return "wrong";
  const mine = "EXISTS (SELECT 1 FROM email_claims WHERE token_hash = ?)";
  try {
    await sql.batch([
      // (Only while the step is unspent and the account is as it was read: another browser's step, or a way in added meanwhile, fails it all.)
      stillSo(`id = ? AND ${passwordOnlySql()} AND closed_at IS NULL AND ${mine}`, found.id, claim.token_hash),
      stmt("UPDATE users SET email = ?, google_sub = ?, pass_at = NULL, way_in_at = ? WHERE id = ?", claim.email, claim.google_sub, now, found.id),
      stmt("DELETE FROM passwords WHERE user_id = ?", found.id),
      stmt("DELETE FROM sessions WHERE user_id = ?", found.id),
      ...typedGone(claim.email, found.id),
      stmt("DELETE FROM email_claims WHERE email = ?", claim.email),
      stmt("DELETE FROM claim_tries WHERE email = ?", claim.email),
    ]);
  } catch (e) {
    // (The account changed or went, someone has the address now, or the step was used in another tab: nothing changed. Anything else is a real error.)
    if (!guardRefused(e) && (await claimable(sql, claim.email)) && (await sql.first("SELECT 1 AS x FROM email_claims WHERE token_hash = ?", claim.token_hash))) throw e;
    return "over";
  } finally {
    sessionEnded();
  }
  const user = await getUser(sql, found.id);
  // (Deleted in the same moment.)
  if (!user) return "over";
  await restoreCounts(sql, user, now);
  return keptIdentities(sql, user, now);
}

/** Ends the step for "Make a new account": what the sign-in goes on with, or null (used already, or its time is over). */
export async function claimNone(sql: Sql, claim: EmailClaim): Promise<{ kind: "google" | "email"; value: string; extra: SignInExtra } | null> {
  if (!(await sql.first("DELETE FROM email_claims WHERE token_hash = ? RETURNING email", claim.token_hash))) return null;
  return claim.google_sub ? { kind: "google", value: claim.google_sub, extra: { email: claim.email, link: true } } : { kind: "email", value: claim.email, extra: {} };
}

/** Steps and counts whose time is over go (the Worker's 15-minute schedule, index.ts). */
export const purgeClaims = (sql: Sql, now: number): Promise<void> =>
  sql.batch([stmt("DELETE FROM email_claims WHERE at <= ?", now - LIVE), stmt("DELETE FROM claim_tries WHERE since <= ?", now - DAY)]).then(() => undefined);
