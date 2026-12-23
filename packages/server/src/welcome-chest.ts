import { CHEST_TEXT, WELCOME_CHEST_ID, mulberry32, rollChest, type ItemInstance, type Rng } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { applyOp, cond, keyFor, leg, ledgerAccount, opKeys, type Cond } from "./ledger.ts";

/**
 * The Welcome Chest on the server (Dec 23; core welcome-chest.ts says what it is). There is no table: it waits for an account that has
 * finished every tutorial part and has no `welcome-chest:<ledger id>` op, and opening it is that one op, its items the op's legs. The
 * ledger's own key lets the op in once, whatever retries, tabs or races come after.
 */

/**
 * Whether the account has finished all five parts, as a condition for the op.
 * (Nobody has, until the progress table comes with the tutorials' kit: its own condition goes here.)
 */
export const tutorialsDone = (_userId: string): Cond => cond("0");

/** A signed-in account (an email or a Google account): a guest has no tutorials. */
const earnedBy = (userId: string): Cond => {
  const done = tutorialsDone(userId);
  return cond(`EXISTS (SELECT 1 FROM users WHERE id = ? AND (email IS NOT NULL OR google_sub IS NOT NULL)) AND (${done.sql})`, userId, ...done.params);
};

const OPENED = "EXISTS (SELECT 1 FROM ledger_accounts a JOIN ledger l ON l.op_id = ? || a.account AND l.leg = 0 WHERE a.user_id = ?)";
const prefix = keyFor(opKeys.welcomeChest, { user: "", account: "" });

/** Whether the account's chest waits to be opened (one read). */
export async function chestReady(sql: Sql, userId: string, earned: Cond = earnedBy(userId)): Promise<boolean> {
  return !!(await sql.first(`SELECT 1 AS n WHERE (${earned.sql}) AND NOT ${OPENED}`, ...earned.params, prefix, userId));
}

const randomHex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Opens the account's chest: an item a slot (core rollChest, the server's randomness), all in one transaction, once ever. Asked again (a lost
 * answer, a second tab), it gives nothing new and answers the same items, those the account still has. `seen`: the locker walk asking for them
 * again, which never opens a chest. `earned`: a test server's own word that the parts are done.
 */
export async function openWelcomeChest(
  sql: Sql,
  userId: string,
  now: number,
  opts: { earned?: boolean; seen?: boolean; rng?: Rng } = {},
): Promise<{ ok: true; items: ItemInstance[]; again: boolean } | { ok: false; message: string }> {
  const refused = { ok: false, message: CHEST_TEXT.locked } as const;
  const me = await ledgerAccount(sql, userId);
  if (!me) return refused;
  const rng = opts.rng ?? mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!);
  const id = keyFor(opKeys.welcomeChest, me);
  const rolls = rollChest(rng).map((roll) => ({ ...roll, id: randomHex(9) }));
  const done = await applyOp(sql, me, {
    id,
    reason: "welcome chest",
    now,
    when: opts.seen ? cond("0") : opts.earned ? cond("1") : earnedBy(userId),
    legs: rolls.map((r) => leg.item(userId, r, WELCOME_CHEST_ID, now)),
  });
  if (done === "refused") return refused;
  // (Read back in the chest's order, whichever attempt opened it.)
  const rows = await sql.all<ItemInstance>(
    "SELECT i.id, i.def, i.color, i.color2, i.blemish, i.seed FROM ledger l JOIN items i ON i.id = l.asset_id AND i.user_id = ? WHERE l.op_id = ? ORDER BY l.leg",
    userId,
    id,
  );
  return { ok: true, items: rows.map(({ color2, ...i }) => (color2 ? { ...i, color2 } : i)), again: done === "replay" };
}
