/**
 * Fair play on the server (the `fairplay` delegate): reports, cases, and what a case's status does. See DECISIONS.md,
 * "Fair play".
 *
 * A case is one player's fair-play file. Its status:
 *   - watch: recorded only (their matches' evidence is kept, see FAIRPLAY.evidenceDays);
 *   - review: a person or the automated reviewer decides; meanwhile their online results are held off ranking
 *     (results.held: the rating, its chart, "Top N%", later leaderboards and ranked) and eligibleForRanked says no;
 *   - banned: no sign-in at all (Eric, Nov 13; docs/decisions/2026-11-13-ban-blocks-sign-in.md): every request with their session, or
 *     from a browser marked banned, gets the ban answer (ban-gate.ts), and signing in to them is refused (signInBan); appeals come by
 *     email and a person decides; their sign-in identities are kept (hashed) so a new account made with them is banned too, and a
 *     device it played from puts new accounts in review;
 *   - pool: the engine pool (FAIRPLAY.pool; docs/decisions/2026-11-10-engine-pool.md): every queue seats them only with other pooled
 *     accounts or bots, and nothing on their screen differs (their results count on their own profile, not held); kept off public
 *     leaderboards (NOT_POOLED), their evidence kept while pooled. Detection puts them there; only a person takes them out (Release);
 *   - cleared: decided in their favor; held results count again;
 *   - closed: a watch that saw nothing new for FAIRPLAY.evidenceDays.
 * Every change goes in fairplay_log with who made it and why.
 *
 * Evidence: every online match's judged picks are stored for each signed-in player (fairplay_matches.moves) for
 * FAIRPLAY.evidenceDaysUnflagged days, so a report made after a match still finds its games; for FAIRPLAY.evidenceDays
 * when the player was flagged or reported, and never deleted while their case is open (see purgeEvidence).
 */
import { BANNED_LINE, FAIRPLAY, RANK_PROTECTION, SERVER_LINES } from "@chessroyale/core";
import { HELD_LINE, looksHuman, matchSignals, newAccountPool, playerLevel, pooledAgain, referenceStrength, ROOM_LINE, type FairLevel, type FairMove, type FairSummary, type LevelInput, type LevelVerdict, type ReleaseInput } from "@chessroyale/anticheat";
import { getUser, googleLink, guardRefused, identityHashes, ratingAgain, signInWithIdentity, stmt, type SignInExtra, type Sql, type Stmt, type User } from "./accounts.ts";
import { forgetBanChecks } from "./ban-cache.ts";
import { mergeHeld, parseHeld, storedHeld, type HeldReport } from "./chat-report.ts";
import { disqualifyBanned } from "./events.ts";
import { APPEAL_LIFTED } from "./fairplay-schema.ts";
import { RELEASED, adoptPool, closePoolWrites, lastRelease, lockPool, openPoolWrite, type PoolMode } from "./fairplay-pool.ts";
import { raiseWaits } from "./fairplay-queue.ts";
import { ACCOUNT_THERE } from "./ledger.ts";
import { forgetOwed, listOwed } from "./rank-protection.ts";
import { voidEtchings } from "./scoresheets-store.ts";
import { isSignedIn, signedInSql } from "./signed-in.ts";

/** A case's status; "closed": a watch with nothing new for FAIRPLAY.evidenceDays (not a decision on the merits). */
export type CaseStatus = "watch" | "review" | "pool" | "banned" | "cleared" | "closed";
/** Open cases: their evidence is never deleted. */
const OPEN: readonly CaseStatus[] = ["watch", "review", "pool"];
export type ReportReason = (typeof FAIRPLAY.reports.reasons)[number];
export const REPORT_THANKS = "Thanks, we'll look into it.";

const DAY = 86_400_000;

/**
 * The automatic sources of a case change (setCase's `by`; the automated reviewer's too): never one for a resident (residents.ts). A
 * person's ("admin:…") still is. ("santa": a held Claus Crate's watch case, santa-match.ts.)
 */
const AUTOMATIC: ReadonlySet<string> = new Set(["detection", "reports", "evasion", "reviewer", "anticheat", "judges", "santa", "snowman"]);

/** Whether this account is a resident (users.resident; residents.ts). */
export async function isResident(sql: Sql, userId: string): Promise<boolean> {
  return (await sql.first<{ resident: number | null }>("SELECT resident FROM users WHERE id = ?", userId))?.resident === 1;
}

export interface Case {
  user_id: string;
  status: CaseStatus;
  reason: string | null;
  opened_at: number;
  updated_at: number;
  decided_at: number | null;
  decided_by: string | null;
}

export const caseOf = (sql: Sql, userId: string) =>
  sql.first<Case>("SELECT user_id, status, reason, opened_at, updated_at, decided_at, decided_by FROM fairplay_cases WHERE user_id = ?", userId);

/**
 * Whether a player's results may count for ranked play and leaderboards: not while they're in review or banned.
 * The hook for the `ranked` delegate. (A pooled player's count, so their own profile looks as ever; public leaderboards leave the
 * pool out with NOT_POOLED.)
 */
export async function eligibleForRanked(sql: Sql, userId: string): Promise<boolean> {
  const c = await caseOf(sql, userId);
  return !c || (c.status !== "review" && c.status !== "banned");
}

export { APPEAL_LIFTED, NOT_POOLED } from "./fairplay-schema.ts";

/** Whether any of these accounts is in the engine pool (a Squads party queues in the pool when one of its members is). */
export async function anyPooled(sql: Sql, userIds: readonly string[]): Promise<boolean> {
  const ids = [...new Set(userIds)].slice(0, 16);
  if (!ids.length) return false;
  return !!(await sql.first(`SELECT 1 FROM fairplay_cases WHERE status = 'pool' AND user_id IN (${ids.map(() => "?").join(", ")}) LIMIT 1`, ...ids));
}

/** A line in the case's log: for an account that's there, or a case kept after its account went (account-data.ts); none for one gone with its case. */
export async function logCase(sql: Sql, userId: string, action: string, by: string, reason: string | null, now: number): Promise<void> {
  const line = caseLine(userId, action, by, reason, now);
  await sql.run(line.sql, ...line.params);
}

const caseLine = (userId: string, action: string, by: string, reason: string | null, now: number): Stmt =>
  stmt(
    `INSERT INTO fairplay_log (user_id, at, action, by, reason) SELECT ?, ?, ?, ?, ? WHERE ${ACCOUNT_THERE} OR EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ?)`,
    userId,
    now,
    action,
    by,
    reason,
    userId,
    userId,
  );

/**
 * Sets a case's status (opening it if there's none), logs it, and holds or releases the player's results: entering
 * review or a ban holds their online results from the last FAIRPLAY.holdBackDays (the matches that put them there);
 * clearing releases everything held. `by`: "detection", "reports", "admin:<email>", "reviewer".
 *
 * Out of the engine pool any way but a ban (only ever a person's: decide's Release, Clear, Watch or Review):
 * logged as a release ("released from the engine pool: …"), so the closer watch starts (RELEASE_WATCH; the review of #1088, S5, and its
 * delta review, N-d), and a decision even as a Watch, so the matches that pooled them, weighed by it, don't pool them again (the delta
 * review's pre-existing case: a Watch kept `decided_at`, and the next match put them back in review on the pooled evidence).
 *
 * A ban lifted (only ever a person's: decide's Clear, Watch or Review of a banned case, or decideAppeal's overturning) decides its open
 * appeal with it, overturned, in one batch with the case: the log line `appeal overturned` with the decision's reason, the reply
 * `notice` (the person's note for the player, or the appeal's reply; only a Clear's note and an appeal's reply are emailed) or
 * APPEAL_LIFTED. So the evidence goes at its keep date, and an old appeal can't lift a new ban or email "lifted" twice (the review of
 * #1090, P1; appeals come by email since Nov 13, so only the old form's rows have one).
 *
 * The case and every row that goes with it (its log line, appeals, points owed, pool row, held results, identities) are written in one
 * batch, refused if the case has changed since it was read, and then worked out again from what it is now (Dec 24): whatever arrives at the
 * same moment, the rows always match the case. Only a person ("admin:…") changes a banned case.
 *
 * `seen`: the case the caller decided from (null: none), for a decision that holds only while it's as it was. Answers "set"; "changed",
 * nothing written, the case no longer as `seen`; or "none", nothing written (a ban only a person may change, a resident, no such account).
 *
 * `poolMode`, as a case enters the pool: the detection that pooled them, whose own rule may release them (fairplay-pool.ts); left out, a
 * person decides.
 */
export async function setCase(sql: Sql, userId: string, status: CaseStatus, by: string, reason: string, now: number, notice?: string | null, poolMode: PoolMode | null = null, seen?: Case | null): Promise<"set" | "none" | "changed"> {
  // (Residents, residents.ts: detection, reports and evasion never open or move a case for one; a person still can.)
  if (AUTOMATIC.has(by) && (await isResident(sql, userId))) {
    console.log(`fair play: ${by} left resident ${userId} alone (${status}: ${reason})`);
    return "none";
  }
  const before = await caseOf(sql, userId);
  if (seen !== undefined && (before?.status !== seen?.status || before?.updated_at !== seen?.updated_at)) return "changed";
  if (before?.status === "banned" && !by.startsWith("admin:")) return "none";
  const user = await getUser(sql, userId);
  if (!before && !user) return "none";
  const left = before?.status !== status ? before?.status : undefined;
  const out = left === "pool" && status !== "banned";
  const why = !out || reason.startsWith(RELEASED) ? reason : reason ? `${RELEASED}: ${reason}` : RELEASED;
  // (A watch by anyone else isn't a decision: it keeps looking with the evidence it has, docs/fairplay-reviewer.md.)
  const decided = by !== "detection" && by !== "reports" && (status !== "watch" || out);
  const writes: Stmt[] = [
    // (The guard: meta.value is NOT NULL, so this inserts nothing while the case is as read, and refuses the batch once it isn't.)
    before
      ? stmt(`INSERT INTO meta (key, value) SELECT '${CASE_GUARD}', NULL WHERE NOT EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ? AND status = ? AND updated_at = ?)`, userId, before.status, before.updated_at)
      : stmt(`INSERT INTO meta (key, value) SELECT '${CASE_GUARD}', NULL WHERE EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ?) OR NOT ${ACCOUNT_THERE}`, userId, userId),
  ];
  // (Their sign-ins too, where they're kept below: one added since the read is kept with the rest.)
  const keeps = status === "banned" || status === "pool";
  if (user && keeps)
    writes.push(
      stmt(`INSERT INTO meta (key, value) SELECT '${CASE_GUARD}', NULL WHERE NOT EXISTS (SELECT 1 FROM users WHERE id = ? AND email IS ? AND google_sub IS ?)`, userId, user.email, user.google_sub),
    );
  if (left === "banned") writes.push(...closeAppeals(userId, by, why, notice || APPEAL_LIFTED, now));
  writes.push(
    before
      ? stmt(
          `UPDATE fairplay_cases SET status = ?, reason = ?, updated_at = ?${decided ? ", decided_at = ?, decided_by = ?" : ""} WHERE user_id = ?`,
          status,
          why,
          now,
          ...(decided ? [now, by] : []),
          userId,
        )
      : stmt(
          "INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at, decided_at, decided_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
          userId,
          status,
          why,
          now,
          now,
          decided ? now : null,
          decided ? by : null,
        ),
  );
  // Rank Protection (rank-protection.ts): a person's ban lists what each opponent lost to them, in this write, so it's never lost (paid
  // by the caller and the schedule). A case decided any way but a ban, a review or the pool forgets what's listed and not paid yet (a
  // ban lifted: what was paid stays paid).
  // Scoresheets (Dec 17; scoresheets-store.ts voidEtchings): any ban (a person's, evasion's, any later one) takes back what the banned
  // player's listed games added to etchings, wherever those copies are now, in the same write; again, it takes nothing more (the review
  // of #1441, L3, the director's call).
  const open = (c: CaseStatus | undefined) => c === "banned" || c === "review" || c === "pool";
  // (Nobody reads a banned player's next games first: the two-game rule's note goes. Jan 1, 2027.)
  if (status === "banned") writes.push(stmt("DELETE FROM fairplay_duel_noticed WHERE user_id = ?", userId));
  if (status === "banned") writes.push(...(by.startsWith("admin:") ? listOwed(userId, now) : []), ...voidEtchings(userId));
  else if (open(left) && !open(status)) writes.push(forgetOwed(userId));
  writes.push(caseLine(userId, status, by, why, now));
  // HunChess AntiCheat's pool row (fairplay-pool.ts): opened as the case enters the pool, with the detection that pooled them (a second
  // pooling within againDays of a release: a person decides); closed as it leaves, any way but a ban undoing the pool's 1 v 1 rating
  // changes. (A ban: Rank Protection lists what they took from the games themselves, rank-protection.ts.)
  if (left === "pool") writes.push(...closePoolWrites(userId, now, status === "banned" ? "ban" : "release"));
  if (status === "pool" && before?.status !== "pool") {
    const again = pooledAgain(await lastRelease(sql, userId), now);
    writes.push(openPoolWrite(userId, now, poolMode, again));
    if (again) writes.push(caseLine(userId, "note", "anticheat", `pooled again within ${FAIRPLAY.anticheat.againDays} days of a release: a person decides (no automatic release)`, now));
  }
  // Flagged or reported: their recent matches' evidence is kept the full time, and waits for the deep re-check. (Not for a watch by the
  // room record alone, which reads the round's own numbers: Jan 1.)
  const free = status === "watch" && by === "detection" && reason.startsWith(ROOM_LINE);
  if (status === "watch" || open(status))
    writes.push(
      stmt("UPDATE fairplay_matches SET keep_until = MAX(COALESCE(keep_until, 0), ?) WHERE user_id = ? AND moves IS NOT NULL", now + FAIRPLAY.evidenceDays * DAY, userId),
      ...(free ? [] : [deepQueued(userId)]),
    );
  // (Their 1 v 1 games already waiting for the deep check, whatever their age: to the tier a new one would get. Not for that watch either.)
  if ((status === "watch" && !free) || status === "review" || status === "pool") writes.push(...raiseWaits(userId, status === "watch" ? 1 : 0));
  // Banned: every online result is held, and no rating (out of ranking, percentiles and later leaderboards).
  const held = (c: CaseStatus | undefined) => c === "review" || c === "banned";
  if (status === "banned") writes.push(stmt("UPDATE results SET held = 1 WHERE user_id = ? AND online = 1", userId), stmt("UPDATE users SET rating = NULL WHERE id = ?", userId));
  else if (held(status) && !held(before?.status))
    writes.push(stmt("UPDATE results SET held = 1 WHERE user_id = ? AND online = 1 AND played_at >= ?", userId, now - FAIRPLAY.holdBackDays * DAY), ratingAgain(userId));
  else if (held(before?.status) && !held(status)) writes.push(stmt("UPDATE results SET held = 0 WHERE user_id = ? AND held = 1", userId), ratingAgain(userId));
  if (keeps) {
    // Banned or pooled: their sign-in identities are kept, so a new account made with them is banned too, or (pooled, Fable 1.4) watched
    // as linked (banCheck).
    for (const [kind, hash] of user ? await identityHashes(user) : [])
      writes.push(stmt("INSERT OR REPLACE INTO fairplay_identities (kind, hash, user_id, at) VALUES (?, ?, ?, ?)", kind, hash, userId, now));
  } else if (open(left)) {
    // (A ban lifted, or a review or a pool decided: their identities go. An account deleted while in review kept them, account-data.ts,
    // and its device markers, which go now too: they were kept only for that decision, as purgeEvidence's end date.)
    writes.push(
      stmt("DELETE FROM fairplay_identities WHERE user_id = ?", userId),
      stmt("DELETE FROM fairplay_devices WHERE user_id = ?1 AND NOT EXISTS (SELECT 1 FROM users WHERE id = ?1)", userId),
    );
  }
  try {
    await sql.batch(writes);
  } catch (e) {
    if (!guardRefused(e)) throw e;
    return setCase(sql, userId, status, by, reason, now, notice, poolMode, seen);
  }
  // (Banned or lifted here: this instance's ban gate reads the case again on the account's next request, ban-cache.ts.)
  if (status === "banned" || left === "banned") forgetBanChecks(userId);
  // (Banned: disqualified from any Weekly Cup they're in that's running or not yet signed off, the places worked out again: events.ts.
  // Logged and left there if it fails: the ban itself stands.)
  if (status === "banned" && before?.status !== "banned")
    await disqualifyBanned(sql, userId, by, now).catch((e) => console.error(`fair play: the Weekly Cup's disqualification for ${userId} failed: ${String(e)}`));
  return "set";
}

