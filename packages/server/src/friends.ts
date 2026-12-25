import { FRIENDS, FRONT_DOOR, CAPACITY, isInviteSetting, levelOf, type FriendsState, type InviteKind, type InviteSetting, type PlayerSearchEntry, SERVER_LINES } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { ACCOUNT_THERE } from "./ledger.ts";
import { readTogether } from "./reads.ts";
import { cancelPairStatement } from "./trades.ts";
import type { Presence } from "./live.ts";
import { botPresence, isFriendBot } from "./friend-bot-schedule.ts";

/**
 * Friends and invites in D1 (docs/decisions/2026-10-15-friends-and-invites.md; the tables are listed in docs/areas/accounts.md for the
 * privacy page and account deletion). Friend requests are accepted or declined; an invite points at a private lobby or
 * a Squads party (their links) and expires; a block hides each from the other: requests, invites, chat (the app hides
 * a blocked account's chat lines) and the friendship. Who may add or invite whom (signed in, not banned, the game
 * still open) is the API's (friends-api.ts); this file keeps the rules on the stored rows.
 */

export const FRIENDS_SCHEMA = [
  // A friendship is two rows, one per side, so anyone's list is one indexed read.
  `CREATE TABLE IF NOT EXISTS friends (
    user_id TEXT NOT NULL,
    friend_id TEXT NOT NULL,
    since INTEGER NOT NULL,
    PRIMARY KEY (user_id, friend_id)
  )`,
  `CREATE INDEX IF NOT EXISTS friends_friend ON friends (friend_id)`,
  // Requests waiting for an answer (answered ones are deleted; unanswered ones after FRIENDS.requestDays).
  `CREATE TABLE IF NOT EXISTS friend_requests (
    from_id TEXT NOT NULL,
    to_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (from_id, to_id)
  )`,
  `CREATE INDEX IF NOT EXISTS friend_requests_to ON friend_requests (to_id)`,
  `CREATE TABLE IF NOT EXISTS blocks (
    user_id TEXT NOT NULL,
    blocked_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (user_id, blocked_id)
  )`,
  `CREATE INDEX IF NOT EXISTS blocks_blocked ON blocks (blocked_id)`,
  // One open invite per pair (a new one replaces it), gone after FRIENDS.inviteMinutes.
  `CREATE TABLE IF NOT EXISTS invites (
    from_id TEXT NOT NULL,
    to_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    code TEXT NOT NULL,
    at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    PRIMARY KEY (from_id, to_id)
  )`,
  `CREATE INDEX IF NOT EXISTS invites_to ON invites (to_id)`,
  // The daily and hourly caps: requests sent today, invites sent this hour (one row per account and kind).
  `CREATE TABLE IF NOT EXISTS friend_limits (
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    window_start INTEGER NOT NULL,
    n INTEGER NOT NULL,
    PRIMARY KEY (user_id, kind)
  )`,
];

/**
 * Settings kept on the account: who may invite you (NULL: everyone), hiding when you're online (1), and Do Not Disturb (1: no
 * invites or friend requests reach you, Eric, Nov 16).
 */
export const FRIENDS_COLUMNS = [
  { table: "users", column: "allow_invites", type: "TEXT" },
  { table: "users", column: "hide_online", type: "INTEGER" },
  { table: "users", column: "dnd", type: "INTEGER" },
];

export const FRIEND_TEXT = {
  self: "That's you.",
  noPlayer: SERVER_LINES.noPlayer,
  guestTarget: "This player isn't signed in, so they can't add friends yet.",
  guestInvite: "This player isn't signed in, so they can't join online games yet.",
  unblockFirst: "You've blocked this player. Unblock them first.",
  maxFriends: `You have ${FRIENDS.max} friends, the most you can have.`,
  theirMax: "This player has as many friends as they can have.",
  maxPending: `You have ${FRIENDS.maxPendingSent} friend requests waiting for an answer. Wait for some answers first.`,
  requestsToday: "You've sent as many friend requests as you can today. Try again tomorrow.",
  noRequest: "That request isn't there any more.",
  maxBlocked: `You've blocked ${FRIENDS.maxBlocked} players, the most you can. Unblock someone first.`,
  notTaking: "This player isn't taking invites right now.",
  notTakingRequests: "This player isn't taking friend requests right now.",
  reinvite: "You just invited them. Give them a moment.",
  invitesHour: "You've sent a lot of invites. Try again in a while.",
} as const;

