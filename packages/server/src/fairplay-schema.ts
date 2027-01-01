/**
 * Fair play's tables in D1 (made with the rest of the schema in accounts.ts; see fairplay.ts for what they hold). Nothing from the
 * server's own files at run time, so accounts.ts can include it without a cycle.
 */
import type { Stmt } from "./accounts.ts";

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
  // The two-game rule (Jan 1, 2027; duelRelevel): players whose next 1 v 1 games our program reads first, as soon as they end. Nobody is
  // told and nothing else reads it. Gone once their newest games no longer stand out, and with the account.
  `CREATE TABLE IF NOT EXISTS fairplay_duel_noticed (
    user_id TEXT PRIMARY KEY,
    at INTEGER NOT NULL
  )`,
  // The pairs tab's rows an admin has looked at (fairplay-pairs.ts; Jan 1), and the last game they saw (`at`), so only games after it
  // count on that list: `pair`, two accounts (`a` before `b`); `many`, an account that gains from several (`a`) and each other account its
  // row named (`b`). Once it's past the tab's window the next press forgets it; either account's deletion does too.
  `CREATE TABLE IF NOT EXISTS fairplay_looked (
    list TEXT NOT NULL,
    a TEXT NOT NULL,
    b TEXT NOT NULL,
    at INTEGER NOT NULL,
    by TEXT NOT NULL,
    PRIMARY KEY (list, a, b)
  )`,
  // The full file (Jan 1, 2027; fairplay-file.ts): one row a player, asked for (`why`, `asked_at`) and built (`built_at`, `file`: anticheat's
  // FullFile as JSON; null until the schedule builds it). For a person's eyes only; no level or case reads it. Gone with the account.
  `CREATE TABLE IF NOT EXISTS fairplay_files (
    user_id TEXT PRIMARY KEY,
    why TEXT NOT NULL,
    asked_at INTEGER NOT NULL,
    built_at INTEGER,
    waiting INTEGER NOT NULL DEFAULT 0,
    file TEXT
  )`,
  // The deep re-check's daily budget (fairplay-deep.ts): searches made each day (a day's key; "<day>:1v1": 1 v 1's share of it;
  // "<day>:look": those made for the crowd's one look, against its share, deep.lookShare).
  `CREATE TABLE IF NOT EXISTS fairplay_budget (
    day TEXT PRIMARY KEY,
    searches INTEGER NOT NULL
  )`,
  // HunChess AntiCheat's silent pool (Dec 2; fairplay-pool.ts): a pooled player's row beside their `pool` case (when, a second pooling,
  // the lock, the detection that pooled them, their ranked 1 v 1 record when pooled and the level their pool games are read at); and the
  // events Rank Protection reads (a game a release undid: 'undone') and where the crowd's one look ended, or which pool matches 1 v 1's release left unread ('look'). Indexed by player and by opponent: an account's deletion
  // clears both (the #1139 review's m6).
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

/** SQL: the account in `column` isn't in the engine pool (public leaderboards and percentiles leave pooled accounts out). */
export const NOT_POOLED = (column: string) => `${column} NOT IN (SELECT user_id FROM fairplay_cases WHERE status = 'pool')`;

/** An open appeal's reply when a person lifts its ban with no note for the player (fairplay.ts setCase). */
export const APPEAL_LIFTED = "A person lifted the ban on your account.";

/**
 * A banned or pooled account's sign-in identities (`identities`, hashed: identityHashes), kept as they come to it: an email or Google id
 * added to it, Google bringing an email (accounts.ts signInWithIdentity; the #1169 review's S3). setCase keeps the ones it has as the
 * case opens; nothing here for any other account.
 */
export function keepIdentities(userId: string, now: number, identities: readonly (readonly [string, string])[]): Stmt[] {
  return identities.map(([kind, hash]) => ({
    sql: "INSERT OR IGNORE INTO fairplay_identities (kind, hash, user_id, at) SELECT ?2, ?3, ?1, ?4 WHERE EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ?1 AND status IN ('banned', 'pool'))",
    params: [userId, kind, hash, now],
  }));
}

