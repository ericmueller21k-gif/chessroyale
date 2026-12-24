/**
 * Whether an account is a signed-in one or a guest's: the one place that says so (Dec 24). An account has a way in: a confirmed email, a
 * Google account, or a username's password (`pass_at`, when it was set; the password itself is in `passwords`). A guest has none.
 *
 * Every check and every query uses these, never its own "email IS NOT NULL OR ...": a query that forgot the password would treat a
 * username's account as a guest's, down to the 90-day purge of idle guests. `signed-in.test.ts` fails on one written anywhere else.
 */
export interface WaysIn {
  email: string | null;
  google_sub: string | null;
  pass_at: number | null;
}

export const isSignedIn = (u: WaysIn | null | undefined): boolean => !!u && (!!u.email || !!u.google_sub || !!u.pass_at);

/** Whether an account has an email shown to be its holder's, which ranked 1 v 1 needs (Eric, Dec 24): confirmed by its code, or Google's. */
export const hasConfirmedEmail = (u: WaysIn | null | undefined): boolean => !!u && (!!u.email || !!u.google_sub);

/** isSignedIn in SQL, on a `users` row (`alias`: "u." where the query names the table so). */
export const signedInSql = (alias: "" | "u." = ""): string => `(${alias}email IS NOT NULL OR ${alias}google_sub IS NOT NULL OR ${alias}pass_at IS NOT NULL)`;
/** Whether a username's password is an account's only way in: no confirmed email and no Google (typed-emails.ts). */
export const passwordOnlySql = (alias: "" | "u." = ""): string => `(${alias}email IS NULL AND ${alias}google_sub IS NULL AND ${alias}pass_at IS NOT NULL)`;
/** Whether `?` is a signed-in account's id, as a condition. */
export const ACCOUNT_SIGNED_IN = `EXISTS (SELECT 1 FROM users WHERE id = ? AND ${signedInSql()})`;
