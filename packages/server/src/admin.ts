/**
 * Fair play's review: the page for Eric (`/admin/fairplay`, server-rendered, admin emails only) and the API the
 * automated reviewer uses (`/api/admin/fairplay/*`, a bearer token). See docs/fairplay-reviewer.md.
 *
 * Who may look:
 *   - an admin: signed in with an email in ADMIN_EMAILS (a Worker variable or secret, comma-separated; never in the
 *     repo). Anyone else gets "Not found";
 *   - the automated reviewer: `Authorization: Bearer <FAIRPLAY_REVIEW_TOKEN>` (a Worker secret), API only.
 * Every decision goes in the case's log with who made it ("admin:<email>" or "reviewer") and why. The reviewer never
 * bans, decides appeals, nor changes a ban (fairplay.ts, decide).
 */
import { STILL_POOLED } from "./fairplay-pool.ts";
import { ADMIN, ALERTS, CHAT_MOD, FAIRPLAY, RANKED_1V1, controlLabel, duelControl, isTowerItem, towerItem } from "@chessroyale/core";
import { HELD_LINE, ROOM_LINE, WOULD_HOLD, atBanBar, atReview, averageLine, crowdRate, looksHuman, nearBest, skipReason, duelLevel, inWords, playerLevel, reviewAverage, type DuelReason, type DuelVerdict, type FairMove, type FairSummary, type ReleaseInput } from "@chessroyale/anticheat";
import { toSan, type ChatBlock } from "@chessroyale/chess";
import { DELETED_NAME, d1Sql, ensureSchema, randomToken, sha256, userFromToken, type Sql, type User } from "./accounts.ts";
import { bossBattles, bossFlagCounts, bossFlagList, bossFlagOf, clearBossFlag, weighPlayer, type BossBattleRow, type BossFlag } from "./fairplay-bosses.ts";
import { clausHoldOf, holdOf, releaseClausHold, releaseHold, voidClausHold, voidHold, type ClausHold } from "./santa-match.ts";
import { GOLDEN_PRESENT } from "./snowman-quest.ts";
import { SESSION_COOKIE, readCookie, type AccountEnv } from "./api.ts";
import { HELD_SAID, ROOM_ONLY, LINK_LIVE, OLDER_REVIEW, PLACE_LINE, caseOf, decide, decideAppeal, purgeEvidence, type Appeal, type Case, type CaseMailer, type CaseStatus } from "./fairplay.ts";
import { deepCheckRun, type DeepSearch } from "./fairplay-deep.ts";
import { fileNow, fileOf, type StoredFile } from "./fairplay-file.ts";
import { checkDuelGames, duelAround, duelDigestLine, duelEvidence, duelFlagList, duelRelevel, type DuelEvidence, type DuelRead } from "./fairplay-duel.ts";
import { lookedAt, oneSidedPairs, type LookedList, type ManySided, type OneSided, type OneSidedPair } from "./fairplay-pairs.ts";
import { chatModDetail, decideChat, type ChatLogRow } from "./chat-mod.ts";
import { parseHeld, type HeldLine, type Where } from "./chat-report.ts";
import { liveHub } from "./live-hub.ts";
import { dataActions } from "./payments-admin.ts";
import { payPointsBackNow, pointsBackOf } from "./rank-protection.ts";
import { isSignedIn } from "./signed-in.ts";

export interface AdminEnv extends AccountEnv {
  /**
   * Admins' sign-in emails, comma-separated: a Worker variable or secret, or a Secrets Store binding (withSecrets in
   * api.ts reads it as a string first).
   */
  ADMIN_EMAILS?: string;
  /** The automated reviewer's bearer token: a Worker secret or a Secrets Store binding, like ADMIN_EMAILS. */
  FAIRPLAY_REVIEW_TOKEN?: string;
  /**
   * "1" (local, e2e and staging; never production): anyone may use the test switches (testSwitchesOn), as an admin
   * may.
   */
  TEST_SWITCHES?: string;
  /**
   * "1" (the e2e's server and local `wrangler dev`; never production): coin packs are on sale whatever PAYMENTS.live says, so the stand-in
   * checkout (TEST_SWITCHES) can sell (purchases.ts salesOpen, Dec 3).
   */
  SALES_TEST?: string;
}

/** A setting as a string (anything else, such as a Secrets Store binding nobody read, counts as unset). */
const text = (v: unknown) => (typeof v === "string" ? v : "");

const DAY = 86_400_000;

/** Whether a signed-in account is an admin (its email is in ADMIN_EMAILS). */
export function isAdmin(env: AdminEnv, user: Pick<User, "email"> | null): boolean {
  if (!user?.email) return false;
  const list = text(env.ADMIN_EMAILS).split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.includes(user.email.toLowerCase());
}

/** Whether this device sees the game as a player ("See the game as a player", Settings, Testing): its own word, and nothing without an admin's account. */
export function seenAsPlayer(request: Request): boolean {
  const v = readCookie(request, ADMIN.viewCookie);
  return v === "0" || (v !== "1" && !ADMIN.toolsShown);
}

/**
 * Whether a play, a roll or a list this request asks for is an admin's, with what a player doesn't get: an admin's account, unless its device
 * sees the game as a player (docs/decisions/2026-12-30-admin-as-player.md). Every extra asks here. `isAdmin` alone is for who may do
 * something (the admin pages and APIs, a moderator's Remove, staff's names): test/plays-as-admin.test.ts lists each place that asks it.
 */
export const playsAsAdmin = (env: AdminEnv, user: Pick<User, "email"> | null, request: Request): boolean => isAdmin(env, user) && !seenAsPlayer(request);

/**
 * The admin behind a request to the admin pages or an admin API (Dec 3, the accounts audit): an admin (ADMIN_EMAILS) whose session was made
 * by a sign-in in the last ADMIN.sessionHours. `stale`: an admin's older session (the page asks them to sign in again: STALE_ADMIN); null:
 * anyone else (the routes answer as they do to a player).
 */
