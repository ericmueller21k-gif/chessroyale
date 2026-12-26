import { CAPSULE_TEXT, CHEST_TEXT, WELCOME_CHEST_ID, championOfAsset, chestChampions, mulberry32, rollChampion, rollChest, type ChampionCopy, type ItemInstance, type Rng } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { championsOf } from "./champions-schema.ts";
import { applyOp, cond, keyFor, leg, ledgerAccount, opKeys, type Cond } from "./ledger.ts";
import { tutorialsDone } from "./tutorial.ts";
import { ACCOUNT_SIGNED_IN } from "./signed-in.ts";

/**
 * The Welcome Chest on the server (Dec 23; core welcome-chest.ts says what it is). There is no table: it waits for an account that has
 * finished every tutorial part and has no `welcome-chest:<ledger id>` op, and opening it is that one op, its items and its champion the op's legs. The
 * ledger's own key lets the op in once, whatever retries, tabs or races come after.
 */

/** A signed-in account (an email or a Google account): a guest has no tutorials. */
const earnedBy = (userId: string): Cond => {
  const done = tutorialsDone(userId);
  return cond(`${ACCOUNT_SIGNED_IN} AND (${done.sql})`, userId, ...done.params);
};

const OPENED = "EXISTS (SELECT 1 FROM ledger_accounts a JOIN ledger l ON l.op_id = ? || a.account AND l.leg = 0 WHERE a.user_id = ?)";
const prefix = keyFor(opKeys.welcomeChest, { user: "", account: "" });

/** The account's chest: it has been opened, it waits to be, or (null) it isn't earned yet. One read. */
export async function chestState(sql: Sql, userId: string, earned: Cond = earnedBy(userId)): Promise<"ready" | "opened" | null> {
  const r = await sql.first<{ state: "ready" | "opened" | null }>(`SELECT CASE WHEN ${OPENED} THEN 'opened' WHEN (${earned.sql}) THEN 'ready' END AS state`, prefix, userId, ...earned.params);
  return r?.state ?? null;
}

const randomHex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** How often an opening rolls its champion again when a buy at the same moment took the one it rolled. */
const ROLLS = 5;

/**
 * Opens the account's chest: an item a slot (core rollChest, the server's randomness) and a random champion it doesn't have, never tradeable
 * (Dec 26; every one owned already: the items alone), all in one transaction, once ever. Asked again (a lost answer, a second tab), it gives
 * nothing new and answers the same: the items the account still has, and the champion. `seen`: the locker walk asking for them again, which
 * never opens a chest. `earned`: a test server's own word that the parts are done. `roll`: the champions it can give (a test's own).
 */
export async function openWelcomeChest(
  sql: Sql,
  userId: string,
  now: number,
  opts: { earned?: boolean; seen?: boolean; rng?: Rng; roll?: readonly string[] } = {},
): Promise<{ ok: true; items: ItemInstance[]; champion?: ChampionCopy; again: boolean } | { ok: false; message: string }> {
  const refused = { ok: false, message: CHEST_TEXT.locked } as const;
  const me = await ledgerAccount(sql, userId);
  if (!me) return refused;
  const rng = opts.rng ?? mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!);
  const id = keyFor(opKeys.welcomeChest, me);
  const rolls = rollChest(rng).map((roll) => ({ ...roll, id: randomHex(9) }));
  const may = opts.seen ? cond("0") : opts.earned ? cond("1") : earnedBy(userId);
  for (let i = 0; i < ROLLS; i++) {
    const rolled = opts.seen ? null : rollChampion(rng, (await championsOf(sql, userId)).owned, opts.roll ?? chestChampions());
    const champion: ChampionCopy | null = rolled && { ...rolled, noTrade: true };
    const done = await applyOp(sql, me, {
      id,
      reason: "welcome chest",
      now,
      when: champion
        ? cond(`(${may.sql}) AND NOT EXISTS (SELECT 1 FROM champions WHERE user_id = ? AND champion = ? AND chroma = ?)`, ...may.params, userId, champion.champion, champion.chroma)
        : may,
      legs: [...rolls.map((r) => leg.item(userId, r, WELCOME_CHEST_ID, now)), ...(champion ? [leg.champion(userId, champion, now)] : [])],
    });
    if (done !== "refused") return { ok: true, ...(await gave(sql, userId, id)), again: done === "replay" };
    // (Refused with the champion now yours: a buy at this moment took him, and he rolls again. Else it isn't earned.)
    const taken = champion && (await championsOf(sql, userId)).owned.some((c) => c.champion === champion.champion && c.chroma === champion.chroma);
    if (!taken) return refused;
  }
  return { ok: false, message: CAPSULE_TEXT.busy };
}

/** What the chest gave, read back in its own order, whichever attempt opened it. (One opened before Dec 26 gave no champion.) */
async function gave(sql: Sql, userId: string, op: string): Promise<{ items: ItemInstance[]; champion?: ChampionCopy }> {
  const [rows, champion] = await Promise.all([
    sql.all<ItemInstance>(
      "SELECT i.id, i.def, i.color, i.color2, i.blemish, i.seed FROM ledger l JOIN items i ON i.id = l.asset_id AND i.user_id = ? WHERE l.op_id = ? ORDER BY l.leg",
      userId,
      op,
    ),
    sql.first<{ asset_id: string }>("SELECT asset_id FROM ledger WHERE op_id = ? AND asset_kind = 'champion'", op),
  ]);
  const got = champion && championOfAsset(champion.asset_id);
  return { items: rows.map(({ color2, ...i }) => (color2 ? { ...i, color2 } : i)), ...(got ? { champion: { ...got, noTrade: true as const } } : {}) };
}
