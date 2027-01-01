/**
 * Messages to us from the form at /contact (docs/decisions/2026-12-31-contact-form.md): saved here, listed under "Needs you" (needs.ts), and
 * answered by email by a person (needs-admin.ts). Signed in, the answer goes to the account's own email; signed out, or with no confirmed
 * email, to the address typed in the form, which nobody has checked.
 *
 * What a player writes is shown as text only, and never leaves for Discord, a log line or another program.
 */
import { CONTACT_FORM, SERVER_LINES, SUPPORT_EMAIL, type ContactTopic } from "@chessroyale/core";
import { cleanEmail, d1Sql, ensureSchema, getUser, type Sql } from "./accounts.ts";
import { SESSION_COOKIE, isSignedIn, readCookie, type AccountEnv } from "./api.ts";
import { readCapped } from "./body.ts";
import { moreToRead } from "./fairplay-deep.ts";
import { caseOf, onReleaseWatch } from "./fairplay.ts";
import { TOO_MANY, callerNetwork, isSessionToken, problemLimited } from "./limits.ts";
import { cachedUserId } from "./presence.ts";
import { crossSite } from "./problems.ts";

const DAY = 86_400_000;
const F = CONTACT_FORM;

export interface ContactMessage {
  id: number;
  at: number;
  topic: ContactTopic;
  message: string;
  lang: string | null;
  user_id: string | null;
  email: string | null;
  status: "open" | "answered" | "spam";
  checks: number;
  answer: string | null;
  sending_at: number | null;
  tries: number;
  key_at: number | null;
  done_at: number | null;
  done_by: string | null;
}

export const topicOf = (id: unknown) => F.topics.find((t) => t.id === id) ?? null;
/** When a message should be answered by. */
export const contactDue = (m: Pick<ContactMessage, "at" | "topic">): number => m.at + (topicOf(m.topic)?.dueDays ?? 7) * DAY;

/** Text as kept: line breaks as \n, no other control character, cut to `max`. */
const cleanText = (v: unknown, max: number): string =>
  typeof v === "string"
    ? v
        .replace(/\r\n?/g, "\n")
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
        .trim()
        .slice(0, max)
        .trim()
    : "";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

/**
 * POST /api/contact {topic, message, email?, lang?} → {ok}. Anyone may send one. 415 unless JSON and 403 from another site's page
 * (crossSite), 413 past `maxBytes`, 429 past the limits, 400 with a line for a topic, message or address that can't be used, 503 once the
 * day's messages from this sender, or from everyone signed out, are used up. The answer never says whether an address has an account.
 */
export async function handleContact(request: Request, env: Pick<AccountEnv, "DB">): Promise<Response> {
  if (request.method !== "POST") return json({ message: "Not found" }, 404);
  const refused = crossSite(request);
  if (refused) return refused;
  const raw = await readCapped(request, F.maxBytes);
  if (raw === null) return json({ message: "Too big" }, 413);
  let body: Record<string, unknown> = {};
  try {
    const b = JSON.parse(raw) as unknown;
    if (b && typeof b === "object" && !Array.isArray(b)) body = b as Record<string, unknown>;
  } catch {
    // Not JSON: refused below, with no topic.
  }
  const topic = topicOf(body.topic);
  if (!topic) return json({ message: SERVER_LINES.contactTopic }, 400);
  const message = cleanText(body.message, F.maxText);
  if (!message) return json({ message: SERVER_LINES.contactEmpty }, 400);
  if (!env.DB) return json({ message: SERVER_LINES.problemsOff }, 503);
  const now = Date.now();
  const token = readCookie(request, SESSION_COOKIE);
  const wait = problemLimited("contact", { ip: callerNetwork(request), session: token }, now);
  if (wait !== null) return json({ message: TOO_MANY, retryMs: wait }, 429, { "retry-after": String(Math.ceil(wait / 1000)) });
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const uid = isSessionToken(token) ? await cachedUserId(sql, token, now) : null;
  const found = uid ? await getUser(sql, uid) : null;
  const user = found && isSignedIn(found) ? found : null;
  const email = user?.email ? null : cleanEmail(body.email);
  if (!user?.email && !email) return json({ message: SERVER_LINES.notEmail }, 400);
  const lang = typeof body.lang === "string" && /^[a-z]{2}(-[A-Z]{2})?$/.test(body.lang) ? body.lang : null;
  const id = await saveContact(sql, { topic: topic.id, message, lang, userId: user?.id ?? null, email }, now);
  if (id === null) return json({ message: SERVER_LINES.contactMany }, 503);
  if (user && topic.id === "fairplay") {
    // (The message is in either way: a check that fails is only one our answer doesn't mention.)
    const n = await freshCheck(sql, user.id, now).catch((e: unknown) => (console.error(`contact: the fresh check failed: ${String(e)}`), 0));
    if (n) await sql.run("UPDATE contact_messages SET checks = ? WHERE id = ?", n, id);
  }
  return json({ ok: true });
}

