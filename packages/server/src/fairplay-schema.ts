/**
 * Fair play's tables in D1 (made with the rest of the schema in accounts.ts; see fairplay.ts for what they hold), and
 * the statements that move a guest's file to the account it signs in to. Nothing from the server's own files at run
 * time but fairplay-bosses.ts (which has none of its own), so accounts.ts can include it without a cycle.
 */
import { FAIRPLAY } from "@chessroyale/core";
import type { Stmt } from "./accounts.ts";
import { bossMoves } from "./fairplay-bosses.ts";

// A banned (or deleted in review) account's sign-in identities (hashed: a normalized email, a Google id), so a new
// account made with the same one is banned too (or goes to review). Each owner has its own row, so clearing one
// account forgets only its rows while another's ban with the same identity still catches it
// (docs/decisions/2026-10-16-integrity-followups.md).
const IDENTITIES = `CREATE TABLE IF NOT EXISTS fairplay_identities (
    kind TEXT NOT NULL,
    hash TEXT NOT NULL,
    user_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (kind, hash, user_id)
  )`;

/**
 * Until Oct 16, 2026 fairplay_identities was keyed by the identity alone (one owner each): a table from then is rebuilt
 * once with the owner in its key, its rows kept, in one batch (ensureSchema, accounts.ts).
 */
export const IDENTITIES_REKEY: Stmt[] = [
  "ALTER TABLE fairplay_identities RENAME TO fairplay_identities_old",
  IDENTITIES,
  "INSERT INTO fairplay_identities (kind, hash, user_id, at) SELECT kind, hash, user_id, at FROM fairplay_identities_old",
  "DROP TABLE fairplay_identities_old",
].map((sql) => ({ sql, params: [] }));