export const adminSession = (sql: Sql, env: AdminEnv, request: Request, now: number) => adminByToken(sql, env, readCookie(request, SESSION_COOKIE), now);
/** The same, of a session's token (the Control Room's sessions have a cookie of their own: control-passkeys.ts). */
export async function adminByToken(sql: Sql, env: AdminEnv, token: string | null, now: number): Promise<{ user: User } | { stale: true } | null> {
  const user = await userFromToken(sql, token, now);
  if (!token || !user || !isAdmin(env, user)) return null;
  const s = await sql.first<{ created_at: number }>("SELECT created_at FROM sessions WHERE token_hash = ?", await sha256(token));
  return s && now - s.created_at <= ADMIN.sessionHours * 3_600_000 ? { user } : { stale: true };
}
export const STALE_ADMIN = `The admin pages need a sign-in from the last ${ADMIN.sessionHours} hours. Sign out, sign in again, then come back.`;
/** The answer to an admin whose session is too old for the admin pages: a page for a page, JSON for anything else. */
export const staleAdmin = (request: Request): Response =>
  request.method === "GET" && !new URL(request.url).pathname.startsWith("/api/")
    ? adminPage("Sign in again", `<h1>Sign in again</h1><p>${esc(STALE_ADMIN)}</p><p><a href="/settings">Settings</a></p>`)
    : new Response(JSON.stringify({ message: STALE_ADMIN }), { status: 401, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/**
 * Whether this person may use the test switches: playtest shortcuts that would make easy wins (a lobby's `?rounds=`,
 * `?weakbots=1`, …: lobby-options.ts; a queue's own `?pool=`; a crate's forced Fischer or Shiny). An admin may (not from a
 * device that sees the game as a player), and anyone where TEST_SWITCHES is "1"; for everyone else they're ignored, silently (docs/areas/ops.md, "Test switches").
 */
export function testSwitchesOn(env: AdminEnv, user: Pick<User, "email"> | null, request: Request): boolean {
  return env.TEST_SWITCHES === "1" || playsAsAdmin(env, user, request);
}

/** Constant-time comparison of the reviewer's token. */
function tokenOk(env: AdminEnv, request: Request): boolean {
  const want = text(env.FAIRPLAY_REVIEW_TOKEN);
  const got = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (want.length < 16 || got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

// ---------------- The evidence ----------------

export interface CaseRow {
  userId: string;
  name: string;
  status: Case["status"];
  reason: string | null;
  updatedAt: number;
  /** Cheating reports from different accounts in the last 7 days, and reports of any kind. */
  cheatingReports: number;
  reports: number;
  /** The highest match score and latest match strength in the last 30 days, and how many matches. */
  maxScore: number | null;
  latestPerf: number | null;
  matches: number;
  openAppeal: boolean;
  /** Higher first: review before watch, then reports and scores. */
  priority: number;
  /**
   * Pooled this many days with no lock, `personAfterDays` or more (Fable 2: "pooled N days, no lock", for a person to decide; null: not
   * such a case). The "open" list never has one: they're the page's own block above it (longPooled; the #1169 review's M2).
   */
  pooledDays: number | null;
  /** Listed for this many read pool games, before the days. */
  pooledGames?: number;
  /** A pooled player's possible new account, its link alive (fairplay.ts LINK_LIVE): a person's, never the reviewer's (the review's M1). */
  linked: boolean;
}

/**
 * When a pooled player went in (SQL over a case row `c`): their pool row's `since` (fairplay-pool.ts), else
 * the log's latest pooling ("pool", or "guest pool" from a guest merged before Dec 14), else the case's last change (the #1169 review's S4: a note moves it).
 */
const POOLED_SINCE = (c: string) =>
  `COALESCE((SELECT ps.since FROM anticheat_pool ps WHERE ps.user_id = ${c}.user_id), (SELECT MAX(l.at) FROM fairplay_log l WHERE l.user_id = ${c}.user_id AND l.action IN ('pool', 'guest pool')), ${c}.updated_at)`;

/**
 * Nobody sits pooled forever (Fable 2, FAIRPLAY.anticheat.personAfterDays), SQL over a case row `c`: pooled with no lock since `cutoff` or
 * before, or `release.personAfterGames` read 1 v 1 pool games into it (fairplay-pool.ts notePooled), the account still there. A person decides (never an automatic release): the review page's own block, counted in the digest. An
 * account deleted while pooled isn't one: its case is kept only so a new account with its identity goes back in (account-data.ts), with no
 * one to decide for (the #1169 review's S5).
 */
const LONG_POOLED = (c: string, cutoff: number) =>
  `(${c}.status = 'pool' AND EXISTS (SELECT 1 FROM users lu WHERE lu.id = ${c}.user_id) AND NOT EXISTS (SELECT 1 FROM anticheat_pool ap WHERE ap.user_id = ${c}.user_id AND ap.locked_at IS NOT NULL) AND (${POOLED_SINCE(c)} <= ${Math.floor(cutoff)} OR EXISTS (SELECT 1 FROM fairplay_log sp WHERE sp.user_id = ${c}.user_id AND sp.at >= ${POOLED_SINCE(c)} AND sp.reason LIKE '${STILL_POOLED}%')))`;
const longCutoff = (now: number) => now - FAIRPLAY.anticheat.personAfterDays * DAY;

const LONG = `Pooled ${FAIRPLAY.anticheat.personAfterDays} days or ${FAIRPLAY.anticheat.release.personAfterGames} games`;

/** Why one of LONG_POOLED's is listed: their games when they aren't in for the days yet. */
const byGames = (since: number, now: number) => (since > Math.floor(longCutoff(now)) ? { games: FAIRPLAY.anticheat.release.personAfterGames } : {});
const longFor = (p: { days: number; games?: number }) => (p.games ? `${p.games} games` : `${p.days} days`);

/** One of longPooled's players. */
export interface LongPooled {
  userId: string;
  name: string;
  reason: string | null;
  days: number;
  /** Listed for this many read pool games, before the days. */
  games?: number;
}

/** The pooled players a person decides (LONG_POOLED): first those here for their games before the days, then the longest in, with how many days. */
export async function longPooled(sql: Sql, now: number): Promise<LongPooled[]> {
  const rows = await sql.all<{ user_id: string; name: string; reason: string | null; since: number }>(
    `SELECT c.user_id, u.name, c.reason, ${POOLED_SINCE("c")} AS since FROM fairplay_cases c JOIN users u ON u.id = c.user_id
     WHERE ${LONG_POOLED("c", longCutoff(now))} ORDER BY since > ${Math.floor(longCutoff(now))} DESC, since, c.user_id`,
  );
  return rows.map((r) => ({ userId: r.user_id, name: r.name, reason: r.reason, days: Math.floor((now - r.since) / DAY), ...byGames(r.since, now) }));
}

/** The case lists (the page's tabs, the API's `status`). */
const LISTS = ["open", "review", "watch", "pool", "banned", "all"] as const;

/**
 * A case list, highest priority first: "open" is review, watch and bans with an open appeal (players pooled with no lock after
 * `personAfterDays` are the page's own block above it, longPooled, so they never push these off the list: the #1169 review's M2).
 * `reviewer`: the automated reviewer's "open" list, without the cases it never decides that it would otherwise reach first: a pooled
 * player's possible new account while its link lives (fairplay.ts LINK_LIVE, the review's M1), and an older account of a deleted pooled one
 * in review for its identity (fairplay.ts OLDER_REVIEW, the #1177 review's S1). In SQL, before the limit.
 */
export async function openCases(sql: Sql, now: number, status: (typeof LISTS)[number] = "open", limit = 100, opts: { reviewer?: boolean } = {}): Promise<CaseRow[]> {
  const long = LONG_POOLED("c", longCutoff(now));
  const where =
    status === "open"
      ? `(c.status IN ('review', 'watch') OR c.user_id IN (SELECT user_id FROM fairplay_appeals WHERE status = 'open'))${opts.reviewer ? ` AND NOT ${LINK_LIVE("c", now)} AND NOT ${OLDER_REVIEW("c")} AND NOT ${ROOM_ONLY("c", now)}` : ""}`
      : status === "all"
        ? "1 = 1"
        : "c.status = ?";
  const window = now - FAIRPLAY.levels.windowDays * DAY;
  const rows = await sql.all<Case & { name: string; since: number; long: number; linked: number; cheating: number; reports: number; maxScore: number | null; matches: number; latestPerf: number | null; appeal: number }>(
    // (A ban outlives a deleted account: it's listed as a deleted player. The priority's order by appeal, then review, then watch, before
    // the limit: 500 watches updated since never push a review or an appeal off the list, the #1169 delta review's S2.)
    // (Each case's reports, fair-play matches and open appeal in this one query, each by its own index (the outside audit of Dec 4, finding
    // 5): four queries a case passed D1's 1,000 a request at about 250 cases.)
    `SELECT c.user_id, c.status, c.reason, c.opened_at, c.updated_at, c.decided_at, c.decided_by, COALESCE(u.name, ?) AS name, ${POOLED_SINCE("c")} AS since, ${long} AS long,
       ${LINK_LIVE("c", now)} AS linked,
       (SELECT COUNT(DISTINCT CASE WHEN r.reason = 'Cheating' AND r.at > ? THEN r.reporter END) FROM reports r WHERE r.target = c.user_id) AS cheating,
       (SELECT COUNT(*) FROM reports r WHERE r.target = c.user_id) AS reports,
       (SELECT MAX(m.score) FROM fairplay_matches m WHERE m.user_id = c.user_id AND m.played_at > ?) AS maxScore,
       (SELECT COUNT(*) FROM fairplay_matches m WHERE m.user_id = c.user_id AND m.played_at > ?) AS matches,
       (SELECT m.perf FROM fairplay_matches m WHERE m.user_id = c.user_id ORDER BY m.played_at DESC LIMIT 1) AS latestPerf,
       EXISTS (SELECT 1 FROM fairplay_appeals a WHERE a.user_id = c.user_id AND a.status = 'open') AS appeal
     FROM fairplay_cases c LEFT JOIN users u ON u.id = c.user_id WHERE ${where}
     ORDER BY long DESC, c.user_id IN (SELECT user_id FROM fairplay_appeals WHERE status = 'open') DESC,
       CASE c.status WHEN 'review' THEN 2 WHEN 'watch' THEN 1 ELSE 0 END DESC, c.updated_at DESC LIMIT 500`,
    DELETED_NAME,
    now - 7 * DAY,
    window,
    window,
    ...(status === "open" || status === "all" ? [] : [status]),
  );
  const out: CaseRow[] = [];
  for (const c of rows) {
    const appeal = c.appeal === 1;
    const cheating = c.cheating ?? 0;
    const maxScore = c.maxScore ?? null;
    out.push({
      userId: c.user_id,
      name: c.name,
      status: c.status,
      reason: c.reason,
      updatedAt: c.updated_at,
      cheatingReports: cheating,
      reports: c.reports ?? 0,
      maxScore,
      latestPerf: c.latestPerf ?? null,
      matches: c.matches ?? 0,
      openAppeal: appeal,
      priority: (appeal ? 300 : 0) + (c.status === "review" ? 200 : c.status === "watch" ? 100 : 0) + 5 * cheating + (maxScore ?? 0),
      pooledDays: c.long ? Math.floor((now - c.since) / DAY) : null,
      ...(c.long && c.since > Math.floor(longCutoff(now)) ? { pooledGames: FAIRPLAY.anticheat.release.personAfterGames } : {}),
      linked: !!c.linked,
    });
  }
  return out.sort((a, b) => (b.pooledDays ?? -1) - (a.pooledDays ?? -1) || b.priority - a.priority || b.updatedAt - a.updatedAt).slice(0, limit);
}

/** One pooled player on the engine pool's list (docs/decisions/2026-11-10-engine-pool.md). */
export interface PoolRow {
  userId: string;
  name: string;
  /** When they went in (the log's latest "pool" line), why (the case's reason) and by what ("detection", "evasion"). */
  since: number;
  why: string | null;
  by: string | null;
  /** Their rating (crowd modes) and 1 v 1 hidden rating, and games played online (crowd modes and 1 v 1), all time. */
  rating: number | null;
  rating1v1: number | null;
  games: number;
  /**
   * The evidence: fair-play matches kept, those at the one-match ban bar, the deep re-check's best on how many checked, best strength;
   * and the best strength of the matches that pooled them (played by `since`).
   */
  evidence: { matches: number; atBar: number; deepMatch: number; deepChecked: number; bestPerf: number | null; pooledPerf: number | null };
  /**
   * How they do in the pool, since they went in (everyone they meet there is pooled, or a bot): crowd-mode games and wins (their team
   * or first place: mostly against bots and bosses, so never a hint), 1 v 1 wins, losses and draws, those against players still pooled
   * (`vsPool`) and their score there (`vsPoolScore`: 1 a win, ½ a draw), and their fair-play matches: how many, how many at the one-match
   * ban bar, their average strength and deep matches.
   */
  inPool: {
    games: number;
    wins: number;
    duelWins: number;
    duelLosses: number;
    duelDraws: number;
    vsPool: number;
    vsPoolScore: number;
    matches: number;
    atBar: number;
    avgPerf: number | null;
    deepMatch: number;
    deepChecked: number;
  };
  /**
   * The way out (FAIRPLAY.release; never automatic): "suggest" when their newest pooled matches look clearly human (core looksHuman: the
   * review page and the morning digest ask "Looks human now: Release?"), "twice" when they've been pooled twice or more (a person decides
   * from the whole history: never suggested), else null. `poolings`: how many times they went in.
   */
  release: "suggest" | "twice" | null;
  poolings: number;
  /**
   * HunChess AntiCheat (fairplay-pool.ts): when the lock came (pooled until a person removes them; a person reviews them for a ban), and
   * whether this is a second pooling within FAIRPLAY.anticheat.againDays of a release (a person decides; no automatic release).
   */
  locked: number | null;
  again: boolean;
  /**
   * The detection that pooled them (fairplay-pool.ts): "1v1" and "crowd" release on their own by that mode's rule; null is a person's to
   * release (a pooling from a review, evasion, a row adopted from before Dec 2, or no row). The #1139 delta review's D6.
   */
  mode: "1v1" | "crowd" | null;
  /**
   * Pooled by the crowd: whether its one look is done (their first FAIRPLAY.release.lookAt pool matches all deep-checked, fairplay.ts
   * crowdPoolAct). Still pooled past it, they're a person's to release (the #1139 delta 2 review's n1).
   */
  looked: boolean;
}

/**
 * Pooled players (deleted accounts' kept cases too, as a deleted player): the latest in first (`limit`), or, with `after`, a page in id
 * order after that id (the download). One query a column over all of them, never one a player (the #618 review, M4: D1 takes at most
 * 1,000 queries a request, and the pool only grows).
 */
export async function poolPlayers(sql: Sql, opts: { limit?: number; after?: string } = {}): Promise<PoolRow[]> {
  const paged = opts.after !== undefined;
  // Who (as every query below reads them), and since when: the log's latest "pool" line.
  const who = `WITH p AS (SELECT c.user_id, c.updated_at, ${POOLED_SINCE("c")} AS since
    FROM fairplay_cases c WHERE c.status = 'pool'${paged ? " AND c.user_id > ?" : ""} ORDER BY ${paged ? "c.user_id" : "c.updated_at DESC, c.user_id"} LIMIT ?)`;
  const whoArgs = [...(paged ? [opts.after] : []), opts.limit ?? 200];
  const cases = await sql.all<{ user_id: string; updated_at: number; since: number; reason: string | null; by: string | null; name: string; rating: number | null; r1: number | null; r1games: number | null; locked: number | null; again: number | null; mode: string | null }>(
    `${who} SELECT p.user_id, p.updated_at, p.since, c.reason, COALESCE(u.name, ?) AS name, u.rating, r.rating AS r1, r.games AS r1games, ap.locked_at AS locked, ap.again, ap.mode,
       (SELECT l.by FROM fairplay_log l WHERE l.user_id = p.user_id AND l.action = 'pool' ORDER BY l.at DESC, l.id DESC LIMIT 1) AS by
     FROM p JOIN fairplay_cases c ON c.user_id = p.user_id LEFT JOIN users u ON u.id = p.user_id LEFT JOIN ranked_1v1 r ON r.user_id = p.user_id
       LEFT JOIN anticheat_pool ap ON ap.user_id = p.user_id`,
    ...whoArgs,
    DELETED_NAME,
  );
  if (!cases.length) return [];
  const online = await sql.all<{ user_id: string; n: number; games: number; won: number }>(
    `${who} SELECT r.user_id, COUNT(*) AS n, SUM(r.played_at > p.since) AS games, SUM(r.played_at > p.since AND (r.team_won = 1 OR r.placement = 1)) AS won
     FROM results r JOIN p ON p.user_id = r.user_id WHERE r.online = 1 GROUP BY r.user_id`,
    ...whoArgs,
  );
  // 1 v 1 since they went in, each game's score for them (1, ½, 0) and whether the other player is pooled now.
  const duels = await sql.all<{ user_id: string; w: number; l: number; d: number; vs: number; vsScore: number }>(
    `${who}, g AS (
       SELECT p.user_id AS me, x.black_id AS opp, CASE x.result WHEN '1-0' THEN 1 WHEN '1/2-1/2' THEN 0.5 ELSE 0 END AS s
       FROM p JOIN ranked_1v1_games x ON x.white_id = p.user_id WHERE x.ended_at > p.since AND x.result != 'aborted'
       UNION ALL
       SELECT p.user_id, x.white_id, CASE x.result WHEN '0-1' THEN 1 WHEN '1/2-1/2' THEN 0.5 ELSE 0 END
       FROM p JOIN ranked_1v1_games x ON x.black_id = p.user_id WHERE x.ended_at > p.since AND x.result != 'aborted'
     ), v AS (SELECT me, s, EXISTS (SELECT 1 FROM fairplay_cases o WHERE o.user_id = g.opp AND o.status = 'pool') AS vs FROM g)
     SELECT me AS user_id, SUM(s = 1) AS w, SUM(s = 0) AS l, SUM(s = 0.5) AS d, SUM(vs) AS vs, SUM(vs * s) AS vsScore FROM v GROUP BY me`,
    ...whoArgs,
  );
  // Each one's latest 200 fair-play matches, their numbers only (the summary's, read here: no moves, no whole summaries).
  const num = (k: string) => `CASE WHEN json_valid(m.summary) THEN json_extract(m.summary, '$.${k}') END AS ${k}`;
  // (With the deep re-check's very best and top 3 picks, and whether it's done: "Release?" reads them, core looksHuman.)
  const matches = await sql.all<{
    user_id: string;
    played_at: number;
    in_pool: number;
    deep_done: number | null;
    perf: number | null;
    counted: number | null;
    deepChecked: number | null;
    deepMatch: number | null;
    deepExact: number | null;
    deepTop3: number | null;
    evidence: number | null;
  }>(
    `${who}, k AS (
       SELECT m.user_id, m.played_at, m.played_at > p.since AS in_pool, m.deep_done, m.perf, ${["counted", "deepChecked", "deepMatch", "deepExact", "deepTop3", "evidence"].map(num).join(", ")},
         ROW_NUMBER() OVER (PARTITION BY m.user_id ORDER BY m.played_at DESC, m.id DESC) AS nth
       FROM fairplay_matches m JOIN p ON p.user_id = m.user_id
     ) SELECT user_id, played_at, in_pool, deep_done, perf, counted, deepChecked, deepMatch, deepExact, deepTop3, evidence FROM k WHERE nth <= 200`,
    ...whoArgs,
  );
  // How many times each went in (the log's "pool" lines, a guest's merged in too).
  const poolings = await sql.all<{ user_id: string; n: number }>(
    `${who} SELECT l.user_id, COUNT(*) AS n FROM fairplay_log l JOIN p ON p.user_id = l.user_id WHERE l.action IN ('pool', 'guest pool') GROUP BY l.user_id`,
    ...whoArgs,
  );
  // (The crowd's one look: whether each crowd pooling's first `release.lookAt` pool matches are all deep-checked, as crowdPoolAct reads them.)
  const looks = await sql.all<{ user_id: string; n: number; done: number }>(
    `${who}, f AS (
       SELECT m.user_id, m.deep_done, ROW_NUMBER() OVER (PARTITION BY m.user_id ORDER BY m.played_at, m.id) AS nth
       FROM fairplay_matches m JOIN p ON p.user_id = m.user_id JOIN anticheat_pool ap ON ap.user_id = m.user_id WHERE ap.mode = 'crowd' AND m.played_at > ap.since
     ) SELECT user_id, COUNT(*) AS n, SUM(deep_done = 1) AS done FROM f WHERE nth <= ? GROUP BY user_id`,
    ...whoArgs,
    FAIRPLAY.release.lookAt,
  );
  const by = <T extends { user_id: string }>(rows: T[]) => new Map(rows.map((r) => [r.user_id, r]));
  const poolingsOf = by(poolings);
  const looksOf = by(looks);
  const onlineOf = by(online);
  const duelsOf = by(duels);
  const rows = cases.map((c): PoolRow => {
    const o = onlineOf.get(c.user_id);
    const d = duelsOf.get(c.user_id);
    return {
      userId: c.user_id,
      name: c.name,
      since: c.since,
      why: c.reason,
      by: c.by,
      rating: c.rating,
      rating1v1: c.r1 === null ? null : Math.round(c.r1),
      games: (o?.n ?? 0) + (c.r1games ?? 0),
      evidence: { matches: 0, atBar: 0, deepMatch: 0, deepChecked: 0, bestPerf: null, pooledPerf: null },
      inPool: {
        games: o?.games ?? 0,
        wins: o?.won ?? 0,
        duelWins: d?.w ?? 0,
        duelLosses: d?.l ?? 0,
        duelDraws: d?.d ?? 0,
        vsPool: d?.vs ?? 0,
        vsPoolScore: d?.vsScore ?? 0,
        matches: 0,
        atBar: 0,
        avgPerf: null,
        deepMatch: 0,
        deepChecked: 0,
      },
      release: null,
      poolings: poolingsOf.get(c.user_id)?.n ?? 1,
      locked: c.locked,
      again: c.again === 1,
      mode: c.mode === "1v1" || c.mode === "crowd" ? c.mode : null,
      looked: (looksOf.get(c.user_id)?.done ?? 0) >= FAIRPLAY.release.lookAt,
    };
  });
  const rowOf = new Map(rows.map((r) => [r.userId, r]));
  const perfs = new Map<string, number[]>();
  const inPoolOf = new Map<string, ReleaseInput[]>();
  for (const m of matches) {
    const r = rowOf.get(m.user_id);
    if (!r) continue;
    const one = { score: 0, perf: m.perf, counted: m.counted ?? 0, deepChecked: m.deepChecked ?? 0, deepMatch: m.deepMatch ?? 0, evidence: m.evidence ?? 0 };
    const bar = atBanBar(one);
    const ev = r.evidence;
    ev.matches++;
    if (bar) ev.atBar++;
    ev.deepMatch += one.deepMatch;
    ev.deepChecked += one.deepChecked;
    if (m.perf !== null) ev.bestPerf = Math.max(ev.bestPerf ?? 0, m.perf);
    if (!m.in_pool) {
      if (m.perf !== null) ev.pooledPerf = Math.max(ev.pooledPerf ?? 0, m.perf);
      continue;
    }
    const i = r.inPool;
    const deep = { deepDone: m.deep_done === 1, ...(m.deepExact === null ? {} : { deepExact: m.deepExact }), ...(m.deepTop3 === null ? {} : { deepTop3: m.deepTop3 }) };
    inPoolOf.set(m.user_id, [...(inPoolOf.get(m.user_id) ?? []), { ...one, ...deep, at: m.played_at }]);
    i.matches++;
    if (bar) i.atBar++;
    i.deepMatch += one.deepMatch;
    i.deepChecked += one.deepChecked;
    if (m.perf !== null) perfs.set(m.user_id, [...(perfs.get(m.user_id) ?? []), m.perf]);
  }
  for (const [id, ps] of perfs) rowOf.get(id)!.inPool.avgPerf = Math.round(ps.reduce((a, b) => a + b, 0) / ps.length);
  for (const r of rows) r.release = r.poolings >= 2 || r.again ? "twice" : r.locked !== null ? null : looksHuman(inPoolOf.get(r.userId) ?? [], r.poolings) ? "suggest" : null;
  const updated = new Map(cases.map((c) => [c.user_id, c.updated_at]));
  return rows.sort((a, b) => (paged ? (a.userId < b.userId ? -1 : 1) : updated.get(b.userId)! - updated.get(a.userId)! || (a.userId < b.userId ? -1 : 1)));
}

/**
 * Every pooled player in pages of `size` (poolPlayers in id order, six queries a page): how many there are and who looks human now
 * ("Release?"), however big the pool. The digest and the pool tab read it, so the quiet ones past the tab's latest 200 are never left
 * out (the review of #1088, N1).
 */
export async function poolRelease(sql: Sql, size = 200): Promise<{ count: number; suggest: string[]; locked: string[] }> {
  const suggest: string[] = [];
  // (HunChess AntiCheat's lock: pooled until a person removes them, for a person to review for a ban.)
  const locked: string[] = [];
  let count = 0;
  let after = "";
  for (;;) {
    const page = await poolPlayers(sql, { limit: size, after });
    count += page.length;
    suggest.push(...page.filter((p) => p.release === "suggest").map((p) => p.userId));
    locked.push(...page.filter((p) => p.locked !== null).map((p) => p.userId));
    if (page.length < size) return { count, suggest, locked };
    after = page.at(-1)!.userId;
  }
}

/**
 * The morning digest's fair-play line (alerts.ts): the boss results guard's flags (new in the last 24 hours listed), the pooled players
 * who look human now ("Release?": a person's to decide on their page; the crowd's own pooling has its one automatic look, fairplay.ts
 * crowdPoolAct) and those pooled with no lock for `personAfterDays` or more (Fable 2: a person decides), each a link to their page on the
 * review page.
 * Only ids and our own words: nothing a player wrote.
 */
export async function fairPlayDigest(sql: Sql, now: number): Promise<string> {
  const origin = new URL(ALERTS.opsPage).origin;
  const page = (id: string) => `<${origin}/admin/fairplay/case/${id}>`;
  const some = (ids: string[], n = ids.length) => `${ids.slice(0, 5).map(page).join(" ")}${n > 5 ? ` and ${n - 5} more` : ""}`;
  const flags = await bossFlagCounts(sql, now - DAY);
  const fresh = (
    await sql.all<{ user_id: string }>("SELECT user_id FROM fairplay_boss_flags WHERE status = 'flagged' AND flagged_at >= ? ORDER BY flagged_at DESC LIMIT 5", now - DAY)
  ).map((r) => r.user_id);
  const pool = await poolRelease(sql);
  const human = pool.suggest;
  const long = (await longPooled(sql, now)).map((p) => p.userId);
  // (Reviews Squads' own reading held back, anticheat squadsHold: the players still on watch; and with the setting off, the open reviews it would have held.)
  const lately = async (status: CaseStatus, said: string) => (await sql.all<{ user_id: string }>(`SELECT DISTINCT l.user_id FROM fairplay_cases c JOIN fairplay_log l ON l.user_id = c.user_id WHERE c.status = '${status}' AND l.at >= ? AND ${said} ORDER BY l.user_id`, now - DAY)).map((r) => r.user_id);
  const [held, would] = [await lately("watch", HELD_SAID("l")), await lately("review", `l.by = 'detection' AND instr(l.reason, '${WOULD_HOLD}') > 0`)];
  return [
    `**Fair play:** boss results flagged: ${flags.flagged}${flags.fresh ? ` (${flags.fresh} new: ${some(fresh, flags.fresh)})` : ""} <${origin}/admin/fairplay?status=${BOSS_TAB}>.`,
    `Engine pool: ${pool.count}${pool.locked.length ? `; locked, for a person to review for a ban, ${pool.locked.length}: ${some(pool.locked)}` : ""}${long.length ? `; ${LONG.toLowerCase()}, no lock, for a person to decide, ${long.length}: ${some(long)}` : ""}${human.length ? `; ${RELEASE_LINES.suggest.replace("Looks", "looks")} ${human.length}: ${some(human)}` : ""} <${origin}/admin/fairplay?status=pool>.`,
    ...(held.length ? [`Squads reviews held back in the last day: ${held.length}: ${some(held)}.`] : []),
    ...(would.length ? [`Squads reviews the hold would have kept back in the last day (only logged): ${would.length}: ${some(would)}.`] : []),
    `${await duelDigestLine(sql, now)} <${origin}/admin/fairplay?status=1v1>`,
  ].join(" ");
}

/** Every pooled player's id, in id order: how many there are, and where each download file starts. */
export async function poolIds(sql: Sql): Promise<string[]> {
  return (await sql.all<{ user_id: string }>("SELECT user_id FROM fairplay_cases WHERE status = 'pool' ORDER BY user_id")).map((r) => r.user_id);
}

/**
 * How a pooled player is doing there, in a few words (the #618 review, M2). In-pool engine play first, whatever the results ("still
 * playing like an engine": a match at the one-match ban bar, or the deep re-check's best on most of their moves); then results against
 * people only ("getting crushed" in 1 v 1 by other pooled players); then a big drop in strength against what pooled them. Crowd and
 * raid results are never a hint: bots and bosses beat cheaters and honest players alike.
 */
export function poolHint(p: PoolRow): string {
  const i = p.inPool;
  const h = FAIRPLAY.pool.hint;
  const lv = FAIRPLAY.levels;
  if (i.atBar) return `still playing like an engine: ${i.atBar} in-pool match${i.atBar === 1 ? "" : "es"} at the ban bar`;
  if (i.deepChecked >= lv.banMatchChecked && i.deepMatch / i.deepChecked >= lv.banDeep) return "still playing like an engine";
  if (i.vsPool >= h.games && i.vsPoolScore / i.vsPool < h.below) return "getting crushed in 1 v 1 by other pooled players: likely a false positive";
  const drop = i.matches >= h.dropMatches && i.avgPerf !== null && p.evidence.pooledPerf !== null ? p.evidence.pooledPerf - i.avgPerf : 0;
  if (drop >= h.drop) return `strength down ${drop} since pooled: maybe a false positive`;
  return i.games + i.duelWins + i.duelLosses + i.duelDraws ? "" : "no games in the pool yet";
}

/**
 * The engine pool's download, one file a page (FAIRPLAY.pool.exportPage players, in id order after `after`; `next`: the next file's
 * `after`, or null): each pooled player's row and their whole file, moves and all. No email anywhere: the file as the reviewer's token
 * reads it (forReviewer: the admins' in the log and decisions, any typed in a reason or an appeal; the #618 review, M1).
 */
export async function poolExport(sql: Sql, now: number, after = ""): Promise<{ exportedAt: string; about: string; after: string; next: string | null; players: (PoolRow & { file: CaseDetail | null })[] }> {
  const size = FAIRPLAY.pool.exportPage;
  const rows = await poolPlayers(sql, { limit: size + 1, after });
  const players = [];
  for (const p of rows.slice(0, size)) {
    const d = await caseDetail(sql, p.userId, { email: false, lines: false, limit: 200 });
    players.push({ ...p, why: noEmails(p.why), by: byForReviewer(p.by), file: d && forReviewer(d) });
  }
  return {
    exportedAt: new Date(now).toISOString(),
    about: `Fair play's engine pool: who is in it, why, the evidence kept and how each does in the pool, ${size} players a file in id order (next: the next file's ?after=). Times are ms since 1970 (UTC).`,
    after,
    next: rows.length > size ? players.at(-1)!.userId : null,
    players,
  };
}

/** One judged pick as evidence: moves in SAN, whether it counted (and why not), the crowd, time and look-aways. */
export interface EvidenceMove {
  ply: number;
  /** Move number and side, as players read it ("23. Nf3", "23... Nf6"). */
  moveNo: string;
  fen: string;
  pick: string;
  best: string;
  loss: number;
  found: boolean;
  counted: boolean;
  skip: string | null;
  crowd: number;
  crowdFound: number;
  crowdRate: number | null;
  near: number;
  gap: number | null;
  thinkS: number;
  /** A premove (its time left out of timing: core's FairMove.premove). */
  premove: boolean;
  away: number;
  /**
   * The deep re-check: its best move (SAN), the pick's rank among the candidates (1: its best), the points it gives away by the
   * search's numbers, and whether it counts as the engine's best (rank 1 or within FAIRPLAY.deep.nearBestLoss: core's nearBest); or null.
   */
  deepBest: string | null;
  deepRank: number | null;
  deepLoss: number | null;
  deepNear: boolean | null;
}

function evidenceMove(m: FairMove): EvidenceMove {
  const san = (u: string) => {
    try {
      return toSan(m.fen, u);
    } catch {
      return u;
    }
  };
  const skip = skipReason(m);
  const n = Math.floor(m.ply / 2) + 1;
  return {
    ply: m.ply,
    moveNo: `${n}${m.ply % 2 ? "..." : "."}`,
    fen: m.fen,
    pick: san(m.move),
    best: san(m.best),
    loss: m.loss,
    found: m.loss <= FAIRPLAY.signals.foundLoss,
    counted: skip === null,
    skip,
    crowd: m.crowd,
    crowdFound: m.crowdFound,
    crowdRate: crowdRate(m) === null ? null : Math.round(crowdRate(m)! * 100) / 100,
    near: m.near,
    gap: m.gap,
    thinkS: Math.round(m.thinkMs / 100) / 10,
    premove: !!m.premove,
    away: m.away,
    deepBest: m.deep ? san(m.deep.best) : null,
    deepRank: m.deep?.rank ?? null,
    deepLoss: m.deep?.loss ?? null,
    deepNear: m.deep ? nearBest(m.deep) : null,
  };
}

export interface CaseDetail {
  /** (joinedAt null: the account was deleted and its fair-play file kept.) */
  player: { id: string; name: string; joinedAt: number | null; signedIn: boolean; email: string | null; onlineMatches: number };
  case: Case | null;
  /**
   * `line`: a report of a line in the town's chat carries what was said and when (town-chat-api.ts). `lines`: a chat report's typed
   * lines the server held (chat-report.ts; empty: none held), and `unread` the rooms it couldn't read then. `wordsGone`: a chat report
   * whose words were deleted, CHAT_MOD.keepDecisionsDays after it (chat-mod.ts pruneChatMod).
   */
  reports: {
    at: number;
    reason: string;
    match: string | null;
    line?: { text: string; at: number };
    lines?: HeldLine[];
    unread?: Where[];
    wordsGone?: true;
    reporter: { id: string; name: string; signedIn: boolean };
  }[];
  matches: { lobby: string | null; mode: string; playedAt: number; counted: number; perf: number | null; score: number; level: string; summary: FairSummary; moves: EvidenceMove[] | null; keepUntil: number | null }[];
  log: { at: number; action: string; by: string; reason: string | null }[];
  appeals: Appeal[];
  /** Accounts that played online from the same device markers. */
  sameDevice: { id: string; name: string; status: string | null }[];
  /** Their kept ranked 1 v 1 games, newest first, each with its checks (the devices' and our program's, and the deep check's; fairplay-duel.ts). */
  duels: DuelEvidence[];
  /** Their 1 v 1 level now, from their checked games since the case's last decision (core duelLevel; null: a resident, or a deleted account). */
  duel: DuelVerdict | null;
  /** Rank Protection's points back from their ban (rank-protection.ts): given back so far, to how many players in how many matches, and what waits. */
  pointsBack: { points: number; players: number; matches: number; waiting: number };
}

/** Everything about one case: the player, reports, each match's signals and judged picks, the log and appeals. */
/**
 * `email` and `lines`: for an admin only. The automated reviewer (its token) gets neither: no email, and no reported
 * town chat line (the words are for a moderator to read; the reviewer leaves those cases to a person anyway).
 */
export async function caseDetail(sql: Sql, userId: string, opts: { email: boolean; lines?: boolean; limit?: number; now?: number } = { email: false }): Promise<CaseDetail | null> {
  const found = await sql.first<{ id: string; name: string; created_at: number; email: string | null; google_sub: string | null; pass_at: number | null; resident: number | null; duel_rating: number | null }>(
    "SELECT u.id, u.name, u.created_at, u.email, u.google_sub, u.pass_at, u.resident, r.rating AS duel_rating FROM users u LEFT JOIN ranked_1v1 r ON r.user_id = u.id WHERE u.id = ?",
    userId,
  );
  // A deleted account whose fair-play file outlives it (banned or in review; account-data.ts): its case, log and
  // device markers, under its old id.
  const kept = found ? null : await caseOf(sql, userId);
  if (!found && !kept) return null;
  const u = found ?? { id: userId, name: DELETED_NAME, created_at: null, email: null, google_sub: null, pass_at: null };
  const online = (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM results WHERE user_id = ? AND online = 1", userId))?.n ?? 0;
  const reports = await sql.all<{ at: number; reason: string; match: string | null; line: string | null; line_at: number | null; lines: string | null; id: string; name: string; email: string | null; google_sub: string | null; pass_at: number | null }>(
    `SELECT r.at, r.reason, r.match, r.line, r.line_at, r.lines, u.id, u.name, u.email, u.google_sub, u.pass_at FROM reports r JOIN users u ON u.id = r.reporter
     WHERE r.target = ? ORDER BY r.at DESC LIMIT 100`,
    userId,
  );
  const matches = await sql.all<{ lobby: string | null; mode: string; played_at: number; counted: number; perf: number | null; score: number; level: string; summary: string; moves: string | null; keep_until: number | null }>(
    "SELECT lobby, mode, played_at, counted, perf, score, level, summary, moves, keep_until FROM fairplay_matches WHERE user_id = ? ORDER BY played_at DESC LIMIT ?",
    userId,
    opts.limit ?? 30,
  );
  const log = await sql.all<{ at: number; action: string; by: string; reason: string | null }>("SELECT at, action, by, reason FROM fairplay_log WHERE user_id = ? ORDER BY at DESC, id DESC LIMIT 200", userId);
  const appeals = await sql.all<Appeal>("SELECT id, user_id, at, text, status, decided_at, decided_by, reply FROM fairplay_appeals WHERE user_id = ? ORDER BY at DESC", userId);
  const sameDevice = await sql.all<{ id: string; name: string; status: string | null }>(
    `SELECT DISTINCT o.user_id AS id, COALESCE(u.name, ?) AS name, c.status FROM fairplay_devices d JOIN fairplay_devices o ON o.device = d.device AND o.user_id != d.user_id
     LEFT JOIN users u ON u.id = o.user_id LEFT JOIN fairplay_cases c ON c.user_id = o.user_id WHERE d.user_id = ? LIMIT 20`,
    DELETED_NAME,
    userId,
  );
  const parse = <T>(s: string | null): T | null => {
    try {
      return s ? (JSON.parse(s) as T) : null;
    } catch {
      return null;
    }
  };
  const theCase = kept ?? (await caseOf(sql, userId));
  // (Their 1 v 1 games, and their level from the same rows: since the case's last decision; none for a resident or a deleted account.)
  const duel = await duelEvidence(sql, userId, opts.now ?? Date.now());
  const pointsBack = await pointsBackOf(sql, userId);
  const since = theCase?.decided_at ?? 0;
  // (Nothing to ask for a player with no 1 v 1 game read: the pool's download makes this page's data for 50 players a request.)
  const around = duel.inputs.length ? await duelAround(sql, userId, opts.now ?? Date.now(), since) : { waiting: [], before: [] };
  return {
    player: { id: u.id, name: u.name, joinedAt: u.created_at, signedIn: isSignedIn(u), email: opts.email ? u.email : null, onlineMatches: online },
    case: theCase,
    reports: reports.map((r) => ({
      at: r.at,
      reason: r.reason,
      match: r.match,
      ...(opts.lines && r.line !== null && r.line_at !== null ? { line: { text: r.line, at: r.line_at } } : {}),
      ...(opts.lines ? heldOf(r) : {}),
      reporter: { id: r.id, name: r.name, signedIn: isSignedIn(r) },
    })),
    matches: matches.map((m) => ({
      lobby: m.lobby,
      mode: m.mode,
      playedAt: m.played_at,
      counted: m.counted,
      perf: m.perf,
      score: m.score,
      level: m.level,
      summary: parse<FairSummary>(m.summary)!,
      moves: parse<FairMove[]>(m.moves)?.map(evidenceMove) ?? null,
      keepUntil: m.keep_until,
    })),
    log,
    appeals,
    sameDevice,
    duels: duel.games,
    duel: found && found.resident !== 1 ? duelLevel(duel.inputs.filter((g) => g.at > since), found.duel_rating, opts.now ?? Date.now(), FAIRPLAY.duel, { ...around, waiting: [...around.waiting, ...duel.unpriced] }) : null,
    pointsBack,
  };
}

// ---------------- Routes ----------------

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const notFound = () => new Response("Not found", { status: 404, headers: { "content-type": "text/plain", "cache-control": "no-store" } });

/**
 * /admin/fairplay (the page) and /api/admin/fairplay/* (the API); null for other paths. `mail`: sends ban and
 * clearing emails (fairplay-mail.ts), when the Worker has a Resend key.
 */
export async function handleAdmin(
  request: Request,
  env: AdminEnv,
  mail?: CaseMailer,
  waitUntil?: (p: Promise<unknown>) => void,
  deepSearch?: DeepSearch | null,
): Promise<Response | null> {
  const url = new URL(request.url);
  const page = url.pathname === "/admin/fairplay" || url.pathname.startsWith("/admin/fairplay/");
  const api = url.pathname.startsWith("/api/admin/fairplay");
  if (!page && !api) return null;
  if (!env.DB) return notFound();
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const now = Date.now();
  const reviewer = api && tokenOk(env, request);
  // (An admin's session from the last ADMIN.sessionHours only: adminSession, Dec 3.)
  const session = reviewer ? null : await adminSession(sql, env, request, now);
  if (session && "stale" in session) return staleAdmin(request);
  const user = session?.user ?? null;
  const admin = !!user;
  if (!reviewer && !admin) return notFound();
  const by = reviewer ? "reviewer" : `admin:${user!.email!.toLowerCase()}`;
  // Old evidence goes on the way (at most every 10 minutes).
  waitUntil?.(purgeEvidence(sql, now).catch(() => undefined));

  if (api) {
    // GET /api/admin/fairplay/cases?status=open|review|watch|pool|banned|all
    if (url.pathname === "/api/admin/fairplay/cases" && request.method === "GET") {
      const status = url.searchParams.get("status") ?? "open";
      if (!(LISTS as readonly string[]).includes(status)) return json({ message: `status must be ${LISTS.join(", ")}` }, 400);
      // (The reviewer's open list leaves out what it never decides and would reach first: openCases, in SQL before the limit.)
      const cases = await openCases(sql, now, status as "open", 100, { reviewer });
      return json({ cases: reviewer ? cases.map((c) => ({ ...c, reason: noEmails(c.reason) })) : cases, policy: policy() });
    }
    const m = url.pathname.match(/^\/api\/admin\/fairplay\/cases\/([A-Za-z0-9_-]{1,64})(\/decision)?$/);
    if (m && !m[2] && request.method === "GET") {
      const d = await caseDetail(sql, m[1]!, { email: admin, lines: admin });
      return d ? json(reviewer ? forReviewer(d) : d) : json({ message: "no such player" }, 404);
    }
    // POST /api/admin/fairplay/cases/ID/decision {decision: ban|clear|watch|review, reason, notice?}
    if (m && m[2] && request.method === "POST") {
      const b = (await request.json().catch(() => ({}))) as { decision?: unknown; reason?: unknown; notice?: unknown };
      const r = await decide(sql, m[1]!, b.decision, by, b.reason, now, { notice: b.notice, mail });
      // (A ban's points back, listed in its write: paid now, or by the schedule. rank-protection.ts.)
      if (r.ok && r.status === "banned") await payPointsBackNow(sql, env, now);
      return r.ok ? json({ ok: true, status: r.status, by }) : json({ message: r.message }, r.status);
    }
    return json({ message: "Not found" }, 404);
  }

  // The page (admins only). Posts come from this page only (the session cookie is SameSite=Lax; the origin is checked too).
  if (request.method === "POST") {
    const form = await request.formData();
    // (The pairs tab's "Looked at": one row, off the list until newer games are one-sided by themselves. fairplay-pairs.ts.)
    if (url.pathname === "/admin/fairplay/looked") {
      const list = form.get("list");
      const others = String(form.get("others") ?? "").split(" ");
      if (list === "pair" || list === "many") await lookedAt(sql, list, String(form.get("id") ?? ""), others, Number(form.get("up_to")), by, now);
      return Response.redirect(`${url.origin}/admin/fairplay?status=${PAIRS_TAB}`, 303);
    }
    const m = url.pathname.match(/^\/admin\/fairplay\/case\/([A-Za-z0-9_-]{1,64})$/);
    if (!m) return notFound();
    const action = String(form.get("action") ?? "");
    let note: string;
    if (action.startsWith("chat:")) {
      // Chat moderation (chat-mod.ts): chat:warn, chat:ban:<days|forever>, chat:lift, chat:reset, chat:release.
      const [, chat, days] = action.split(":");
      const r = await decideChat(sql, m[1]!, { action: chat, days, reason: form.get("chat_reason"), note: form.get("chat_note") }, by, now);
      note = r.ok ? "Done." : r.message;
      // A reset name and icon: their lines leave the global chat too, old name and all (only those: live-hub.ts).
      if (r.ok && chat === "reset" && env.LIVE) {
        await liveHub(env as Required<Pick<AdminEnv, "LIVE">>)
          .dropChatLines(m[1]!)
          .catch((e: unknown) => console.error(`name and icon reset, but the global chat kept their lines (${String(e)})`));
      }
    } else if (action === "line:remove") {
      // A reported line of the global chat taken out (chat-report.ts): only this player's (the review of #1220, S2), it leaves the chat
      // and every reader's app drops it. Logged as a chat decision (who took which line down), which also answers the report.
      const n = Number(form.get("n"));
      const r = Number.isSafeInteger(n) && n > 0 && env.LIVE ? await liveHub(env as Required<Pick<AdminEnv, "LIVE">>).chatRemove(n, m[1]!).catch(() => null) : "gone";
      if (r === "removed") await sql.run("INSERT INTO chat_mod_log (user_id, at, action, by, reason) VALUES (?, ?, 'remove', ?, ?)", m[1]!, now, by, `line ${n} of the global chat`);
      note =
        r === "removed"
          ? "Line removed from the global chat."
          : r === "other"
            ? "That line isn't this player's, so it stays."
            : r === null
              ? "The global chat didn't answer. Try again."
              : "That line has already gone from the global chat.";
    } else if (action === "boss:clear") {
      // The boss results guard's flag (fairplay-bosses.ts), a person's to clear: battles until now were weighed.
      const r = await clearBossFlag(sql, m[1]!, by, form.get("boss_reason"), now);
      note = r.ok ? "Boss flag cleared." : r.message;
    } else if (action === "claus:grant" || action === "claus:void") {
      // Santa's prize held for a person (santa-match.ts): release it (the crate is granted for the held match) or close it without one.
      const r = action === "claus:grant" ? await releaseClausHold(sql, m[1]!, by, form.get("claus_reason"), now) : await voidClausHold(sql, m[1]!, by, form.get("claus_reason"), now);
      note = !r.ok ? r.message : action === "claus:void" ? "Hold closed: no Claus Crate for that match." : "granted" in r && r.granted ? "Claus Crate granted; Santa unlocked in Boss Battle." : "Hold closed: the account had its Claus Crate already.";
    } else if (action === "present:grant" || action === "present:void") {
      // The Abominable Snowman's golden present held for a person (snowman-quest.ts), as Santa's crate: release it or close it.
      const r = action === "present:grant" ? await releaseHold(GOLDEN_PRESENT, sql, m[1]!, by, form.get("present_reason"), now) : await voidHold(GOLDEN_PRESENT, sql, m[1]!, by, form.get("present_reason"), now);
      note = !r.ok ? r.message : action === "present:void" ? "Hold closed: no golden present for that match." : "granted" in r && r.granted ? "Golden present granted." : "Hold closed: the account had its golden present already.";
    } else if (action === "boss:weigh") {
      // The schedule's check for this player now (fairplay-bosses.ts weighPlayer): their battles weighed, flagged if improbable.
      const r = await weighPlayer(sql, m[1]!, now);
      note = r === "new" ? "Weighed: flagged." : r === "kept" ? "Weighed: still flagged." : "Weighed: nothing to flag.";
    } else if (action === "duel:weigh") {
      // Their 1 v 1 level now (fairplay-duel.ts duelRelevel): from their checked games, acted on as detection would.
      const r = await duelRelevel(sql, m[1]!, now);
      note = !r ? "No 1 v 1 level for this account." : `1 v 1 level: ${r.verdict.level}${r.held ? " (kept while a game's prices are pending)" : ""} (evidence ${r.verdict.score})${r.acted !== "none" ? `; the case raised to ${r.acted}` : ""}.`;
    } else if (action === "file") {
      // The full file (fairplay-file.ts): every check on every stored game, built now. It changes nothing else.
      const f = await fileNow(sql, m[1]!, now);
      note = f ? `Full file built: ${f.readings.length} ${f.readings.length === 1 ? "reading" : "readings"}.` : "No file: the account is gone, or it's a resident.";
    } else if (action === "deep") {
      // The deep re-check of this player's matches now, whatever the hour (within the day's budget), on the engine server.
      const d = deepSearch ? await deepCheckRun(sql, deepSearch, now, { all: true, userId: m[1]!, mail, perRun: 60 }) : null;
      // (Their ranked 1 v 1 games go to the deep check on our residents' host, ahead of the rest: a person is waiting. It needs no engine
      // server, so with none they go all the same: the #1127 review's N2.)
      const g = await checkDuelGames(sql, m[1]!);
      note = `${d ? `Deep re-check: ${d.searches} searches, ${d.matches} matches done.` : "The engine server isn't available here."} 1 v 1: ${g.games} games sent to the deep check (minutes).`;
    } else {
      const r =
        action === "appeal"
          ? await decideAppeal(sql, Number(form.get("appeal")), form.get("outcome"), by, form.get("reply"), now, mail)
          : await decide(sql, m[1]!, action, by, form.get("reason"), now, { notice: form.get("notice"), mail });
      if (r.ok && "status" in r && r.status === "banned") await payPointsBackNow(sql, env, now);
      note = r.ok ? "Done." : r.message;
    }
    return Response.redirect(`${url.origin}/admin/fairplay/case/${m[1]}?note=${encodeURIComponent(note)}`, 303);
  }
  const cm = url.pathname.match(/^\/admin\/fairplay\/case\/([A-Za-z0-9_-]{1,64})$/);
  if (cm) {
    const d = await caseDetail(sql, cm[1]!, { email: true, lines: true });
    const bosses = d ? { flag: await bossFlagOf(sql, cm[1]!), battles: await bossBattles(sql, cm[1]!, 0, BOSS_PAGE_BATTLES) } : null;
    // (Download and Erase for a closed or banned account, as on the Payments tab: payments-admin.ts dataActions.)
    return d ? adminPage("Fair play", casePage(d, url.searchParams.get("note"), await chatModDetail(sql, cm[1]!, now), bosses!, await dataActions(sql, cm[1]!, "fairplay"), await clausHoldOf(sql, cm[1]!), await holdOf(GOLDEN_PRESENT, sql, cm[1]!), now, await fileOf(sql, cm[1]!)), "fairplay") : notFound();
  }
  // The engine pool's download, a file a page (?after=<userId>): pooled players, the evidence and how they do in the pool (JSON, no emails).
  if (url.pathname === "/admin/fairplay/pool.json") {
    const after = (url.searchParams.get("after") ?? "").slice(0, 100);
    const file = `engine-pool-${new Date(now).toISOString().slice(0, 10)}${after ? `-after-${after.replace(/[^\w-]/g, "").slice(0, 40)}` : ""}.json`;
    return new Response(JSON.stringify(await poolExport(sql, now, after), null, 1), {
      headers: { "content-type": "application/json", "cache-control": "no-store", "content-disposition": `attachment; filename="${file}"` },
    });
  }
  // Any player's page by their id or their profile's link (to act on a name, an icon or their chat).
  if (url.pathname === "/admin/fairplay/find") {
    const id = (url.searchParams.get("q") ?? "").trim().split(/[/?#]/).filter(Boolean).find((p, i, all) => i === all.length - 1 || all[i - 1] === "profile");
    return /^[A-Za-z0-9_-]{1,64}$/.test(id ?? "") ? Response.redirect(`${url.origin}/admin/fairplay/case/${id}`, 303) : notFound();
  }
  if (url.pathname === "/admin/fairplay") {
    const status = url.searchParams.get("status") ?? "open";
    // (The pool tab: its own list, its queries grouped over every pooled player; no other tab reads the pool. The #618 review, M4.)
    const pool = status === "pool" ? { rows: await poolPlayers(sql), ids: await poolIds(sql), suggest: (await poolRelease(sql)).suggest } : null;
    // (The boss results guard's tab: its flags, fairplay-bosses.ts. The 1 v 1 tab: players at watch or review, fairplay-duel.ts.)
    const bosses = status === BOSS_TAB ? await bossFlagList(sql) : null;
    const duels = status === DUEL_TAB ? await duelFlagList(sql) : null;
    const reported = status === REPORTED_TAB ? await reportedList(sql, now) : null;
    // (One-sided 1 v 1 pairs, worked out from the stored games as the tab opens: fairplay-pairs.ts.)
    const pairs = status === PAIRS_TAB ? await oneSidedPairs(sql, now) : null;
    const cases = pool || bosses || duels || reported || pairs ? [] : await openCases(sql, now, (LISTS as readonly string[]).includes(status) ? (status as "open") : "open");
    // (Pooled with no lock past personAfterDays: their own block above the lists, as appeals are; the pool tab has them all.)
    const long = await longPooled(sql, now);
    const appeals = await sql.all<Appeal & { name: string }>(
      "SELECT a.id, a.user_id, a.at, a.text, a.status, a.decided_at, a.decided_by, a.reply, u.name FROM fairplay_appeals a JOIN users u ON u.id = a.user_id WHERE a.status = 'open' ORDER BY a.at",
    );
    const log = await sql.all<{ user_id: string; at: number; action: string; by: string; reason: string | null; name: string | null }>(
      `SELECT l.user_id, l.at, l.action, l.by, l.reason, u.name FROM fairplay_log l LEFT JOIN users u ON u.id = l.user_id
       WHERE l.by != 'detection' AND l.by != 'reports' ORDER BY l.at DESC, l.id DESC LIMIT 40`,
    );
    return adminPage("Fair play", listPage(cases, appeals, log, status, by, pool, bosses, duels, long, reported, pairs), "fairplay");
  }
  return notFound();
}

/** Any email address in a text, hidden ("[email]"): what the automated reviewer reads carries none. */
export const noEmails = <T extends string | null>(s: T): T => (s === null ? s : (s.replace(/[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+\.[^\s@<>"'(),;:]+/g, "[email]") as T));
/** Who decided, as the reviewer reads it: an admin is "admin", never their email. */
const byForReviewer = <T extends string | null>(by: T): T => (by !== null && by.startsWith("admin:") ? ("admin" as T) : noEmails(by));

/**
 * A case as the automated reviewer's token reads it (the outside review of Nov 10, finding 6): no email anywhere, the admins' in the
 * log and decisions included ("admin"), nor any typed in a reason, an appeal or a reply. (caseDetail already leaves out the player's
 * email and the reported chat lines for it.)
 */
export function forReviewer(d: CaseDetail): CaseDetail {
  return {
    ...d,
    player: { ...d.player, email: null },
    case: d.case ? { ...d.case, reason: noEmails(d.case.reason), decided_by: byForReviewer(d.case.decided_by) } : null,
    log: d.log.map((l) => ({ ...l, by: byForReviewer(l.by), reason: noEmails(l.reason) })),
    appeals: d.appeals.map((a) => ({ ...a, text: noEmails(a.text), reply: noEmails(a.reply), decided_by: byForReviewer(a.decided_by) })),
  };
}

/** The decision policy the page and the API state (the reviewer follows the same rules: docs/fairplay-reviewer.md). */
export function policy() {
  return { enforcement: FAIRPLAY.enforcement, levels: FAIRPLAY.levels, score: FAIRPLAY.score, signals: FAIRPLAY.signals, reports: FAIRPLAY.reports, duel: FAIRPLAY.duel };
}

// ---------------- HTML ----------------

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const when = (t: number | null | undefined) => (t ? new Date(t).toISOString().slice(0, 16).replace("T", " ") : "");
/** The admin pages with a tab in the bar on top (PR 10): fair play's review and payments, side by side. */
export const ADMIN_TABS = { needs: ["Needs you", "/admin/needs"], fairplay: ["Fair play", "/admin/fairplay"], payments: ["Payments", "/admin/payments"], events: ["Events", "/admin/events"], testers: ["Testers", "/admin/testers"] } as const;
/** The bar of admin tabs, `tab` the one open (bold, not a link). */
const adminTabs = (tab: keyof typeof ADMIN_TABS) =>
  `<nav class="tabs">${Object.entries(ADMIN_TABS)
    .map(([k, [name, href]]) => (k === tab ? `<b>${esc(name)}</b>` : `<a href="${href}">${esc(name)}</a>`))
    .join("")}</nav>`;

/**
 * An admin page (fair play's, payments', ops'): server-rendered, light and dark, never framed or indexed. `tab`: the page's tab in the bar
 * on top (fair play's and payments'; the ops page has none). A button or a form with `data-confirm` asks first (the browser's own confirm):
 * the pressed button's question, else its form's.
 */
export const adminPage = (title: string, body: string, tab?: keyof typeof ADMIN_TABS) => {
  // (Its Content-Security-Policy, Dec 3, the accounts audit: only this page's own style and script run (a new nonce each page), nothing
  // loads from anywhere, forms post only here, and no page may frame it. A field a player wrote that slipped past `esc` still can't run.)
  const nonce = randomToken(16);
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)} · HunChess</title><style nonce="${nonce}">
:root{color-scheme:light dark;--bg:#fafaf7;--fg:#1d1d1b;--muted:#6b6b66;--line:#ddd9cf;--card:#fff;--gold:#b8860b;--bad:#b3261e;--ok:#1e7b34}
@media (prefers-color-scheme:dark){:root{--bg:#141412;--fg:#ecebe6;--muted:#a3a29b;--line:#34332e;--card:#1d1d1a;--gold:#e0b44c;--bad:#f2867d;--ok:#7fd18f}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.45 system-ui,sans-serif}main{max-width:1100px;margin:0 auto;padding:16px}
h1{font-size:22px;margin:4px 0 12px}h2{font-size:17px;margin:22px 0 8px}a{color:var(--gold)}.muted{color:var(--muted)}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;margin:10px 0}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:13px}th,td{border-bottom:1px solid var(--line);padding:5px 6px;text-align:left;vertical-align:top;white-space:nowrap}
td.wrap{white-space:normal;min-width:180px}.pill{display:inline-block;border-radius:99px;padding:1px 8px;font-size:12px;border:1px solid var(--line)}
.review,.banned,.pool{color:var(--bad)}.cleared{color:var(--ok)}.hard{font-weight:700}.skip{color:var(--muted)}
form.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}input[type=text],textarea{font:inherit;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg);flex:1 1 260px}
button{font:inherit;min-height:40px;padding:6px 14px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--fg);cursor:pointer}button.ban{border-color:var(--bad);color:var(--bad)}button.clear{border-color:var(--ok);color:var(--ok)}
nav a{margin-right:12px}pre{white-space:pre-wrap;word-break:break-word;font-size:12px;margin:6px 0 0}details summary{cursor:pointer}
nav.tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin:0 0 8px}nav.tabs a,nav.tabs b{padding:8px 14px;margin:0;border:1px solid transparent;border-bottom:0;border-radius:8px 8px 0 0}nav.tabs b{border-color:var(--line);background:var(--card)}
@media (max-width:480px){nav.tabs{gap:0;font-size:13px}nav.tabs a,nav.tabs b{padding:12px 6px;white-space:nowrap}}.card>b{overflow-wrap:anywhere}.sum{font-size:17px}
.said{white-space:pre-wrap;overflow-wrap:anywhere}.card>form textarea{width:100%;box-sizing:border-box}.btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
button:disabled{opacity:.45;cursor:default}form.inline{display:inline}form.inline button{min-height:28px;padding:2px 10px}
</style></head><body><main>${tab ? adminTabs(tab) : ""}${body}</main><script nonce="${nonce}">document.addEventListener("submit",function(e){var b=e.submitter,m=b&&b.getAttribute("data-confirm")||e.target.getAttribute("data-confirm");if(m&&!confirm(m))e.preventDefault()})</script></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY", "content-security-policy": adminCsp(nonce) } },
  );
};
/**
 * First in a form with a field: Enter presses a form's first button, and this one can't be pressed, so Enter does nothing (Dec 23; it
 * pressed Ban).
 */
const NO_ENTER = "<button disabled hidden></button>";
/** A button that acts on a player's account: it asks `ask` first (adminPage's script). */
const askButton = (cls: string, value: string, label: string, ask: string, opts: { name?: string; disabled?: boolean } = {}) =>
  `<button${cls ? ` class="${cls}"` : ""} data-confirm="${esc(ask)}" name="${opts.name ?? "action"}" value="${value}"${opts.disabled ? " disabled" : ""}>${label}</button>`;
/** The admin pages' Content-Security-Policy, with the page's nonce. */
export const adminCsp = (nonce: string) =>
  `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`;

/**
 * The engine pool's list (its tab): who, since when and why, their numbers, the evidence and how they do in the pool, each with Release;
 * the latest `rows` of all `ids`, and the download a file per FAIRPLAY.pool.exportPage players.
 */
/** The pool list's (and the digest's) words for a player's way out (PoolRow.release). */
export const RELEASE_LINES = {
  suggest: `Looks human now: Release?`,
  twice: "Pooled twice: a person decides from the whole history.",
} as const;

/**
 * The pool tab's "Pooled by" column: the detection that pooled them and whether its rule still releases them, or a person (the #1139 delta
 * review's D6). Locked, pooled again (1 v 1: within `againDays` of a release; the crowd: any second pooling, core looksHuman) or past the
 * crowd's one look, they're a person's (its delta 2 review's n1).
 */
function pooledBy(p: Pick<PoolRow, "mode" | "locked" | "again" | "poolings" | "looked">): string {
  if (!p.mode) return "A person releases them";
  const who = p.mode === "1v1" ? "1 v 1" : "The crowd";
  const crowd = p.mode === "crowd";
  const why = p.locked !== null ? "locked" : p.again || (crowd && p.poolings >= 2) ? "pooled again" : crowd && p.looked ? "its one look is done" : null;
  return why ? `${who} (${why}: a person releases them)` : `${who} (released on its own)`;
}

const releaseAsk = (name: string) => `Release ${name} from the engine pool? They're back in the usual queues.`;

function poolSection({ rows: pool, ids, suggest = [] }: { rows: PoolRow[]; ids: string[]; suggest?: string[] }): string {
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "–");
  const row = (p: PoolRow) => {
    const i = p.inPool;
    const hint = poolHint(p);
    return `<tr><td><a href="/admin/fairplay/case/${esc(p.userId)}">${esc(p.name)}</a></td><td>${when(p.since)}${p.by && p.by !== "detection" ? ` <span class="pill">${esc(p.by)}</span>` : ""}</td><td>${pooledBy(p)}</td><td class="wrap">${esc(p.why)}</td>
<td>${p.rating ?? "–"} · 1 v 1 ${p.rating1v1 ?? "–"}</td><td>${p.games}</td>
<td>${p.evidence.atBar} of ${p.evidence.matches} at the bar · ${pct(p.evidence.deepMatch, p.evidence.deepChecked)} of ${p.evidence.deepChecked} near the engine's best · best ${p.evidence.bestPerf ?? "–"} · pooled at ${p.evidence.pooledPerf ?? "–"}</td>
<td class="wrap">${p.locked !== null ? `<b class="banned">Locked ${when(p.locked)}: a person reviews them for a ban</b><br>` : ""}${i.matches} matches, ${i.atBar} at the bar, strength ${i.avgPerf ?? "–"}, ${pct(i.deepMatch, i.deepChecked)} near the engine's best · 1 v 1 ${i.duelWins}-${i.duelLosses}-${i.duelDraws} (${i.vsPool} vs pooled, scoring ${pct(i.vsPoolScore, i.vsPool)}) · crowd and raid ${i.wins} of ${i.games} won${hint ? `<br><b>${esc(hint)}</b>` : ""}${p.release ? `<br><b class="${p.release === "suggest" ? "cleared" : "pool"}">${esc(RELEASE_LINES[p.release])}</b>` : ""}</td>
<td><form method="post" action="/admin/fairplay/case/${esc(p.userId)}">${askButton("clear", "release", "Release", releaseAsk(p.name))}</form></td></tr>`;
  };
  const size = FAIRPLAY.pool.exportPage;
  const files = ids.length ? Array.from({ length: Math.ceil(ids.length / size) }, (_, f) => `<a href="/admin/fairplay/pool.json${f ? `?after=${encodeURIComponent(ids[f * size - 1]!)}` : ""}">${f * size + 1}–${Math.min(ids.length, (f + 1) * size)}</a>`).join(" · ") : "";
  return `<h2>Engine pool (${ids.length})</h2>
<p class="muted">HunChess AntiCheat's silent pool: 1 v 1's review level; the crowd's ban level on two matches or more (one opens a review); or a new account with ${FAIRPLAY.pool.newHits} of its first ${FAIRPLAY.pool.newGames} matches at the one-match ban bar. They meet only each other, residents (1 v 1, as soon as anyone would) or bots, in every queue, and see nothing different. Their 1 v 1 pool games are deep-checked first: past ${FAIRPLAY.anticheat.lockTimes} times the review bars, or a pool match at the crowd's ban level, they're <b>locked</b> (only a person takes them out; their own moves are no longer scored). Pooled by 1 v 1, they're released on their own once ${FAIRPLAY.anticheat.release.games} pool games or more, ${FAIRPLAY.anticheat.release.moves} counted moves in all, clearly say a person, or ${FAIRPLAY.anticheat.release.long.games} long ones read clean together; neither after ${FAIRPLAY.anticheat.release.personAfterGames} games, and a person looks; pooled by the crowd, if their first ${FAIRPLAY.release.lookAt} pool matches look human now (one look; after it, "Release?" below is yours); either way their 1 v 1 rating is put back. Pooled from a review, by evasion or before Dec 2, and a second pooling within ${FAIRPLAY.anticheat.againDays} days of a release, are for a person. Release puts them back in the usual queues (logged). Crowd and raid results are mostly against bots and bosses, so they never make a hint.${files ? ` Download (JSON, ${size} players a file): ${files}` : ""}${ids.length > pool.length ? ` The latest ${pool.length} are listed here.` : ""}</p>
${suggest.length ? `<p><b class="cleared">${esc(RELEASE_LINES.suggest)}</b> ${suggest.length}: ${suggest.map((id) => `<a href="/admin/fairplay/case/${esc(id)}">${esc(id.slice(0, 8))}</a>`).join(" · ")}</p>` : ""}
<div class="card scroll"><table><tr><th>Player</th><th>In since</th><th>Pooled by</th><th>Why</th><th>Rating</th><th>Games</th><th>Evidence</th><th>In the pool (W-L-D)</th><th></th></tr>
${pool.length ? pool.map(row).join("") : `<tr><td colspan="9" class="muted">Nobody is in the pool.</td></tr>`}</table></div>`;
}

/** The review page's tab for players reported for cheating with no case open: a report opens none (fairplay.ts askDeep), so no list has them. */
const REPORTED_TAB = "reported";
interface Reported {
  id: string;
  name: string;
  latest: number;
  players: number;
  asked: number | null;
}
/** Players reported for cheating in the last `cleanDays` with no case open, the newest report first. */
export async function reportedList(sql: Sql, now: number): Promise<Reported[]> {
  return sql.all<Reported>(
    `SELECT u.id, u.name, MAX(r.at) AS latest, COUNT(DISTINCT r.reporter) AS players,
       (SELECT MAX(pl.at) FROM fairplay_log pl WHERE pl.user_id = u.id AND ${PLACE_LINE("pl")}) AS asked
     FROM reports r JOIN users u ON u.id = r.target
     WHERE r.reason = 'Cheating' AND r.at > ? AND NOT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = u.id AND c.status IN ('watch', 'review', 'pool', 'banned'))
     GROUP BY u.id ORDER BY latest DESC LIMIT 100`,
    now - FAIRPLAY.reports.cleanDays * DAY,
  );
}
const REPORTED_ABOUT = `Players reported for cheating in the last ${FAIRPLAY.reports.cleanDays} days who have no case open, the newest report first. A report opens no case by itself: it can ask the deep check to read the player's games, and what the games show decides.`;
function reportedSection(rows: Reported[]): string {
  return `<h2>Reported for cheating (${rows.length})</h2><p class="muted">${esc(REPORTED_ABOUT)}</p>
<div class="card scroll"><table><tr><th>Player</th><th>Newest report</th><th>Reported by</th><th>Deep check last asked</th></tr>
${rows.length ? rows.map((r) => `<tr><td><a href="/admin/fairplay/case/${esc(r.id)}">${esc(r.name)}</a></td><td>${when(r.latest)}</td><td>${r.players} ${r.players === 1 ? "player" : "players"}</td><td>${r.asked ? when(r.asked) : "–"}</td></tr>`).join("") : `<tr><td colspan="4" class="muted">Nobody.</td></tr>`}</table></div>`;
}

/** The review page's tab for the boss results guard's flags, and how many battles a player's page lists. */
const BOSS_TAB = "bosses";
const BOSS_PAGE_BATTLES = 40;
const BOSS_ABOUT = `Solo boss battles and Battle Tower floors are played on the device, so nobody judges their moves: their results are weighed against the player's online strength instead (their judged matches, else their rating, or their 1 v 1 rating; none counts as ${FAIRPLAY.bosses.unknownStrength.toLocaleString("en-US")}, and one from fewer than ${FAIRPLAY.bosses.solidMatches} matches as ${FAIRPLAY.bosses.thinMargin} more than it reads, up to that; a reading of that or more counts as it reads). A flag needs ${FAIRPLAY.bosses.minWins} wins or more (or ${FAIRPLAY.bosses.quickMin} quick ones against bosses they'd probably lose) that an honest player that strong would get about 1 in ${(10 ** FAIRPLAY.bosses.tailBar).toLocaleString("en-US")} times or less. It never bans or pools anyone: it's for a person to look at, and it keeps them off the tower's leaderboards while it stands. A tower floor's Items are the shop items it used (a piece brought onto the board, a power, or a Crystal Ball's helped moves): that floor still counts as a win or a loss, but never as their strongest boss beaten or highest floor won. Online battles are listed (who hosted the boss, whether a second device checked him) and never weighed: their result is the crowd's or the party's.`;

/** The boss results guard's flags (fairplay-bosses.ts): who, since when, why and the numbers. */
function bossSection(flags: (BossFlag & { name: string | null })[]): string {
  const row = (f: BossFlag & { name: string | null }) => {
    const n = f.numbers;
    return `<tr><td><a href="/admin/fairplay/case/${esc(f.user_id)}">${esc(f.name ?? DELETED_NAME)}</a></td><td>${when(f.flagged_at)}</td><td class="wrap">${f.reasons.map(esc).join("<br>")}</td>
<td>${n ? `${n.strength.toLocaleString("en-US")}${n.unknown ? " (none online)" : n.thin ? " (few matches online)" : ""}` : "–"}</td><td>${n ? `${n.wins} of ${n.battles}` : "–"}</td><td>${when(f.updated_at)}</td></tr>`;
  };
  return `<h2>Boss results (${flags.length} flagged)</h2><p class="muted">${esc(BOSS_ABOUT)}</p>
<div class="card scroll"><table><tr><th>Player</th><th>Flagged</th><th>Why</th><th>Strength</th><th>Won</th><th>Updated</th></tr>
${flags.length ? flags.map(row).join("") : `<tr><td colspan="6" class="muted">Nobody is flagged.</td></tr>`}</table></div>`;
}

/** On a player's page, how a check works folds away, so their games come first. */
const about = (text: string) => `<details class="muted"><summary>How this check works</summary><p>${esc(text)}</p></details>`;

const BOSS_KINDS: Record<string, string> = { alone: "Boss alone", tower: "Tower floor", party: "Tower party floor", raid: "Raid" };
/** One recorded boss battle's row on a player's page. */
function bossBattleRow(b: BossBattleRow): string {
  const where = b.kind === "raid" && b.checked === null ? "Solo raid" : (BOSS_KINDS[b.kind] ?? b.kind);
  const time = b.ms === null ? "–" : `${Math.round(b.ms / 1000)} s`;
  const checked = b.checked === null ? "–" : b.checked ? "checked" : `<span class="review">unchecked</span>${b.why ? `: ${esc(b.why)}` : ""}`;
  // (A tower floor won or lost with an item's help: the guard's strongest boss and highest floor leave it out. The review of #1283. Every item
  // the floor used, and the moves a Crystal Ball helped: Dec 7, phase C.)
  const named = (id: string) => (isTowerItem(id) ? towerItem(id).name : id);
  const used = (b.items ? b.items.split(",") : b.item ? [b.item] : []).map(named).join(", ");
  const item = `${used}${b.helps ? ` (${b.helps} helped ${b.helps === 1 ? "move" : "moves"})` : ""}`;
  return `<tr><td>${when(b.at)}</td><td>${esc(where)}</td><td>${esc(b.boss ?? "")}</td><td>${b.level ?? "–"}</td><td>${b.floor ?? ""}</td><td>${esc(item)}</td><td class="${b.outcome === "won" ? "hard" : ""}">${esc(b.outcome)}</td><td>${b.moves ?? "–"}</td><td>${time}</td>
<td>${b.host ? `<a href="/admin/fairplay/case/${esc(b.host)}">${esc(b.host.slice(0, 8))}</a>` : ""}</td><td class="wrap">${checked}</td><td>${b.strength ?? "–"}${b.strength !== null && b.solid === 0 ? " (few matches)" : ""}${b.duel ? ` · 1 v 1 ${b.duel}` : ""}</td></tr>`;
}

/** A player's boss results on their page: the flag (and its Clear) and their latest battles. */
function bossCard(id: string, name: string, bosses: { flag: BossFlag | null; battles: BossBattleRow[] }): string {
  const f = bosses.flag;
  const state = !f
    ? '<span class="muted">Never flagged.</span>'
    : f.status === "flagged"
      ? `<b class="review">Flagged</b> ${when(f.flagged_at)} (updated ${when(f.updated_at)})<br>${f.reasons.map(esc).join("<br>")}
<form class="row" method="post" action="/admin/fairplay/case/${esc(id)}">${NO_ENTER}<input type="text" name="boss_reason" placeholder="Reason (for the record; required)" required minlength="5">${askButton("clear", "boss:clear", "Clear the boss flag", `Clear ${name}'s boss flag? They're back on the tower's leaderboards, and only battles from now on count.`)}</form>`
      : `<span class="cleared">Cleared</span> ${when(f.decided_at)} by ${esc(f.decided_by)}: ${esc(f.decided_why)} <span class="muted">(only battles since count)</span>`;
  const weigh = `<form class="row" method="post" action="/admin/fairplay/case/${esc(id)}"><button name="action" value="boss:weigh">Weigh their boss results now</button></form>`;
  return `<h2>Boss results</h2><div class="card">${state}</div>${weigh}${about(`${BOSS_ABOUT} The schedule weighs new battles every 15 minutes; the button does it now.`)}
${bosses.battles.length ? `<div class="card scroll"><table><tr><th>When</th><th>Where</th><th>Boss</th><th>Level</th><th>Floor</th><th>Item</th><th>Result</th><th>Moves</th><th>Time</th><th>Host</th><th>Checked</th><th>Strength then</th></tr>${bosses.battles.map(bossBattleRow).join("")}</table></div>` : '<p class="muted">No boss battles recorded.</p>'}`;
}

/** Santa's prize on a player's page, when a win of theirs was ever held (santa-match.ts): the hold, and its two decisions while it waits. */
function clausCard(id: string, name: string, hold: ClausHold | null): string {
  if (!hold) return "";
  const state =
    hold.status === "held" || hold.status === "waiting"
      ? `<b class="review">${hold.status === "held" ? "Held" : "Waiting for a run"}</b> ${when(hold.held_at)}: ${esc(hold.why)} <span class="muted">(match ${esc(hold.match_id)})</span>
<form class="row" method="post" action="/admin/fairplay/case/${esc(id)}">${NO_ENTER}<input type="text" name="claus_reason" placeholder="Reason (for the record; required)" required minlength="5">${askButton("clear", "claus:grant", "Grant the Claus Crate", `Grant ${name} the Claus Crate? It can't be taken back.`)}${askButton("ban", "claus:void", "Close without the crate", `Close this without giving ${name} the Claus Crate?`)}</form>`
      : `<span class="${hold.status === "granted" ? "cleared" : "muted"}">${hold.status === "granted" ? "Granted" : "Closed without the crate"}</span> ${when(hold.decided_at)} by ${esc(hold.decided_by)} <span class="muted">(held ${when(hold.held_at)}: ${esc(hold.why)})</span>`;
  return `<h2>Santa's prize</h2><div class="card">${state}</div><p class="muted">A win against Santa grants the Claus Crate once per account and unlocks him in Boss Battle. It is held here when the fair-play check of that match found something, the case was open, or the check couldn't run. A clean win waits when no saved run through the maze got to him, and the crate comes by itself once one is saved.</p>`;
}

/** The Abominable Snowman's golden present on a player's page, when a win of theirs was ever held (snowman-quest.ts), as clausCard. */
function presentCard(id: string, name: string, hold: ClausHold | null): string {
  if (!hold) return "";
  const state =
    hold.status === "held"
      ? `<b class="review">Held</b> ${when(hold.held_at)}: ${esc(hold.why)} <span class="muted">(match ${esc(hold.match_id)})</span>
<form class="row" method="post" action="/admin/fairplay/case/${esc(id)}">${NO_ENTER}<input type="text" name="present_reason" placeholder="Reason (for the record; required)" required minlength="5">${askButton("clear", "present:grant", "Grant the golden present", `Grant ${name} the golden present, with the Abominable Snowman as a champion? Neither can be taken back.`)}${askButton("ban", "present:void", "Close without the present", `Close this without giving ${name} the golden present?`)}</form>`
      : `<span class="${hold.status === "granted" ? "cleared" : "muted"}">${hold.status === "granted" ? "Granted" : "Closed without the present"}</span> ${when(hold.decided_at)} by ${esc(hold.decided_by)} <span class="muted">(held ${when(hold.held_at)}: ${esc(hold.why)})</span>`;
  return `<h2>The Abominable Snowman's prize</h2><div class="card">${state}</div><p class="muted">A win against the Abominable Snowman grants the golden present (a boss crate of every boss, and the Abominable Snowman as a champion, theirs for good) once per account. It is held here when the fair-play check of that match found something, the case was open, or the check couldn't run.</p>`;
}

/** How many long-pooled players the review page lists above the cases (the rest: the pool tab). */
const LONG_SHOWN = 20;

function listPage(
  cases: CaseRow[],
  appeals: (Appeal & { name: string })[],
  log: { user_id: string; at: number; action: string; by: string; reason: string | null; name: string | null }[],
  status: string,
  by: string,
  pool: { rows: PoolRow[]; ids: string[]; suggest?: string[] } | null = null,
  bosses: (BossFlag & { name: string | null })[] | null = null,
  duels: Awaited<ReturnType<typeof duelFlagList>> | null = null,
  long: LongPooled[] = [],
  reported: Reported[] | null = null,
  pairs: OneSided | null = null,
): string {
  const tabs = [...LISTS, REPORTED_TAB, BOSS_TAB, DUEL_TAB, PAIRS_TAB].map((s) => (s === status ? `<b>${s}</b>` : `<a href="/admin/fairplay?status=${s}">${s}</a>`)).join(" · ");
  return `<h1>Fair play</h1>
<p class="muted">Signed in as ${esc(by.replace("admin:", ""))}. Detection: <b>${esc(FAIRPLAY.enforcement)}</b>${FAIRPLAY.enforcement === "watch" ? " (records only)" : FAIRPLAY.enforcement === "pool" ? " (reviews; a ban level goes to the engine pool, never a ban)" : ""}.</p>
${appeals.length ? `<h2>Appeals waiting (${appeals.length})</h2><div class="card scroll"><table><tr><th>When</th><th>Player</th><th>Appeal</th></tr>${appeals
    .map((a) => `<tr><td>${when(a.at)}</td><td><a href="/admin/fairplay/case/${esc(a.user_id)}">${esc(a.name)}</a></td><td class="wrap">${esc(a.text)}</td></tr>`)
    .join("")}</table></div>` : ""}
${long.length ? `<h2>${LONG}, no lock (${long.length}): a person decides</h2><div class="card scroll"><table><tr><th>Player</th><th>Pooled</th><th>Why</th></tr>${long
    .slice(0, LONG_SHOWN)
    .map((p) => `<tr><td><a href="/admin/fairplay/case/${esc(p.userId)}">${esc(p.name)}</a></td><td>${longFor(p)}</td><td class="wrap">${esc(p.reason)}</td></tr>`)
    .join("")}${long.length > LONG_SHOWN ? `<tr><td colspan="3"><a href="/admin/fairplay?status=pool">${long.length - LONG_SHOWN} more: the pool tab</a></td></tr>` : ""}</table></div>` : ""}
<form class="row" method="get" action="/admin/fairplay/find"><input type="text" name="q" placeholder="A player's id or profile link" aria-label="A player's id or profile link"><button>Open</button></form>
<h2>Cases</h2><nav>${tabs}</nav>
${pool ? poolSection(pool) : bosses ? bossSection(bosses) : duels ? duelSection(duels) : reported ? reportedSection(reported) : pairs ? pairSection(pairs) : `<div class="card scroll"><table><tr><th>Player</th><th>Status</th><th>Why</th><th>Cheating reports (7 d)</th><th>Max score (30 d)</th><th>Latest strength</th><th>Matches</th><th>Updated</th></tr>
${cases.length ? cases
    .map(
      (c) =>
        `<tr><td><a href="/admin/fairplay/case/${esc(c.userId)}">${esc(c.name)}</a>${c.openAppeal ? ' <span class="pill">appeal</span>' : ""}${c.linked ? ' <span class="pill">linked</span>' : ""}</td><td class="${esc(c.status)}">${esc(c.status)}</td><td class="wrap">${c.pooledDays !== null ? `<b class="pool">pooled ${longFor({ days: c.pooledDays, games: c.pooledGames })}, no lock</b>: a person decides<br>` : ""}${esc(c.reason)}</td><td>${c.cheatingReports} (${c.reports} all)</td><td>${c.maxScore ?? ""}</td><td>${c.latestPerf ?? ""}</td><td>${c.matches}</td><td>${when(c.updatedAt)}</td></tr>`,
    )
    .join("") : `<tr><td colspan="8" class="muted">Nothing here.</td></tr>`}</table></div>`}
<h2>Recent decisions</h2><div class="card scroll"><table><tr><th>When</th><th>Player</th><th>Action</th><th>By</th><th>Reason</th></tr>
${log.map((l) => `<tr><td>${when(l.at)}</td><td><a href="/admin/fairplay/case/${esc(l.user_id)}">${esc(l.name ?? DELETED_NAME)}</a></td><td>${esc(l.action)}</td><td>${esc(l.by)}</td><td class="wrap">${esc(l.reason)}</td></tr>`).join("")}</table></div>`;
}

const CHAT_ACTIONS: Record<string, string> = {
  warn: "warning",
  ban: "chat ban",
  lift: "chat ban lifted",
  reset: "name and icon reset (held)",
  release: "name and icon released",
  merged: "a guest's decisions merged in",
  remove: "a global chat line removed",
};
const chatState = (b: ChatBlock | null) => (b ? `<b class="banned">chat ban</b> ${b.until ? `until ${when(b.until)}` : "with no end"}` : '<span class="cleared">open</span>');

/** A player's chat (chat moderation, chat-mod.ts): any ban in force, the decisions, and the form to decide. */
function chatSection(id: string, name: string, chat: { block: ChatBlock | null; nameHeld: number | null; log: ChatLogRow[] }): string {
  const bans = [...CHAT_MOD.banDays.map((n) => [String(n), `Chat ban ${n} ${n === 1 ? "day" : "days"}`]), ["forever", "Chat ban, no end"]]
    .map(([v, label]) => askButton("ban", `chat:ban:${v}`, label!, `Turn ${name}'s chat off ${v === "forever" ? "with no end" : `for ${v} ${v === "1" ? "day" : "days"}`}? They see your note once, on their home screen.`))
    .join("");
  const decision = (l: ChatLogRow) =>
    `${esc(CHAT_ACTIONS[l.action] ?? l.action)}${l.action === "ban" ? (l.until ? ` until ${when(l.until)}` : " (no end)") : ""}${l.action === "ban" && l.ended_at ? ` <span class="muted">(ended ${when(l.ended_at)})</span>` : ""}`;
  return `<h2>Chat</h2>
<div class="card">Chat: ${chatState(chat.block)} · Name and icon: ${chat.nameHeld ? `<b class="banned">held</b> since ${when(chat.nameHeld)} (they can't change them)` : '<span class="cleared">theirs to change</span>'} · <a href="/profile/${esc(id)}">Their profile (name and icon)</a></div>
<form class="row" method="post">${NO_ENTER}
<input type="text" name="chat_reason" placeholder="Reason (for the log)" maxlength="500">
<input type="text" name="chat_note" placeholder="Note to the player (optional)" maxlength="500">
${askButton("", "chat:warn", "Warn", `Warn ${name}? They see your note once, on their home screen.`)}${bans}${askButton("", "chat:lift", "Lift the chat ban", `Let ${name} chat again?`)}${askButton("", "chat:reset", "Reset name and icon", `Reset ${name}'s name and icon? They're called Player, and can't change either until you let them.`)}${askButton("", "chat:release", "Let them change name and icon", `Let ${name} change their name and icon again?`, { disabled: !chat.nameHeld })}</form>
<p class="muted">Every chat decision needs a reason. A chat ban only stops sending: they still read chat and play. A warning or a chat ban shows the player your note once, on their home screen. A reset holds the name and icon: the player can't change them until you let them.</p>
<p class="muted">A reset or a chat ban doesn't close the report's watch case: click Clear (under Decide) for that.</p>
${chat.log.length ? `<div class="card scroll"><table><tr><th>When</th><th>Decision</th><th>By</th><th>Reason</th><th>Note to the player</th></tr>${chat.log
    .map((l) => `<tr><td>${when(l.at)}</td><td>${decision(l)}</td><td>${esc(l.by)}</td><td class="wrap">${esc(l.reason)}</td><td class="wrap">${esc(l.note)}</td></tr>`)
    .join("")}</table></div>` : ""}`;
}

/** The review page's 1 v 1 tab, and how the case page explains a 1 v 1 level. */
const DUEL_TAB = "1v1";
/** A bar past Maia's range as text: "17 over one game, 2.5 more for each game after". */
const aboveBar = (b: { start: number; step: number }) => `${b.start} over one game and ${b.step} more for each game after`;
const DUEL_ABOUT = `Every ranked 1 v 1 game is checked. Both players' devices score its moves after the opening once it ends, and a player's moves come from the other player's device, checked against their own. Any move the two didn't agree on (one never sent its numbers, they differ, or they ran different builds), and every move in a game against a resident, is scored by our residents' program on the same build. Where a device's numbers differ from ours on the same build, ours stand, and the game shows it with each device's app version${FAIRPLAY.duel.disputeWatch === null ? "; it's never scored, since an honest phone can differ in ways the build doesn't name" : `; in games against ${FAIRPLAY.duel.disputeWatch} different opponents it puts a player at watch`}. Then the human-move check: our residents' program prices every move with Maia-3, a model of how people at each level play, at the level the player was going in (the lower of their rating now and ${FAIRPLAY.duel.human.anchor.games} games ago plus ${FAIRPLAY.duel.human.anchor.growth}, both read generously; after a person's decision on their case, at least the top of their rating then, unless they've dropped below it since). Where the judge's top ${FAIRPLAY.duel.human.fullTop} moves were all sound, our program scores Maia's other likely moves itself before pricing. Evidence is how much likelier their moves are from someone using an engine on part of their moves than from that person (the engine share it reads is "p"; critical moments, where a person at that level usually goes wrong, have their own share). The evidence alone decides. Over their newest ${FAIRPLAY.duel.windowGames} checked games (${FAIRPLAY.duel.windowDays} days), the strongest run of ${FAIRPLAY.duel.minRun} or more: a watch from ${FAIRPLAY.duel.levels.watch}, a review from ${FAIRPLAY.duel.levels.review} (off the ladder while it lasts; their games still count).${FAIRPLAY.duel.slow.games > FAIRPLAY.duel.windowGames ? ` The slow total: that run goes on past the newest ${FAIRPLAY.duel.windowGames}, to their newest ${FAIRPLAY.duel.slow.games} games of the last ${FAIRPLAY.duel.slow.days} days, so engine help on a few moves a game adds up; each game past the newest ${FAIRPLAY.duel.windowGames} allows ${FAIRPLAY.duel.slow.step} of evidence.` : ""} A game read below their rating because of where they were ${FAIRPLAY.duel.human.anchor.games} games before (anchored, as an honest improver's often is) counts toward a watch at that level; a review reads it at the top of their rating, as everyone else's games are read (our program prices it there too). One game can be enough: evidence ${FAIRPLAY.duel.fast.one} or more over ${FAIRPLAY.duel.fast.minCounted}+ counted moves in one game, or ${FAIRPLAY.duel.fast.two} over two in a row. A player whose rating with two settled deviations is past the top of Maia's range (${FAIRPLAY.duel.human.levelMax}; from about ${FAIRPLAY.duel.human.levelMax - FAIRPLAY.duel.human.anchor.rdTimes * RANKED_1V1.rating.minRd}) is measured against a weaker person than they are, so those games count only toward their own bars, every run of them in a row: a review from ${aboveBar(FAIRPLAY.duel.above.review)} on the devices' numbers, or ${aboveBar(FAIRPLAY.duel.above.deep)} when the deep check read each of them; a watch from ${aboveBar(FAIRPLAY.duel.above.watch)}. The deep check (the full network on our residents' host) reads the new games of a player at watch or review, and a player's games after a cheating report. Within Maia's range its numbers replace the devices' for the games it read; past the range a game it read is read both ways and the higher level stands. The 2nd/3rd check reads the same moves within Maia's range against someone who plays the engine's 2nd or 3rd choice, which the main check reads as a strong person: a watch from ${FAIRPLAY.duel.second.watch}, a review from ${FAIRPLAY.duel.second.review} (an anchored game toward its watch at its anchored level, toward its review at the top of their rating). Hard finds (moves near the engine's best past move ${Math.round(FAIRPLAY.duel.finds.from / 2)} where a person at their level rarely finds one, against how many such a person finds: z) and timing (how their think time follows the position's difficulty, against clean players' at their speed: a score) are ${FAIRPLAY.duel.finds.watch === null && FAIRPLAY.duel.timing.watch === null ? "shown for you to weigh and never flag" : "shown, and flag a watch past their bars"}. The list puts reviews first, then each level's strongest reason furthest past its bar. Strength against their rating, results, the climb, mistakes against those a person at their level makes, think time at critical moments and page switches are shown for you to weigh and never scored. Never a ban: a person decides.`;

/** A 1 v 1 level's numbers in one line. */
function duelNumbers(sg: DuelVerdict["signals"] | null): string {
  if (!sg) return "";
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "–");
  const share = (p: number | undefined) => (p === undefined ? "–" : `${Math.round(100 * p)}%`);
  const fast = sg.fast ? ` · one game: <b>${sg.fast.evidence}</b> over ${sg.fast.counted} moves${sg.fast.games === 2 ? " (two in a row)" : ""} (the bar ${sg.fast.bar}, against a person at ${sg.fast.level ?? "–"}, p ${share(sg.fast.p)})` : "";
  const disputes = sg.disputes ? ` · their device's numbers differed from ours in games against ${sg.disputes} opponents` : "";
  const human = ` · against a person at <b>${sg.level ?? "–"}</b>: engine share p <b>${share(sg.p)}</b> (critical moments ${share(sg.pCrit)} of ${sg.crit ?? 0}) · <b>${sg.finds ?? 0}</b> moves a person almost never finds · ${sg.priced ?? 0} of ${sg.counted} moves read`;
  const run = sg.aboveRun;
  const above = sg.above
    ? ` · <b>${sg.above}</b> games past the top of Maia's range${run ? `: ${run.games === 1 ? "one game" : `${run.games} in a row`} <b>${run.evidence}</b> over ${run.counted} moves (the bar ${run.bar}${run.deep ? ", the deep check's" : ""}, watch ${run.watch}, p ${share(run.p)})` : ""}`
    : "";
  const anchored = sg.anchoredGames || sg.anchored ? ` · <b>${sg.anchoredGames ?? 1}</b> games read below their rating (anchored: toward a watch only)` : "";
  const m = sg.mistakes;
  // (Dec 2, real games: the 2nd/3rd check, hard finds and timing; rows written before them have none. The #1155 review's S1.)
  const sec = sg.second ? ` · 2nd/3rd choice <b>${sg.second.evidence}</b> over ${sg.second.moves} moves${sg.second.reviewEvidence !== undefined && sg.second.reviewEvidence !== sg.second.evidence ? ` (${sg.second.reviewEvidence} over the games a review reads)` : ""} (watch ${FAIRPLAY.duel.second.watch}, review ${FAIRPLAY.duel.second.review}, p ${share(sg.second.p)})` : "";
  const rf = sg.rareFinds;
  const finds = rf ? ` · hard finds past move ${Math.round(FAIRPLAY.duel.finds.from / 2)}: ${rf.finds} against ${rf.expected} a person finds${rf.z === null ? "" : ` (z ${rf.z})`} over ${rf.moves} moves` : "";
  const t = sg.timing;
  const timing = t ? ` · timing ${t.score} over ${t.moves} moves (long thinks against loss ${t.rho ?? "–"}, instant moves ${t.fast === null ? "–" : share(t.fast)}, recaptures ${t.recap ?? "–"}× their usual time)` : "";
  const top = sg.strongest ? `the strongest reason: <b>${esc(sg.strongest.by)}</b> ${sg.strongest.evidence} against ${sg.strongest.bar} · ` : "";
  return `${top}evidence <b>${sg.evidence}</b>${sg.reviewEvidence !== sg.evidence ? ` (${sg.reviewEvidence} over the games a review reads)` : ""} over ${sg.runGames} games${sg.read === "deep" ? " (the deep check's read)" : ""}${human}${fast}${above}${anchored}${disputes} · ${pct(sg.best, sg.counted)} of ${sg.counted} moves near the engine's best · hard finds ${sg.hardFinds}/${sg.hard} · facts: strength ${sg.perf ?? "–"} (their rating shows ${sg.expected ?? "–"}) · results ${sg.points}/${sg.rated} (expected ${sg.expectedPoints}${sg.z === null ? "" : `, z ${sg.z}`}) · rating ${sg.from ?? "–"} → ${sg.to ?? "–"}${sg.unexplained === null ? "" : ` (${sg.unexplained} past what a person improves)`} · mistakes ${m ? `${m.made} against ${m.expected} a person makes${m.z === null ? "" : ` (z ${m.z})`}` : "–"} · page switches ${sg.away ?? 0} · ${sg.deep ?? 0} of ${sg.games} games read by the deep check${sec}${finds}${timing}`;
}

/** The 1 v 1 tab: players at watch or review, reviews first, then the strongest reason furthest past its bar (duelFlagList). */
function duelSection(rows: Awaited<ReturnType<typeof duelFlagList>>): string {
  const row = (r: (typeof rows)[number]) =>
    `<tr><td><a href="/admin/fairplay/case/${esc(r.userId)}">${esc(r.name ?? DELETED_NAME)}</a></td><td class="${r.level === "review" ? "review" : "watch"}">${esc(r.level)}</td><td>${r.signals?.strongest ? `${r.signals.strongest.evidence} <span class="muted">(${esc(r.signals.strongest.by)}, the bar ${r.signals.strongest.bar})</span>` : r.score}</td><td class="${esc(r.status ?? "")}">${esc(r.status ?? "no case")}</td><td class="wrap">${duelNumbers(r.signals)}</td><td>${when(r.at)}</td></tr>`;
  return `<p class="muted">${esc(DUEL_ABOUT)}</p>
<div class="card scroll"><table><tr><th>Player</th><th>1 v 1 level</th><th>Evidence</th><th>Case</th><th>Signals</th><th>Updated</th></tr>
${rows.length ? rows.map(row).join("") : `<tr><td colspan="6" class="muted">Nobody is flagged.</td></tr>`}</table></div>`;
}

/** The review page's pairs tab: 1 v 1 games that go one way far more than the ratings say, between two accounts or from many to one (fairplay-pairs.ts). */
const PAIRS_TAB = "pairs";
const PAIRS_ABOUT = `Two accounts that played ${FAIRPLAY.duel.pairs.minGames} or more rated 1 v 1 games against each other in the last ${FAIRPLAY.duel.pairs.days} days, where one won far more than their ratings before each game said. This can mean games given away, engine use by the winner, or a rating that is still too low, so read their games before you decide anything. Nothing happens to either account by being listed here.`;
const MANY_ABOUT = `One account that won far more than the ratings said against ${FAIRPLAY.duel.pairs.many.accounts} or more others, over ${FAIRPLAY.duel.pairs.many.minGames} or more games with each of them in the last ${FAIRPLAY.duel.pairs.days} days, when they're at least ${100 * FAIRPLAY.duel.pairs.many.ofRegulars}% of the accounts it plays that often. The bar for each of them is lower than for a pair below. The same reasons are possible, and nothing happens to any of these accounts by being listed here.`;
const LOOKED_ABOUT = "“Looked at” takes a row off this page. It comes back only if the games played after that are one-sided by themselves.";
/** How many of the others a many-sided row names. */
const MANY_NAMED = 10;
function pairSection({ pairs, many, cut }: OneSided): string {
  const missing = (over: boolean, read: number) => (over ? `<p><b>Some may be missing.</b> Only the ${read.toLocaleString("en-US")} most one-sided pairs of accounts are read for this list, and there were more.</p>` : "");
  const who = (p: OneSidedPair["winner"]) => `<a href="/admin/fairplay/case/${esc(p.id)}">${esc(p.name ?? DELETED_NAME)}</a>`;
  const n = (x: number) => String(Math.round(x * 10) / 10);
  const points = (x: number) => `${x > 0 ? "+" : ""}${x}`;
  const looked = (list: LookedList, id: string, others: string[], upTo: number) =>
    `<form method="post" action="/admin/fairplay/looked"><input type="hidden" name="list" value="${list}"><input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="others" value="${esc(others.join(" "))}"><input type="hidden" name="up_to" value="${upTo}"><button>Looked at</button></form>`;
  const row = (p: OneSidedPair) =>
    `<tr><td>${who(p.winner)}</td><td>${who(p.loser)}</td><td>${p.games}</td><td>${n(p.score)}</td><td>${n(p.expected)}</td><td>${n(p.z)}</td><td>${points(p.points)}</td><td>${when(p.lastAt)}</td><td>${looked("pair", p.winner.id, [p.loser.id], p.lastAt)}</td></tr>`;
  const others = (m: ManySided) => `${m.from.slice(0, MANY_NAMED).map((p) => `${who(p.loser)} (${n(p.score)} of ${p.games})`).join(", ")}${m.from.length > MANY_NAMED ? ` and ${m.from.length - MANY_NAMED} more` : ""}`;
  const manyRow = (m: ManySided) =>
    `<tr><td>${who(m.winner)}</td><td>${m.from.length}</td><td class="wrap">${others(m)}</td><td>${m.games}</td><td>${n(m.score)}</td><td>${n(m.expected)}</td><td>${points(m.points)}</td><td>${when(m.lastAt)}</td><td>${looked("many", m.winner.id, m.from.map((p) => p.loser.id), m.lastAt)}</td></tr>`;
  return `<p class="muted">${esc(LOOKED_ABOUT)}</p>
<h2>One account that gains from several (${many.length})</h2><p class="muted">${esc(MANY_ABOUT)}</p>${missing(cut.many, FAIRPLAY.duel.pairs.many.read)}
<div class="card scroll"><table><tr><th>Winner</th><th>Accounts</th><th>Points won from each</th><th>Games</th><th>Points won</th><th>Points expected</th><th>Rank points gained</th><th>Last game</th><th></th></tr>
${many.length ? many.map(manyRow).join("") : `<tr><td colspan="9" class="muted">Nobody to show.</td></tr>`}</table></div>
<h2>One-sided pairs (${pairs.length})</h2><p class="muted">${esc(PAIRS_ABOUT)}</p>${missing(cut.pairs, FAIRPLAY.duel.pairs.read)}
<div class="card scroll"><table><tr><th>Winner</th><th>Other player</th><th>Games</th><th>Points won</th><th>Points expected</th><th>Standard deviations above</th><th>Rank points gained</th><th>Last game</th><th></th></tr>
${pairs.length ? pairs.map(row).join("") : `<tr><td colspan="9" class="muted">No pairs to show.</td></tr>`}</table></div>`;
}

/**
 * The case page's 1 v 1 level: where it stands, how far past its bar and how many games were read, with the press to work it out now. Why
 * and every number fold away, less what the case's own reason (`said`, just above on the page) says already.
 */
function duelLevelCard(v: DuelVerdict | null, games: CaseDetail["duels"], said: string): string {
  if (!v) return "";
  const top = v.signals.strongest;
  const past = v.level === "none" ? " · nothing past a bar" : top ? ` · ${timesBar(top.evidence, top.bar, v.level)}` : "";
  const why = v.reasons.filter((r) => !said.includes(r));
  return `<div class="card"><b>1 v 1 level: <span class="${v.level === "none" ? "" : v.level}">${esc(v.level)}</span></b>${past} · ${games.filter((g) => g.check).length} of ${games.length} games read
<form class="row" method="post"><button name="action" value="duel:weigh">Weigh their 1 v 1 games now</button></form>
<details><summary>The full numbers</summary>${why.length ? `${why.map(esc).join("<br>")}<br>` : ""}<span class="muted">${duelNumbers(v.signals)}</span></details></div>
${about(DUEL_ABOUT)}`;
}

/** One read of a 1 v 1 game's moves (the devices' or the deep check's): its summary, the human-move check, and every move. */
function duelReadHtml(title: string, r: DuelRead): string {
  const s = r.summary;
  const h = r.human;
  const secs = (ms: number | null) => (ms === null ? "–" : `${(ms / 1000).toFixed(1)} s`);
  const human = h
    ? `<br>Against a person at <b>${h.level}</b>${h.review ? ` (held down by their rating ${FAIRPLAY.duel.human.anchor.games} games before: a watch's level, and each move's "a person plays it" below. A review reads this game at the top of their ${h.review.pooled ? "record when pooled" : "rating"}, <b>${h.review.level}</b>${h.review.above ? ", past Maia's range" : ""}: ${h.review.priced ? `engine share p ${Math.round(100 * h.review.p)}% there over ${h.review.priced} moves priced` : "not priced there yet"})` : ""}: engine share p <b>${Math.round(100 * h.p)}%</b> · <b>${h.finds}</b> moves a person almost never finds · ${h.crit} critical moments · ${h.priced} moves priced by Maia · mistakes <b>${h.mistakes}</b> against ${h.expected} a person makes · think time (median) at critical moments <b>${secs(h.critMs)}</b>, the rest ${secs(h.restMs)} · page switches <b>${h.away}</b>`
    : "";
  const rows = r.moves.length
    ? `<details><summary>Moves</summary><div class="scroll"><table><tr><th>Ply</th><th>Pick</th><th>Engine's best</th><th>Rank</th><th>Loss</th><th>A person plays it</th><th>Think</th><th>Page switches</th></tr>${r.moves
        .map(
          (m) =>
            `<tr class="${m.find ? "review" : m.rank === 1 ? "hard" : ""}"><td>${m.ply + 1}</td><td>${esc(m.move)}${m.find ? " (a person almost never finds it)" : ""}</td><td>${esc(m.best)}</td><td>${m.rank}</td><td>${m.loss}</td><td>${m.person === undefined ? "–" : `${(100 * m.person).toFixed(1)}%`}</td><td>${(m.thinkMs / 1000).toFixed(1)} s${m.crit ? " (critical)" : ""}</td><td>${m.away ?? 0}</td></tr>`,
        )
        .join("")}</table></div></details>`
    : "";
  return `<br>${title}: near the engine's best on <b>${s.best}</b> of ${s.checked} moves checked · average loss <b>${s.avgLoss ?? "–"}</b> · plays like <b>${s.strength ?? "–"}</b>${human}${rows}`;
}

/** One ranked 1 v 1 game on the case page: who, how it ended, and the checks of the player's moves (the devices' and the deep check's). */
function duelCard(g: CaseDetail["duels"][number]): string {
  const ratings = g.rating !== null && g.opp !== null ? ` · rated ${g.rating} against ${g.opp}` : "";
  const head = `<b>1 v 1</b> ${esc(g.id.slice(0, 5))}${g.reported ? ' <span class="pill review">reported</span>' : ""} · ${when(g.endedAt)} · ${g.color === "w" ? "White" : "Black"} against <a href="/admin/fairplay/case/${esc(g.opponent.id)}">${esc(g.opponent.name)}</a>${ratings} · ${esc(controlLabel(duelControl(g.control)))} · ${esc(g.result)} (${esc(g.reason)}) · ${g.moves} plies`;
  const c = g.check;
  if (!c) return `<div class="card">${head}<br><span class="muted">Not checked yet.</span></div>`;
  const n = c.n;
  const by = c.src === "server" ? "The engine server (before Dec 1)" : c.src === "resident" ? "Our residents' program" : "Both devices, and our residents' program where they didn't agree";
  const counts = n ? ` · ${n.agreed ?? 0} agreed by both devices, ${n.ours ?? 0} scored by our program${n.builds ? ` (${n.builds} where the devices ran different builds)` : ""}, ${n.missing ?? 0} scored by nobody${c.sameDevice ? " (the two accounts share a device: our program scored every move)" : ""}` : "";
  const app = (v: string | undefined) => (v ? ` (app ${esc(v)})` : "");
  const lies = c.lies ? ` · <b>a device's numbers differed from ours on the same build</b>: this player's own on ${c.lies.own} moves${app(c.apps?.own)}, the other player's on ${c.lies.theirs}${app(c.apps?.theirs)}; never scored, since an honest phone can differ too` : "";
  const wait = c.want ? ` · <span class="pill">waiting for the deep check: ${esc(c.want)}</span>` : "";
  return `<div class="card">${head}<br>${by}${counts}${lies}${wait}${duelReadHtml("The judge's numbers", c)}${g.deep ? duelReadHtml("The deep check (the full network on our residents' host)", g.deep) : ""}</div>`;
}

/** A chat report's words for the review page: its lines and the rooms it couldn't read (chat-report.ts), or that they were deleted. */
function heldOf(r: { reason: string; line: string | null; lines: string | null }): Pick<CaseDetail["reports"][number], "lines" | "unread" | "wordsGone"> {
  const held = parseHeld(r.lines);
  if (held) return { lines: held.lines, ...(held.unread ? { unread: held.unread } : {}) };
  const chat = r.reason === FAIRPLAY.reports.typedReason || r.reason === FAIRPLAY.reports.chatReason;
  return chat && r.line === null ? { wordsGone: true } : {};
}

/**
 * A chat report's lines (chat-report.ts), oldest first, each with when and where it was said; a line of the global chat has Remove
 * (it leaves the chat for everyone: live-hub.ts chatRemove). None held, a room the server couldn't read then, or words deleted: says so.
 */
function heldLinesHtml(r: CaseDetail["reports"][number]): string {
  if (r.wordsGone) return `<div class="muted">Its words were deleted ${CHAT_MOD.keepDecisionsDays} days after the report.</div>`;
  if (!r.lines) return "";
  const room = (w: Where) => (w === "global" ? "the global chat" : w === "town" ? "the town square" : `match ${esc(r.match ?? "")}`);
  const unread = r.unread?.length ? `the server couldn't read ${r.unread.map(room).join(" or ")} when the report was made, so lines from there may be missing` : "";
  const remove = (l: HeldLine) =>
    l.where === "global" && typeof l.n === "number"
      ? ` <form class="inline" method="post" data-confirm="Remove this line from the global chat for everyone?"><input type="hidden" name="n" value="${l.n}"><button name="action" value="line:remove">Remove</button></form>`
      : "";
  if (!r.lines.length)
    return `<div class="muted">No typed lines held: ${unread || `the server had none of theirs from the last ${FAIRPLAY.reports.typedWindowMs / 60_000} minutes`}.</div>`;
  const lines = r.lines.map((l) => `<div>“${esc(l.text)}” <span class="muted">(said ${when(l.at)} in ${room(l.where)})</span>${remove(l)}</div>`).join("");
  return `${lines}${unread ? `<div class="muted">Also, ${unread}.</div>` : ""}`;
}

/** Rank Protection's line on a case (rank-protection.ts): the points their ban gave back, and any still waiting (the next run pays them). */
function pointsBackCard(p: CaseDetail["pointsBack"]): string {
  if (!p.matches && !p.waiting) return "";
  const waiting = p.waiting ? ` · <b>${p.waiting} more waiting</b> (paid by the next run; PAUSE_POINTS_BACK holds them)` : "";
  return `<div class="card" data-points-back="${p.points}">Rank Protection: <b>${p.points} rank points</b> given back to ${p.players} ${p.players === 1 ? "player" : "players"} over ${p.matches} ${p.matches === 1 ? "match" : "matches"}${waiting}</div>`;
}

/** A case's reason longer than this folds away under its status: the line above it says the same in plain words, and the log has it. */
const LONG_REASON = 160;
/** What each 1 v 1 check saw, in a person's words (caseLine), and the games it read. */
const DUEL_SEEN: Record<DuelReason, [string, (s: DuelVerdict["signals"]) => number]> = {
  games: ["moves an engine plays and people rarely do", (s) => s.slow?.games ?? s.runGames],
  "one game": ["moves an engine plays and people rarely do", () => 1],
  "games in a row": ["moves an engine plays and people rarely do", (s) => s.odds.run?.games ?? 2],
  "two games": ["moves an engine plays and people rarely do", () => 2],
  "past Maia's range": ["moves an engine plays and even top players rarely do", (s) => s.aboveRun?.games ?? s.above],
  "2nd/3rd choice": ["moves that are often an engine's second or third choice", (s) => s.games],
  "hard finds": ["hard moves found that people rarely find", (s) => s.games],
  timing: ["thinking times that don't fit the moves", (s) => s.games],
  "devices' numbers": ["numbers from their device that differ from ours", (s) => s.games],
};
const timesBar = (evidence: number, bar: number, level: string) => {
  const x = bar > 0 ? evidence / bar : 0;
  return x >= 1.05 ? `${x.toFixed(1)} times the ${level} bar of ${bar}` : `${x >= 1 ? "at" : "just under"} the ${level} bar of ${bar}`;
};

/**
 * The case page's first line, in plain words: what was seen, how far past its bar and over how many games, from the matches and 1 v 1
 * games since the case's last decision (as the levels read them: playerLevel, duelLevel); then the boss flag, reports, and what waits.
 */
export function caseLine(d: CaseDetail, flag: BossFlag | null, held: boolean, now: number): string {
  const lv = FAIRPLAY.levels;
  const since = d.case?.decided_at ?? 0;
  const said: string[] = [];
  const s = d.duel?.level !== "none" ? d.duel?.signals : undefined;
  if (d.duel && s?.strongest) {
    const [seen, of] = DUEL_SEEN[s.strongest.by];
    const n = of(s);
    said.push(`1 v 1: ${seen}, ${n < s.games ? `in ${n === 1 ? "one" : n} of ${s.games} games` : `over ${n} ${n === 1 ? "game" : "games"}`}, ${timesBar(s.strongest.evidence, s.strongest.bar, d.duel.level)}.`);
  }
  const inWindow = d.matches.filter((m) => m.playedAt > Math.max(since, now - lv.windowDays * 86_400_000));
  const recent = inWindow.slice(0, lv.windowMatches);
  const verdict = playerLevel(inWindow.map((m) => ({ ...m.summary, score: m.score, perf: m.perf, counted: m.counted, at: m.playedAt, ...(m.mode === "squads" ? { squads: m.summary.tally ?? null } : {}) })), now, lv);
  if (verdict.level !== "none") {
    const one = Math.max(0, ...recent.map((m) => m.score));
    const read = reviewAverage(inWindow, lv);
    const line =
      atReview(read, lv)
        ? `${averageLine(read, lv)}, ${timesBar(read.avg, lv.reviewAverage, "review")}`
        : one >= lv.watch
          ? `${recent.length === 1 ? "one match" : `the strongest of ${recent.length}`} scored ${one}, ${timesBar(one, lv.watch, "watch")}${verdict.reasons.filter((r) => r.startsWith(ROOM_LINE)).map((r) => `; ${r}`).join("")}`
          : verdict.reasons.filter((r) => r.startsWith(ROOM_LINE)).join("; ");
    const back = verdict.reasons.filter((r) => r.startsWith(HELD_LINE) || r.startsWith(WOULD_HOLD)).map((r) => `; ${r}`).join("");
    said.push(`Matches: ${line}${back}${verdict.level === "ban" ? `${line ? "; " : ""}past the engine pool's bar (${verdict.reasons.join("; ")})` : ""}.`);
  }
  const heldBack = d.log.filter((l) => l.at > since && l.by === "detection" && l.reason?.startsWith(HELD_LINE)).length;
  if (heldBack) said.push(`A review was held back after ${heldBack} ${heldBack === 1 ? "match" : "matches"} since the last decision.`);
  if (flag?.status === "flagged") said.push(flag.numbers ? `Boss battles: won ${flag.numbers.wins} of ${flag.numbers.battles}, where an honest player their strength expects about ${flag.numbers.expected}.` : "Boss battles: flagged.");
  if (!said.length) said.push(since ? `Nothing in their games since the last decision (${when(since)}) is past a bar.` : "Nothing in their games is past a bar.");
  const reports = d.reports.filter((r) => r.at > since);
  const cheating = new Set(reports.filter((r) => r.reason === "Cheating" && r.reporter.signedIn && r.at > now - FAIRPLAY.reports.shownDays * 86_400_000).map((r) => r.reporter.id)).size;
  const other = reports.filter((r) => r.reason !== "Cheating").length;
  if (cheating) said.push(`${cheating} signed-in ${cheating === 1 ? "player" : "players"} reported them for cheating in the last ${FAIRPLAY.reports.shownDays} days.`);
  if (other) said.push(`${other} ${other === 1 ? "report" : "reports"} of their name, their chat or something else.`);
  if (d.appeals.some((a) => a.status === "open")) said.push("An appeal waits for your answer.");
  if (held) said.push("A held prize waits for your decision.");
  return said.join(" ");
}

/** The full file (fairplay-file.ts): what every check says of the games stored, for a person to weigh; nothing acts on it. */
export function fileCard(s: StoredFile | null): string {
  const button = `<form class="row" method="post"><button name="action" value="file">${s?.file ? "Build it again now" : "Build the full file now"}</button></form>`;
  const intro = `<h2>The full file</h2><p class="muted">Every check, read over the newest ${FAIRPLAY.file.games} games of 1 v 1 and the newest ${FAIRPLAY.file.games} crowd matches. It's for you to weigh: nothing acts on it. The 1 v 1 checks leave out each game's first ${FAIRPLAY.file.skipMoves} judged moves, but an honest player who prepares longer openings can still read high. The total isn't known to say more than the strongest single check.</p>`;
  if (!s) return `${intro}<div class="card">No file. One is made when ${FAIRPLAY.file.reporters} different people report a player for cheating, when their case reaches review or the pool, or when their 1 v 1 games reach watch.${button}</div>`;
  const f = s.file;
  if (!f) return `${intro}<div class="card">Asked for ${when(s.askedAt)}: ${esc(s.why)}. ${s.triedAt ? "The last try failed." : `It waits its turn: every 15 minutes, up to ${FAIRPLAY.file.perRun} files are built.`}${button}</div>`;
  const n = (x: number, one: string, many: string) => `${x} ${x === 1 ? one : many}`;
  const rows = f.readings.map((r) => `<tr><td>${esc(r.name)}</td><td><b>${r.evidence}</b></td><td class="wrap">${esc(r.said)}</td><td>${when(r.from).slice(0, 10)} to ${when(r.to).slice(0, 10)}</td></tr>`).join("");
  return `${intro}<div class="card"><b>All together: ${f.sum}</b>${f.readings.length ? ` (${esc(inWords(f.sum))})` : ""} · built ${when(s.builtAt)} · ${esc(s.why)}${s.askedAt > (s.builtAt ?? 0) ? " · asked for again since" : ""}${(s.triedAt ?? 0) > (s.builtAt ?? 0) ? ` · a try ${when(s.triedAt)} failed` : ""}
<br>${n(f.games.duel, "game of 1 v 1", "games of 1 v 1")} and ${n(f.games.crowd, "crowd match", "crowd matches")} in it. Of those whose moves are still kept, the deep check has read ${f.games.deep}.
${rows ? `<div class="scroll"><table><tr><th>Check</th><th>Evidence</th><th>What it says</th><th>Games from</th></tr>${rows}</table></div>` : ""}
${f.missing.length ? `<p><b>Missing:</b> ${f.missing.map(esc).join(" ")}</p>` : ""}
<p class="muted">Evidence 3 is 20 to 1 for an engine, 0 says nothing, below 0 speaks for them. Checks of the same games are averaged, then different games are added.</p>${button}</div>`;
}

export function casePage(d: CaseDetail, note: string | null, chat: { block: ChatBlock | null; nameHeld: number | null; log: ChatLogRow[] }, bosses: { flag: BossFlag | null; battles: BossBattleRow[] } = { flag: null, battles: [] }, data = "", claus: ClausHold | null = null, present: ClausHold | null = null, now = Date.now(), file: StoredFile | null = null): string {
  const c = d.case;
  const openAppeal = d.appeals.find((a) => a.status === "open");
  // (Each question says what the button does to this player as their case stands.)
  const name = d.player.name;
  const emailed = d.player.signedIn ? ", and they're emailed" : "";
  const leaves = c?.status === "banned" ? " This lifts their ban." : c?.status === "pool" ? " This takes them out of the engine pool." : "";
  const banAsk = `Ban ${name}? They can't sign in${emailed}. Their opponents get back the rank points they lost to them, for good.${c?.status === "pool" ? leaves : ""}`;
  const clearAsk = `Clear ${name}?${c?.status === "banned" ? ` This lifts their ban${emailed}.` : c?.status === "review" ? ` This closes the review${emailed}.` : leaves || " This closes their case."}`;
  const decision = `<form class="row" method="post">${NO_ENTER}
  <input type="text" name="reason" placeholder="Reason (for the log; required)" required minlength="5">
  <input type="text" name="notice" placeholder="Note to the player (optional; in the email)">
  ${askButton("ban", "ban", "Ban (can't sign in)", banAsk)}${askButton("clear", "clear", "Clear", clearAsk)}
  ${askButton("", "watch", "Watch", `Put ${name} on watch?${leaves}`)}${askButton("", "review", "Review", `Put ${name} in review?${leaves} They're off the leaderboards and earn no play coins until you decide.`)}</form>`;
  const appealForm = openAppeal
    ? `<div class="card"><b>Open appeal</b> (${when(openAppeal.at)})<p>${esc(openAppeal.text)}</p><form class="row" method="post">${NO_ENTER}<input type="hidden" name="action" value="appeal"><input type="hidden" name="appeal" value="${openAppeal.id}">
  <input type="text" name="reply" placeholder="Reply to the player (required)" required minlength="5">${askButton("clear", "overturned", "Overturn (clear)", `Overturn ${name}'s ban? They can sign in again${emailed} your reply.`, { name: "outcome" })}${askButton("ban", "upheld", "Uphold the ban", `Uphold ${name}'s ban? It stands${emailed} your reply.`, { name: "outcome" })}</form></div>`
    : "";
  const match = (m: CaseDetail["matches"][number]) => {
    const s = m.summary;
    const head = `<b>${esc(m.mode)}</b> ${esc(m.lobby ?? "")} · ${when(m.playedAt)} · strength <b>${m.perf ?? "–"}</b> on ${m.counted} counted moves · score <b>${m.score}</b> (strength ${s.parts.perf}, jump ${s.parts.jump}, evidence ${s.parts.evidence ?? 0}, streak ${s.parts.streak}, time ${s.parts.time}, look-aways ${s.parts.away}) · level ${esc(m.level)}
  <br><span class="muted">avg loss ${s.avgLoss ?? "–"}, found ${s.found}/${s.counted}, run ${s.topStreak}; hard ${s.hardFinds}/${s.hard} (run ${s.hardStreak}); evidence ${s.evidence ?? "–"}; ${s.deepChecked ? `${Math.round((100 * (s.deepMatch ?? 0)) / s.deepChecked)}% near the engine's best (${s.deepMatch ?? 0}/${s.deepChecked}${s.deepExact === undefined ? "" : `, its very best ${s.deepExact}`})` : "not deep-checked"}; fast hard ${s.fastHard}; time vs difficulty ${s.timeCorr ?? "–"}; look-aways ${s.awayFound}/${s.awayMoves} found</span>`;
    const rows = m.moves
      ? `<div class="scroll"><table><tr><th>Move</th><th>Pick</th><th>Best</th><th>Loss</th><th>Crowd found</th><th>Near best</th><th>Think</th><th>Away</th><th>Deep</th><th>Counts</th></tr>${m.moves
          .map(
            (x) =>
              `<tr class="${x.counted ? (x.crowdRate !== null && x.crowdRate < FAIRPLAY.signals.hardShare ? "hard" : "") : "skip"}"><td>${esc(x.moveNo)}</td><td>${esc(x.pick)}</td><td>${esc(x.best)}</td><td>${x.loss}</td><td>${x.crowdRate === null ? `– (${x.crowd})` : `${Math.round(x.crowdRate * 100)}% of ${x.crowd}`}</td><td>${x.near}</td><td>${x.thinkS} s${x.premove ? " (premove)" : ""}</td><td>${x.away || ""}</td><td>${x.deepRank === null ? "" : x.deepRank === 1 ? "= engine" : `${x.deepNear ? "≈ engine: " : ""}#${x.deepRank} (${esc(x.deepBest)}), ${x.deepLoss} off`}</td><td>${x.counted ? "yes" : esc(x.skip)}</td></tr>`,
          )
          .join("")}</table></div>`
      : `<p class="muted">Moves deleted (kept ${FAIRPLAY.evidenceDays} days for flagged or reported players).</p>`;
    return `<div class="card">${head}${rows}</div>`;
  };
  const matches = `<h2>Matches (${d.matches.length})</h2>
<form class="row" method="post"><button name="action" value="deep">Check the counted moves with the engine server now</button></form>
<p class="muted">The button also sends their 20 newest 1 v 1 games (below) to the deep check on our residents' host, ahead of everything else; each takes a few minutes, and its read shows on the game once it's done.</p>
<p class="muted">Hard positions (fewer than ${Math.round(FAIRPLAY.signals.hardShare * 100)}% of the crowd found the best move) are in bold; grayed rows don't count (opening, forced, obvious, decided, power-up).</p>
${d.matches.map(match).join("") || '<p class="muted">No online matches recorded.</p>'}
`;
  // (The games that were read first, each part newest first.)
  const duels = `<h2>1 v 1 games (${d.duels.length})</h2>${duelLevelCard(d.duel, d.duels, c?.reason ?? "")}${[...d.duels.filter((g) => g.check), ...d.duels.filter((g) => !g.check)].map(duelCard).join("") || '<p class="muted">None kept.</p>'}
`;
  // (The games there are come first.)
  return `<p><a href="/admin/fairplay">← Fair play</a></p><h1>${esc(d.player.name)}</h1>
${note ? `<div class="card">${esc(note)}</div>` : ""}
<p class="muted">${esc(d.player.id)} · ${d.player.joinedAt === null ? "the account was deleted; its fair-play file is kept" : `${d.player.signedIn ? esc(d.player.email ?? "signed in, no email") : "guest"} · joined ${when(d.player.joinedAt)}`} · ${d.player.onlineMatches} online matches</p>
<div class="card sum">${esc(caseLine(d, bosses.flag, [claus, present].some((h) => h?.status === "held"), now))} <a href="#decide">Decide</a></div>
<div class="card">Status: <b class="${esc(c?.status ?? "")}">${esc(c?.status ?? "no case")}</b> ${c ? `· updated ${when(c.updated_at)}${c.decided_by ? ` · last decided by ${esc(c.decided_by)}` : ""}${(c.reason ?? "").length > LONG_REASON ? `<details><summary>The full reason</summary>${esc(c.reason)}</details>` : `<br>${esc(c.reason)}`}` : ""}</div>
${pointsBackCard(d.pointsBack)}
${d.player.joinedAt === null ? "" : fileCard(file)}
${d.matches.length ? matches + duels : duels + matches}
${bossCard(d.player.id, name, bosses)}
<h2>Reports (${d.reports.length})</h2>${d.reports.length ? `<p class="muted">A cheating report opens nothing by itself: it asks for the deep check, and only the games decide.</p><div class="card scroll"><table><tr><th>When</th><th>Reason</th><th>Match</th><th>By</th></tr>${d.reports
    .map((r) => `<tr><td>${when(r.at)}</td><td${r.line || r.lines || r.wordsGone ? ' class="wrap"' : ""}>${esc(r.reason)}${r.line ? `<div class="wrap">“${esc(r.line.text)}” <span class="muted">(said ${when(r.line.at)} in the town square)</span></div>` : ""}${heldLinesHtml(r)}</td><td>${esc(r.match ?? (r.line ? "town chat" : "profile"))}</td><td><a href="/admin/fairplay/case/${esc(r.reporter.id)}">${esc(r.reporter.name)}</a>${r.reporter.signedIn ? "" : " (guest)"}</td></tr>`)
    .join("")}</table></div>` : '<p class="muted">None.</p>'}
${d.sameDevice.length ? `<h2>Same device</h2><p>${d.sameDevice.map((u) => `<a href="/admin/fairplay/case/${esc(u.id)}">${esc(u.name)}</a> (${esc(u.status ?? "no case")})`).join(", ")}</p>` : ""}
<h2 id="decide">Decide</h2>
${appealForm}
${c?.status === "pool" ? `<div class="card"><b>In the engine pool</b>: they meet only other pooled players or bots, in every queue, and see nothing different. <form class="row" method="post">${NO_ENTER}<input type="text" name="reason" placeholder="Reason (optional)">${askButton("clear", "release", "Release", releaseAsk(name))}</form></div>` : ""}
${decision}
${clausCard(d.player.id, name, claus)}
${presentCard(d.player.id, name, present)}
${data ? `<h2>Account data</h2><div class="card">${data}</div>` : ""}
${chatSection(d.player.id, name, chat)}
<h2>Appeals</h2>${d.appeals.map((a) => `<div class="card">${when(a.at)} · <b>${esc(a.status)}</b>${a.decided_by ? ` by ${esc(a.decided_by)}` : ""}<p>${esc(a.text)}</p>${a.reply ? `<p class="muted">Reply: ${esc(a.reply)}</p>` : ""}</div>`).join("") || '<p class="muted">None.</p>'}
<h2>Log</h2><div class="card scroll"><table><tr><th>When</th><th>Action</th><th>By</th><th>Reason</th></tr>${d.log
    .map((l) => `<tr><td>${when(l.at)}</td><td>${esc(l.action)}</td><td>${esc(l.by)}</td><td class="wrap">${esc(l.reason)}</td></tr>`)
    .join("")}</table></div>`;
}
