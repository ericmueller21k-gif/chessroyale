import type { Sql, Stmt, User } from "./accounts.ts";
import { sha256 } from "./identity.ts";
import { TESTER_REASON, applyOp, cond, leg, ledgerAccount, type Cond } from "./ledger.ts";

/**
 * Beta testers (Dec 23; docs/decisions/2026-12-23-beta-testers.md): an email an admin adds on /admin/testers (testers-admin.ts) marks the
 * account that has it, now or once it's made, and gives it starting coins once ever. (Only types come from accounts.ts: it imports this
 * file's schema while it loads.)
 *
 * `testers`: one row per address, by its hash (the exact address as accounts.ts cleanEmail keeps it: the same one users.email has, so whose
 * it is follows the accounts' own rule). `ref`: random, the coins' ledger op, so the ledger never holds the hash. `user_id`: the account
 * marked (NULL: waiting). `paid`: its coins were given (`coins` is what was given then; before, what will be). Removed by an admin, or its
 * account deleted (forgetTester): a paid row keeps `hash` and `paid` alone, so no address is ever paid twice, and an unpaid one goes whole.
 * The mark opens modes that aren't live yet (isTester: Auto chess against people), and is read nowhere else: never told to a player (nor in
 * their download: account-data.ts), no test tools, nothing of fair play's.
 */
export const TESTERS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS testers (
    hash TEXT PRIMARY KEY,
    paid INTEGER NOT NULL DEFAULT 0,
    ref TEXT,
    email TEXT UNIQUE,
    note TEXT,
    coins INTEGER,
    added_at INTEGER,
    user_id TEXT,
    joined_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS testers_user ON testers (user_id)`,
];

/**
 * An address added, or added again (its note changes, and its coins while they aren't given). An account that has it is marked and paid at
 * once. `email`: as cleanEmail answers it. Throws if a write fails: added again, it carries on from there.
 */
export async function addTester(sql: Sql, email: string, coins: number, note: string, now: number): Promise<void> {
  await sql.run(
    `INSERT INTO testers (hash, ref, email, note, coins, added_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (hash) DO UPDATE SET email = excluded.email, note = excluded.note, ref = COALESCE(ref, excluded.ref),
       added_at = COALESCE(added_at, excluded.added_at), coins = CASE WHEN paid = 1 THEN coins ELSE excluded.coins END`,
    await sha256(`email:${email}`),
    crypto.randomUUID(),
    email,
    note,
    coins,
    now,
  );
  const user = await sql.first<Pick<User, "id" | "email">>("SELECT id, email FROM users WHERE email = ?", email);
  if (user) await joinTester(sql, user, now);
}

/**
 * Marks the account if its email was added, and gives its coins if they weren't: at every sign-in (api.ts signInAs) and as an admin adds
 * the address. The coins and `paid` go in together or not at all, by one op however many devices sign in at once.
 */
export async function joinTester(sql: Sql, user: Pick<User, "id" | "email">, now: number): Promise<void> {
  if (!user.email) return;
  const t = await sql.first<{ ref: string; coins: number; paid: number; user_id: string | null }>("SELECT ref, coins, paid, user_id FROM testers WHERE email = ?", user.email);
  if (!t) return;
  if (t.user_id !== user.id) await sql.run("UPDATE testers SET user_id = ?, joined_at = ? WHERE email = ?", user.id, now, user.email);
  if (t.paid) return;
  const me = await ledgerAccount(sql, user.id);
  if (!me) return;
  await applyOp(sql, me, {
    id: `tester:${t.ref}`,
    reason: TESTER_REASON,
    now,
    when: cond("EXISTS (SELECT 1 FROM testers t JOIN users u ON u.email = t.email WHERE t.ref = ? AND t.paid = 0 AND u.id = ?)", t.ref, user.id),
    legs: [leg.coins(user.id, t.coins)],
    also: (ours) => [{ sql: `UPDATE testers SET paid = 1, coins = ? WHERE ref = ? AND ${ours.sql}`, params: [t.coins, t.ref, ...ours.params] }],
  });
}

/**
 * When an account was given its starting coins, as SQL (NULL: never), read from the grant's own ledger row, so it stays true once an admin
 * takes the address off the list. `user`: the account's id in the caller's statement. What came to the account from then on never trades
 * (core copyHold).
 */
export const coinsGivenAt = (user: string): string =>
  `(SELECT MIN(l.created_at) FROM ledger l JOIN ledger_accounts a ON a.account = l.account WHERE a.user_id = ${user} AND l.reason = '${TESTER_REASON}')`;

/** Whether this account is a beta tester's, as the table has it now: one an admin removed isn't. */
export const isTester = async (sql: Sql, uid: string): Promise<boolean> => !!(await sql.first("SELECT 1 AS yes FROM testers WHERE user_id = ? LIMIT 1", uid));

/** The rows `which` picks forgotten: the mark, the address and the note go, the coins stay, and a paid one keeps only its hash. */
export const forgetTester = (which: Cond): Stmt[] => [
  { sql: `DELETE FROM testers WHERE paid = 0 AND (${which.sql})`, params: which.params },
  { sql: `UPDATE testers SET ref = NULL, email = NULL, note = NULL, coins = NULL, added_at = NULL, user_id = NULL, joined_at = NULL WHERE ${which.sql}`, params: which.params },
];