export type Done = { ok: true; notify?: string[] } | { ok: false; message: string; status: number };
const fail = (message: string, status = 400): Done => ({ ok: false, message, status });

/** Every account on either side of a block with this one: Auto Chess's queue never pairs them (queue.ts PAIR_OLDEST). */
export const blocksOf = async (sql: Sql, who: string): Promise<string[]> =>
  (await sql.all<{ id: string }>("SELECT blocked_id AS id FROM blocks WHERE user_id = ?1 UNION SELECT user_id FROM blocks WHERE blocked_id = ?1", who)).map((r) => r.id);

const isBlocking = async (sql: Sql, who: string, whom: string) => !!(await sql.first("SELECT 1 AS x FROM blocks WHERE user_id = ? AND blocked_id = ?", who, whom));
export const areFriends = async (sql: Sql, a: string, b: string) => !!(await sql.first("SELECT 1 AS x FROM friends WHERE user_id = ? AND friend_id = ?", a, b));
const countOf = async (sql: Sql, q: string, ...p: unknown[]) => (await sql.first<{ n: number }>(q, ...p))?.n ?? 0;
const friendCount = (sql: Sql, id: string) => countOf(sql, "SELECT COUNT(*) AS n FROM friends WHERE user_id = ?", id);
// (A closed account (payments PR 9; Dec 2) is seen as a deleted one: not a target, and in nobody's lists. Its rows stay for a Reopen
// within PAYMENTS.closed.keepDays, after which it's erased (account-data.ts eraseClosed); until then they still count toward the caps.)
const OPEN = "closed_at IS NULL";

interface Target {
  id: string;
  email: string | null;
  google_sub: string | null;
  allow_invites: string | null;
  dnd: number | null;
}
const target = (sql: Sql, id: string) => sql.first<Target>(`SELECT id, email, google_sub, allow_invites, dnd FROM users WHERE id = ? AND ${OPEN}`, id);
const signedIn = (t: Pick<Target, "email" | "google_sub">) => !!(t.email || t.google_sub);

/** A row between two accounts goes in only while both are there (its two values: theirs). */
const BOTH_THERE = `${ACCOUNT_THERE} AND ${ACCOUNT_THERE}`;

/**
 * Counts one action against a cap (`limit` per `windowMs`, per account): false when the cap is reached (nothing
 * counted). Kept in D1 because a Worker instance's memory sees only its own share of an account's requests. One
 * statement that counts only while under the cap (no row back: refused), so requests at once can't all slip through.
 */
async function spend(sql: Sql, userId: string, kind: "request" | "invite", limit: number, windowMs: number, now: number): Promise<boolean> {
  const row = await sql.first<{ n: number }>(
    `INSERT INTO friend_limits (user_id, kind, window_start, n) SELECT ?, ?, ?, 1 WHERE ${ACCOUNT_THERE}
     ON CONFLICT (user_id, kind) DO UPDATE SET
       n = CASE WHEN excluded.window_start - friend_limits.window_start >= ? THEN 1 ELSE friend_limits.n + 1 END,
       window_start = CASE WHEN excluded.window_start - friend_limits.window_start >= ? THEN excluded.window_start ELSE friend_limits.window_start END
     WHERE friend_limits.n < ? OR excluded.window_start - friend_limits.window_start >= ?
     RETURNING n`,
    userId,
    kind,
    now,
    userId,
    windowMs,
    windowMs,
    limit,
    windowMs,
  );
  return !!row;
}

/**
 * A friend request from `me` to `toId`. If they had already asked you, you're friends at once. A request to someone
 * who has blocked you is kept but never shown to them (you see it as sent, as with anyone who doesn't answer), so a
 * block can't be found out this way. `needSignIn`: signing in is set up, so a guest can't be added.
 */
