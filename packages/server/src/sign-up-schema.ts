/**
 * The tables and columns of usernames and passwords (Dec 24: names.ts, passwords.ts). Its own file with no imports, as accounts.ts builds the
 * schema while it loads.
 */
export const NAMES_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS name_keys (
    key TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS name_keys_user ON name_keys (user_id)`,
];

export const PASSWORDS_SCHEMA = [
  // (`key_id` names the key that sealed `hash`, so the key can be changed: keyId below. Never the key.)
  `CREATE TABLE IF NOT EXISTS passwords (
    user_id TEXT PRIMARY KEY,
    hash TEXT NOT NULL,
    key_id TEXT NOT NULL,
    set_at INTEGER NOT NULL
  )`,
  // (Wrong passwords this hour. `who` is a keyed hash, so a name someone typed is never kept: tryKey below.)
  `CREATE TABLE IF NOT EXISTS password_tries (
    who TEXT PRIMARY KEY,
    n INTEGER NOT NULL,
    since INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS password_tries_since ON password_tries (since)`,
];

export const SIGN_UP_COLUMNS = [
  // (When the account's password was set, NULL: it has none. The password itself is only in `passwords`.)
  { table: "users", column: "pass_at", type: "INTEGER" },
  // (When it used its one name change. NULL: not yet.)
  { table: "users", column: "name_changed_at", type: "INTEGER" },
  // (1: it has yet to pick its username, as an account Google or an emailed code made, or after a moderator's reset. NULL: it has one.)
  { table: "users", column: "pick_name", type: "INTEGER" },
];
