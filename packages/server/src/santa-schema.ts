/**
 * Santa's prize held for a person's look (santa-match.ts, Dec 18). One table, `claus_crate_holds`: one row per account
 * (PRIMARY KEY (user_id)), its held win: the match (the grant's source when released), when, why, and how it was decided
 * (`status`: "held", then "granted" or "void"). In its own file so the schema's list (accounts.ts) needn't load the match's code.
 *
 * And `santa_matches` (Dec 19, the review of #1542, S1): one row per match an account started, for its two limits (SANTA_MATCH.atOnce,
 * perDay): the lobby's code (empty while it's being made), when, and when the server saw it over (`over_at`: null while it may be on).
 * Rows older than a day go as the account starts its next.
 */
export const SANTA_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS claus_crate_holds (
    user_id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL,
    held_at INTEGER NOT NULL,
    why TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'held',
    decided_at INTEGER,
    decided_by TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS santa_matches (
    user_id TEXT NOT NULL,
    lobby TEXT NOT NULL DEFAULT '',
    at INTEGER NOT NULL,
    over_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS santa_matches_user ON santa_matches (user_id, at)`,
];