export async function sendRequest(sql: Sql, meId: string, toId: string, needSignIn: boolean, now: number): Promise<Done> {
  if (toId === meId) return fail(FRIEND_TEXT.self);
  const t = await target(sql, toId);
  if (!t) return fail(FRIEND_TEXT.noPlayer, 404);
  if (needSignIn && !signedIn(t)) return fail(FRIEND_TEXT.guestTarget);
  if (await isBlocking(sql, meId, toId)) return fail(FRIEND_TEXT.unblockFirst);
  if (await areFriends(sql, meId, toId)) return { ok: true };
  const blockedByThem = await isBlocking(sql, toId, meId);
  if (!blockedByThem && (await sql.first("SELECT 1 AS x FROM friend_requests WHERE from_id = ? AND to_id = ?", toId, meId))) return befriend(sql, meId, toId, now);
  if (await sql.first("SELECT 1 AS x FROM friend_requests WHERE from_id = ? AND to_id = ?", meId, toId)) return { ok: true };
  // (Do Not Disturb: no request reaches them; the quiet refusal, as an invite's "no one".)
  if (t.dnd) return fail(FRIEND_TEXT.notTakingRequests, 403);
  if ((await friendCount(sql, meId)) >= FRIENDS.max) return fail(FRIEND_TEXT.maxFriends);
  if ((await countOf(sql, "SELECT COUNT(*) AS n FROM friend_requests WHERE from_id = ?", meId)) >= FRIENDS.maxPendingSent) return fail(FRIEND_TEXT.maxPending);
  if (!(await spend(sql, meId, "request", FRIENDS.requestsPerDay, 86_400_000, now))) return fail(FRIEND_TEXT.requestsToday, 429);
  // (OR IGNORE: the same request twice at once is one request.)
  await sql.run(`INSERT OR IGNORE INTO friend_requests (from_id, to_id, at) SELECT ?, ?, ? WHERE ${BOTH_THERE}`, meId, toId, now, meId, toId);
  return { ok: true, notify: blockedByThem ? [] : [toId] };
}

/** `meId` accepts `fromId`'s request (or both asked): friends, both ways; any request between them is gone. */
async function befriend(sql: Sql, meId: string, fromId: string, now: number): Promise<Done> {
  if ((await friendCount(sql, meId)) >= FRIENDS.max) return fail(FRIEND_TEXT.maxFriends);
  if ((await friendCount(sql, fromId)) >= FRIENDS.max) return fail(FRIEND_TEXT.theirMax);
  // (One statement, and never past a block either way: a block made at the same moment wins.)
  await sql.run(
    `INSERT OR IGNORE INTO friends (user_id, friend_id, since)
     SELECT a, b, ? FROM (SELECT ? AS a, ? AS b UNION ALL SELECT ?, ?)
     WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE (user_id = ? AND blocked_id = ?) OR (user_id = ? AND blocked_id = ?))
     AND ${BOTH_THERE}`,
    now,
    meId,
    fromId,
    fromId,
    meId,
    meId,
    fromId,
    fromId,
    meId,
    meId,
    fromId,
  );
  await sql.run("DELETE FROM friend_requests WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)", meId, fromId, fromId, meId);
  if (!(await areFriends(sql, meId, fromId))) return fail(FRIEND_TEXT.noRequest, 404);
  // (Their list changes: a new friend. An app that had the request in its list shows a toast for it, Dec 18.)
  return { ok: true, notify: [fromId] };
}

/** Accept or decline a request to you. Declining tells the sender nothing (their request just stops showing as sent). */
export async function answerRequest(sql: Sql, meId: string, fromId: string, accept: boolean, now: number): Promise<Done> {
  const row = await sql.first("SELECT 1 AS x FROM friend_requests WHERE from_id = ? AND to_id = ?", fromId, meId);
  if (!row || (await isBlocking(sql, meId, fromId))) return fail(FRIEND_TEXT.noRequest, 404);
  if (accept) return befriend(sql, meId, fromId, now);
  await sql.run("DELETE FROM friend_requests WHERE from_id = ? AND to_id = ?", fromId, meId);
  return { ok: true };
}