/** The key of setCase's guard, never written (its value is NULL, which meta refuses). */
const CASE_GUARD = "case-guard";

/** The statements that decide a player's open appeal as their ban is lifted (setCase): its log line first, while it's still open. */
function closeAppeals(userId: string, by: string, reason: string, reply: string, now: number): Stmt[] {
  return [
    stmt(
      "INSERT INTO fairplay_log (user_id, at, action, by, reason) SELECT ?1, ?2, 'appeal overturned', ?3, ?4 WHERE EXISTS (SELECT 1 FROM fairplay_appeals WHERE user_id = ?1 AND status = 'open')",
      userId,
      now,
      by,
      reason,
    ),
    stmt("UPDATE fairplay_appeals SET status = 'overturned', decided_at = ?2, decided_by = ?3, reply = ?4 WHERE user_id = ?1 AND status = 'open'", userId, now, by, reply),
  ];
}

// ---------------- Bans: identities, devices, the check ----------------

/** What 1 v 1's line on a case starts with once their level is back to none (fairplay-duel.ts duelRelevel): for a person, and no evidence. */
export const BACK_TO_NONE = "1 v 1: their level is back to none";
/** SQL over a log row `l`: a line of the room record's. */
const ROOM_SAID = (l: string) => `(${l}.by = 'detection' AND substr(${l}.reason, 1, ${ROOM_LINE.length}) = '${ROOM_LINE}')`;
/**
 * SQL over a case row (`c`): at watch by the room record alone: a line of its since the case's last decision, and none from anything else
 * (a place in the deep check's queue, a prize's hold, a person's note and 1 v 1's BACK_TO_NONE aren't evidence) in the last FAIRPLAY.evidenceDays: by then that
 * watch would have closed (purgeEvidence), and the room record's lines mustn't keep it alive. It holds no prize and asks for no deep check.
 */
export const ROOM_ONLY = (c: string, now: number) => {
  const since = `rl.user_id = ${c}.user_id AND rl.at >= COALESCE(${c}.decided_at, 0) AND rl.action IN ('watch', 'note')`;
  return `(${c}.status = 'watch' AND EXISTS (SELECT 1 FROM fairplay_log rl WHERE ${since} AND ${ROOM_SAID("rl")})
    AND NOT EXISTS (SELECT 1 FROM fairplay_log rl WHERE ${since} AND rl.at >= ${Math.floor(now - FAIRPLAY.evidenceDays * DAY)} AND NOT ${ROOM_SAID("rl")} AND NOT ${PLACE_LINE("rl")} AND rl.by NOT IN ('santa', 'snowman') AND NOT (rl.action = 'note' AND (rl.by LIKE 'admin:%' OR substr(rl.reason, 1, ${BACK_TO_NONE.length}) = '${BACK_TO_NONE}'))))`;
};
/** Whether this account is at watch by the room record alone (ROOM_ONLY). */
export const roomOnly = async (sql: Sql, userId: string, now: number): Promise<boolean> => !!(await sql.first(`SELECT 1 AS n FROM fairplay_cases c WHERE c.user_id = ? AND ${ROOM_ONLY("c", now)}`, userId));

/** Every answer to a banned account (Eric, Nov 13): core's BANNED_LINE. */
export const BANNED_MESSAGE = BANNED_LINE;

/**
 * SQL: a person or the reviewer has decided on the account `me` since evasion last put it in review or the pool for `owner` (both SQL
 * expressions; banCheck's lines, by "evasion", name the account): they weighed it, so banCheck doesn't do it again for that owner. Before,
 * nothing recorded that, and their Watch was undone at the account's next PLAY, its results held again each time (the #1177 review's
 * S1 a). The account's own lines only: a guest's decision merged in before Dec 14 (its lines "guest …") never became the account's. Not a link line
 * (an account at watch, linked to a live pooled one): a link has its own end (LINK_LIVE, linkPooled), and the pooled account's deletion
 * still sends a newer account to the pool. A clearing does more (identityOwner leaves out every row it weighed); another owner (an
 * account deleted or banned since, with the identity or on the device) is weighed afresh.
 */
const WEIGHED = (me: string, owner: string) =>
  `EXISTS (SELECT 1 FROM fairplay_log we WHERE we.user_id = ${me} AND we.by = 'evasion' AND we.action NOT LIKE 'guest %' AND we.reason NOT LIKE '${LINKED} %'
      AND instr(we.reason, 'account ' || ${owner}) > 0
    AND EXISTS (SELECT 1 FROM fairplay_log wd WHERE wd.user_id = ${me} AND wd.id > we.id AND wd.action NOT LIKE 'guest %' AND (wd.by LIKE 'admin:%' OR wd.by = 'reviewer')))`;

/**
 * Which account owns this identity in fair play's kept identities (banned and pooled accounts' (setCase), and those of accounts deleted
 * while banned, in review or pooled: account-data.ts), as `userId` should weigh it: an account cleared by a person or the reviewer leaves out the rows
 * that clearing weighed (written by then) and later evasion bans, which only repeat bans already weighed (so a cousin cleared of an
 * evasion ban stays cleared through a report, a watch or its closing, while a later real ban of an account with its identity catches
 * it: docs/decisions/2026-10-16-integrity-followups.md), and an owner in review or pooled whose review or pooling of it a person or the
 * reviewer has decided since (WEIGHED). Each owner has its own row; a banned one counts first. `userId` "" (an identity with no account
 * yet): every row counts. banCheck's and signInBan's one query.
 */
async function identityOwner(sql: Sql, kind: string, hash: string, userId: string): Promise<{ user_id: string; status: string | null; live: number; since: number | null } | null> {
  // The account's last clearing by a person or the reviewer (a closing on its own, or an evasion review, isn't one).
  const cleared = `(SELECT MAX(at) FROM fairplay_log WHERE user_id = ?3 AND action = 'cleared' AND (by LIKE 'admin:%' OR by = 'reviewer'))`;
  // (`live`: the owner's account is still there, a pooled one's since Fable 1.4; a deleted owner counts first after a banned one. `since`:
  // when a pooled owner went in, linkPooled's.)
  return sql.first<{ user_id: string; status: string | null; live: number; since: number | null }>(
    `SELECT i.user_id, c.status, EXISTS (SELECT 1 FROM users u WHERE u.id = i.user_id) AS live,
       COALESCE((SELECT ap.since FROM anticheat_pool ap WHERE ap.user_id = i.user_id), c.updated_at) AS since
     FROM fairplay_identities i LEFT JOIN fairplay_cases c ON c.user_id = i.user_id
     WHERE i.kind = ?1 AND i.hash = ?2 AND i.user_id != ?3
       AND (${cleared} IS NULL OR (i.at > ${cleared} AND (c.status IS NOT 'banned' OR c.decided_by IS NOT 'evasion')))
       AND (COALESCE(c.status, 'banned') NOT IN ('review', 'pool') OR NOT ${WEIGHED("?3", "i.user_id")})
     ORDER BY COALESCE(c.status, 'banned') = 'banned' DESC, live LIMIT 1`,
    kind,
    hash,
    userId,
  );
}
/** An owner banned, or gone with no case left (counted as banned, as ever). */
const bannedOwner = (o: { status: string | null } | null) => !!o && (o.status === "banned" || o.status === null);
const identityWord = (kind: string) => (kind === "email" ? "email address" : "Google account");

/**
 * signInBan's answer: refuse now (`banned`: the account signing in, banned, or banned by evasion just now), or `evades`: an identity new
 * to us that's a banned account's, whose own account evasionAccount makes, banned, once the sign-in can finish (the age question).
 */
export type SignInBan = { banned: string } | { evades: string; reason: string };

/**
 * Whether an account someone is signing in to is banned, or is one a banned account's owner made (one of its identities, or of those the
 * sign-in brings, is a banned account's): that one is banned by evasion now. A username's sign-in asks this once the password is right.
 */
export async function accountBanned(sql: Sql, account: User, now: number, brought: [string, string][] = []): Promise<boolean> {
  if ((await caseOf(sql, account.id))?.status === "banned") return true;
  for (const [k, hash] of [...(await identityHashes(account)), ...brought]) {
    const owner = await identityOwner(sql, k, hash, account.id);
    if (bannedOwner(owner)) {
      await setCase(sql, account.id, "banned", "evasion", `signed in with the ${identityWord(k)} of banned account ${owner!.user_id}`, now);
      return true;
    }
  }
  return false;
}

/**
 * A ban means you can't sign in (Eric, Nov 13: "If you try to sign in, it would say your account has been banned"): checked when a
 * sign-in's identity is proven (the emailed code right, or Google's answer), before any account is made, joined or switched to. Null to
 * go ahead; else:
 * - the identity's account is banned: `banned`;
 * - its account's own identities, or Google's verified `email` it doesn't have yet (it would take it), are a banned account's
 *   (banCheck's evasion rule, the same query): that account is banned by evasion now, as its next PLAY would have been: `banned`;
 * - an identity new to us that's a banned account's: `evades` (evasionAccount).
 * Every refusal names the account the person tried to sign in to, so a person can clear it (an email to support) and the browser's
 * mark is that account's own id (ban-gate.ts). A pooled account signs in as any (the engine pool is never a ban). A Google account new to
 * us that the sign-in would link to an account by its verified email (accounts.ts googleLink, from the sign-in's own `extra` and `current`:
 * the outside audit of Dec 4, finding 4) is checked as that account's, the Google account among what it brings. `extra`: what the sign-in
 * brings (Google's verified `email`, and whether it may link by it); an email sign-in brings nothing.
 */
