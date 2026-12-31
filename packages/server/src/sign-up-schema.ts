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
  // (Wrong passwords this hour. `who` is a keyed hash, so a name someone typed is never kept: passwords.ts tryKeys.)
  `CREATE TABLE IF NOT EXISTS password_tries (
    who TEXT PRIMARY KEY,
    n INTEGER NOT NULL,
    since INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS password_tries_since ON password_tries (since)`,
];

/** Emails typed at sign-up and not confirmed, and the step that gets an account back by one (typed-emails.ts). */
export const TYPED_EMAILS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS typed_emails (
    user_id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS typed_emails_email ON typed_emails (email)`,
  `CREATE TABLE IF NOT EXISTS email_claims (
    token_hash TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    google_sub TEXT,
    at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS email_claims_email ON email_claims (email)`,
  // (Wrong usernames typed for an address in a day.)
  `CREATE TABLE IF NOT EXISTS claim_tries (
    email TEXT PRIMARY KEY,
    n INTEGER NOT NULL,
    since INTEGER NOT NULL
  )`,
];

export const SIGN_UP_COLUMNS = [
  // (When the account's password was set, NULL: it has none. The password itself is only in `passwords`.)
  // (Then, once: the old age question's answers go, as nothing reads them since Dec 24.)
  { table: "users", column: "pass_at", type: "INTEGER", then: ["UPDATE users SET age_ok_at = NULL WHERE age_ok_at IS NOT NULL"] },
  // (When it used its one name change. NULL: not yet.)
  { table: "users", column: "name_changed_at", type: "INTEGER" },
  // (1: it has yet to pick its username, as an account Google or an emailed code made, or after a moderator's reset. NULL: it has one.)
  { table: "users", column: "pick_name", type: "INTEGER" },
];