/** Takes back your request to `toId`. */
export async function cancelRequest(sql: Sql, meId: string, toId: string): Promise<Done> {
  await sql.run("DELETE FROM friend_requests WHERE from_id = ? AND to_id = ?", meId, toId);
  return { ok: true };
}

/** No longer friends (both sides); their open trade ends with it (trades.ts, Dec 16). */
export async function removeFriend(sql: Sql, meId: string, otherId: string, now = Date.now()): Promise<Done> {
  await sql.batch([
    { sql: "DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)", params: [meId, otherId, otherId, meId] },
    cancelPairStatement(meId, otherId, now),
  ]);
  return { ok: true };
}

/**
 * Blocks `otherId`: no longer friends, requests and invites between you gone, and from now on their requests never
 * reach you (kept unseen), their invites are refused as "not taking invites" (the same words as your invite setting),
 * and the app hides their chat lines.
 */
/** Invites into a 50 v 50 party that went (`to`, the party's code): its seat for them may be a "+" again (friends-api.ts). */
export type CrowdInvitesGone = { crowd?: { to: string; code: string }[] };

export async function block(sql: Sql, meId: string, otherId: string, now: number): Promise<Done & CrowdInvitesGone> {
  if (otherId === meId) return fail(FRIEND_TEXT.self);
  if (!(await target(sql, otherId))) return fail(FRIEND_TEXT.noPlayer, 404);
  if (await isBlocking(sql, meId, otherId)) return { ok: true };
  if ((await countOf(sql, "SELECT COUNT(*) AS n FROM blocks WHERE user_id = ?", meId)) >= FRIENDS.maxBlocked) return fail(FRIEND_TEXT.maxBlocked);
  // (The block first: an accept at the same moment then can't make them friends again, befriend.)
  await sql.run(`INSERT OR IGNORE INTO blocks (user_id, blocked_id, at) SELECT ?, ?, ? WHERE ${BOTH_THERE}`, meId, otherId, now, meId, otherId);
  await removeFriend(sql, meId, otherId, now);
  await sql.run("DELETE FROM friend_requests WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)", meId, otherId, otherId, meId);
  const gone = await sql.all<{ to_id: string; kind: InviteKind; code: string }>(
    "DELETE FROM invites WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?) RETURNING to_id, kind, code",
    meId,
    otherId,
    otherId,
    meId,
  );
  const crowd = gone.filter((g) => g.kind === "crowdparty").map((g) => ({ to: g.to_id, code: g.code }));
  return { ok: true, ...(crowd.length ? { crowd } : {}) };
}

/**
 * Whether an open invite into the 50 v 50 party `code` waits for `toId` (from any member: two may have invited them; the fix round of
 * #747, L3). `admits`: and it still lets them in, their Do Not Disturb off (a block deletes the invite itself: L2).
 */
export async function crowdInviteOpen(sql: Sql, toId: string, code: string, now: number, admits = false): Promise<boolean> {
  const row = await sql.first<{ dnd: number | null }>(
    "SELECT u.dnd FROM invites i JOIN users u ON u.id = i.to_id WHERE i.to_id = ? AND i.kind = 'crowdparty' AND i.code = ? AND i.expires_at > ? LIMIT 1",
    toId,
    code,
    now,
  );
  return !!row && !(admits && row.dnd);
}

export async function unblock(sql: Sql, meId: string, otherId: string): Promise<Done> {
  await sql.run("DELETE FROM blocks WHERE user_id = ? AND blocked_id = ?", meId, otherId);
  return { ok: true };
}

/**
 * An invite from `meId` to `toId` to play in a lobby or party (the API has checked it's still open). Anyone may invite
 * anyone, as their setting allows: everyone (the default), friends only, or no one. Someone who blocked you, or whose
 * setting doesn't allow you, gets nothing, and you're told they aren't taking invites.
 */