export async function signInBan(sql: Sql, kind: "google" | "email", value: string, extra: SignInExtra, now: number, current: User | null = null): Promise<SignInBan | null> {
  const col = kind === "google" ? "google_sub" : "email";
  const email = extra.email ?? null;
  const byIdentity = await sql.first<User>(`SELECT id, name, icon, email, google_sub, pass_at, created_at FROM users WHERE ${col} = ?`, value);
  const link = !byIdentity && kind === "google" ? await googleLink(sql, current, value, extra) : null;
  const found = byIdentity ?? link;
  if (found) {
    const brought = link ? await identityHashes({ email: null, google_sub: value }) : kind === "google" && !found.email && email ? await identityHashes({ email, google_sub: null }) : [];
    return (await accountBanned(sql, found, now, brought)) ? { banned: found.id } : null;
  }
  for (const [k, hash] of await identityHashes(kind === "google" ? { email, google_sub: value } : { email: value, google_sub: null })) {
    const owner = await identityOwner(sql, k, hash, "");
    if (bannedOwner(owner)) return { evades: owner!.user_id, reason: `signed in with the ${identityWord(k)} of banned account ${owner!.user_id}` };
  }
  return null;
}

/**
 * An identity new to us that's a banned account's (signInBan's `evades`), once the sign-in can finish: its own new account (never
 * joined to the one signed in on this browser, a guest's or another person's), banned by evasion at once, so a person can clear it, as
 * PLAY's evasion check let them (docs/decisions/2026-10-16-integrity-followups.md: a cousin sharing a mailbox). Answers the account's id. It never links by the verified email
 * (`link: false`): signInBan read the link from the browser's account, which can be one that blocks it, while this signs in from none,
 * where the link would reach the banned account itself and its admin's ban would be written over as evasion (the review of #1244, R1).
 */
export async function evasionAccount(
  sql: Sql,
  kind: "google" | "email",
  value: string,
  extra: SignInExtra,
  evades: { reason: string },
  now: number,
): Promise<string> {
  const made = await signInWithIdentity(sql, null, kind, value, { ...extra, link: false }, now);
  await setCase(sql, made.id, "banned", "evasion", evades.reason, now);
  return made.id;
}

/**
 * Whether an account may play online, checked when it asks to (PLAY, a new lobby, joining one). Banned: no (and a banned account
 * meets the ban gate first: ban-gate.ts). Also
 * catches evasion: an account signed in with a banned account's identity (the same normalized email or Google
 * account) is banned too; one seen on a device a banned account played from goes to review (families share devices); one linked to a
 * pooled account starts at watch (linkPooled, Fable 1.4). `device`: the device marker cookie, recorded against the account.
 */
export async function banCheck(sql: Sql, user: User | null, device: string | null, now: number): Promise<{ banned: boolean; pooled?: boolean }> {
  if (!user) return { banned: false };
  const c = await caseOf(sql, user.id);
  if (c?.status === "banned") return { banned: true };
  let pooled = c?.status === "pool";
  if (device && /^[A-Za-z0-9_-]{16,64}$/.test(device)) {
    await sql.run(
      `INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) SELECT ?, ?, ?, ? WHERE ${ACCOUNT_THERE}
       ON CONFLICT (device, user_id) DO UPDATE SET last_seen = excluded.last_seen WHERE fairplay_devices.last_seen < excluded.last_seen - 3600000`,
      device,
      user.id,
      now,
      now,
      user.id,
    );
  }
  // (A resident, residents.ts: its device is recorded as anyone's, and nothing more. Evasion never bans, reviews or pools one, and it never
  // plays in the engine pool or its queues. `user.resident` comes with the session: userFromToken.)
  if (user.resident === 1) return { banned: false };
  // (A pooled account's identity this one has too: the link below, Fable 1.4.)
  let linked: { userId: string; what: string } | null = null;
  for (const [kind, hash] of await identityHashes(user)) {
    // (A banned or pooled account's identities, or those of an account deleted while banned, in review or pooled, as this account weighs
    // them: identityOwner.)
    const owner = await identityOwner(sql, kind, hash, user.id);
    const what = identityWord(kind);
    if (owner && bannedOwner(owner)) {
      await setCase(sql, user.id, "banned", "evasion", `signed in with the ${what} of banned account ${owner.user_id}`, now);
      return { banned: true };
    }
    if (owner?.status === "review" && c?.status !== "review" && c?.status !== "cleared") {
      await raiseCase(sql, user.id, "review", "evasion", `signed in with the ${what} of account ${owner.user_id}, deleted while in review`, now);
    }
    // (An account deleted while in the engine pool: a new one with its identity goes back in, as quietly. One still there: linked. An
    // account made before that pooling goes to review instead, for a person (OLDER_REVIEW): families share mailboxes, so it may be a
    // sibling's "+tag" account, but a guest from before can also sign up with the deleted account's own email (the #1169 delta review's N5).)
    if (owner?.status === "pool" && !pooled && c?.status !== "cleared") {
      if (owner.live) linked ??= { userId: owner.user_id, what };
      else if ((Number(user.created_at) || 0) > (owner.since ?? 0)) {
        await setCase(sql, user.id, "pool", "evasion", `signed in with the ${what} of account ${owner.user_id}, deleted while in the engine pool`, now);
        pooled = true;
      } else if (c?.status !== "review") {
        await raiseCase(sql, user.id, "review", "evasion", `${BEFORE_POOLING} ${owner.user_id}: signed in with its ${what} (a person decides)`, now);
      }
    }
  }
  if (device && c?.status !== "review" && c?.status !== "cleared") {
    // (A banned account whose review of this one a person or the reviewer has decided since is weighed: WEIGHED.)
    const shared = await sql.first<{ user_id: string }>(
      `SELECT d.user_id FROM fairplay_devices d JOIN fairplay_cases c ON c.user_id = d.user_id
       WHERE d.device = ?1 AND d.user_id != ?2 AND c.status = 'banned' AND NOT ${WEIGHED("?2", "d.user_id")} LIMIT 1`,
      device,
      user.id,
    );
    if (shared) await raiseCase(sql, user.id, "review", "evasion", `plays from a device banned account ${shared.user_id} played from`, now);
  }
  if (!pooled) await linkPooled(sql, user, c, linked, now);
  return { banned: false, ...(pooled ? { pooled } : {}) };
}

/** How the line of an account linked to a pooled one starts (banCheck's; LINKED_SQL reads it), the pooled account's id next, then ":". */
export const LINKED = "linked to pooled account";
/**
 * How banCheck's line for an account made before a pooled account went in, with its identity, once that account is deleted, starts
 * (OLDER_REVIEW reads it), the deleted account's id next, then ":".
 */
export const BEFORE_POOLING = "made before the pooling of deleted account";
/** The account a line starting `prefix` names (SQL over a log row `l`): the id after the prefix, up to the first ":" (an id never has one). */
const NAMED = (l: string, prefix: string) => `substr(${l}.reason, ${prefix.length + 2}, instr(substr(${l}.reason, ${prefix.length + 2}), ':') - 1)`;
/** The pooled account a link line names (SQL over a log row `l`). */
const LINK_TARGET = (l: string) => NAMED(l, LINKED);
/** A link line (SQL over a log row `l`): banCheck's, by "evasion". A guest's merged lines ("guest …") aren't: the account is weighed on its own. */
const LINK_LINE = (l: string) => `${l}.action IN ('watch', 'note') AND ${l}.by = 'evasion' AND ${l}.reason LIKE '${LINKED} %'`;

/**
 * SQL: the pooled account `t` (an id) can still be linked to at `now`: it's still there, or it was deleted less than `personAfterDays`
 * ago (its "account deleted" line). Nobody decides an account deleted while pooled (admin.ts longPooled leaves it out), so a link to it
 * would never end (the #1169 delta review's S1); within those days it still catches an evader who deleted and started again on the same
 * device. Its markers go later (FAIRPLAY.deletedKeepDays, purgeEvidence). `now` goes in as a number, as admin.ts LONG_POOLED's cutoff:
 * these fragments sit in queries with either kind of placeholder.
 */
const TARGET_THERE = (t: string, now: number) =>
  `(EXISTS (SELECT 1 FROM users lu WHERE lu.id = ${t}) OR EXISTS (SELECT 1 FROM fairplay_log ld WHERE ld.user_id = ${t} AND ld.action = 'account deleted' AND ld.at > ${Math.floor(now - FAIRPLAY.anticheat.personAfterDays * DAY)}))`;
/** A link line `ll` with the pooled case it names (`lc`) and that case's pool row (`la`): LINK_LIVE's and linkedTo's join. */
const LINK_JOIN = `fairplay_log ll JOIN fairplay_cases lc ON lc.user_id = ${LINK_TARGET("ll")} AND lc.status = 'pool' LEFT JOIN anticheat_pool la ON la.user_id = lc.user_id`;
/** Over LINK_JOIN: `ll` is a live link line of the case row `c` at `now` (LINK_LIVE). */
const LIVE_LINE = (c: string, now: number) =>
  `ll.user_id = ${c}.user_id AND ${LINK_LINE("ll")} AND ll.at > COALESCE(${c}.decided_at, 0) AND ll.at >= COALESCE(la.since, 0) AND ${TARGET_THERE("lc.user_id", now)}`;
/** No person or the reviewer has ever decided on the account of case row `c`. */
const UNDECIDED = (c: string) => `NOT EXISTS (SELECT 1 FROM fairplay_log lp WHERE lp.user_id = ${c}.user_id AND (lp.by LIKE 'admin:%' OR lp.by = 'reviewer'))`;

/**
 * SQL over a case row (`c`, its alias), whatever its status: the account's link to a pooled account lives at `now` (Fable 1.4; the #1169
 * review's M1 and M3 a). That is a link line since the case's last decision (an automatic closing or release too, so a link that ended lets the
 * watch close), naming an account that is still pooled, written since that pooling began (a link is to one pooling, and ends with it:
 * released by a person or by its own detection's rule, the pooled account's relatives are anyone again), and still there or deleted less
 * than `personAfterDays` ago (TARGET_THERE); and no person or the reviewer has ever decided on the account (they decide from then on). A
 * case with a live link is a person's, whatever its status (a review from reports too: the delta review's N2): the reviewer's open list
 * leaves it out (admin.ts openCases) and `decide` refuses the reviewer's decision on it.
 */
export const LINK_LIVE = (c: string, now: number) => `(EXISTS (SELECT 1 FROM ${LINK_JOIN} WHERE ${LIVE_LINE(c, now)}) AND ${UNDECIDED(c)})`;

/**
 * SQL over a case row (`c`): an account made before a pooled account went in, put in review because it has that account's identity and
 * the account was deleted while pooled (banCheck's BEFORE_POOLING line; the #1169 delta review's N5). It's a person's, as a live link's
 * case is (the #1177 review's S1 b): the identity is the only evidence there is, and the reviewer decides from games. So while the case
 * is in review, no person or the reviewer has written to it since that line (they decide from then on), and the deleted account's
 * identities are kept (until a person decides that account, or FAIRPLAY.deletedKeepDays pass: purgeEvidence), the reviewer's open list
 * leaves it out (admin.ts openCases) and `decide` refuses the reviewer's decision.
 */
export const OLDER_REVIEW = (c: string) =>
  `(${c}.status = 'review' AND EXISTS (SELECT 1 FROM fairplay_log ol WHERE ol.user_id = ${c}.user_id AND ol.action = 'review' AND ol.by = 'evasion'
      AND ol.reason LIKE '${BEFORE_POOLING} %'
      AND EXISTS (SELECT 1 FROM fairplay_identities oi WHERE oi.user_id = ${NAMED("ol", BEFORE_POOLING)})
      AND NOT EXISTS (SELECT 1 FROM fairplay_log od WHERE od.user_id = ${c}.user_id AND od.id > ol.id AND (od.by LIKE 'admin:%' OR od.by = 'reviewer'))))`;

/**
 * SQL over a case row (`c`): a pooled player's possible new account, at watch with a live link at `now` (LINK_LIVE; linkPooled): every game
 * deep-checked first, and the crowd's review level pools it.
 */
export const LINKED_SQL = (c: string, now: number) => `(${c}.status = 'watch' AND ${LINK_LIVE(c, now)})`;

/** The pooled account this account is linked to now (LINKED_SQL), its newest live link's, or null. */
export async function linkedTo(sql: Sql, userId: string, now: number): Promise<string | null> {
  const r = await sql.first<{ target: string }>(
    `SELECT lc.user_id AS target FROM fairplay_cases c JOIN ${LINK_JOIN}
     WHERE c.user_id = ? AND c.status = 'watch' AND ${LIVE_LINE("c", now)} AND ${UNDECIDED("c")} ORDER BY ll.at DESC LIMIT 1`,
    userId,
  );
  return r?.target ?? null;
}

/** Whether this account is linked to a pooled one now (linkedTo). `now`: the tests' clock unless given. */
export async function isLinked(sql: Sql, userId: string, now = Date.now()): Promise<boolean> {
  return (await linkedTo(sql, userId, now)) !== null;
}

/**
 * A pooled player's possible new account (Fable 1.4: the pool follows the account): an account (or a guest) made after a pooled account
 * went in that played from a device it played from, or that has its sign-in identity (`identity`: a variant of its email, a "+tag" or
 * Gmail's dots; a live account's email and Google id are its own), starts at watch with a line saying so. Families share devices and
 * mailboxes, so an account made before the pooling never is (the #1169 review's S2). The device only links when the pooled account
 * played from it within `link.deviceRecentDays` before its pooling, or after, and `link.deviceAccounts` accounts or fewer have played
 * from it (the review's S1: a school's computer used once, long ago, links nobody). While linked (LINKED_SQL) every game of theirs is
 * deep-checked first, at any hour (1 v 1's tier 0; the crowd's as a review's), and the crowd's review level pools them as 1 v 1's already
 * does (actOn). Nothing on their screen differs. Once per pooling (the review's M3 b): an account released from the pool since its
 * link to that pooling (the crowd's look or 1 v 1's rule) isn't linked to it again, so the release holds; a watch that closed on its own
 * is linked again (a closing isn't a judgment). Left as it is: a case already linked, one a person or the reviewer has decided on, and
 * one in review, pooled, banned or cleared. Network addresses are never used (the privacy page: we never keep them;
 * docs/decisions/2026-12-02-anticheat-new-account-link.md).
 */