export const FAIRPLAY_SCHEMA = [
  // One row per player with a fair-play case: watched, in review, banned or cleared, and who decided what last.
  `CREATE TABLE IF NOT EXISTS fairplay_cases (
    user_id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    reason TEXT,
    opened_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    decided_at INTEGER,
    decided_by TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS fairplay_cases_status ON fairplay_cases (status, updated_at)`,
  // Every change to a case, with who made it and why (detection, reports, an admin, the automated reviewer).
  `CREATE TABLE IF NOT EXISTS fairplay_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    action TEXT NOT NULL,
    by TEXT NOT NULL,
    reason TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS fairplay_log_user ON fairplay_log (user_id, at)`,
  `CREATE INDEX IF NOT EXISTS reports_target ON reports (target, at)`,
  // One row per player per online match: the match's fair-play signals and score (core/fairplay.ts), kept as the
  // player's history; `moves` (every judged pick, as JSON) is evidence, kept until `keep_until` (see fairplay.ts).
  `CREATE TABLE IF NOT EXISTS fairplay_matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    lobby TEXT,
    mode TEXT NOT NULL,
    played_at INTEGER NOT NULL,
    counted INTEGER NOT NULL,
    perf INTEGER,
    score REAL NOT NULL,
    level TEXT NOT NULL,
    summary TEXT NOT NULL,
    moves TEXT,
    keep_until INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS fairplay_matches_user ON fairplay_matches (user_id, played_at)`,
  `CREATE INDEX IF NOT EXISTS fairplay_matches_keep ON fairplay_matches (keep_until)`,
  IDENTITIES,
  // A coarse device marker (a random id in a cookie, no fingerprinting): which accounts played online from it.
  `CREATE TABLE IF NOT EXISTS fairplay_devices (
    device TEXT NOT NULL,
    user_id TEXT NOT NULL,
    first_seen INTEGER NOT NULL,
    last_seen INTEGER NOT NULL,
    PRIMARY KEY (device, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS fairplay_devices_user ON fairplay_devices (user_id)`,
  // Appeals against a ban, for a person (never the automated reviewer) to decide.
  `CREATE TABLE IF NOT EXISTS fairplay_appeals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    text TEXT NOT NULL,
    status TEXT NOT NULL,
    decided_at INTEGER,
    decided_by TEXT,
    reply TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS fairplay_appeals_status ON fairplay_appeals (status, at)`,
  // Ranked 1 v 1's level (fairplay-duel.ts duelRelevel): one row per player at watch or review, their score and the numbers behind it
  // (JSON: reasons, signals, parts), for the review page's 1 v 1 tab. Gone when their level is none again, and with the account.
  `CREATE TABLE IF NOT EXISTS fairplay_duel (
    user_id TEXT PRIMARY KEY,
    level TEXT NOT NULL,
    score REAL NOT NULL,
    verdict TEXT NOT NULL,
    at INTEGER NOT NULL
  )`,
  // Ranked 1 v 1's human-move check (fairplay-duel.ts): each player's hidden rating and deviation before each of their last
  // FAIRPLAY.duel.human.anchor.games checked games ([rating, deviation], oldest first: JSON), so the level a game is read against is who
  // they were that many games before, whatever games were purged since. Gone with the account; a guest's moves with it.
  `CREATE TABLE IF NOT EXISTS fairplay_duel_trail (
    user_id TEXT PRIMARY KEY,
    trail TEXT NOT NULL
  )`,
  // The deep re-check's daily budget (fairplay-deep.ts): searches made each day (a day's key; "<day>:1v1": 1 v 1's share of it).
  `CREATE TABLE IF NOT EXISTS fairplay_budget (
    day TEXT PRIMARY KEY,
    searches INTEGER NOT NULL
  )`,
  // HunChess AntiCheat's silent pool (Dec 2; fairplay-pool.ts): a pooled player's row beside their `pool` case (when, a second pooling,
  // the lock, the detection that pooled them, their ranked 1 v 1 record when pooled and the level their pool games are read at); and the
  // events Rank Protection reads (a game a release undid). Indexed by player and by opponent: a guest's sign-in and an account's deletion
  // move or clear both (the #1139 review's m6).
  `CREATE TABLE IF NOT EXISTS anticheat_pool (
    user_id TEXT PRIMARY KEY,
    since INTEGER NOT NULL,
    again INTEGER NOT NULL DEFAULT 0,
    locked_at INTEGER,
    mode TEXT,
    snap TEXT,
    snap_at INTEGER,
    level REAL,
    above INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS anticheat_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at INTEGER NOT NULL,
    kind TEXT NOT NULL,
    user_id TEXT NOT NULL,
    game TEXT,
    opp TEXT,
    points INTEGER,
    detail TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS anticheat_events_kind ON anticheat_events (kind, at)`,
  // (Rank Protection's listing asks whether a release undid one player's game: rank-protection.ts.)
  `CREATE INDEX IF NOT EXISTS anticheat_events_user ON anticheat_events (user_id, kind, game)`,
  `CREATE INDEX IF NOT EXISTS anticheat_events_opp ON anticheat_events (opp)`,
  // Rank Protection's points back (Dec 2; rank-protection.ts): one row per player, ranked match and player a person banned, for what that
  // banned player cost them there (two banned players in one 50 v 50 each owe their own: the review of #1143, 2). Listed in the ban's own
  // write (again by the schedule for a day, or as a kept case's account is deleted), paid once (`paid_at`, the paying try's `nonce`),
  // shown to the player once (`seen_at`). `points`: what comes back (0 once paid if they had no ladder to give it to). `cheater`: the
  // banned account (the key's last part; the case page's total; never shown to the player, never in their download; null once a
  // paid row's banned account is deleted, which the key allows: a unique index treats each null as its own).
  `CREATE TABLE IF NOT EXISTS rank_protection (
    user_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    match TEXT NOT NULL,
    cheater TEXT,
    points INTEGER NOT NULL,
    listed_at INTEGER NOT NULL,
    paid_at INTEGER,
    nonce TEXT,
    seen_at INTEGER
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS rank_protection_key ON rank_protection (user_id, mode, match, cheater)`,
  `CREATE INDEX IF NOT EXISTS rank_protection_cheater ON rank_protection (cheater)`,
  `CREATE INDEX IF NOT EXISTS rank_protection_due ON rank_protection (listed_at) WHERE paid_at IS NULL`,
];

const DAY = 86_400_000;

/** SQL: the account in `column` isn't in the engine pool (public leaderboards and percentiles leave pooled accounts out). */
export const NOT_POOLED = (column: string) => `${column} NOT IN (SELECT user_id FROM fairplay_cases WHERE status = 'pool')`;

