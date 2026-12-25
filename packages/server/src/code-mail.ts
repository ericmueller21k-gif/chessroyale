import { SERVER_LINES, SIGN_IN, SUPPORT_EMAIL, shownCode } from "@chessroyale/core";
import { CODE_LINES, startEmailCode, type Sql } from "./accounts.ts";
import type { AccountEnv } from "./api.ts";

/**
 * The emailed codes' sending, for sign-in (api.ts) and the trade check (trade-check.ts): the same sender, limits and codes
 * (accounts.ts startEmailCode), each with its own row and words, so a code for one never works for the other.
 */

/** The key codes are hashed with (AccountEnv.SIGNIN_KEY, else RESEND_API_KEY), or null where neither is set. */
export const codeKey = (env: AccountEnv): string | null => env.SIGNIN_KEY || env.RESEND_API_KEY || null;

/** A code as its email shows it, whether it's a long one, and the sentence that says why it is ("" for a 6-digit one). */
export interface CodeWords {
  shown: string;
  long: boolean;
  why: string;
}

/**
 * Emails a code to `to`, by its limits. `row`: the email_codes row it's kept under (the address for a sign-in code). What the page is told
 * says nothing about any account.
 */
export async function mailCode(
  sql: Sql,
  env: AccountEnv,
  fetcher: typeof fetch,
  o: { to: string; row: string; now: number; words: (c: CodeWords) => { subject: string; text: string; html: string } },
): Promise<{ status: number; body: Record<string, unknown> }> {
  const started = await startEmailCode(sql, o.row, o.now, codeKey(env)!);
  if (!started.ok) return { status: 429, body: { message: started.message } };
  // (The hour's emails are used, and the newest code still works: no email, and the app asks for that code.)
  // (`long`: the code is a long one, past the address's wrong codes for the day: the app's field takes it. docs/decisions/2026-12-03-long-codes.md.)
  const long = started.long ? { long: true } : {};
  if (started.code === null) return { status: 200, body: { ok: true, sent: false, message: CODE_LINES.keep, ...long } };
  const why = started.long ? " Someone tried wrong codes for this address today, so this code is longer than usual." : "";
  const sent = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.EMAIL_FROM ?? "HunChess <login@hunchess.com>", to: [o.to], ...o.words({ shown: shownCode(started.code), long: started.long, why }) }),
  });
  if (!sent.ok) return { status: 502, body: { message: SERVER_LINES.emailFailed } };
  return { status: 200, body: { ok: true, ...long } };
}

/** The code in an email's HTML: big, spaced for its length. */
export const bigCode = (c: CodeWords): string => `<p style="font-size:28px;font-weight:800;letter-spacing:${c.long ? 3 : 6}px">${c.shown}</p>`;

/** The trade check's email (`n`: the copies received this week). `password`: the account has one to change (one that signs in with Google may not). */
export const checkMail =
  (n: number, password: boolean) =>
  (c: CodeWords): { subject: string; text: string; html: string } => {
    const came = `${n} ${n === 1 ? "item" : "items"} came to your HunChess account in trades and gifts this week. To keep trading, enter this code in the trade:`;
    const lasts = `It works for ${SIGN_IN.codeMinutes} minutes.${c.why}`;
    const notYou = `If this isn't you, don't enter the code or give it to anyone. ${password ? `Change your password in Settings and email ${SUPPORT_EMAIL}.` : `Email ${SUPPORT_EMAIL} and we'll help you secure your account.`}`;
    return {
      subject: "Is this you trading?",
      text: `Is this you trading?\n\n${came} ${c.shown}\n\n${lasts}\n\n${notYou}`,
      html: `<p><b>Is this you trading?</b></p><p>${came}</p>${bigCode(c)}<p>${lasts}</p><p>${notYou}</p>`,
    };
  };
