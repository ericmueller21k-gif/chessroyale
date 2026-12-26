/**
 * A ban means you can't sign in (Eric, Nov 13: "When I think of the word banned, I think of you can't sign in anymore. Just like every
 * other game works"; "No URLs work"). docs/decisions/2026-11-13-ban-blocks-sign-in.md.
 *
 * - **The gate** (banGate, run by the Worker before every `/api/*` route, the lobbies' WebSockets included: index.ts): a request whose
 *   session belongs to a banned account (a person's ban, or an evasion ban) gets the ban answer and nothing else. Each Worker instance
 *   keeps a "not banned" answer per session for FAIRPLAY.banCheckMs (ban-cache.ts), so the live line's and the town's polls stay
 *   without a database read most of the time.
 * - **The ban answer** (banAnswer): 403 `{banned: true, message: BANNED_LINE}` with the `x-hc-banned` header (the app drops to its ban
 *   screen on any answer that carries it: app/ban.ts), the banned account's session ended (its row deleted, its cookie cleared), and the
 *   browser marked (`hc_banned`, the banned account's id, HttpOnly). Signing in to a banned account gives it too (api.ts), with no
 *   session made.
 * - **The mark** bans the whole device (Eric, Nov 13: "No, just the whole device is banned. We're not tolerating any fucking bullshit.
 *   If you get banned and your sister gets upset about it, so be it. We can always revert it later."): while its account is banned, every
 *   request from that browser gets the ban answer, on every route, sign-in's included, whatever session it carries (another account's
 *   too, which it ends). Lifting the ban takes the mark away on the browser's next request; clearing the browser's data clears it too.
 * - The engine pool is never a ban (fair play's quiet pool): it passes the gate as any account. The admin pages (`/admin/*`) aren't
 *   behind the gate: only admins see them, and an admin's browser that met a ban (a shared one) can still lift it.
 */
import { BANNED_LINE, FAIRPLAY } from "@chessroyale/core";
import { SESSION_ACCOUNT, ensureSchema, keepGateRead, sessionEnded, sessionsEndedSoFar, sha256, type Sql, type User } from "./accounts.ts";
import { cachedBanCheck, forgetBanCheck, keepBanCheck } from "./ban-cache.ts";
import { endForgotten, forgetToken, keepToken } from "./presence.ts";
import { signedInSql } from "./signed-in.ts";