/** An open appeal's reply when a person lifts its ban with no note for the player (fairplay.ts setCase). */
export const APPEAL_LIFTED = "A person lifted the ban on your account.";

/** A case's status as a strength, in SQL, to keep the stricter of two: banned, the engine pool, review, watch, then the rest. */
const strength = (status: string) => `CASE ${status} WHEN 'banned' THEN 4 WHEN 'pool' THEN 3 WHEN 'review' THEN 2 WHEN 'watch' THEN 1 ELSE 0 END`;

/**
 * A banned or pooled account's sign-in identities (`identities`, hashed: identityHashes), kept as they come to it: a guest's row merged into
 * the account (fairPlayMoves), a pooled guest signing up in place, Google bringing an email (accounts.ts signInWithIdentity; the #1169
 * review's S3). setCase keeps the ones it has as the case opens; nothing here for any other account.
 */
export function keepIdentities(userId: string, now: number, identities: readonly (readonly [string, string])[]): Stmt[] {
  return identities.map(([kind, hash]) => ({
    sql: "INSERT OR IGNORE INTO fairplay_identities (kind, hash, user_id, at) SELECT ?2, ?3, ?1, ?4 WHERE EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ?1 AND status IN ('banned', 'pool'))",
    params: [userId, kind, hash, now],
  }));
}

/**
 * A guest's fair-play file joins the account it signs in to: the statements, for the sign-in's one batch, run once the
 * guest's results are the account's and before its rating is worked out again. So signing in never sheds a case
 * (docs/decisions/2026-10-16-integrity-followups.md):
 *   - the guest's case, if open or a ban, takes over the account's when it's stricter, with a line in the log saying
 *     so. A guest's decision never becomes the account's: the account keeps its own decision (decided_at, decided_by)
 *     and opening date, or has none, unless a ban comes in, as when a case of its own is raised. What a person weighed
 *     stays weighed, and nothing the guest went through sets aside the account's evidence. A guest's cleared or closed
 *     case doesn't move;
 *   - the guest's log joins the account's with each action marked "guest …" ("guest cleared"): readable as the
 *     guest's, and never the account's own clearing (banCheck's line);
 *   - the guest's judged matches, appeals, device markers, boss battles (weighed again) and boss flag (unless the account has its own)
 *     and reports (made and about it) become the account's; a
 *     report between the two goes (it's the same person), and so does the guest's open appeal when the account has one
 *     open (one at a time: the account's case is the one kept);
 *   - then what setCase does as a case opens: a guest's open case keeps the account's evidence the full time and queues
 *     it for the deep re-check; the account in review or banned has its online results of the last holdBackDays held,
 *     banned all of them, and a ban or the pool keeps its sign-in identities (`identities`, hashed: identityHashes; the pool's since
 *     Fable 1.4, fairplay.ts linkPooled).
 * A guest has no identities of its own (it has no email or Google account), so fair play keeps none for it.
 */