async function linkPooled(sql: Sql, user: User, c: Case | null, identity: { userId: string; what: string } | null, now: number): Promise<void> {
  if (c && c.status !== "watch" && c.status !== "closed") return;
  const l = FAIRPLAY.anticheat.link;
  // (A pooled account `pc` (its pool row `ap`) this account may be linked to: made after its pooling, still there or deleted lately
  // (TARGET_THERE), and not released since a link to it.)
  const open = (t: string) =>
    `?2 > COALESCE(ap.since, pc.updated_at) AND ${TARGET_THERE(t, now)} AND NOT EXISTS (SELECT 1 FROM fairplay_log ll WHERE ll.user_id = ?1 AND ${LINK_LINE("ll")} AND ${LINK_TARGET("ll")} = ${t}
       AND ll.at >= COALESCE(ap.since, 0) AND EXISTS (SELECT 1 FROM fairplay_log lr WHERE lr.user_id = ?1 AND lr.at > ll.at AND lr.reason LIKE '${RELEASED}%'))`;
  const made = Number(user.created_at) || 0;
  const owner = identity
    ? await sql.first<{ user_id: string }>(
        `SELECT pc.user_id FROM fairplay_cases pc LEFT JOIN anticheat_pool ap ON ap.user_id = pc.user_id WHERE pc.user_id = ?3 AND pc.status = 'pool' AND ${open("pc.user_id")}`,
        user.id,
        made,
        identity.userId,
      )
    : null;
  // (A device the pooled account played from lately, that few accounts share: checked per device before its accounts are read.)
  const device = owner
    ? null
    : await sql.first<{ user_id: string }>(
        `SELECT o.user_id FROM fairplay_devices d JOIN fairplay_devices o ON o.device = d.device AND o.user_id != d.user_id
           JOIN fairplay_cases pc ON pc.user_id = o.user_id AND pc.status = 'pool' LEFT JOIN anticheat_pool ap ON ap.user_id = o.user_id
         WHERE d.user_id = ?1 AND NOT EXISTS (SELECT 1 FROM fairplay_devices x WHERE x.device = d.device LIMIT 1 OFFSET ?3)
           AND o.last_seen >= COALESCE(ap.since, pc.updated_at) - ?4 AND ${open("o.user_id")} LIMIT 1`,
        user.id,
        made,
        l.deviceAccounts,
        l.deviceRecentDays * DAY,
      );
  const why = owner ? `${LINKED} ${owner.user_id}: signed in with its ${identity!.what}` : device ? `${LINKED} ${device.user_id}: made after it was pooled, on a device it played from` : null;
  if (!why) return;
  const state = await sql.first<{ linked: number; person: number; status: string | null }>(
    `SELECT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = ?1 AND ${LINKED_SQL("c", now)}) AS linked,
       EXISTS (SELECT 1 FROM fairplay_log WHERE user_id = ?1 AND (by LIKE 'admin:%' OR by = 'reviewer')) AS person,
       (SELECT status FROM fairplay_cases WHERE user_id = ?1) AS status`,
    user.id,
  );
  if (!state || state.linked || state.person || (state.status !== null && state.status !== "watch" && state.status !== "closed")) return;
  await raiseCase(sql, user.id, "watch", "evasion", `${why} (a possible new account: deep-checked first, pooled at the review level)`, now);
}

// ---------------- Appeals ----------------

export interface Appeal {
  id: number;
  user_id: string;
  at: number;
  text: string;
  status: "open" | "upheld" | "overturned";
  decided_at: number | null;
  decided_by: string | null;
  reply: string | null;
}

export const latestAppeal = (sql: Sql, userId: string) =>
  sql.first<Appeal>("SELECT id, user_id, at, text, status, decided_at, decided_by, reply FROM fairplay_appeals WHERE user_id = ? ORDER BY at DESC, id DESC LIMIT 1", userId);

/** A banned player's appeal (one open at a time, up to 2,000 characters), for a person to decide. */
export async function appeal(sql: Sql, userId: string, text: unknown, now: number): Promise<{ ok: true } | { ok: false; message: string }> {
  if ((await caseOf(sql, userId))?.status !== "banned") return { ok: false, message: SERVER_LINES.notBanned };
  const t = typeof text === "string" ? text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, 2000) : "";
  if (t.length < 10) return { ok: false, message: SERVER_LINES.appealShort };
  if ((await latestAppeal(sql, userId))?.status === "open") return { ok: false, message: SERVER_LINES.appealOpen };
  await sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status) VALUES (?, ?, ?, 'open')", userId, now, t);
  await logCase(sql, userId, "appeal", "player", null, now);
  return { ok: true };
}

/** What a player sees about their own fair-play standing: banned or not, and their latest appeal. */
export async function fairStatus(sql: Sql, userId: string): Promise<{ banned: boolean; appeal: { status: Appeal["status"]; at: number; reply: string | null } | null }> {
  const c = await caseOf(sql, userId);
  const a = await latestAppeal(sql, userId);
  return { banned: c?.status === "banned", appeal: a ? { status: a.status, at: a.at, reply: a.reply } : null };
}

// ---------------- Decisions (an admin, the automated reviewer) ----------------

export type Decision = "ban" | "clear" | "watch" | "review" | "release";
/** (Release: out of the engine pool, back to the usual queues: a clearing, so the level counts only matches from then on.) */
const DECIDES: Record<Decision, CaseStatus> = { ban: "banned", clear: "cleared", watch: "watch", review: "review", release: "cleared" };

/** Sends a player an email about their case (a ban, a clearing after a review, an appeal turned down); set up by the Worker. */
/** Fair play's emails (fairplay-mail.ts): "lifted" is a ban cleared (its sessions were ended: sign in again), "cleared" a review cleared. */
export type CaseMailer = (user: User, kind: "banned" | "cleared" | "lifted" | "upheld", notice: string | null) => Promise<void>;

/**
 * A decision on a case by `by` ("admin:<email>" or "reviewer"), with a written reason for the log, and optionally a
 * note for the player (`notice`, in the email). A ban, or clearing someone who was in review or banned, emails them.
 * The automated reviewer never bans and never decides appeals: it reviews, watches and clears, and can't change a banned case, a pooled
 * one, one linked to a pooled account (LINK_LIVE), an older account of a deleted pooled one in review for its identity (OLDER_REVIEW) or one
 * with an open appeal. Release (a person's): a pooled player back to the usual queues, cleared, with no email (they were never
 * told); the reason may be left out. Any person's decision that takes a case out of the pool but a ban (Release, Clear, Watch, Review) is
 * logged as a release ("released from the engine pool: …"), so it starts the closer watch (setCase; RELEASE_WATCH).
 */
export async function decide(
  sql: Sql,
  userId: string,
  decision: unknown,
  by: string,
  reason: unknown,
  now: number,
  opts: { notice?: unknown; mail?: CaseMailer } = {},
): Promise<{ ok: true; status: CaseStatus } | { ok: false; status: number; message: string }> {
  const status = Object.hasOwn(DECIDES, String(decision)) ? DECIDES[decision as Decision] : undefined;
  if (!status) return { ok: false, status: 400, message: "decision must be ban, clear, watch, review or release" };
  const release = decision === "release";
  const typed = typeof reason === "string" ? reason.trim().slice(0, 2000) : "";
  if (!release && typed.length < 5) return { ok: false, status: 400, message: "a written reason is required" };
  // (A deleted account's ban outlives it: its case can still be decided, a ban lifted, with no one to email.)
  const user = await getUser(sql, userId);
  const before = await caseOf(sql, userId);
  if (!user && !before) return { ok: false, status: 404, message: "no such player" };
  // (Out of the pool by a person, any way but a ban: setCase logs it as a release. The reviewer never decides one.)
  if (release && before?.status !== "pool") return { ok: false, status: 409, message: "this player isn't in the engine pool" };
  if (by === "reviewer") {
    // (A ban is a person's, always: the ban bar's evidence still comes from the judges' numbers, which devices send, so a leaked token
    // or a steered reviewer could ban an honest player at it. The outside review of Nov 10, finding 6, and its review's M1.)
    if (status === "banned") return { ok: false, status: 409, message: "a ban is for a person: choose review or watch, or leave it for one" };
    if (before?.status === "banned") return { ok: false, status: 409, message: "banned cases and their appeals are for a person" };
    // (The pool is for a person to judge, from how the player does in it: docs/decisions/2026-11-10-engine-pool.md.)
    if (before?.status === "pool" || release) return { ok: false, status: 409, message: "engine pool cases are for a person" };
    // (So is a pooled player's possible new account while its link lives (LINK_LIVE): the reviewer's routine Watch would end the link
    // before any evidence. The #1169 review's M1.)
    // (And an older account of a deleted pooled one, in review for its identity (OLDER_REVIEW): the #1177 review's S1.)
    const held = await sql.first<{ linked: number; older: number; room: number }>(`SELECT ${ROOM_ONLY("c", now)} AS room, ${LINK_LIVE("c", now)} AS linked, ${OLDER_REVIEW("c")} AS older FROM fairplay_cases c WHERE c.user_id = ?`, userId);
    if (held?.room) return { ok: false, status: 409, message: "a watch by the room record alone is for a person" };
    if (held?.linked) return { ok: false, status: 409, message: "an account linked to a pooled one is for a person" };
    if (held?.older) return { ok: false, status: 409, message: "an older account of a deleted pooled one is for a person" };
    // (A deleted account's kept case has no evidence left to weigh: account-data.ts.)
    if (!user) return { ok: false, status: 409, message: "the account was deleted; its case is for a person" };
    // (A resident's, residents.ts: no automatic source opens or moves one.)
    if (user.resident === 1) return { ok: false, status: 409, message: "a resident's case is for a person" };
    if ((await latestAppeal(sql, userId))?.status === "open") return { ok: false, status: 409, message: "this player has an open appeal: a person decides" };
    // (A reported town chat line, or a chat report's lines, is for a moderator to read: the reviewer never clears a case with one newer
    // than a person's last decision on it; its own decisions, a "review" say, don't count.)
    if (status === "cleared") {
      const person = (await sql.first<{ at: number | null }>("SELECT MAX(at) AS at FROM fairplay_log WHERE user_id = ? AND by LIKE 'admin:%'", userId))?.at ?? 0;
      if (await sql.first("SELECT id FROM reports WHERE target = ? AND reason IN (?, ?) AND at > ?", userId, FAIRPLAY.reports.chatReason, FAIRPLAY.reports.typedReason, person))
        return { ok: false, status: 409, message: "a reported chat line is for a person to read" };
    }
  }
  const notice = typeof opts.notice === "string" && opts.notice.trim() ? opts.notice.trim().slice(0, 1000) : null;
  // (A ban lifted: its open appeal is decided with it, the note, if any, its reply: setCase.)
  // (The reviewer's decision, and a Release, hold only for the case as read above; any other of a person's is what they want whatever it is now.)
  if ((await setCase(sql, userId, status, by, typed, now, notice, null, by === "reviewer" || release ? before : undefined)) !== "set") {
    if (await caseOf(sql, userId)) return { ok: false, status: 409, message: "this case has just changed: read it again, then decide" };
    return { ok: false, status: 404, message: "no such player" };
  }
  if (user && opts.mail && (status === "banned" || (status === "cleared" && (before?.status === "review" || before?.status === "banned")))) {
    await opts.mail(user, status === "banned" ? "banned" : before?.status === "banned" ? "lifted" : "cleared", notice).catch((e: unknown) => console.log(`fair play email to ${userId}: ${String(e)}`));
  }
  return { ok: true, status };
}

/**
 * An admin's decision on an appeal: upheld (the ban stands) or overturned (cleared), with a reply the player sees. (Open only while its
 * ban stands, as any lifting decides it, setCase; but for an old appeal a guest brought in, overturned without touching the case.)
 */
export async function decideAppeal(
  sql: Sql,
  id: number,
  outcome: unknown,
  by: string,
  reply: unknown,
  now: number,
  mail?: CaseMailer,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const a = await sql.first<Appeal>("SELECT id, user_id, at, text, status, decided_at, decided_by, reply FROM fairplay_appeals WHERE id = ?", id);
  if (!a || a.status !== "open") return { ok: false, message: "no open appeal with that id" };
  if (outcome !== "upheld" && outcome !== "overturned") return { ok: false, message: "outcome must be upheld or overturned" };
  const text = typeof reply === "string" ? reply.trim().slice(0, 2000) : "";
  if (text.length < 5) return { ok: false, message: "a reply to the player is required" };
  if (outcome === "overturned" && (await caseOf(sql, a.user_id))?.status === "banned") {
    // The ban lifted: setCase decides the appeal in its batch with the case, the reply its notice, so a failure changes neither (the
    // review of this fix, N2: decided first, a failed lifting left the appeal overturned and the ban standing).
    await setCase(sql, a.user_id, "cleared", by, `appeal overturned: ${text}`, now, text);
  } else {
    // Upheld; or overturned with its ban lifted some other way (an old appeal a guest brought in when it signed in): the appeal alone,
    // the case as it is.
    await sql.batch([
      stmt("UPDATE fairplay_appeals SET status = ?, decided_at = ?, decided_by = ?, reply = ? WHERE id = ?", outcome, now, by, text, id),
      stmt("INSERT INTO fairplay_log (user_id, at, action, by, reason) VALUES (?, ?, ?, ?, ?)", a.user_id, now, `appeal ${outcome}`, by, text),
    ]);
  }
  const u = await getUser(sql, a.user_id);
  if (u && mail) await mail(u, outcome === "overturned" ? "lifted" : "upheld", text).catch(() => undefined);
  return { ok: true };
}

