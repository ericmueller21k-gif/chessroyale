/**
 * Santa's prize held for a person's look (santa-match.ts, Dec 18). One table, `claus_crate_holds`: one row per account
 * (PRIMARY KEY (user_id)), its held win: the match (the grant's source when released), when, why, and how it was decided
 * (`status`: "held", then "granted" or "void"). In its own file so the schema's list (accounts.ts) needn't load the match's code.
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
];