export function fairPlayMoves(from: string, to: string, now: number, identities: readonly [string, string][]): Stmt[] {
  const s = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
  const hasCase = (id: "?1" | "?2", statuses: string) => `EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ${id} AND status IN (${statuses}))`;
  return [
    s(
      `INSERT INTO fairplay_log (user_id, at, action, by, reason) SELECT ?1, ?3, 'merged', 'sign-in',
         'a guest account with a ' || status || ' case signed in to this account; its records moved here' FROM fairplay_cases WHERE user_id = ?2`,
      to,
      from,
      now,
    ),
    s(
      `INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at, decided_at, decided_by)
       SELECT ?1, status, reason, opened_at, updated_at, CASE WHEN status = 'banned' THEN decided_at END, CASE WHEN status = 'banned' THEN decided_by END
       FROM fairplay_cases WHERE user_id = ?2 AND status IN ('watch', 'review', 'pool', 'banned')
       ON CONFLICT (user_id) DO UPDATE SET status = excluded.status, reason = excluded.reason, updated_at = MAX(updated_at, excluded.updated_at),
         decided_at = CASE WHEN excluded.status = 'banned' THEN excluded.decided_at ELSE decided_at END,
         decided_by = CASE WHEN excluded.status = 'banned' THEN excluded.decided_by ELSE decided_by END
       WHERE ${strength("excluded.status")} > ${strength("fairplay_cases.status")}`,
      to,
      from,
    ),
    s("DELETE FROM fairplay_appeals WHERE user_id = ?2 AND status = 'open' AND EXISTS (SELECT 1 FROM fairplay_appeals WHERE user_id = ?1 AND status = 'open')", to, from),
    s("UPDATE fairplay_log SET user_id = ?1, action = 'guest ' || action WHERE user_id = ?2", to, from),
    ...["fairplay_matches", "fairplay_appeals", "anticheat_events"].map((t) => s(`UPDATE ${t} SET user_id = ?1 WHERE user_id = ?2`, to, from)),
    // (HunChess AntiCheat, fairplay-pool.ts: a guest's pool row comes with its case when the account has none; the events name the account.)
    s("UPDATE anticheat_events SET opp = ?1 WHERE opp = ?2", to, from),
    s(
      `INSERT OR IGNORE INTO anticheat_pool (user_id, since, again, locked_at, mode, snap, snap_at, level, above)
       SELECT ?1, since, again, locked_at, mode, (SELECT json_object('rating', rating, 'rd', rd, 'ladder', ladder, 'peak', peak, 'streak', streak) FROM ranked_1v1 WHERE user_id = ?1), ?3, NULL, NULL
       FROM anticheat_pool WHERE user_id = ?2`,
      to,
      from,
      now,
    ),
    s("DELETE FROM anticheat_pool WHERE user_id = ?", from),
    // (Rank Protection's give-backs, rank-protection.ts: the guest's become the account's, one a match; a ban's list names the account.)
    s("UPDATE OR IGNORE rank_protection SET user_id = ?1 WHERE user_id = ?2", to, from),
    s("DELETE FROM rank_protection WHERE user_id = ?", from),
    s("UPDATE OR IGNORE rank_protection SET cheater = ?1 WHERE cheater = ?2", to, from),
    s("DELETE FROM rank_protection WHERE cheater = ? AND paid_at IS NULL", from),
    s("INSERT OR IGNORE INTO fairplay_devices (device, user_id, first_seen, last_seen) SELECT device, ?1, first_seen, last_seen FROM fairplay_devices WHERE user_id = ?2", to, from),
    s("DELETE FROM fairplay_devices WHERE user_id = ?", from),
    s("UPDATE reports SET reporter = ?1 WHERE reporter = ?2", to, from),
    s("UPDATE reports SET target = ?1 WHERE target = ?2", to, from),
    s("DELETE FROM reports WHERE reporter = ?1 AND target = ?1", to),
    s(
      `UPDATE fairplay_matches SET keep_until = MAX(COALESCE(keep_until, 0), ?3), deep_queued = CASE WHEN deep_done = 1 THEN deep_queued ELSE 1 END
       WHERE user_id = ?1 AND moves IS NOT NULL AND ${hasCase("?2", "'watch', 'review', 'pool', 'banned'")}`,
      to,
      from,
      now + FAIRPLAY.evidenceDays * DAY,
    ),
    s("DELETE FROM fairplay_cases WHERE user_id = ?", from),
    s(
      `UPDATE results SET held = 1 WHERE user_id = ?1 AND online = 1
         AND ((played_at >= ?2 AND ${hasCase("?1", "'review', 'banned'")}) OR ${hasCase("?1", "'banned'")})`,
      to,
      now - FAIRPLAY.holdBackDays * DAY,
    ),
    ...keepIdentities(to, now, identities),
    // The boss results guard's battles and flag (fairplay-bosses.ts): the account's, to weigh again with its own.
    ...bossMoves(from, to),
    // (A guest's 1 v 1 level, unless the account has its own: worked out again after its next check.)
    s("UPDATE OR IGNORE fairplay_duel SET user_id = ?1 WHERE user_id = ?2", to, from),
    s("DELETE FROM fairplay_duel WHERE user_id = ?", from),
    s("UPDATE OR IGNORE fairplay_duel_trail SET user_id = ?1 WHERE user_id = ?2", to, from),
    s("DELETE FROM fairplay_duel_trail WHERE user_id = ?", from),
  ];
}
