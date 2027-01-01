/**
 * The Control Room's own tables (control-passkeys.ts; docs/areas/control-room.md).
 * - control_keys: an admin's devices, each a passkey's public half. A removed one stays, with when and by which device.
 * - control_asks: the server's one-time questions still waiting for a passkey, by the hash of the question; `what`, the exact request a yes is for.
 * - control_codes: the set-up codes used, by hash, so none works twice.
 */
export const CONTROL_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS control_keys (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    alg INTEGER NOT NULL,
    public_key TEXT NOT NULL,
    counter INTEGER NOT NULL DEFAULT 0,
    added_at INTEGER NOT NULL,
    added_by TEXT NOT NULL,
    used_at INTEGER,
    removed_at INTEGER,
    removed_by TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS control_keys_user ON control_keys (user_id)`,
  `CREATE TABLE IF NOT EXISTS control_asks (
    hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    what TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS control_codes (
    hash TEXT PRIMARY KEY,
    used_at INTEGER NOT NULL
  )`,
];
