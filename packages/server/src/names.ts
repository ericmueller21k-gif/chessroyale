/**
 * Usernames (Eric, Dec 24; docs/decisions/2026-12-24-sign-up.md): an account's name is the username it signs in with, nobody else's, and
 * changes once.
 *
 * `name_keys` says whose a name is, by the name as people read it (text-filter.ts foldName: any case, accents or look-alike letters). Accounts
 * from before that share a name keep it, and the oldest holds the key. A name changed away from stays its account's, so nobody can take it
 * and pass for them. The names many have ("Player", a guest's) are nobody's.
 */
import { NAME_CHANGE_LINES, SIGN_UP_LINES } from "@chessroyale/core";
import { cleanEmail, stmt, type Sql, type Stmt } from "./accounts.ts";
import { NAME_HELD } from "./chat-mod.ts";
import { ACCOUNT_THERE } from "./ledger.ts";
import { signedInSql } from "./signed-in.ts";
import { foldName } from "./text-filter.ts";

/** The names many accounts have, or that say what an account is: nobody's, and not for picking. */
const NOBODYS = new RegExp(`^(?:${["player", "guest", "deletedplayer", "deleted", "you"].map(foldName).join("|")})[\\do]*$`);
/** A name's key, or null for one nobody can hold. */
export function nameKeyOf(name: string): string | null {
  const key = foldName(name);
  return key && !NOBODYS.test(key) ? key : null;
}

let filled = new WeakSet<object>();
/** Forgets that the names were filled in (tests). */
export const forgetFilled = () => void (filled = new WeakSet());
/**
 * The keys of the accounts made before name_keys, the oldest first, once ever (`meta.name_keys`) and before the first name is given out.
 * Two at once do the same work, and the first key written stands.
 */
export async function fillNameKeys(sql: Sql, now: number, db: object = sql): Promise<void> {
  if (filled.has(db)) return;
  if (!(await sql.first("SELECT 1 AS x FROM meta WHERE key = 'name_keys'"))) {
    const PAGE = 1000;
    for (let after = { at: -1, id: "" }; ; ) {
      const rows = await sql.all<{ id: string; name: string; created_at: number }>(
        `SELECT id, name, created_at FROM users WHERE ${signedInSql()} AND (created_at > ?1 OR (created_at = ?1 AND id > ?2)) ORDER BY created_at, id LIMIT ?3`,
        after.at,
        after.id,
        PAGE,
      );
      const keys = rows.flatMap((r) => {
        const key = nameKeyOf(r.name);
        return key ? [[key, r.id]] : [];
      });
      // (An account deleted since the read holds no name.)
      if (keys.length)
        await sql.run(
          `INSERT OR IGNORE INTO name_keys (key, user_id, at) SELECT value ->> 0, value ->> 1, ? FROM json_each(?)
           WHERE EXISTS (SELECT 1 FROM users WHERE id = value ->> 1) ORDER BY json_each.key`,
          now,
          JSON.stringify(keys),
        );
      if (rows.length < PAGE) break;
      const last = rows[rows.length - 1]!;
      after = { at: last.created_at, id: last.id };
    }
    await sql.run("INSERT OR IGNORE INTO meta (key, value) VALUES ('name_keys', '1')");
  }
  filled.add(db);
}

/** The account that holds a name, or null. */
export async function nameOwner(sql: Sql, name: string): Promise<string | null> {
  const key = nameKeyOf(name);
  return key ? ((await sql.first<{ user_id: string }>("SELECT user_id FROM name_keys WHERE key = ?", key))?.user_id ?? null) : null;
}
/** Whether nobody but `userId` has the name, and it's one an account can hold. */
export async function nameFree(sql: Sql, name: string, userId: string | null = null): Promise<boolean> {
  if (!nameKeyOf(name)) return false;
  const owner = await nameOwner(sql, name);
  return owner === null || owner === userId;
}
/** Whether an account signs in by its name: it holds the name (accounts from before Dec 24 may share one), which doesn't read as an email. */
export const opensByName = async (sql: Sql, name: string, userId: string): Promise<boolean> => !cleanEmail(name) && (await nameOwner(sql, name)) === userId;
/** Gives a new account its name's key, in the batch that makes it: the batch fails if someone took the name meanwhile. */
export const claimStatement = (name: string, userId: string, now: number): Stmt => stmt("INSERT INTO name_keys (key, user_id, at) VALUES (?, ?, ?)", nameKeyOf(name), userId, now);
/** An account we make ourselves (a resident, a test account, a bot) takes its name if nobody has it. */
export async function claimIfFree(sql: Sql, name: string, userId: string, now: number): Promise<void> {
  await fillNameKeys(sql, now);
  const key = nameKeyOf(name);
  if (key) await sql.run(`INSERT OR IGNORE INTO name_keys (key, user_id, at) SELECT ?, ?, ? WHERE ${ACCOUNT_THERE}`, key, userId, now, userId);
}

/** An account's name as its changing needs it: `pick_name` 1 while it has yet to pick one (a new Google account, or after a moderator's reset). */
interface Named {
  name: string;
  name_held: number | null;
  name_changed_at: number | null;
  pick_name: number | null;
}
/** Whether the account may take a name now (SQL on a users row): its pick, or its one change. Never while a moderator holds it. */
const MAY_NAME = "name_held IS NULL AND (pick_name = 1 OR name_changed_at IS NULL)";

/**
 * Gives a signed-in account the name `name` (checked by accounts.ts checkName): the pick it has yet to make, which costs nothing, or its one
 * change. The name it has already is no change. In one batch that claims the name and uses the change together, or does neither, so two tabs
 * can't change it twice. Answers why it couldn't, or null. `first`: asked before the account's first password, so a name it doesn't sign in by
 * (opensByName) is replaced as a pick.
 */
export async function takeName(sql: Sql, userId: string, name: string, now: number, first = false): Promise<string | null> {
  const read = () => sql.first<Named>("SELECT name, name_held, name_changed_at, pick_name FROM users WHERE id = ?", userId);
  const me = await read();
  if (!me) return "No account.";
  if (me.name_held) return NAME_HELD;
  const picking = me.pick_name === 1 || (first && !(await opensByName(sql, me.name, userId)));
  if (me.name === name && !picking) return null;
  if (!picking && me.name_changed_at !== null) return NAME_CHANGE_LINES.used;
  if (!(await nameFree(sql, name, userId))) return SIGN_UP_LINES.taken;
  const key = nameKeyOf(name);
  await sql.batch([
    // (`first`: only from the name read above, so two tabs can't pick twice.)
    ...(picking && me.pick_name !== 1 ? [stmt("UPDATE users SET pick_name = 1 WHERE id = ? AND name = ? AND name_held IS NULL", userId, me.name)] : []),
    stmt(`INSERT OR IGNORE INTO name_keys (key, user_id, at) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM users WHERE id = ?2 AND ${MAY_NAME})`, key, userId, now),
    stmt(
      `UPDATE users SET name = ?1, name_changed_at = CASE WHEN pick_name = 1 THEN name_changed_at ELSE ?2 END, pick_name = NULL
       WHERE id = ?3 AND ${MAY_NAME} AND EXISTS (SELECT 1 FROM name_keys WHERE key = ?4 AND user_id = ?3)`,
      name,
      now,
      userId,
      key,
    ),
  ]);
  // (Read back: another tab's change, or another player's claim, may have come first.)
  const after = await read();
  if (after?.name === name) return null;
  return after?.name_held ? NAME_HELD : (await nameFree(sql, name, userId)) ? NAME_CHANGE_LINES.used : SIGN_UP_LINES.taken;
}