/**
 * Saves a message, unless its sender or everyone signed out has used up the day's (counted in the insert itself). Its number, or null. An
 * account's messages are counted by the account, signed-out ones by address: what others send signed out never uses up an account's.
 */
export async function saveContact(sql: Sql, m: { topic: ContactTopic; message: string; lang: string | null; userId: string | null; email: string | null }, now: number): Promise<number | null> {
  const row = await sql.first<{ id: number }>(
    `INSERT INTO contact_messages (at, topic, message, lang, user_id, email) SELECT ?1, ?2, ?3, ?4, ?5, ?6
     WHERE (SELECT COUNT(*) FROM contact_messages WHERE user_id = ?5 AND at > ?7) < ?8
       AND (?5 IS NOT NULL OR ((SELECT COUNT(*) FROM contact_messages WHERE email = ?6 AND user_id IS NULL AND at > ?7) < ?8
         AND (SELECT COUNT(*) FROM contact_messages WHERE user_id IS NULL AND at > ?7) < ?9)) RETURNING id`,
    now,
    m.topic,
    m.message,
    m.lang,
    m.userId,
    m.email,
    now - DAY,
    F.perSenderDay,
    F.signedOutDay,
  );
  return row?.id ?? null;
}

/**
 * The fresh check a message about fair play asks for, which our answer tells the player about: of their newest matches, those the deep check
 * has more to read in go to its queue (fairplay-deep.ts), behind the cases already waiting. Returns how many went. None for a player with an
 * open case or on the closer watch after a Release: a person looks at those, and the queue would read them ahead of cases already waiting
 * (the review, 4). Nor within `everyDays` of the last. Their 1 v 1 games aren't sent: that queue drops a game days after it was played, so we might promise a check nobody makes.
 */
export async function freshCheck(sql: Sql, userId: string, now: number): Promise<number> {
  const k = F.check;
  const c = await caseOf(sql, userId);
  if ((c && c.status !== "cleared" && c.status !== "closed") || (await onReleaseWatch(sql, userId, now, c))) return 0;
  const skip = await sql.first(
    `SELECT 1 AS n WHERE EXISTS (SELECT 1 FROM anticheat_pool WHERE user_id = ?1 AND locked_at IS NOT NULL)
       OR EXISTS (SELECT 1 FROM contact_messages WHERE user_id = ?1 AND checks > 0 AND at > ?2)`,
    userId,
    now - k.everyDays * DAY,
  );
  if (skip) return 0;
  const newest = await sql.all<{ id: number; moves: string; deep_fails: number | null }>(
    "SELECT id, moves, deep_fails FROM fairplay_matches WHERE user_id = ? AND moves IS NOT NULL AND COALESCE(deep_done, 0) = 0 ORDER BY played_at DESC, id DESC LIMIT ?",
    userId,
    k.among,
  );
  const ids = newest.filter(moreToRead).slice(0, k.matches).map((m) => m.id);
  if (ids.length) await sql.run(`UPDATE fairplay_matches SET deep_queued = 1 WHERE id IN (${ids.map(() => "?").join(", ")})`, ...ids);
  return ids.length;
}

export const contactById = (sql: Sql, id: number) => sql.first<ContactMessage>("SELECT * FROM contact_messages WHERE id = ?", id);

/** Messages past their keeping: `keepDays` after our answer, `spamDays` after one was closed as spam. An open one stays until it's answered. */
export async function pruneContact(sql: Sql, now: number): Promise<void> {
  await sql.run("DELETE FROM contact_messages WHERE (status = 'answered' AND done_at < ?) OR (status = 'spam' AND done_at < ?)", now - F.keepDays * DAY, now - F.spamDays * DAY);
}

// ---------------- Our answer ----------------

/**
 * What the answer's box starts with. Fair play's is whole, and says only what's true for everyone and what this message really did (`checks`);
 * the others are a greeting, and can't be sent until a person has written in them (sendAnswer).
 */
export function answerDraft(m: Pick<ContactMessage, "topic" | "checks">, name: string | null): string {
  const hi = name ? `Hi ${name},` : "Hi,";
  if (m.topic !== "fairplay") return `${hi}\n\nThanks for writing.\n\n\n\nHunChess`;
  return `${hi}

Thanks for writing. ${m.checks ? "We've sent your newest games for a fresh check. " : ""}We check online moves for engine help. As our terms say, while we look into an account it's held off the rankings, and matchmaking may pair it with other players we suspect of cheating. If a check gets it wrong, we put it right.

HunChess`;
}