/** The browser's mark (the banned account's id), set with every ban answer. */
export const BAN_COOKIE = "hc_banned";
/** On every ban answer: the app drops to its ban screen on any answer with it (app/ban.ts). */
export const BAN_HEADER = "x-hc-banned";
/** api.ts's SESSION_COOKIE (named here too, so this module needs nothing from api.ts, which imports it). */
const SESSION = "hc_session";
/** How long a browser keeps its mark (a cookie's longest: 400 days). Lifting the ban takes it away sooner. */
const MARK_DAYS = 400;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const setCookie = (name: string, value: string, maxAge: number) => `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
/** The Set-Cookie that takes a browser's mark away (a lifted ban, or a mark that names no banned account). */
export const UNMARK = setCookie(BAN_COOKIE, "", 0);

function cookieOf(request: Request, name: string): string | null {
  const m = (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]!);
  } catch {
    return null;
  }
}

/** The headers of every ban answer: the session cookie cleared, the browser marked with the banned account, the app's header. */
function banHeaders(userId: string): Headers {
  const headers = new Headers({ "cache-control": "no-store", [BAN_HEADER]: "1" });
  headers.append("set-cookie", setCookie(SESSION, "", 0));
  headers.append("set-cookie", setCookie(BAN_COOKIE, userId, MARK_DAYS * 86_400));
  return headers;
}

/** Ends this browser's session (its row, and this instance's cached answers for it). */
export async function endSession(sql: Sql, token: string | null): Promise<void> {
  if (!token) return;
  await endForgotten(
    () => (forgetToken(token), forgetBanCheck(`s:${token}`)),
    async () => {
      await sql.run("DELETE FROM sessions WHERE token_hash = ?", await sha256(token)).catch(() => undefined);
      sessionEnded();
    },
  );
}

/**
 * The ban answer (every route's, and a refused sign-in's): 403 with Eric's line, the browser's session ended (whatever account it was:
 * the whole device is banned), the browser marked with `userId` (the banned account the request reached).
 */
export async function banAnswer(sql: Sql, token: string | null, userId: string): Promise<Response> {
  await endSession(sql, token);
  const headers = banHeaders(userId);
  headers.set("content-type", "application/json");
  return new Response(JSON.stringify({ banned: true, message: BANNED_LINE }), { status: 403, headers });
}

/** A refused Google sign-in (a trip back from Google, so a redirect, not JSON): the same cookies, to `location`. */
export async function banRedirect(sql: Sql, token: string | null, userId: string, location: string): Promise<Response> {
  await endSession(sql, token);
  const headers = banHeaders(userId);
  headers.set("location", location);
  return new Response(null, { status: 302, headers });
}

/** Whether this account is banned now (a case "banned"), kept FAIRPLAY.banCheckMs: a marked browser's check. */
async function accountBanned(sql: Sql, userId: string, now: number): Promise<boolean> {
  const key = `m:${userId}`;
  const hit = cachedBanCheck(key, now);
  if (hit) return hit.banned;
  const banned = (await sql.first<{ status: string }>("SELECT status FROM fairplay_cases WHERE user_id = ?", userId))?.status === "banned";
  keepBanCheck(key, { userId, banned, until: now + FAIRPLAY.banCheckMs });
  return banned;
}

/**
 * The session's account and whether it's banned: the session and its case in one read (no read at all while this instance's
 * "not banned" answer is in time). A banned answer isn't kept: the gate ends that session. A session that's gone (ended by the gate
 * on another instance, signed out) or expired: this instance's presence cache forgets its token too (presence.ts keeps one 10 minutes,
 * and the routes that read it would otherwise still serve the banned account: the review of #687, M2). A read made here brings the
 * account too, for `request`'s own route to use instead of a read of its own (accounts.ts userOfRequest, Dec 22).
 */
async function sessionBanned(sql: Sql, request: Request, token: string, now: number): Promise<{ userId: string | null; banned: boolean; signedIn?: boolean; resident?: boolean }> {
  const key = `s:${token}`;
  const hit = cachedBanCheck(key, now);
  if (hit) return hit;
  // (And whether its account is signed in, for the guest gate (guest-gate.ts) in the same read: a session's account never changes, and
  // signing in always makes a new session, so the answer kept with the token holds for the token's life.)
  const ended = sessionsEndedSoFar();
  const s = await sql.first<{ user_id: string; expires_at: number; status: string | null; signed_in: number | null; closed_at: number | null } & User>(
    `SELECT s.user_id, s.expires_at, c.status, ${signedInSql("u.")} AS signed_in, u.closed_at, ${SESSION_ACCOUNT} FROM sessions s LEFT JOIN fairplay_cases c ON c.user_id = s.user_id LEFT JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
    await sha256(token),
  );
  // (As userFromToken reads it: no account for a session whose account is closed or gone.)
  const { user_id: _, status: __, signed_in: ___, closed_at, ...account } = s ?? { id: null, closed_at: null };
  keepGateRead(request, token, account.id !== null && closed_at === null ? (account as User & { expires_at: number }) : null, ended);
  const live = !!s && s.expires_at >= now;
  if (!live) forgetToken(token);
  // (The live line's and the friends' polls know the account from this read too, unless a session ended while it was on its way back.)
  else if (account.id !== null && closed_at === null && s.status !== "banned" && ended === sessionsEndedSoFar()) keepToken(token, s.user_id, s.expires_at, now);
  const answer = { userId: live ? s.user_id : null, banned: live && s.status === "banned", signedIn: live && !!s.signed_in, resident: live && s.resident === 1 };
  if (!answer.banned) keepBanCheck(key, { ...answer, until: now + FAIRPLAY.banCheckMs });
  return answer;
}

/**
 * The gate, before every `/api/*` route (index.ts). In order:
 * - a browser marked banned while that account still is: the ban answer, on every route, whatever session it carries (that session
 *   ended: the whole device is banned, Eric, Nov 13);
 * - a session of a banned account: the ban answer (that session ended, the browser marked), on every route;
 * - a mark that no longer holds (the ban lifted, or naming no banned account): `unmark`, the browser a guest again, free to sign in;
 * - anything else: null (no session and no mark: nothing read).
 * A database that doesn't answer lets the request through (its route fails or works as before).
 */
/**
 * Whether this session token is a live session of a signed-in account (the guest gate's question: guest-gate.ts). The ban gate's own read,
 * kept FAIRPLAY.banCheckMs, so after the gate it's rarely a read at all. A banned session never gets here (the gate answered it).
 */
export async function sessionSignedIn(sql: Sql, db: object, request: Request, token: string, now: number): Promise<boolean> {
  await ensureSchema(sql, db);
  return !!(await sessionBanned(sql, request, token, now)).signedIn;
}

/** Whether this session token is a resident's live session (the residents' gate: residents.ts), from the same kept read. */
export async function sessionResident(sql: Sql, db: object, request: Request, token: string, now: number): Promise<boolean> {
  await ensureSchema(sql, db);
  return !!(await sessionBanned(sql, request, token, now)).resident;
}

export async function banGate(sql: Sql, db: object, request: Request, now: number): Promise<{ refused: Response } | { unmark: true } | null> {
  const token = cookieOf(request, SESSION);
  const marked = cookieOf(request, BAN_COOKIE);
  if (!token && marked === null) return null;
  try {
    await ensureSchema(sql, db);
    let unmark = false;
    if (marked !== null) {
      if (ID.test(marked) && (await accountBanned(sql, marked, now))) return { refused: await banAnswer(sql, token, marked) };
      unmark = true;
    }
    if (token) {
      const s = await sessionBanned(sql, request, token, now);
      if (s.banned) return { refused: await banAnswer(sql, token, s.userId!) };
    }
    return unmark ? { unmark: true } : null;
  } catch (e) {
    console.log(`ban gate: ${String(e)}`);
    return null;
  }
}