/**
 * Raises a case to at least `status` (watch < review): never lowers it and never touches a ban. A pooled case stays pooled (only a
 * person's Release takes it out): the new evidence goes in its log. A cleared case can be raised again; callers count only evidence
 * from after the clearing (levelInputs).
 */
export async function raiseCase(sql: Sql, userId: string, status: "watch" | "review", by: string, reason: string, now: number): Promise<boolean> {
  // (Residents: never by an automatic source, not even a note: setCase.)
  if (AUTOMATIC.has(by) && (await isResident(sql, userId))) return false;
  const c = await caseOf(sql, userId);
  if (c?.status === "banned") return false;
  if (c && (c.status === status || (c.status === "review" && status === "watch") || c.status === "pool")) {
    // Already there: the new evidence goes in the log, and the case stays open.
    const same = await sql.first("UPDATE fairplay_cases SET updated_at = MAX(updated_at, ?) WHERE user_id = ? AND status = ? RETURNING user_id", now, userId, c.status);
    if (!same) return raiseCase(sql, userId, status, by, reason, now);
    // (A watch from anything else, on a case the room record opened: its matches go to the deep check and its waiting 1 v 1 games move up, as they would have.)
    if (c.status === "watch" && !reason.startsWith(ROOM_LINE) && (await roomOnly(sql, userId, now))) {
      await queueDeep(sql, userId);
      await sql.batch(raiseWaits(userId, 1));
    }
    await logCase(sql, userId, "note", by, reason, now);
    return false;
  }
  // (Changed since the look above, two reports at once say: raised from what it is now. Dec 24.)
  const done = await setCase(sql, userId, status, by, reason, now, undefined, null, c);
  return done === "changed" ? raiseCase(sql, userId, status, by, reason, now) : done === "set";
}

/**
 * A judge's strikes in an online match (lobby.ts: a failed audit, its answer alone far off the engine server's, a dispute it lost, a report
 * that doesn't hold together), on the account's fair-play record: a watch case by "judges" (raiseCase), so a person looks and its matches
 * are kept as evidence; never more than a watch (the outside review of Dec 3, issue 3: a strike was a log line that reset each match).
 * Once per match (`match`: the lobby's code and start, in the reason), so a retry of the match's results writes no second note.
 */
export async function recordJudgeStrikes(sql: Sql, userId: string, match: string, why: readonly string[], now: number): Promise<void> {
  const reason = `judge strikes in match ${match}: ${why.join("; ")}`.slice(0, 500);
  if (await sql.first<{ x: number }>("SELECT 1 AS x FROM fairplay_log WHERE user_id = ? AND by = 'judges' AND reason = ?", userId, reason)) return;
  await raiseCase(sql, userId, "watch", "judges", reason, now);
}

export type ReportOutcome = { ok: true; already?: boolean } | { ok: false; message: string };

/** A line of the town square's chat a report carries: what was said and when, as the server's room held it. */
export interface ReportedLine {
  text: string;
  at: number;
}

/** A report of a line that has left the town's chat (each lasts 5 minutes), or isn't the reported player's. */
export const LINE_GONE = "That message has gone from the chat. You can still report the player from their profile.";

/**
 * A report about a player (a profile's Report button, or a name tapped in a match), for fair play to weigh and a
 * person to read. One per reporter, player and match (`match`: the lobby code when made in a match); outside a match
 * one per player a day; FAIRPLAY.reports.perDay a day per reporter. A report of a line in the town's chat (`line`, read
 * from the room by the caller: the reporter never supplies the words) is one per line, and keeps the line's text and
 * time with the report for the moderator. A chat report (FAIRPLAY.reports.typedReason, the profile sheet's) keeps the reported
 * player's typed lines the server held (`held`, read once the report is sure to be kept: chat-report.ts heldLines; none is an empty
 * list), and is counted apart from the other reasons, so a report for cheating doesn't use up the one for chat; the same one again
 * adds the lines held then. A report's words are deleted CHAT_MOD.keepDecisionsDays after it (chat-mod.ts pruneChatMod).
 *
 * Reports never ban anyone. A cheating report opens no case: it asks for a deeper look at the player's games (askDeep), and only those
 * decide. Any other opens a watch, for a person to read. Every one is on the player's case page, a guest's or a stranger's too.
 */
