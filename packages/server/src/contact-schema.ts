/**
 * The table of messages sent from the form at /contact (made with the rest of the schema in accounts.ts; contact.ts has the rules). No
 * imports, so accounts.ts can include it without a cycle.
 *
 * `user_id`: the account it was sent from, or NULL when signed out. `email`: the address typed in the form (signed out, or an account with no
 * confirmed email); an account's own address is read when we answer. `status`: "open", "answered" or "spam". `checks`: how many of the
 * player's games the message sent to the deep check. `answer`: ours, kept as typed even when the email failed. `sending_at`: a send on
 * its way; `tries`: counts the idempotency keys used up; `key_at`: when the one in use was first sent, NULL when it surely sent nothing. `done_at`, `done_by`: when it was answered or closed,
 * and by whom.
 */
export const CONTACT_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at INTEGER NOT NULL,
    topic TEXT NOT NULL,
    message TEXT NOT NULL,
    lang TEXT,
    user_id TEXT,
    email TEXT,
    status TEXT NOT NULL DEFAULT 'open',
    checks INTEGER NOT NULL DEFAULT 0,
    answer TEXT,
    sending_at INTEGER,
    tries INTEGER NOT NULL DEFAULT 0,
    key_at INTEGER,
    done_at INTEGER,
    done_by TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS contact_messages_status ON contact_messages (status, at)`,
  `CREATE INDEX IF NOT EXISTS contact_messages_user ON contact_messages (user_id, at)`,
  `CREATE INDEX IF NOT EXISTS contact_messages_email ON contact_messages (email, at)`,
];
