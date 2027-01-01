import { TUTORIAL, mulberry32, crateOfTutorialCopy, rollTutorialCrate, tutorialCopyCrate, type CrateDef, type ItemInstance, type Rng, type TutorialPartId } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { applyOp, cond, keyFor, leg, ledgerAccount, newId, opKeys, type Cond } from "./ledger.ts";
import { ACCOUNT_SIGNED_IN } from "./signed-in.ts";

/**
 * The free crate for each tutorial part finished, on the server (Dec 27; core tutorial-crate.ts says what it is). There is no table: a part's
 * crate waits while its row is finished and the account has no `tutorial-crate:<ledger id>:<part>` op, and opening it is that one op, its item
 * the op's leg. The ledger's own key lets it in once a part, whatever retries, tabs or races come after.
 */

/** A signed-in account that has played this part to its end, by the server's own row of it. */
const earnedBy = (userId: string, part: TutorialPartId): Cond =>
  cond(`${ACCOUNT_SIGNED_IN} AND EXISTS (SELECT 1 FROM tutorials WHERE user_id = ? AND part = ? AND finished_at IS NOT NULL)`, userId, userId, part);

/** A crate opened: its part, and the copy it gave (deleted since, maybe). The first opened first. */
export type TutorialCrateOpened = { part: TutorialPartId; item: string };

/** The account's opened ones, in one read. (A finished part that isn't in it has its crate waiting, those from before the crates too.) */
export async function tutorialCratesOpened(sql: Sql, userId: string): Promise<TutorialCrateOpened[]> {
  // (The account's ledger id is joined in, so the app's load asks for this with its first reads: locker.ts `ahead`.)
  const keys = TUTORIAL.parts.map((part) => keyFor(opKeys.tutorialCrate(part), { user: "", account: "|" }).split("|"));
  const rows = await sql.all<{ op_id: string; asset_id: string }>(
    `SELECT l.op_id, l.asset_id FROM ledger_accounts a JOIN ledger l ON l.op_id IN (${keys.map(() => "? || a.account || ?").join(", ")}) AND l.leg = 0 WHERE a.user_id = ? ORDER BY l.created_at, l.op_id`,
    ...keys.flat(),
    userId,
  );
  return rows.map((r) => ({ part: TUTORIAL.parts[keys.findIndex(([, end]) => r.op_id.endsWith(end!))]!, item: r.asset_id }));
}

/**
 * Opens a part's crate: rolled here, applied once ever. Asked again (a lost answer, a second tab, a retry), it gives nothing new and answers the
 * item as stored, never this call's roll. `item` null: it was opened, and the copy has been deleted since. `pool`: a test's own crates.
 */
export async function openTutorialCrate(
  sql: Sql,
  userId: string,
  part: TutorialPartId,
  now: number,
  opts: { rng?: Rng; pool?: readonly CrateDef[] } = {},
): Promise<{ ok: true; crate: string; roll: { fischer: boolean } & Omit<ItemInstance, "id">; item: ItemInstance; again: boolean } | { ok: true; item: null; again: true } | { ok: false }> {
  const me = await ledgerAccount(sql, userId);
  const rolled = TUTORIAL.crates ? rollTutorialCrate(opts.rng ?? mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!), opts.pool) : null;
  if (!me || !rolled) return { ok: false };
  const id = keyFor(opKeys.tutorialCrate(part), me);
  const done = await applyOp(sql, me, {
    id,
    reason: "tutorial crate",
    now,
    when: earnedBy(userId, part),
    legs: [leg.item(userId, { ...rolled.roll, id: newId(9) }, tutorialCopyCrate(rolled.crate.id), now)],
  });
  if (done === "refused") return { ok: false };
  const it = await sql.first<{ id: string; def: string; color: string; color2: string | null; blemish: number; seed: number; crate: string; fischer: number }>(
    "SELECT i.id, i.def, i.color, i.color2, i.blemish, i.seed, i.crate, i.fischer FROM ledger l JOIN items i ON i.id = l.asset_id AND i.user_id = ? WHERE l.op_id = ? AND l.leg = 0",
    userId,
    id,
  );
  if (!it) return { ok: true, item: null, again: true };
  const look = { def: it.def, color: it.color, ...(it.color2 ? { color2: it.color2 } : {}), blemish: it.blemish, seed: it.seed };
  return { ok: true, crate: crateOfTutorialCopy(it.crate), roll: { fischer: it.fischer === 1, ...look }, item: { id: it.id, ...look }, again: done === "replay" };
}