export async function reportPlayer(
  sql: Sql,
  reporter: User,
  target: unknown,
  reason: unknown,
  match: unknown,
  now: number,
  line?: ReportedLine | null,
  held?: (() => Promise<HeldReport>) | null,
): Promise<ReportOutcome> {
  const about = typeof target === "string" && target !== reporter.id ? await sql.first<{ id: string; resident: number | null }>("SELECT id, resident FROM users WHERE id = ?", target) : null;
  if (typeof target !== "string" || !about) return { ok: false, message: SERVER_LINES.noPlayer };
  // (A resident's report never counts (residents.ts): nothing stored, nothing raised. The program never sends one; this is the lock.)
  if (reporter.resident === 1 || (reporter.resident === undefined && (await isResident(sql, reporter.id)))) {
    console.log(`fair play: a report from resident ${reporter.id} ignored`);
    return { ok: true };
  }
  // A line of the town's chat goes with its own reason (FAIRPLAY.reports.chatReason), and that reason needs the line.
  const chat = reason === FAIRPLAY.reports.chatReason;
  const why = chat ? FAIRPLAY.reports.chatReason : FAIRPLAY.reports.reasons.find((r) => r === reason);
  if (!why) return { ok: false, message: SERVER_LINES.pickReason };
  if (chat && !line) return { ok: false, message: LINE_GONE };
  const code = !chat && typeof match === "string" && /^[A-Z2-9]{5}$/.test(match) ? match : null;
  const typed = why === FAIRPLAY.reports.typedReason;
  // (One report per line; otherwise one per player and match, or per player a day outside a match: a chat report and the rest each.)
  const kind = typed ? "reason = ?" : "reason != ?";
  type Dup = { id: number; lines: string | null };
  const dup = chat
    ? await sql.first<Dup>("SELECT id, lines FROM reports WHERE reporter = ? AND target = ? AND line_at = ?", reporter.id, target, line!.at)
    : code
      ? await sql.first<Dup>(`SELECT id, lines FROM reports WHERE reporter = ? AND target = ? AND match = ? AND ${kind}`, reporter.id, target, code, FAIRPLAY.reports.typedReason)
      : await sql.first<Dup>(`SELECT id, lines FROM reports WHERE reporter = ? AND target = ? AND match IS NULL AND line_at IS NULL AND at > ? AND ${kind}`, reporter.id, target, now - DAY, FAIRPLAY.reports.typedReason);
  // (A chat report's lines are read from the rooms only for a report that will be kept, or a second one that adds the newer lines; a
  // read that fails names every room it would have read: chat-report.ts.)
  const read = async (): Promise<HeldReport> =>
    (await held?.().catch(() => null)) ?? { lines: [], unread: ["global", "town", ...(code ? (["match"] as const) : [])] };
  if (dup) {
    // (A chat report again (the review of #1220, N3): the lines held now join that report's, so newer ones are kept too. A repeat isn't
    // counted against perDay, so the rooms are read at most once a rereadMs (the delta review, Must 1): the report is first claimed by
    // writing the new readAt over the exact row read, and only the request whose claim stuck reads, so a burst of repeats makes one read.)
    const kept = typed && dup.lines !== null ? parseHeld(dup.lines) : null;
    if (kept && now - (kept.readAt ?? -Infinity) >= FAIRPLAY.reports.rereadMs) {
      const claim = storedHeld({ ...kept, readAt: now });
      // (The claim's own answer says whether it stuck: a burst sharing one `now` (a Worker's clock holds still between I/O) would all read
      // the row back as theirs. The last write lands only over the claim, so a read slower than rereadMs can't overwrite a newer
      // winner's lines: the second delta review of #1220, Should 1 and Nit 1.)
      if (await sql.first("UPDATE reports SET lines = ? WHERE id = ? AND lines = ? RETURNING id", claim, dup.id, dup.lines))
        await sql.run("UPDATE reports SET lines = ? WHERE id = ? AND lines = ?", storedHeld({ ...mergeHeld(kept, await read()), readAt: now }), dup.id, claim);
    }
    return { ok: true, already: true };
  }
  const n = (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM reports WHERE reporter = ? AND at > ?", reporter.id, now - DAY))?.n ?? 0;
  if (n >= FAIRPLAY.reports.perDay) return { ok: false, message: SERVER_LINES.manyReports };
  const lines = typed ? await read() : null;
  const kept = await sql.first<{ id: number }>(
    `INSERT INTO reports (reporter, target, reason, at, match, line, line_at, lines) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE ${ACCOUNT_THERE} AND ${ACCOUNT_THERE} RETURNING id`,
    reporter.id,
    target,
    why,
    now,
    code,
    chat ? line!.text : null,
    chat ? line!.at : null,
    lines ? storedHeld({ ...lines, readAt: now }) : null,
    reporter.id,
    target,
  );
  // (Either account deleted since the reads above: no report, so no case. Dec 24.)
  if (!kept) return { ok: true };
  // (A real player's report of a resident is kept as any, for a person to read; it opens no case: residents.ts.)
  if (about.resident === 1) return { ok: true };
  // (Cheating: the deep check looks closer, and only their games decide. Anything else is for a person to read: a watch.)
  if (why === "Cheating") await askDeep(sql, { id: kept.id, reporter: reporter.id, target, match: code }, now);
  else await raiseCase(sql, target, "watch", "reports", `reported: ${why}`, now);
  return { ok: true };
}

/**
 * SQL: the account `who` shared a match with `target` (Dec 3, the ranked audit's issue 1): a 1 v 1 game (ranked or a Weekly Cup's), or an
 * online match of any other mode (both have a result with its lobby code within RANK_PROTECTION.crowdMatchMs of each other, as Rank
 * Protection finds a match's players).
 */
const SHARED_MATCH = (who: string, target: string) =>
  `(EXISTS (SELECT 1 FROM ranked_1v1_games g WHERE (g.white_id = ${who} AND g.black_id = ${target}) OR (g.black_id = ${who} AND g.white_id = ${target}))
    OR EXISTS (SELECT 1 FROM results a JOIN results b ON b.user_id = ${target} AND b.online = 1 AND b.lobby = a.lobby AND b.played_at BETWEEN a.played_at - ${RANK_PROTECTION.crowdMatchMs} AND a.played_at + ${RANK_PROTECTION.crowdMatchMs}
      WHERE a.user_id = ${who} AND a.online = 1 AND a.lobby IS NOT NULL))`;

/** How the log line of a reported player's place in the deep check's queue starts (askDeep), the report's id next. */
export const PLACE = "a cheating report asked for the deep check: report";
/** SQL over a log row's reason: it's a place's line. (Never LIKE: D1 refuses a pattern over 50 bytes, and this one is 52.) */
export const PLACE_REASON = (reason: string) => `substr(${reason}, 1, ${PLACE.length + 1}) = '${PLACE} '`;
/** SQL over a log row `l`: a place's line. */
export const PLACE_LINE = (l: string) => `(${l}.by = 'reports' AND ${l}.action = 'note' AND ${PLACE_REASON(`${l}.reason`)})`;
/** SQL: a cheating report gave the account in `user` a place in the deep check's queue, and it takes in what they play at `now` (FAIRPLAY.reports.placeNextDays; `days`: another span). */
export const PLACED = (user: string, now: number, days: number = FAIRPLAY.reports.placeNextDays) =>
  `EXISTS (SELECT 1 FROM fairplay_log pl WHERE pl.user_id = ${user} AND ${PLACE_LINE("pl")} AND pl.at > ${Math.floor(now - days * DAY)})`;
/** SQL over the reports row `q`: it bought its player a place. */
const BOUGHT = `EXISTS (SELECT 1 FROM fairplay_log qp WHERE qp.user_id = q.target AND qp.at >= q.at AND qp.by = 'reports' AND qp.reason = '${PLACE} ' || q.id)`;
/**
 * SQL over the reports row `q`: its place came back clean. Since the report the deep check read a game of theirs (a match in full, or as far
 * as a watch's is read; fairplay-deep.ts saveDeep's `deepAt`), no case of theirs is open, and nothing but reports has written of a watch, a
 * review, the pool or a ban.
 */
const CLEAN = `(NOT EXISTS (SELECT 1 FROM fairplay_cases qc WHERE qc.user_id = q.target AND qc.status IN ('watch', 'review', 'pool', 'banned'))
      AND NOT EXISTS (SELECT 1 FROM fairplay_log ql WHERE ql.user_id = q.target AND ql.at > q.at AND ql.by != 'reports' AND ql.action IN ('watch', 'review', 'pool', 'banned'))
      AND (EXISTS (SELECT 1 FROM fairplay_matches qm WHERE qm.user_id = q.target AND qm.played_at > q.at - ${FAIRPLAY.evidenceDays * DAY} AND json_extract(qm.summary, '$.deepAt') > q.at
          AND json_extract(qm.summary, '$.deepChecked') >= CASE WHEN qm.deep_done = 1 THEN 1 ELSE ${FAIRPLAY.levels.banMatchChecked} END)
        OR EXISTS (SELECT 1 FROM ranked_1v1_games qw WHERE qw.white_id = q.target AND json_extract(qw.checked, '$.w.dat') > q.at)
        OR EXISTS (SELECT 1 FROM ranked_1v1_games qb WHERE qb.black_id = q.target AND json_extract(qb.checked, '$.b.dat') > q.at)))`;

/** SQL over the reports row `q`: its player was put in review, the pool or a ban since, by anything but reports. */
const FOUND = "EXISTS (SELECT 1 FROM fairplay_log qf WHERE qf.user_id = q.target AND qf.at > q.at AND qf.by != 'reports' AND qf.action IN ('review', 'pool', 'banned'))";

/** SQL: the account in `reporter` is within the limits of a cheating report about the one in `target`: who may ask for anything by one. `at`: now, or a report's own time (`k.at`), by the reports made before it. */
const WITHIN_LIMITS = (reporter: string, target: string, at: number | "k.at"): string => {
  const s = FAIRPLAY.reports;
  const lately = (days: number) => (typeof at === "number" ? `q.at > ${Math.floor(at - days * DAY)}` : `q.at > ${at} - ${days * DAY} AND q.at < ${at}`);
  return `EXISTS (SELECT 1 FROM users u WHERE u.id = ${reporter} AND ${signedInSql("u.")} AND u.test IS NOT 1 AND u.resident IS NOT 1) AND ${SHARED_MATCH(reporter, target)}
         AND (SELECT COUNT(*) FROM reports q WHERE q.reporter = ${reporter} AND ${lately(s.placeDays)} AND ${BOUGHT}) < ${s.placesPerReporter}
         AND ((SELECT COUNT(DISTINCT q.target) FROM reports q WHERE q.reporter = ${reporter} AND ${lately(s.cleanDays)} AND ${BOUGHT} AND ${CLEAN}) < ${s.cleanReports}
           OR EXISTS (SELECT 1 FROM reports q WHERE q.reporter = ${reporter} AND ${lately(s.cleanDays)} AND ${BOUGHT} AND ${FOUND}))`;
};

/** SQL: a cheating report by the account in `reporter` may give the one in `target` a place at `now` (askDeep's rules). */
const MAY_PLACE = (reporter: string, target: string, now: number): string =>
  `EXISTS (SELECT 1 FROM users t WHERE t.id = ${target} AND t.resident IS NOT 1)
         AND NOT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = ${target} AND c.status IN ('review', 'pool', 'banned')) AND NOT ${PLACED(target, now, FAIRPLAY.reports.placeDays)}
         AND ${WITHIN_LIMITS(reporter, target, now)}`;

/**
 * SQL over the reports row `k`: a cheating report that counts toward the full file (fairplay-file.ts): it bought a place, or its reporter was
 * within the same limits when they made it. (The second person to report someone buys no place while the first one's lasts, and still counts.)
 */
export const REPORT_COUNTS = `(k.reason = 'Cheating' AND (EXISTS (SELECT 1 FROM reports q WHERE q.id = k.id AND ${BOUGHT}) OR (${WITHIN_LIMITS("k.reporter", "k.target", "k.at")})))`;

/**
 * Cheating reports made during a match (their two results aren't written until it ends, so askDeep found no shared match): asked again by
 * the 15-minute schedule (index.ts) for `placeWaitHours`, and the place given once the results are in. One made over a Squads match names no
 * match, and waits as any. At most `limit` a run, oldest first.
 */
export async function placeWaiting(sql: Sql, now: number, limit = 5): Promise<void> {
  const rows = await sql.all<{ id: number; reporter: string; target: string; match: string | null }>(
    `SELECT w.id, w.reporter, w.target, w.match FROM reports w WHERE w.reason = 'Cheating' AND w.at > ? AND ${MAY_PLACE("w.reporter", "w.target", now)} ORDER BY w.at LIMIT ?`,
    now - FAIRPLAY.reports.placeWaitHours * 3_600_000,
    limit,
  );
  for (const r of rows) await askDeep(sql, r, now);
}

/**
 * A cheating report's place in the deep check's queue (Dec 31; FAIRPLAY.reports.placeDays): their newest matches and 1 v 1 games still kept
 * wait for the deep check, the match reported among them, and so does what they play while the place lasts (recordFairPlay;
 * fairplay-duel.ts candidateOf). It opens no case: what their games then show does, by the levels' own rules. One place a player at a time;
 * none for one in review, pooled or banned, whose games are all read already, nor for a resident. The reporter must be signed in and have
 * shared a match with them (SHARED_MATCH), and be no test account or resident, within `placesPerReporter`, and not one whose reports keep
 * coming back clean. The line and the queue are one batch, each queue write needing the line, so two reports at once make one place.
 */
async function askDeep(sql: Sql, r: { id: number; reporter: string; target: string; match: string | null }, now: number): Promise<void> {
  const s = FAIRPLAY.reports;
  const line = `${PLACE} ${r.id}`;
  const mine = `EXISTS (SELECT 1 FROM fairplay_log WHERE user_id = ?1 AND at = ?2 AND by = 'reports' AND reason = ?3)`;
  // (A 1 v 1 side the deep check can still read, as fairplay-duel.ts checkDuelGames: checked on our own build, not read yet; past Maia's range.)
  const side = (c: "w" | "b") =>
    stmt(
      `UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}.want', 'a cheating report asked for it', '$.${c}.t', 0), server_wait = 1
       WHERE ${mine} AND ${c === "w" ? "white_id" : "black_id"} = ?1 AND fair_at IS NOT NULL AND moves != ''
         AND (substr(id, 1, 5) = ?4 OR id IN (SELECT id FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND fair_at IS NOT NULL ORDER BY ended_at DESC LIMIT ?5))
         AND json_extract(checked, '$.${c}.done') AND json_extract(checked, '$.${c}.dm') IS NULL AND json_extract(checked, '$.${c}.hi') = 1
         AND COALESCE(json_extract(checked, '$.${c}.src'), 'server') != 'server' AND COALESCE(json_extract(checked, '$.${c}.t'), 3) > 0`,
      r.target,
      now,
      line,
      r.match,
      s.placeGames,
    );
  await sql.batch([
    stmt(
      `INSERT INTO fairplay_log (user_id, at, action, by, reason) SELECT ?1, ?2, 'note', 'reports', ?3
       WHERE ${MAY_PLACE("?4", "?1", now)}`,
      r.target,
      now,
      line,
      r.reporter,
    ),
    // (Their picks are kept the full time after any cheating report, for a person to read, a place or none.)
    stmt("UPDATE fairplay_matches SET keep_until = MAX(COALESCE(keep_until, 0), ?) WHERE user_id = ? AND moves IS NOT NULL", now + FAIRPLAY.evidenceDays * DAY, r.target),
    stmt(
      `UPDATE fairplay_matches SET deep_queued = 1 WHERE ${mine} AND ${UNREAD("?1", "?4", "OR lobby = ?5")}`,
      r.target,
      now,
      line,
      s.placeGames,
      r.match,
    ),
    side("w"),
    side("b"),
  ]);
}

/** SQL: the account in `user`'s newest `n` matches still kept (`or`: and these) that the deep re-check hasn't read. */
const UNREAD = (user: string, n: string, or = "") =>
  `user_id = ${user} AND moves IS NOT NULL AND COALESCE(deep_done, 0) = 0 AND (id IN (SELECT id FROM fairplay_matches WHERE user_id = ${user} ORDER BY played_at DESC, id DESC LIMIT ${n}) ${or})`;

// ---------------- Signals and detection ----------------

/** What one match's fair-play record came to. */
export interface FairRecord {
  summary: FairSummary;
  verdict: LevelVerdict;
  /** What was done about it (the enforcement setting may hold detection to recording only; "pool": into the engine pool). */
  acted: Acted;
}

/** What detection did: a level's action, or the engine pool. */
export type Acted = FairLevel | "pool";

/**
 * A finished online match's fair play for one signed-in player, from the lobby's record of their judged picks: the
 * match's signals and score (core/fairplay.ts), measured against their own history; their level over recent matches;
 * and what FAIRPLAY.enforcement lets detection do about it. Stored as their history, with the picks as evidence.
 */
export async function recordFairPlay(
  sql: Sql,
  userId: string,
  match: { lobby: string | null; mode: string; moves: readonly FairMove[]; since?: number },
  now: number,
  mail?: CaseMailer,
): Promise<FairRecord> {
  const lv = FAIRPLAY.levels;
  const account = await sql.first<{ rating: number | null; resident: number | null; placed: number }>(`SELECT rating, resident, ${PLACED("users.id", now)} AS placed FROM users WHERE id = ?`, userId);
  // An account deleted mid-match (account-data.ts): nothing recorded.
  const gone = (): FairRecord => ({ summary: matchSignals(match.moves, referenceStrength([], null)), verdict: { level: "none", reasons: [] }, acted: "none" });
  if (!account) return gone();
  // (`since`: once per lobby, as recordResult's: a lobby writing its end again (a retry, a restart) records nothing more, and weighs the
  // match as its first try did, its own row left out.)
  const once = match.since !== undefined && match.lobby !== null;
  const history = await sql.all<HistoryRow>(
    `SELECT id, perf, score, counted, played_at, summary, deep_done, mode FROM fairplay_matches WHERE user_id = ? ${once ? "AND NOT (lobby IS ? AND played_at >= ?)" : ""}
     ORDER BY played_at DESC, id DESC LIMIT ${FAIRPLAY.room.matches}`,
    userId,
    ...(once ? [match.lobby, match.since] : []),
  );
  const rating = account.rating ?? null;
  const summary = matchSignals(match.moves, referenceStrength(history.slice(0, 10).map((h) => h.perf), rating));
  const c = await caseOf(sql, userId);
  const inputs = [...levelInputs(history, await weighed(sql, userId, c)), { ...summary, at: now, ...(match.mode === "squads" ? { squads: summary.tally ?? null } : {}) }];
  let verdict = playerLevel(inputs, now, lv);
  // (Released from the engine pool lately (FAIRPLAY.release.watchDays): a closer watch, every match kept and deep-checked at once.)
  const watched = account.resident !== 1 && (await onReleaseWatch(sql, userId, now, c));
  // (Reported for cheating lately: the deep check reads what they play while the place lasts, askDeep.)
  const placed = account.resident !== 1 && account.placed === 1;
  const flagged = summary.score >= lv.watch || verdict.level !== "none" || (!!c && OPEN.includes(c.status)) || watched || placed;
  // (A resident, residents.ts: what detection would have done, kept on the row and done for nobody.)
  const resident = account.resident === 1;
  const would = resident ? wouldHave(verdict) : null;
  const added = await sql.first<{ id: number }>(
    `INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, keep_until, would)
     SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${ACCOUNT_THERE}
     ${once ? "AND NOT EXISTS (SELECT 1 FROM fairplay_matches WHERE user_id = ? AND lobby = ? AND played_at >= ?)" : ""} RETURNING id`,
    userId,
    match.lobby,
    match.mode,
    now,
    summary.counted,
    summary.perf,
    summary.score,
    verdict.level,
    JSON.stringify(summary),
    JSON.stringify(match.moves),
    now + (flagged ? FAIRPLAY.evidenceDays : FAIRPLAY.evidenceDaysUnflagged) * DAY,
    would,
    userId,
    ...(once ? [userId, match.lobby, match.since] : []),
  );
  // (Not written: deleted since the read above, or a retry's, below.)
  if (!added && !(await sql.first(`SELECT 1 AS n WHERE ${ACCOUNT_THERE}`, userId))) return gone();
  // Residents (residents.ts): recorded as anyone's, and nothing more. No case opens or moves, no engine pool, no deep re-check; the new
  // account rule's pool, had it applied, is what the row would have done.
  if (resident) {
    if (added && FAIRPLAY.enforcement === "pool" && (await newAccountPoolReason(sql, userId, c))) await sql.run("UPDATE fairplay_matches SET would = 'pool' WHERE id = ?", added.id);
    await purgeEvidence(sql, now);
    return { summary, verdict, acted: "none" };
  }
  // (A retry whose row went in on an earlier try, which stopped before the steps below: the level from what's stored, as relevel's, so a
  // person's decision since counts; then the same steps, both safe to repeat. The review of #610, m1.)
  if (!added) verdict = await levelNow(sql, userId, c, now);
  // The deep re-check: a flagged match queues every match of theirs still kept (earlier ones can clear them). So does every match of a
  // pooled player, quiet ones too: the pool's lock and the crowd's one look read them all deep-checked, as the sim did (the pooling's
  // matches leave the level's window by the tenth pool match, and nothing else queued the quiet ones after it: the #1139 delta 2 review's P1).
  // And every match of an account linked to a pooled one (Fable 1.4, linkPooled), so its first match at the bar pools it.
  // (Never for the room record alone: it reads the round's own numbers, Jan 1.)
  const linked = c?.status === "watch" && (await isLinked(sql, userId, now));
  if (summary.score >= FAIRPLAY.deep.queueScore || (verdict.level !== "none" && verdict.path !== "room") || watched || linked || c?.status === "pool") await queueDeep(sql, userId);
  else if (placed) await sql.run(`UPDATE fairplay_matches SET deep_queued = 1 WHERE ${UNREAD("?1", "?2")}`, userId, FAIRPLAY.reports.placeGames);
  // (A retry acts only when the case is still below what the verdict asks: it finishes what an earlier try missed, and writes no
  // second note when nothing was missed. The delta review of #610, m1-a.)
  const aim = aimOf(verdict);
  const acted = !added && aim && caseRank(c?.status) >= caseRank(aim) ? ACTED[aim] : await actOn(sql, userId, verdict, now, mail);
  const pooled = await poolNewAccount(sql, userId, now);
  await purgeEvidence(sql, now);
  return { summary, verdict, acted: pooled ? "pool" : acted };
}


/**
 * The closer watch after a Release (Eric, Nov 29: "what if they turn them back on?"; FAIRPLAY.release.watchDays), in SQL for the account
 * in `user`, the cutoff (now less watchDays) its parameter `at`: a person's Release within it (the log's line), the case not pooled or
 * banned since. Each match of theirs is kept and deep-checked at once and in full (recordFairPlay, fairplay-deep.ts), so one at the
 * one-match ban bar pools them again within the schedule's next run (playerLevel's one-match path, as anyone's).
 */
export const RELEASE_WATCH = (user: string, at: string) =>
  `EXISTS (SELECT 1 FROM fairplay_log l WHERE l.user_id = ${user} AND l.action IN ('cleared', 'watch', 'review') AND l.reason LIKE '${RELEASED}%' AND l.at > ${at})`;

/** Whether `userId` is on the closer watch after a Release now (RELEASE_WATCH; `c`: their case, read already). */
export async function onReleaseWatch(sql: Sql, userId: string, now: number, c: Case | null): Promise<boolean> {
  if (!c || c.status === "pool" || c.status === "banned") return false;
  return !!(await sql.first(`SELECT 1 AS n WHERE ${RELEASE_WATCH("?1", "?2")}`, userId, now - FAIRPLAY.release.watchDays * DAY));
}

/** Queues every match of a player's still kept and not yet deep-checked for the deep re-check (fairplay-deep.ts). */
export async function queueDeep(sql: Sql, userId: string): Promise<void> {
  const queued = deepQueued(userId);
  await sql.run(queued.sql, ...queued.params);
}
const deepQueued = (userId: string): Stmt =>
  stmt("UPDATE fairplay_matches SET deep_queued = 1 WHERE user_id = ? AND moves IS NOT NULL AND (deep_done IS NULL OR deep_done = 0)", userId);

interface HistoryRow {
  id: number;
  perf: number | null;
  score: number;
  counted: number;
  played_at: number;
  summary: string;
  deep_done: number | null;
  mode: string;
}

/**
 * Up to when the case's last decision weighed their matches: the decision, or, for the crowd's one look (crowdPoolAct), the last match it
 * read (`look`). Those played between the two may still wait for the deep re-check as it frees them (the look's are read first), so each
 * counts once it's read: never on the devices' numbers alone, which would put a player just freed in review. `left`: 1 v 1's release, which
 * weighs no crowd match: the ids of those that waited then (poolLeft). The others were read by then, and never count again.
 */
async function weighed(sql: Sql, userId: string, c: Case | null): Promise<Weighed> {
  const at = c?.decided_at ?? 0;
  if (c?.decided_by !== "anticheat") return { at, look: at };
  const e = await sql.first<{ last: number; left: string | null }>("SELECT json_extract(detail, '$.last') AS last, json_extract(detail, '$.left') AS left FROM anticheat_events WHERE user_id = ? AND kind = 'look' AND at = ?", userId, at);
  return { at, look: e?.last ?? at, ...(e?.left ? { left: new Set(JSON.parse(e.left) as number[]) } : {}) };
}
type Weighed = { at: number; look: number; left?: ReadonlySet<number> };

/** Written as 1 v 1 releases a pooled player (fairplay-duel.ts poolAct): which of their crowd matches since the last decision before it (`since`; the pooling is none) still wait for the deep check (weighed). */
export async function poolLeft(sql: Sql, userId: string, since: number, now: number): Promise<void> {
  await sql.run(
    `INSERT INTO anticheat_events (at, kind, user_id, detail) SELECT ?1, 'look', ?2, json_object('last', ?3, 'left', json_group_array(id)) FROM fairplay_matches
     WHERE user_id = ?2 AND played_at > ?3 AND moves IS NOT NULL AND COALESCE(deep_done, 0) <> 1 GROUP BY user_id`,
    now,
    userId,
    since,
  );
}

/** How many of a player's newest stored matches today's rules read; past them only the room record reads on (FAIRPLAY.room.matches). */
const LEVEL_MATCHES = 20;
/** A player's stored matches as playerLevel reads them: those the case's last decision didn't weigh (weighed). */
function levelInputs(history: readonly HistoryRow[], w: Weighed): LevelInput[] {
  // (Past the newest 20 only the room's numbers go on: a review averages the matches it's given, and mustn't reach further back for them.)
  return history.flatMap((h, i): LevelInput[] => {
    if (!(h.played_at > w.at || (h.played_at > w.look && h.deep_done === 1 && (!w.left || w.left.has(h.id))))) return [];
    const m = releaseInput(h);
    return [i < LEVEL_MATCHES ? m : { at: m.at, score: 0, perf: null, counted: 0, ...(m.room ? { room: m.room } : {}) }];
  });
}

/** A stored match as playerLevel reads it, with the deep re-check's very best and top 3 picks that "Looks human now" reads too. */
function releaseInput(h: HistoryRow, deepDone?: boolean): ReleaseInput {
  let deep: Partial<FairSummary> = {};
  try {
    deep = JSON.parse(h.summary) as Partial<FairSummary>;
  } catch {
    // An unreadable summary: unchecked.
  }
  return {
    score: h.score,
    perf: h.perf,
    counted: h.counted,
    deepChecked: deep.deepChecked ?? 0,
    deepMatch: deep.deepMatch ?? 0,
    evidence: deep.evidence ?? 0,
    at: h.played_at,
    ...(deep.room ? { room: deep.room } : {}),
    ...(h.mode === "squads" ? { squads: deep.tally ?? null } : {}),
    ...(deepDone === undefined ? {} : { deepDone }),
    ...(deep.deepExact === undefined ? {} : { deepExact: deep.deepExact }),
    ...(deep.deepTop3 === undefined ? {} : { deepTop3: deep.deepTop3 }),
  };
}

/**
 * A player's level again after their stored matches changed (the deep re-check added to one), and what detection
 * does about it. The deep re-check's entry point (fairplay-deep.ts).
 */
export async function relevel(sql: Sql, userId: string, now: number, mail?: CaseMailer): Promise<{ verdict: LevelVerdict; acted: Acted }> {
  const verdict = await levelNow(sql, userId, await caseOf(sql, userId), now);
  // (A resident: never acted on, residents.ts. The deep re-check skips them anyway: fairplay-deep.ts.)
  if (await isResident(sql, userId)) return { verdict, acted: "none" };
  const acted = await actOn(sql, userId, verdict, now, mail);
  return { verdict, acted: (await poolNewAccount(sql, userId, now)) ? "pool" : acted };
}

/**
 * The engine pool's new-account rule (core's newAccountPool; FAIRPLAY.pool): an account with `newHits` of its first `newGames`
 * fair-play matches at the one-match ban bar goes to the pool straight away, with no review, when `enforcement` is "pool". Only
 * matches since the case's last decision count (a Release weighed the rest). Whether it put them there now.
 */
async function poolNewAccount(sql: Sql, userId: string, now: number): Promise<boolean> {
  if (FAIRPLAY.enforcement !== "pool") return false;
  const c = await caseOf(sql, userId);
  if (c?.status === "pool" || c?.status === "banned") return false;
  const why = await newAccountPoolReason(sql, userId, c);
  if (!why) return false;
  // (A case in review keeps a person's decision: pooled without a mode, never released on its own. The #1139 review's M1.)
  await setCase(sql, userId, "pool", "detection", why, now, null, c?.status === "review" ? null : "crowd");
  return true;
}

/** The new-account rule's reason to pool this account now (its first FAIRPLAY.pool.newGames matches since the case's last decision), or null. */
async function newAccountPoolReason(sql: Sql, userId: string, c: Case | null): Promise<string | null> {
  const first = await sql.all<HistoryRow>(
    "SELECT id, perf, score, counted, played_at, summary, deep_done, mode FROM fairplay_matches WHERE user_id = ? ORDER BY played_at, id LIMIT ?",
    userId,
    FAIRPLAY.pool.newGames,
  );
  const since = c?.decided_at ?? 0;
  return newAccountPool(first.map((h) => releaseInput(h)).map((m) => ({ ...m, counts: m.at > since })));
}

/** What actOn would do with this level for an account with no case (residents.ts WouldHave), or null for nothing. */
export function wouldHave(verdict: LevelVerdict): "watch" | "review" | "pool" | "ban" | null {
  const aim = aimOf(verdict);
  return aim ? (ACTED[aim] as "watch" | "review" | "pool" | "ban") : null;
}

/** A player's level from their stored matches now (since the case's last decision), acting on nothing. */
async function levelNow(sql: Sql, userId: string, c: Case | null, now: number): Promise<LevelVerdict> {
  const history = await sql.all<HistoryRow>(
    "SELECT id, perf, score, counted, played_at, summary, deep_done, mode FROM fairplay_matches WHERE user_id = ? ORDER BY played_at DESC, id DESC LIMIT ?",
    userId,
    FAIRPLAY.room.matches,
  );
  return playerLevel(levelInputs(history, await weighed(sql, userId, c)), now, FAIRPLAY.levels);
}

type Enforcement = "watch" | "review" | "pool" | "ban";

/** The case status actOn moves a verdict to (as its branches below), for a retry's check. */
function aimOf(verdict: LevelVerdict): CaseStatus | undefined {
  if (verdict.level === "none") return undefined;
  const mode = FAIRPLAY.enforcement as Enforcement;
  if (verdict.level === "watch" || mode === "watch") return "watch";
  if (verdict.level === "ban" && mode === "pool") return "pool";
  return verdict.level === "ban" && mode === "ban" && verdict.path !== "strength" ? "banned" : "review";
}
const ACTED = { watch: "watch", review: "review", pool: "pool", banned: "ban" } as Record<CaseStatus, Acted>;
const caseRank = (s: CaseStatus | undefined): number => (s === "banned" ? 4 : s === "pool" ? 3 : s === "review" ? 2 : s === "watch" ? 1 : 0);

/** SQL over a log row `l`: detection's line for a review held back (anticheat squadsHold). */
export const HELD_SAID = (l: string) => `(${l}.by = 'detection' AND substr(${l}.reason, 1, ${HELD_LINE.length}) = '${HELD_LINE}')`;
/** Whether the log already says a review was held back since their newest match (the deep re-check reads the same matches again). */
const heldSaid = async (sql: Sql, userId: string): Promise<boolean> =>
  !!(await sql.first(`SELECT 1 AS n FROM fairplay_log l WHERE l.user_id = ?1 AND ${HELD_SAID("l")} AND l.at >= (SELECT MAX(played_at) FROM fairplay_matches WHERE user_id = ?1)`, userId));

/**
 * What detection does with a level, as far as FAIRPLAY.enforcement allows: "watch" only records (a watch case, its
 * log saying what the level would have done), "review" also opens reviews, "pool" sends a ban-level player to the engine pool
 * (quietly: no email), on one deep-checked match past every one-match bar or on the two-match path (Eric, Nov 11: "It's better we
 * put people in this queue than under"; docs/decisions/2026-11-11-near-best.md), and a review-level one linked to a pooled account
 * (Fable 1.4, linkPooled), "ban" bans them, except on sustained strength (`path` "strength": the judges' numbers alone, no deep re-check),
 * which opens a review instead (the review of #629, m1). Returns what it did.
 */
async function actOn(sql: Sql, userId: string, verdict: LevelVerdict, now: number, mail?: CaseMailer): Promise<Acted> {
  // (Pooled: the pool's own read first, HunChess AntiCheat: the lock on a pool match at the ban level, the crowd's release.)
  const pooled = await caseOf(sql, userId);
  if (pooled?.status === "pool") {
    const done = await crowdPoolAct(sql, userId, pooled, now);
    if (done === "release") return "watch";
    if (done === "lock") return "pool";
  }
  if (verdict.level === "none") return "none";
  const mode = FAIRPLAY.enforcement as Enforcement;
  // (A review held back, squadsHold: said once a match, and only where there's a review to hold. An open one waits for a person as it is.)
  const held = verdict.held && pooled && (pooled.status === "review" || pooled.status === "pool" || (pooled.status === "watch" && (await heldSaid(sql, userId))));
  const why = verdict.reasons.filter((r) => !(held && r.startsWith(HELD_LINE))).join("; ");
  if (verdict.level === "watch" || mode === "watch") {
    if (held && !why) return "watch";
    // (The room record says the same after every match while it stands: one line a day on an open case.)
    if (verdict.path === "room" && pooled && OPEN.includes(pooled.status) && (await sql.first(`SELECT 1 AS n FROM fairplay_log rl WHERE rl.user_id = ? AND rl.at > ? AND ${ROOM_SAID("rl")}`, userId, now - DAY))) return "watch";
    await raiseCase(sql, userId, "watch", "detection", verdict.level === "watch" ? why : `level ${verdict.level}, not acted on (watch only): ${why}`, now);
    return "watch";
  }
  // (An account linked to a pooled one, at watch (Fable 1.4, linkPooled): the review level pools it, as 1 v 1's does, quietly; the crowd's
  // one look may release it. The line names the pooled account, so a person releasing it finds who went in through it: the delta review's N3.)
  const to = verdict.level === "review" && mode === "pool" ? await linkedTo(sql, userId, now) : null;
  if (to) {
    await setCase(sql, userId, "pool", "detection", `level review (${LINKED} ${to}): ${why}`, now, null, "crowd");
    return "pool";
  }
  if (verdict.level === "ban" && mode === "pool") {
    // (Already pooled: the new evidence goes in its log, raiseCase's note. Banned by a person: nothing more.)
    const c = await caseOf(sql, userId);
    if (c?.status === "pool" || c?.status === "banned") await raiseCase(sql, userId, "review", "detection", `level ban: ${why}`, now);
    // (A case in review keeps a person's decision: pooled without a mode, never released on its own. The #1139 review's M1.)
    else await setCase(sql, userId, "pool", "detection", `level ban: ${why}`, now, null, c?.status === "review" ? null : "crowd");
    return "pool";
  }
  if (verdict.level === "ban" && mode === "ban" && verdict.path !== "strength") {
    const c = await caseOf(sql, userId);
    if (c?.status !== "banned") {
      await setCase(sql, userId, "banned", "detection", why, now);
      const u = await getUser(sql, userId);
      if (u && mail) await mail(u, "banned", null).catch(() => undefined);
    }
    return "ban";
  }
  const instead = verdict.path === "strength" ? "level ban (sustained strength), reviewed instead" : "level ban, reviewed instead (enforcement: review)";
  await raiseCase(sql, userId, "review", "detection", verdict.level === "ban" ? `${instead}: ${why}` : why, now);
  return "review";
}

/**
 * A pooled player's crowd matches (50 v 50, raids, Squads) read again, HunChess AntiCheat (the #1139 review's M1 and design gap): any
 * pooled player's matches since they were pooled at the ban level (playerLevel over those alone, not the evidence that pooled them) lock
 * them, as 1 v 1's lock does (any mode's pooling); and a player the crowd pooled (the row's `mode`) is released on their first pooling if
 * "Looks human now" says so of their first `release.lookAt` pool matches (core looksHuman, FAIRPLAY.release), as 1 v 1's release
 * (`setCase` "watch" by "anticheat": the closer watch follows). One look: the set is fixed, so it's read once, when every one of those
 * matches is deep-checked (every pool match is queued: recordFairPlay), as the sim measured; a look after every match freed 465 and 554 per
 * 1,000 part-time engine users within 60 matches against one look's 87 and 91 (the #1139 delta review's D2; reports/fairplay-release.md).
 * Before it, the lock over them as the sim ran it after each match (playerLevel over the first m at the m-th's time, for each m): a match
 * at the ban level among the first ones, deep-checked after newer ones (as the queue went before Dec 22), still locks, though the lock
 * after each match reads only the newest 20 by then (the delta 2 review's m1). Matches played after the look's last still count once it
 * has freed them and they're read (weighed). Not out then: a person decides (the pool tab's "Release?" still reads their newest matches).
 */
async function crowdPoolAct(sql: Sql, userId: string, c: Case, now: number): Promise<"none" | "lock" | "release"> {
  const pool = await adoptPool(sql, userId, c.updated_at, now);
  if (!pool || pool.lockedAt !== null) return "none";
  const rows = await sql.all<HistoryRow>(
    "SELECT id, perf, score, counted, played_at, summary, deep_done, mode FROM fairplay_matches WHERE user_id = ? AND played_at > ? ORDER BY played_at DESC, id DESC LIMIT 200",
    userId,
    pool.since,
  );
  // (Without the room's numbers: they never lock or release anyone, and adding them up takes most of the time.)
  const input = (r: HistoryRow): ReleaseInput => ({ ...releaseInput(r, r.deep_done === 1), room: undefined });
  const inPool = rows.map(input);
  const lock = async (level: LevelVerdict): Promise<"none" | "lock"> => {
    if (!(await lockPool(sql, userId, now))) return "none";
    const why = `locked in the pool (a pool match at the ban level): ${level.reasons.join("; ")}`;
    await sql.run("UPDATE fairplay_cases SET reason = ?, updated_at = ? WHERE user_id = ? AND status = 'pool'", why, now, userId);
    await logCase(sql, userId, "locked", "anticheat", `${why} (a person reviews them for a ban)`, now);
    return "lock";
  };
  const level = playerLevel(inPool.slice(0, 20), now, FAIRPLAY.levels);
  if (level.level === "ban") return lock(level);
  if (pool.mode !== "crowd" || pool.again) return "none";
  const look = FAIRPLAY.release.lookAt;
  const first = await sql.all<HistoryRow>(
    "SELECT id, perf, score, counted, played_at, summary, deep_done, mode FROM fairplay_matches WHERE user_id = ? AND played_at > ? ORDER BY played_at, id LIMIT ?",
    userId,
    pool.since,
    look,
  );
  // (Every one deep-checked first, then the lock over them as after each of them, the sim's: the delta 2 review's m1.)
  if (first.length < look || first.some((r) => r.deep_done !== 1)) return "none";
  const firstIn = first.map(input);
  for (let m = 1; m <= look; m++) {
    const then = playerLevel(firstIn.slice(0, m), firstIn[m - 1]!.at + 1, FAIRPLAY.levels);
    if (then.level === "ban") return lock(then);
  }
  const poolings = (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_log WHERE user_id = ? AND action IN ('pool', 'guest pool')", userId))?.n ?? 1;
  if (!looksHuman(firstIn, poolings)) return "none";
  // (Where the look ended, written first: their matches since then still count after the release, once read. weighed.)
  await sql.run("INSERT INTO anticheat_events (at, kind, user_id, detail) VALUES (?, 'look', ?, ?)", now, userId, JSON.stringify({ last: first[look - 1]!.played_at }));
  return (await setCase(sql, userId, "watch", "anticheat", `released: looks human now (their first ${look} pooled matches)`, now, null, null, c)) === "set" ? "release" : "none";
}

/** SQL over a log row `l`: a line cheating reports wrote on a case before Dec 31 (they open none now). */
const REPORTS_OLD = (l: string) => `(${l}.by = 'reports' AND (${l}.reason = 'reported: Cheating' OR ${l}.reason LIKE '% players reported cheating within % days'))`;
/** SQL over a case row (`c`): the reason it was last opened with is one of the rules that ended on Dec 31 (letGoOld), in their words. */
const OLD_REASON = `((c.status = 'review' AND (c.reason LIKE 'a match scored %' OR c.reason LIKE 'two matches scored %' OR c.reason LIKE '% players reported cheating within % days'))
      OR (c.status = 'watch' AND c.reason = 'reported: Cheating'))`;

/**
 * Cases open from before Dec 31 that rest only on the rules that ended then: read again by today's rule and let go (docs/decisions/2026-12-31-fair-reviews.md). One in review goes back to watch when
 * their level is watch or another source watches them, else its case closes; a watch from a cheating report alone closes. Leaving a review
 * releases their held results (setCase). It stays when anything else spoke for it since its last decision: a person or the reviewer,
 * evasion, a ban-level line, 1 v 1's own review level, or today's average, which is then written as its reason. By "detection", so it's no
 * decision: their matches still count. The oldest `limit` a run of the 15-minute schedule (index.ts), never at a match's end. Each write
 * holds only while the case is as read: a person's decision meanwhile wins, and two runs at once write one line.
 */
export async function letGoOld(sql: Sql, now: number, limit = 10): Promise<void> {
  const since = "l.user_id = c.user_id AND l.at >= COALESCE(c.decided_at, 0)";
  // (What else the case has: a watch-level line that isn't a cheating report's, a chat report say, or 1 v 1's watch.)
  const watched = `(EXISTS (SELECT 1 FROM fairplay_log l WHERE ${since} AND l.action IN ('watch', 'note') AND NOT ${REPORTS_OLD("l")} AND NOT ${PLACE_REASON("l.reason")} AND NOT ${ROOM_SAID("l")})
      OR EXISTS (SELECT 1 FROM fairplay_duel d WHERE d.user_id = c.user_id AND d.level = 'watch' AND d.at > COALESCE(c.decided_at, 0)))`;
  const rows = await sql.all<Case & { watched: number }>(
    `SELECT c.user_id, c.status, c.reason, c.opened_at, c.updated_at, c.decided_at, c.decided_by, ${watched} AS watched
     FROM fairplay_cases c INDEXED BY fairplay_cases_status
     WHERE c.status IN ('review', 'watch') AND ${OLD_REASON} AND (c.status = 'review' OR NOT ${watched})
       AND EXISTS (SELECT 1 FROM fairplay_log l WHERE ${since} AND l.action = c.status AND l.reason = c.reason AND l.by IN ('detection', 'reports'))
       AND NOT EXISTS (SELECT 1 FROM fairplay_log l WHERE ${since} AND l.at > COALESCE(c.decided_at, 0) AND NOT (l.by IN ('reports', 'judges', 'santa', 'snowman')
         OR (l.by = 'detection' AND (l.action IN ('watch', 'closed') OR l.reason LIKE 'a match scored %' OR l.reason LIKE 'two matches scored %' OR l.reason LIKE '1 v 1:%' OR ${ROOM_SAID("l")}))))
       AND NOT EXISTS (SELECT 1 FROM fairplay_duel d WHERE d.user_id = c.user_id AND d.level = 'review' AND d.at > COALESCE(c.decided_at, 0))
     ORDER BY c.updated_at LIMIT ?`,
    limit,
  );
  for (const c of rows) {
    const verdict = await levelNow(sql, c.user_id, c, now);
    // (Today's rule says review too, or more: its reason goes in the log, and the case is a person's as any.)
    if (verdict.level === "review" || verdict.level === "ban") {
      const why = verdict.reasons.join("; ");
      if (c.status !== "review") await setCase(sql, c.user_id, "review", "detection", why, now, null, null, c);
      else if (await sql.first("UPDATE fairplay_cases SET updated_at = MAX(updated_at + 1, ?) WHERE user_id = ? AND status = 'review' AND updated_at = ? RETURNING user_id", now, c.user_id, c.updated_at))
        await logCase(sql, c.user_id, "note", "detection", why, now);
      continue;
    }
    const to = verdict.level === "watch" || c.watched ? "watch" : "closed";
    if (to === c.status) continue;
    await setCase(sql, c.user_id, to, "detection", to === "watch" && !c.watched && verdict.path === "room" ? `${verdict.reasons.join("; ")} (${LET_GO})` : LET_GO, now, null, null, c);
  }
}
/** The log's line for a case letGoOld let go. */
export const LET_GO = "the rule that opened this case has ended, and their games don't put them there by today's";

let purgedAt = 0;
/**
 * Deletes old evidence (at most every 10 minutes per instance): picks past their keep date, unless the player's case
 * is open (a pooled player's evidence stays while they're pooled). A watch case that has seen nothing new for FAIRPLAY.evidenceDays
 * closes first. An account deleted while in review or pooled: its hashed identities and device markers go FAIRPLAY.deletedKeepDays after
 * the deletion (account-data.ts kept them to catch a new account made to get around the decision); its case and log stay, under an id
 * no account has. A ban's stay while it stands.
 */
export async function purgeEvidence(sql: Sql, now: number, force = false): Promise<void> {
  if (!force && now - purgedAt < 10 * 60_000) return;
  purgedAt = now;
  const stale = await sql.all<Case>("SELECT * FROM fairplay_cases WHERE status = 'watch' AND updated_at < ? LIMIT 100", now - FAIRPLAY.evidenceDays * DAY);
  for (const c of stale) await setCase(sql, c.user_id, "closed", "auto", `nothing new in ${FAIRPLAY.evidenceDays} days`, now, null, null, c);
  // (Pooled and in-review cases only, through the cases' status index, each by its key and its log's: named, as with the table's
  // statistics SQLite would read every case, closed ones too.)
  const gone = `SELECT c.user_id FROM fairplay_cases c INDEXED BY fairplay_cases_status WHERE c.status IN ('review', 'pool') AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = c.user_id)
    AND EXISTS (SELECT 1 FROM fairplay_log d WHERE d.user_id = c.user_id AND d.action = 'account deleted' AND d.at <= ?)`;
  const ended = now - FAIRPLAY.deletedKeepDays * DAY;
  await sql.batch([stmt(`DELETE FROM fairplay_identities WHERE user_id IN (${gone})`, ended), stmt(`DELETE FROM fairplay_devices WHERE user_id IN (${gone})`, ended)]);
  // (Open: watch, review or the pool, or a ban with an appeal still waiting.)
  await sql.run(
    `UPDATE fairplay_matches SET moves = NULL, keep_until = NULL, deep_queued = 0
     WHERE keep_until < ? AND user_id NOT IN (SELECT user_id FROM fairplay_cases WHERE status IN ('watch', 'review', 'pool'))
       AND user_id NOT IN (SELECT user_id FROM fairplay_appeals WHERE status = 'open')`,
    now,
  );
}