export async function sendInvite(sql: Sql, meId: string, toId: string, kind: InviteKind, code: string, needSignIn: boolean, now: number): Promise<Done> {
  const may = await mayInvite(sql, meId, toId, needSignIn, now);
  if (!may.ok) return may;
  if (!(await spend(sql, meId, "invite", FRIENDS.invitesPerHour, 3_600_000, now))) return fail(FRIEND_TEXT.invitesHour, 429);
  await sql.run(
    `INSERT INTO invites (from_id, to_id, kind, code, at, expires_at) SELECT ?, ?, ?, ?, ?, ? WHERE ${BOTH_THERE}
     ON CONFLICT (from_id, to_id) DO UPDATE SET kind = excluded.kind, code = excluded.code, at = excluded.at, expires_at = excluded.expires_at`,
    meId,
    toId,
    kind,
    code,
    now,
    now + FRIENDS.inviteMinutes * 60_000,
    meId,
    toId,
  );
  return { ok: true, notify: [toId] };
}

/** The open invite to a game of Auto chess from `fromId` to `toId` (queue.ts AcInvite). */
export const acInviteBetween = (sql: Sql, fromId: string, toId: string) =>
  sql.first<{ code: string; at: number; expires_at: number }>("SELECT code, at, expires_at FROM invites WHERE from_id = ? AND to_id = ? AND kind = 'autochess'", fromId, toId);

/** Whether an invite that's no longer open was closed before its time: declined, as its waiting sender reads it. */
export const closedEarly = (i: { at: number; expires_at: number }) => i.expires_at < i.at + FRIENDS.inviteMinutes * 60_000;

/** Who invited `toId` to a game of Auto chess by this code, while the invite is open. */
export const acInviteFrom = async (sql: Sql, toId: string, code: string, now: number): Promise<string | null> =>
  (await sql.first<{ from_id: string }>("SELECT from_id FROM invites WHERE to_id = ? AND kind = 'autochess' AND code = ? AND expires_at > ? LIMIT 1", toId, code, now))?.from_id ?? null;

/** That invite was accepted. */
export const takeAcInvite = (sql: Sql, fromId: string, toId: string, code: string) =>
  sql.run("DELETE FROM invites WHERE from_id = ? AND to_id = ? AND kind = 'autochess' AND code = ?", fromId, toId, code);

/** That invite's sender stopped waiting. It's kept, expired, until it's cleaned up, so the same player isn't invited again within reinviteMs. */
export const endAcInvite = (sql: Sql, fromId: string, toId: string, code: string, now: number) =>
  sql.run("UPDATE invites SET expires_at = ? WHERE from_id = ? AND to_id = ? AND kind = 'autochess' AND code = ? AND expires_at > ?", now, fromId, toId, code, now);

/**
 * Whether `meId` may invite `toId` now (everything but the hourly cap): asked first when inviting means making a lobby
 * or party, so a refusal doesn't leave you in an empty one.
 */
export async function mayInvite(sql: Sql, meId: string, toId: string, needSignIn: boolean, now: number): Promise<Done> {
  if (toId === meId) return fail(FRIEND_TEXT.self);
  const t = await target(sql, toId);
  if (!t) return fail(FRIEND_TEXT.noPlayer, 404);
  if (needSignIn && !signedIn(t)) return fail(FRIEND_TEXT.guestInvite);
  if (await isBlocking(sql, meId, toId)) return fail(FRIEND_TEXT.unblockFirst);
  const setting: InviteSetting = isInviteSetting(t.allow_invites) ? t.allow_invites : "everyone";
  // (Do Not Disturb refuses as "No one" does: the same words, so it's never found out.)
  if (setting === "none" || t.dnd || (await isBlocking(sql, toId, meId)) || (setting === "friends" && !(await areFriends(sql, meId, toId)))) return fail(FRIEND_TEXT.notTaking, 403);
  const last = await sql.first<{ at: number }>("SELECT at FROM invites WHERE from_id = ? AND to_id = ?", meId, toId);
  if (last && now - last.at < FRIENDS.reinviteMs) return fail(FRIEND_TEXT.reinvite, 429);
  return { ok: true };
}

/**
 * An invite to you, declined, or used (`joined`: joining takes it off your list). A declined invite counts for the wait before its sender
 * may invite you again (reinviteMs), so it's kept, expired, until it's pruned. What it was for comes back (a 50 v 50 party's seat then
 * shows "+" again: friends-api.ts).
 */
