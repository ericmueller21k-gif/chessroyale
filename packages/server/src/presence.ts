import { CAPACITY, FRONT_DOOR, type Activity } from "@chessroyale/core";
import { sessionsEndedSoFar, sha256, type Sql } from "./accounts.ts";
import { liveHub } from "./live-hub.ts";
import type { Env } from "./index.ts";

/**
 * Who's online, without a D1 write per request: each Worker instance (and each lobby object) collects the accounts
 * it has heard from and passes them to the live hub at most every CAPACITY.presence.flushMs, in one call. The
 * heartbeat's session lookup is cached here too (token → account, CAPACITY.presence.sessionCacheMs: a minute), so a heartbeat is usually no D1 call
 * at all. See DECISIONS.md, "Capacity: built".
 */

type Waiter = (p: Promise<unknown>) => void;

const pending = new Map<string, number>();
/** What the live line's own requests said about being in a match since the last batch (friends lists show it). */
const busyPending = new Map<string, boolean>();
/** What the live line's own requests said each account is doing (the friends page's "In Chess Town"). */
const doingPending = new Map<string, Activity>();
let flushedAt = 0;
let flushTimer = false;

const TOKEN_CACHE_MS = CAPACITY.presence.sessionCacheMs;
const TOKEN_CACHE_MAX = 50_000;
const tokens = new Map<string, { userId: string; until: number }>();

function flush(env: Pick<Env, "LIVE">, now: number): Promise<unknown> {
  flushedAt = now;
  if (!pending.size) return Promise.resolve();
  const ids = [...pending.keys()];
  const at = Math.max(...pending.values());
  const busy = busyPending.size ? Object.fromEntries(busyPending) : undefined;
  const doing = doingPending.size ? Object.fromEntries(doingPending) : undefined;
  pending.clear();
  busyPending.clear();
  doingPending.clear();
  // (The hub answers with friends' news for any of them: their next live line from this instance says so.)
  return liveHub(env)
    .seen(ids, at, busy, doing)
    .then((news) => {
      for (const [id, t] of Object.entries(news ?? {})) rememberInbox(id, t);
    })
    .catch(() => undefined);
}

/**
 * An account was heard from now. Passed on at once if the last batch went long enough ago, else with the next. `busy`:
 * the live line's request says whether its app is in a match, and `doing` what it's doing (other requests leave both as they were).
 */
export function markSeen(env: Pick<Env, "LIVE">, userId: string, now: number, waitUntil: Waiter, busy?: boolean, doing?: Activity) {
  pending.set(userId, now);
  if (busy !== undefined) busyPending.set(userId, busy);
  if (doing) doingPending.set(userId, doing);
  const since = now - flushedAt;
  if (since >= CAPACITY.presence.flushMs || pending.size >= 500) {
    waitUntil(flush(env, now));
    return;
  }
  if (flushTimer) return;
  flushTimer = true;
  waitUntil(
    new Promise((r) => setTimeout(r, CAPACITY.presence.flushMs - since)).then(() => {
      flushTimer = false;
      return flush(env, now + (CAPACITY.presence.flushMs - since));
    }),
  );
}

/**
 * The account behind a session token, from this instance's cache or one D1 read. Only an open account's (`closed_at IS NULL`, as
 * accounts.ts userFromToken reads): a closed account's session counts for nothing here either (payments PR 9's delta review 2).
 */
export async function cachedUserId(sql: Sql, token: string | null | undefined, now: number): Promise<string | null> {
  if (!token) return null;
  const hit = tokens.get(token);
  if (hit && hit.until > now) return hit.userId;
  const ended = sessionsEndedSoFar();
  const s = await sql.first<{ user_id: string; expires_at: number }>(
    "SELECT s.user_id, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND u.closed_at IS NULL",
    await sha256(token),
  );
  if (!s || s.expires_at < now) {
    tokens.delete(token);
    return null;
  }
  // (Not kept if a session ended while this was on its way back: it may be this one.)
  if (ended === sessionsEndedSoFar()) keepToken(token, s.user_id, s.expires_at, now);
  return s.user_id;
}

/** An open account's live session, just read: kept as cachedUserId keeps its own read, so it needn't make one (the ban gate's: Dec 23). */
export function keepToken(token: string, userId: string, expiresAt: number, now: number) {
  if (tokens.size >= TOKEN_CACHE_MAX) tokens.delete(tokens.keys().next().value!);
  tokens.set(token, { userId, until: Math.min(expiresAt, now + TOKEN_CACHE_MS) });
}

const fresh = new Map<string, number>();
/**
 * Whether this is the first this instance has heard from the account in the last online window (then the caller
 * tells the hub at once and skips the cached numbers, so "you" count the moment the home screen loads).
 */
export function firstSighting(userId: string, now: number): boolean {
  const at = fresh.get(userId);
  if (at !== undefined && now - at < FRONT_DOOR.onlineWindowMs) return false;
  if (fresh.size >= TOKEN_CACHE_MAX) fresh.delete(fresh.keys().next().value!);
  fresh.delete(userId);
  fresh.set(userId, now);
  return true;
}

/** Signing out: this instance forgets the token at once (others within CAPACITY.presence.sessionCacheMs, a minute). */
export function forgetToken(token: string) {
  tokens.delete(token);
}

/** Sign out everywhere, or a deleted account (Dec 3): this instance forgets every session of the account it holds, at once. */
export function forgetUser(userId: string) {
  for (const [token, hit] of tokens) if (hit.userId === userId) tokens.delete(token);
}

/**
 * Ends sessions (`end`), this instance forgetting them (`forget`) before and again once it's done: a request read while they were ending
 * may have kept one meanwhile (Dec 23).
 */
export async function endForgotten(forget: () => void, end: () => Promise<unknown>): Promise<void> {
  forget();
  try {
    await end();
  } finally {
    forget();
  }
}

const inbox = new Map<string, number>();
/**
 * Friends' news for an account, as the live hub last told this instance (a time: something new arrived for them then).
 * The live line passes it on; the app fetches its friends list when it grows. Another instance may know a newer one.
 */
export function rememberInbox(userId: string, at: number) {
  if ((inbox.get(userId) ?? 0) >= at) return;
  if (inbox.size >= TOKEN_CACHE_MAX) inbox.delete(inbox.keys().next().value!);
  inbox.set(userId, at);
}
export const inboxOf = (userId: string) => inbox.get(userId);