export interface AnswerEnv {
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

/**
 * An earlier try to send the answer whose end we don't know: "recent" while the mail service still knows its key, so the same words sent again
 * can't be a second email; "old" once it may have forgotten it; null with none.
 */
export const earlierTry = (m: Pick<ContactMessage, "key_at">, now: number): "recent" | "old" | null => (m.key_at === null ? null : now - m.key_at < F.mailKeyMs ? "recent" : "old");
export const OLD_TRY = "An earlier try may have reached them, and it's too long ago for the mail service to stop a second email. Look for it in the mail service's list first. To send it anyway, press Send again.";

/**
 * Sends a person's answer by email, once: a message being sent, answered or closed is refused, and the mail service (Resend) is given the
 * message's own key, so the same answer sent again after a lost reply isn't a second email. It knows a key for a day: after that a person
 * has to say `again`. A new key starts only when the last one surely sent nothing, or the person was told it may have. What was typed is
 * kept whatever happens. Returns the line for the page.
 */
export async function sendAnswer(sql: Sql, env: AnswerEnv, id: number, typed: unknown, by: string, now: number, fetcher: typeof fetch = fetch, again = false): Promise<{ ok: boolean; said: string }> {
  const no = (said: string) => ({ ok: false, said });
  const m = await contactById(sql, id);
  if (!m) return no("That message isn't here anymore.");
  const user = m.user_id ? await getUser(sql, m.user_id) : null;
  const text = cleanText(typed, F.maxAnswer);
  const to = user?.email ?? m.email;
  if (!to) return no("There's no address to answer.");
  if (!text || (m.topic !== "fairplay" && text === answerDraft(m, user?.name ?? null))) return no("Write your answer first.");
  const earlier = earlierTry(m, now);
  if (!env.RESEND_API_KEY || (earlier === "old" && !again)) {
    // (Their words are kept, as in every send that fails.)
    await sql.run("UPDATE contact_messages SET answer = ? WHERE id = ? AND status = 'open' AND (sending_at IS NULL OR sending_at < ?)", text, id, now - F.sendingMs);
    return no(env.RESEND_API_KEY ? OLD_TRY : "Email isn't set up here.");
  }
  const tries = m.tries + (earlier === "old" ? 1 : 0);
  const mine = await sql.first(
    `UPDATE contact_messages SET sending_at = ?, answer = ?, tries = ?, key_at = ?
     WHERE id = ? AND status = 'open' AND (sending_at IS NULL OR sending_at < ?) AND tries = ? AND key_at IS ? RETURNING id`,
    now,
    text,
    tries,
    earlier === "recent" ? m.key_at : now,
    id,
    now - F.sendingMs,
    m.tries,
    m.key_at,
  );
  if (!mine) return no("It's already answered, closed or being sent.");
  /** Open again, with the same key (it may have sent something) or the next one. */
  const reopen = (next: boolean) => sql.run(`UPDATE contact_messages SET sending_at = NULL${next ? ", tries = tries + 1, key_at = NULL" : ""} WHERE id = ?`, id);
  const domain = (env.EMAIL_FROM ?? SUPPORT_EMAIL).match(/@([^>\s]+)/)![1]!;
  let res: Response | null = null;
  try {
    res = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json", "idempotency-key": `contact-${id}-${m.at}-${tries}` },
      body: JSON.stringify({ from: `HunChess <${SUPPORT_EMAIL.split("@")[0]}@${domain}>`, to: [to], reply_to: SUPPORT_EMAIL, subject: "Your message to HunChess", text }),
    });
  } catch (e) {
    console.error(`contact: no reply from the mail service for message ${id}: ${String(e)}`);
  }
  if (!res || res.status >= 500) {
    await reopen(false);
    return no("The mail service didn't answer as it should, so we don't know if it went out. Press Send again today without changing the words: it won't go out twice.");
  }
  if (!res.ok) {
    // (409 is one of two: the key's first request still running, or the key already used for other words or another address.)
    const name = res.status === 409 ? ((await res.json().catch(() => null)) as { name?: unknown } | null)?.name : null;
    console.error(`contact: the mail service refused message ${id}'s answer: ${res.status}`);
    if (name === "invalid_idempotent_request") {
      await reopen(true);
      return no("The mail service already has an earlier try, with other words or to another address. Send again only if they need this one too.");
    }
    if (res.status === 409) {
      await reopen(false);
      return no("An earlier try is still being sent. Wait a minute, then press Send again without changing the words: it won't go out twice.");
    }
    // (A refusal says nothing about an earlier try with the same key.)
    await reopen(earlier !== "recent");
    return no(`The email wasn't sent (the mail service answered ${res.status}). Your words are kept. Try again.`);
  }
  await sql.run("UPDATE contact_messages SET status = 'answered', sending_at = NULL, done_at = ?, done_by = ? WHERE id = ?", now, by, id);
  return { ok: true, said: "Sent." };
}

/** Closes an open message as spam (no email), or opens one closed that way again. Whether it did. */
export async function markSpam(sql: Sql, id: number, spam: boolean, by: string, now: number): Promise<boolean> {
  return !!(spam
    ? await sql.first("UPDATE contact_messages SET status = 'spam', done_at = ?, done_by = ? WHERE id = ? AND status = 'open' AND (sending_at IS NULL OR sending_at < ?) RETURNING id", now, by, id, now - F.sendingMs)
    : await sql.first("UPDATE contact_messages SET status = 'open', done_at = NULL, done_by = NULL WHERE id = ? AND status = 'spam' RETURNING id", id));
}