export async function dismissInvite(sql: Sql, meId: string, fromId: string, now: number, joined = false): Promise<Done & { was?: { kind: InviteKind; code: string } }> {
  const was = joined
    ? await sql.first<{ kind: InviteKind; code: string }>("DELETE FROM invites WHERE from_id = ? AND to_id = ? RETURNING kind, code", fromId, meId)
    : await sql.first<{ kind: InviteKind; code: string }>("UPDATE invites SET expires_at = ? WHERE from_id = ? AND to_id = ? AND expires_at > ? RETURNING kind, code", now, fromId, meId, now);
  return { ok: true, ...(was ? { was: { kind: was.kind, code: was.code } } : {}) };
}

/** A 50 v 50 party's open invites, gone (it searches without them). One declined stays, for the wait before the next (reinviteMs). */
export const dropPartyInvites = (sql: Sql, code: string, now: number) =>
  sql.run("DELETE FROM invites WHERE kind = 'crowdparty' AND code = ? AND expires_at > ?", code, now);

/** Your settings: who may invite you, whether others see when you're online, and Do Not Disturb. Unknown values are ignored. */
export async function setFriendSettings(sql: Sql, meId: string, patch: { invites?: unknown; showOnline?: unknown; dnd?: unknown }): Promise<Done> {
  if (isInviteSetting(patch.invites)) await sql.run("UPDATE users SET allow_invites = ? WHERE id = ?", patch.invites === "everyone" ? null : patch.invites, meId);
  if (typeof patch.showOnline === "boolean") await sql.run("UPDATE users SET hide_online = ? WHERE id = ?", patch.showOnline ? null : 1, meId);
  if (typeof patch.dnd === "boolean") await sql.run("UPDATE users SET dnd = ? WHERE id = ?", patch.dnd ? 1 : null, meId);
  return { ok: true };
}

/** Who's online, who's in a match and what they're doing, for a list of accounts (the live hub's memory, else D1's last_seen). */
export type PresenceOf = (ids: string[]) => Promise<Record<string, Presence> | null>;

/**
 * Your friends list: friends (online first, then in a match, then the rest, each by name), requests to you, your
 * requests, open invites to you, who you've blocked and your settings. Nothing from or about someone you've blocked.
 */
export async function friendsState(sql: Sql, meId: string, now: number, presenceOf?: PresenceOf): Promise<FriendsState> {
  // (Its reads at once, Nov 10: each D1 read is a round trip; then who's online among the friends.)
  // (One trip, and the people of the four lists in one read, Dec 23: home asks for this on every load. Each list newest first.)
  sql = readTogether(sql);
  const [me, people, invites] = await Promise.all([
    sql.first<{ allow_invites: string | null; hide_online: number | null; dnd: number | null }>("SELECT allow_invites, hide_online, dnd FROM users WHERE id = ?", meId),
    sql.all<FriendRow & { list: "friend" | "request" | "sent" | "blocked"; name: string; at: number }>(
      `SELECT 'friend' AS list, u.id, u.name, f.since AS at, u.last_seen, u.hide_online FROM friends f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ?1 AND u.${OPEN}
       UNION ALL SELECT * FROM (SELECT 'request', u.id, u.name, r.at, NULL, NULL FROM friend_requests r JOIN users u ON u.id = r.from_id
         WHERE r.to_id = ?1 AND u.${OPEN} AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.user_id = r.to_id AND b.blocked_id = r.from_id)
         ORDER BY r.at DESC LIMIT 100)
       UNION ALL SELECT 'sent', u.id, u.name, r.at, NULL, NULL FROM friend_requests r JOIN users u ON u.id = r.to_id WHERE r.from_id = ?1 AND u.${OPEN}
       UNION ALL SELECT 'blocked', u.id, u.name, b.at, NULL, NULL FROM blocks b JOIN users u ON u.id = b.blocked_id WHERE b.user_id = ?1 AND u.${OPEN}`,
      meId,
    ),
    sql.all<{ from_id: string; name: string; kind: InviteKind; code: string; at: number; expires_at: number }>(
      `SELECT i.from_id, u.name, i.kind, i.code, i.at, i.expires_at FROM invites i JOIN users u ON u.id = i.from_id
       WHERE i.to_id = ? AND i.expires_at > ? AND u.${OPEN} AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.user_id = i.to_id AND b.blocked_id = i.from_id)
       ORDER BY i.at DESC LIMIT 50`,
      meId,
      now,
    ),
  ]);
  const listed = (list: string) => people.filter((p) => p.list === list).sort((a, b) => b.at - a.at);
  const asked = (list: string) => listed(list).map(({ id, name, at }) => ({ id, name, at }));
  const rows = people.filter((p) => p.list === "friend");
  const live = await presenceRows(rows, now, presenceOf);
  const friends = rows
    .map((r) => ({ id: r.id, name: r.name, since: r.at, ...live[r.id]!, hidden: !!r.hide_online, lastSeen: r.hide_online ? null : isFriendBot(r.id) ? botPresence(r.id, now).lastSeen : r.last_seen }))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  return {
    friends,
    // (Do Not Disturb: no friend request reaches you either, even those sent before; they wait, as requests do, for it to end.)
    requests: me?.dnd ? [] : asked("request"),
    sent: asked("sent"),
    // (Do Not Disturb: none reach you, even those sent before you turned it on; they lapse as usual.)
    invites: me?.dnd ? [] : invites.map((i) => ({ from: i.from_id, name: i.name, kind: i.kind, code: i.code, at: i.at, expiresAt: i.expires_at })),
    blocked: listed("blocked").map(({ id, name }) => ({ id, name })),
    settings: { invites: isInviteSetting(me?.allow_invites) ? me.allow_invites : "everyone", showOnline: !me?.hide_online, dnd: !!me?.dnd },
  };
}

