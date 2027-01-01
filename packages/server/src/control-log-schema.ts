/**
 * The Control Room's own tables (Dec 31; control-acts.ts, control-read.ts), apart so the schema's list (accounts.ts) needn't load its code.
 *
 * `control_log`: one row per act (a gift, a take, something put back, an undo), written in the same batch as its ledger op and keyed by
 * that op's id, and never changed or deleted (the triggers). `account`: the player's random ledger id, never their account id or name, so a
 * deleted account's rows name nobody. `gifts`, `coins`, `things` and `counts` are what a day's limits add up (settings.ts CONTROL_GIFTS); `past`: 1
 * when an admin said to go past one. `undoes`: the act it undoes, or the ledger op whose loss it puts back. `asked`: who prepared
 * it, when an admin said yes to what Claude had waiting.
 *
 * `control_why`: the reason typed for each act. It may name someone, so it's apart from the log and goes with the account; until then no one
 * can change or delete it (the triggers: a delete is refused while the account has its ledger id, which goes in the same batch, first).
 *
 * `control_waiting`: what Claude prepared and an admin has to say yes to. `status`: waiting, yes or no.
 */
export const CONTROL_LOG_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS control_log (
    id TEXT PRIMARY KEY,
    at INTEGER NOT NULL,
    by TEXT NOT NULL,
    account TEXT NOT NULL,
    act TEXT NOT NULL,
    says TEXT NOT NULL,
    gifts INTEGER NOT NULL DEFAULT 0,
    coins INTEGER NOT NULL DEFAULT 0,
    things INTEGER NOT NULL DEFAULT 0,
    counts INTEGER NOT NULL DEFAULT 0,
    past INTEGER NOT NULL DEFAULT 0,
    undoes TEXT,
    asked TEXT,
    device TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS control_log_by ON control_log (by, at)`,
  `CREATE INDEX IF NOT EXISTS control_log_at ON control_log (at)`,
  `CREATE INDEX IF NOT EXISTS control_log_account ON control_log (account, at)`,
  `CREATE INDEX IF NOT EXISTS control_log_undoes ON control_log (undoes)`,
  `CREATE TABLE IF NOT EXISTS control_why (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    why TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS control_why_user ON control_why (user_id)`,
  `CREATE TABLE IF NOT EXISTS control_waiting (
    id TEXT PRIMARY KEY,
    at INTEGER NOT NULL,
    by TEXT NOT NULL,
    user_id TEXT NOT NULL,
    act TEXT NOT NULL,
    why TEXT NOT NULL,
    status TEXT NOT NULL,
    decided_at INTEGER,
    decided_by TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS control_waiting_status ON control_waiting (status, at)`,
  `CREATE INDEX IF NOT EXISTS control_waiting_user ON control_waiting (user_id)`,
];

const refuse = (name: string, on: string, table: string, when = "") =>
  `CREATE TRIGGER IF NOT EXISTS ${name} BEFORE ${on} ON ${table} ${when}BEGIN SELECT RAISE(ABORT, 'the Control Room''s log is append-only'); END`;
export const CONTROL_LOG_TRIGGERS = [
  refuse("control_log_no_update", "UPDATE", "control_log"),
  refuse("control_log_no_delete", "DELETE", "control_log"),
  refuse("control_why_no_update", "UPDATE", "control_why"),
  refuse("control_why_no_delete", "DELETE", "control_why", "WHEN EXISTS (SELECT 1 FROM ledger_accounts WHERE user_id = OLD.user_id) "),
];
