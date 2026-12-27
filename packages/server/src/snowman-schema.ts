/**
 * The Abominable Snowman's side quest's tables (snowman-quest.ts, Dec 21), the first two each as Santa's (santa-schema.ts), in their own file so
 * the schema's list (accounts.ts) needn't load the quest's code. His wall needs no table: it's broken once its ledger op is in.
 *
 * `snowman_prize_holds`: one row per account (PRIMARY KEY (user_id)), a win whose golden present waits for a person's look: the match
 * (the grant's source when released), when, why, and how it was decided (`status`: "held", then "granted" or "void").
 *
 * `snowman_matches`: one row per match an account started, for its two limits (SNOWMAN_MATCH.atOnce, perDay): the lobby's code (empty
 * while it's being made), when, and when the server saw it over (`over_at`: null while it may be on).
 *
 * `snowman_champion_shown` (Dec 27): one row per account that has watched the opening of the champion its golden present gave, so it plays
 * once. (Which champion it gave is in the ledger, in the present's own op.)
 */
export const SNOWMAN_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS snowman_prize_holds (
    user_id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL,
    held_at INTEGER NOT NULL,
    why TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'held',
    decided_at INTEGER,
    decided_by TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS snowman_matches (
    user_id TEXT NOT NULL,
    lobby TEXT NOT NULL DEFAULT '',
    at INTEGER NOT NULL,
    over_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS snowman_matches_user ON snowman_matches (user_id, at)`,
  `CREATE TABLE IF NOT EXISTS snowman_champion_shown (
    user_id TEXT PRIMARY KEY,
    shown_at INTEGER NOT NULL
  )`,
];