const rank = (f: { online: boolean; busy: boolean }) => (f.online ? (f.busy ? 1 : 0) : 2);

interface FriendRow {
  id: string;
  last_seen: number | null;
  hide_online: number | null;
}

/** Online, in a match and what they're doing for each friend: the live hub's (one call), nothing for one who hides it. */
async function presenceRows(rows: FriendRow[], now: number, presenceOf?: PresenceOf): Promise<Record<string, Presence>> {
  // (Friend bots aren't in the live hub: their schedule says, from the time and their id. friend-bot-schedule.ts.)
  const shown = rows.filter((r) => !r.hide_online && !isFriendBot(r.id)).map((r) => r.id);
  const live = shown.length && presenceOf ? await presenceOf(shown).catch(() => null) : null;
  const out: Record<string, Presence> = {};
  for (const r of rows) {
    // (Without the live hub: D1's last_seen, which a request touches every 15 s there.)
    const p: Presence = r.hide_online
      ? { online: false, busy: false }
      : isFriendBot(r.id)
        ? botPresence(r.id, now)
        : (live?.[r.id] ?? { online: !live && r.last_seen !== null && now - r.last_seen < FRONT_DOOR.onlineWindowMs + CAPACITY.presence.lastSeenWriteMs, busy: false });
    out[r.id] = { online: p.online, busy: p.online && p.busy, ...(p.online && p.doing ? { doing: p.doing } : {}) };
  }
  return out;
}

/** Just who's online among your friends (the list's refresh while it's on screen): one D1 read and one hub call. */
export async function friendsOnline(sql: Sql, meId: string, now: number, presenceOf?: PresenceOf): Promise<Record<string, Presence>> {
  const rows = await sql.all<FriendRow>(`SELECT u.id, u.last_seen, u.hide_online FROM friends f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ? AND u.${OPEN}`, meId);
  return presenceRows(rows, now, presenceOf);
}

/** A signed-in account: the search's filter where signing in is set up, and `users_name_signed`'s WHERE (the same text). */
export const SIGNED_IN = "email IS NOT NULL OR google_sub IS NOT NULL";
/**
 * searchPlayers' read (exported for its test: the plan uses the name index). Ordered by the index's own order only, so LIMIT
 * stops after the first rows (a second key would sort every match first).
 */
