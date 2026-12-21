import { SANTA_MATCH } from "@chessroyale/core";
import { opKeys } from "./ledger.ts";

/**
 * Santa's prize held for a person's look (santa-match.ts, Dec 18). One table, `claus_crate_holds`: one row per account
 * (PRIMARY KEY (user_id)), its held win: the match (the grant's source when released), when, why, and how it was decided
 * (`status`: "held", then "granted" or "void"). In its own file so the schema's list (accounts.ts) needn't load the match's code.
 * Since Dec 21 also a clean win with no run through the maze behind it yet (`status` "waiting", then "granted" once a save proves one, or
 * "held"), with `run_at`: the saved run's stamp as its match was asked for (santa-run.ts SantaRun.at).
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

/** Added Dec 21 (accounts.ts COLUMNS). */
export const SANTA_COLUMNS = [{ table: "claus_crate_holds", column: "run_at", type: "INTEGER" }];

/** The Claus Crate's ledger ops, as a range of their keys (ledger.ts opKeys.clausCrate: its prefix, then the account's ledger id). */
const CLAUS_OP = (opKeys.clausCrate as (account: string) => string)("");
const CLAUS_OP_END = CLAUS_OP.slice(0, -1) + String.fromCharCode(CLAUS_OP.charCodeAt(CLAUS_OP.length - 1) + 1);

/**
 * Santa unlocked for every account that won its Claus Crate before Dec 21 (santa-match.ts writes it with the crate since): one row each in
 * `boss_unlocks`, kept if there. Run with the statements after the columns (accounts.ts AFTER_COLUMNS), each time the schema changes: a
 * range of the ledger's own key, its Claus Crate ops alone, so it stays cheap. A deleted account's ledger id is gone, so its op names
 * nobody and unlocks nothing.
 */
export const SANTA_UNLOCK_BACKFILL = `INSERT OR IGNORE INTO boss_unlocks (user_id, boss, at) SELECT a.user_id, '${SANTA_MATCH.boss}', l.created_at FROM ledger l JOIN ledger_accounts a ON a.account = l.account WHERE l.op_id >= '${CLAUS_OP}' AND l.op_id < '${CLAUS_OP_END}' AND l.leg = 0`;