export const searchSql = (needSignIn: boolean) =>
  `SELECT u.id, u.name, u.icon, w.xp FROM users u LEFT JOIN wallets w ON w.user_id = u.id
   WHERE u.name >= ?1 COLLATE NOCASE AND u.name < ?2 COLLATE NOCASE AND u.id != ?3 AND u.test IS NOT 1
     AND NOT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = u.id AND c.status = 'banned') AND u.${OPEN}
     ${needSignIn ? `AND (${SIGNED_IN})` : ""}
   ORDER BY u.name COLLATE NOCASE LIMIT ?4`;
/** Its parameters: the range's top is the prefix and the highest character there is, so every name that starts with it sorts below. */
export const searchParams = (prefix: string, meId: string) => [prefix, `${prefix}\u{10FFFF}`, meId, FRIENDS.searchMax] as const;

/** The longest search the server reads (a name is shorter: anything past this can't match more closely). */
export const SEARCH_MAX_CHARS = 32;

/**
 * Players whose name starts with `q`, any case (the friends page's search, Eric, Nov 11): at most FRIENDS.searchMax, by name.
 * Only what their profile shows anyone (id, name, icon, level), never an email. Left out: you, banned accounts (fair play's
 * `banned`), test accounts (`users.test`), and, where signing in is set up, guests (they can't be added as friends). The
 * engine pool's players show as anyone else's, never marked. One read on the `users_name` index (name, any case), or
 * `users_name_signed` where signing in is set up: a prefix is a range on it, in its order, so a search reads a few rows and
 * stops, never the table or every guest named "Player". Fewer than FRIENDS.searchMinChars characters: nobody.
 */
export async function searchPlayers(sql: Sql, meId: string, q: string, needSignIn: boolean): Promise<PlayerSearchEntry[]> {
  const prefix = q.trim().slice(0, SEARCH_MAX_CHARS);
  if ([...prefix].length < FRIENDS.searchMinChars) return [];
  const rows = await sql.all<{ id: string; name: string; icon: string; xp: number | null }>(searchSql(needSignIn), ...searchParams(prefix, meId));
  return rows.map((r) => ({ id: r.id, name: r.name, icon: r.icon, level: levelOf(r.xp ?? 0) }));
}

/** Accounts with something new in the last hour (open invites, recent requests): the live hub's start, after a restart. */
export async function recentNews(sql: Sql, now: number): Promise<{ id: string; at: number }[]> {
  return sql.all<{ id: string; at: number }>(
    `SELECT to_id AS id, MAX(at) AS at FROM (
       SELECT to_id, at FROM invites WHERE expires_at > ?
       UNION ALL SELECT to_id, at FROM friend_requests WHERE at > ?
     ) GROUP BY to_id`,
    now,
    now - 3_600_000,
  );
}

/** Expired invites (each kept for reinviteMs from when it was sent), requests nobody answered in FRIENDS.requestDays, and spent caps (the live hub, every 10 minutes). */
export async function pruneFriends(sql: Sql, now: number): Promise<void> {
  await sql.run("DELETE FROM invites WHERE expires_at < ? AND at <= ?", now, now - FRIENDS.reinviteMs);
  await sql.run("DELETE FROM friend_requests WHERE at < ?", now - FRIENDS.requestDays * 86_400_000);
  await sql.run("DELETE FROM friend_limits WHERE window_start < ?", now - 86_400_000);
}

/**
 * Everything friends keeps about an account, on either side (account deletion). The two settings live on the users row and go
 * with it.
 */
export async function deleteSocial(sql: Sql, userId: string): Promise<void> {
  for (const s of socialDeletes(userId)) await sql.run(s.sql, ...s.params);
}

/** The statements deleteSocial runs, for deleting an account in one batch (account-data.ts). */
export const socialDeletes = (userId: string): Stmt[] =>
  [
    "DELETE FROM friends WHERE user_id = ?1 OR friend_id = ?1",
    "DELETE FROM friend_requests WHERE from_id = ?1 OR to_id = ?1",
    "DELETE FROM blocks WHERE user_id = ?1 OR blocked_id = ?1",
    "DELETE FROM invites WHERE from_id = ?1 OR to_id = ?1",
    "DELETE FROM friend_limits WHERE user_id = ?1",
  ].map((sql) => ({ sql, params: [userId] }));
