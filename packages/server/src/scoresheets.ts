import {
  FORGE_CRATE_ID,
  FORGE_LINES,
  TRACKERS,
  forgeBlock,
  forgeable,
  isAdminCopy,
  isEtchTier,
  placeForge,
  rollEtching,
  rollForgeCrate,
  rollForgeTier,
  shortOfCoins,
  type CrateRoll,
  type EtchTier,
  type ItemInstance,
  type Rng,
} from "@chessroyale/core";
import { SPEND_RETRY, otherPrice, type Sql } from "./accounts.ts";
import { applyOp, cond, firstLeg, keyFor, leg, ledgerAccount, newId, opKeys, type LedgerAccount } from "./ledger.ts";
import { etchingOf, openEtching, openedItem, openingRng, type OpenedEtching } from "./locker.ts";
import { applySpend, coinState } from "./purchases.ts";
import { etchingInsert, etchingsOf, etchingsOn, etchingsRemoved, forgesOf, trackersOpen, type EtchingView, type ForgeView } from "./scoresheets-store.ts";

/**
 * The Forge (Dec 17; docs/areas/scoresheets.md; the rules: core scoresheets.ts): bought from the town shop's blacksmith walrus for coins,
 * then used on a copy of yours, which it etches. Both behind TRACKERS.enabled (off: admins only). The routes: api.ts.
 *
 *   - **The buy** (`buyForge`): TRACKERS.forgePrice coins, earned coins first (purchases.ts applySpend, as every coin buy), one ledger op
 *     keyed by the app's request id (`forge:<ledger id>:<request>`): a retry buys nothing more and answers the first buy. The tier is rolled
 *     once, by the server, before the spend, and stored with it as the forge's row, so every attempt writes the same and a retry reads what
 *     was stored (the app shows it only from the answer). Only while you hold a copy a forge can go on.
 *   - **The use** (`useForge`): a forge of yours on a copy of yours that can take it (core forgeable). Where it goes is core's placeForge:
 *     the player names what it replaces when it replaces anything (the screen's confirm). The etching is rolled now, evenly from the forge's
 *     tier, never one the copy already has. One op keyed by the forge (`forge-use:<forge id>`): a forge is used once, however often it's
 *     tried, and a retry answers the etching it made. Its guard: the forge still unused and yours, the copy still yours, and its etchings
 *     as read (another forge used on it meanwhile: "This item changed").
 */

/** The coins you hold now, for an answer. */
const coinsOf = async (sql: Sql, userId: string) => (await coinState(sql, userId)).coins;

/** Whether an account holds a copy a forge can go on (the buy's own check; the walrus's card greys its button on the same rule). */
async function holdsForgeable(sql: Sql, userId: string, resident: boolean): Promise<boolean> {
  const rows = await sql.all<{ id: string; def: string; crate: string; fischer: number }>("SELECT id, def, crate, fischer FROM items WHERE user_id = ?", userId);
  return rows.some((r) => forgeable(r.def, { id: r.id, crate: r.crate, fischer: r.fischer === 1, resident }));
}

/** A buy's answer: the forge it gave (as stored), your unused forges and your coins. */
export type ForgeBuy = { ok: true; forge: ForgeView; forges: ForgeView[]; coins: number } | { ok: false; status: number; message: string; short?: true; price?: number };

/** The forge a buy (op `op`) gave, as stored. */
async function boughtForge(sql: Sql, op: string): Promise<ForgeView | null> {
  const r = await sql.first<{ id: string; tier: string; got_at: number }>(
    "SELECT f.id, f.tier, f.got_at FROM ledger l JOIN forges f ON f.id = l.asset_id WHERE l.op_id = ? AND l.asset_kind = 'forge' AND l.delta > 0 LIMIT 1",
    op,
  );
  return r && isEtchTier(r.tier) ? { id: r.id, tier: r.tier, gotAt: r.got_at } : null;
}

/**
 * Buys a Forge (the walrus's one buy). `user.resident`: a resident never forges. `rng`: a test's (the server's own randomness otherwise).
 * `shown`: the price the page showed (accounts.ts otherPrice). The API refuses first where crates can't be bought with coins (core crateBuyingHere: Belgium) and while the shop rests (PAUSE_SHOP).
 */
export async function buyForge(
  sql: Sql,
  user: { id: string; resident?: number | null },
  request: string | null,
  now: number,
  admin = false,
  rng?: Rng,
  shown?: unknown,
): Promise<ForgeBuy> {
  if (!trackersOpen(admin)) return { ok: false, status: 403, message: FORGE_LINES.off };
  const me = request ? await ledgerAccount(sql, user.id) : null;
  if (!request || !me) return { ok: false, status: 400, message: SPEND_RETRY };
  const op = keyFor(opKeys.request("forge", request), me);
  const answer = async (forge: ForgeView): Promise<ForgeBuy> => ({ ok: true, forge, forges: await forgesOf(sql, user.id), coins: await coinsOf(sql, user.id) });
  // (A retry of a buy made already: answered as stored, never rolled or planned again, so a retry after the last coins went is no refusal.)
  const first = await boughtForge(sql, op);
  if (first) return answer(first);
  const moved = otherPrice(shown, TRACKERS.forgePrice);
  if (moved) return { ...moved, status: 409 };
  if (!(await holdsForgeable(sql, user.id, user.resident === 1))) return { ok: false, status: 409, message: FORGE_LINES.noForgeable };
  const tier = rollForgeTier(rng ?? openingRng());
  const id = newId(9);
  const done = await applySpend(sql, me, TRACKERS.forgePrice, (spend) => ({
    id: op,
    reason: "forge",
    now,
    when: spend.when,
    legs: [leg.forgeIn(user.id, id, tier, "buy", now), ...spend.legs],
  }));
  // (Not applied by this attempt: another attempt of the same request may have, meanwhile. Either way the answer is what's stored.)
  const stored = done === "short" ? null : await boughtForge(sql, op);
  if (stored) return answer(stored);
  if (done === "short") return { ok: false, status: 402, short: true, message: shortOfCoins(TRACKERS.forgePrice, await coinsOf(sql, user.id)) };
  return { ok: false, status: 400, message: SPEND_RETRY };
}

/** A use's answer: the etching it made, the copy's etchings now, and your unused forges. */
export type ForgeUse = { ok: true; etching: EtchingView; item: string; etchings: EtchingView[]; forges: ForgeView[] } | { ok: false; status: number; message: string };

/** The etching a forge made (from its row, as stored), the copy's etchings now and your forges: every attempt at a use answers this. */
async function usedForge(sql: Sql, userId: string, forgeId: string): Promise<ForgeUse | null> {
  const f = await sql.first<{ item_id: string | null; etching_id: string | null }>("SELECT item_id, etching_id FROM forges WHERE id = ? AND user_id = ? AND used_at IS NOT NULL", forgeId, userId);
  if (!f?.item_id || !f.etching_id) return null;
  const on = (await etchingsOn(sql, [f.item_id]))[f.item_id] ?? [];
  const etching = on.find((e) => e.id === f.etching_id);
  return etching ? { ok: true, etching, item: f.item_id, etchings: on, forges: await forgesOf(sql, userId) } : null;
}

/** A forge's use key: the forge's own id (random hex: it names no account), so a forge is used once. */
const useKey = (forgeId: string) => `forge-use:${forgeId}`;
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Uses a forge of yours on a copy of yours (`body`: {forge, item, replace}; `replace` the etchings on it the player agreed to lose, [] for
 * none). `rng`: a test's. Answers the etching it made, as stored.
 */
export async function useForge(
  sql: Sql,
  user: { id: string; resident?: number | null },
  body: { forge?: unknown; item?: unknown; replace?: unknown },
  now: number,
  admin = false,
  rng?: Rng,
): Promise<ForgeUse> {
  if (!trackersOpen(admin)) return { ok: false, status: 403, message: FORGE_LINES.off };
  const forgeId = typeof body.forge === "string" && ID.test(body.forge) ? body.forge : null;
  const itemId = typeof body.item === "string" && ID.test(body.item) ? body.item : null;
  const replace = Array.isArray(body.replace) && body.replace.length <= 3 && body.replace.every((x) => typeof x === "string" && ID.test(x)) ? (body.replace as string[]) : null;
  if (!forgeId) return { ok: false, status: 400, message: FORGE_LINES.noForge };
  // (An admin copy is never stored, so nothing to etch.)
  if (isAdminCopy(body.item)) return { ok: false, status: 409, message: FORGE_LINES.block.admin };
  if (!itemId || !replace) return { ok: false, status: 400, message: FORGE_LINES.changed };
  // (A retry of a use made already: its etching, as stored.)
  const done = await usedForge(sql, user.id, forgeId);
  if (done) return done;
  const me: LedgerAccount | null = await ledgerAccount(sql, user.id);
  const forge = await sql.first<{ tier: string }>("SELECT tier FROM forges WHERE id = ? AND user_id = ? AND used_at IS NULL", forgeId, user.id);
  if (!me || !forge || !isEtchTier(forge.tier)) return { ok: false, status: 409, message: FORGE_LINES.noForge };
  const tier: EtchTier = forge.tier;
  const copy = await sql.first<{ def: string; crate: string; fischer: number }>("SELECT def, crate, fischer FROM items WHERE id = ? AND user_id = ?", itemId, user.id);
  if (!copy) return { ok: false, status: 409, message: FORGE_LINES.notYours };
  const block = forgeBlock(copy.def, { id: itemId, crate: copy.crate, fischer: copy.fischer === 1, resident: user.resident === 1 });
  if (block) return { ok: false, status: 409, message: FORGE_LINES.block[block] };
  const on = (await etchingsOf(sql, user.id))[itemId] ?? [];
  const place = placeForge(on, tier, replace);
  if (!place.ok) return { ok: false, status: 409, message: place.why === "pick" ? FORGE_LINES.pick : FORGE_LINES.changed };
  const etching = rollEtching(rng ?? openingRng(), tier, on.map((e) => e.etching));
  if (!etching) return { ok: false, status: 409, message: FORGE_LINES.changed };
  const etchId = newId(9);
  // (The copy's etchings as read: each one's id and slot, and how many. Another forge used on it meanwhile changes them, and this one
  // applies nothing: "This item changed".)
  const asRead = JSON.stringify(on.map((e) => `${e.id}:${e.slot}`));
  const op = await applyOp(sql, me, {
    id: useKey(forgeId),
    reason: "forge use",
    now,
    when: cond(
      `EXISTS (SELECT 1 FROM forges WHERE id = ? AND user_id = ? AND used_at IS NULL) AND EXISTS (SELECT 1 FROM items WHERE id = ? AND user_id = ?)
       AND (SELECT COUNT(*) FROM etchings WHERE item_id = ?) = ?
       AND (SELECT COUNT(*) FROM etchings WHERE item_id = ? AND id || ':' || slot IN (SELECT value FROM json_each(?))) = ?`,
      forgeId,
      user.id,
      itemId,
      user.id,
      itemId,
      on.length,
      itemId,
      asRead,
      on.length,
    ),
    legs: [leg.forgeOut(user.id, forgeId, itemId, etchId, now)],
    also: (ours) => [...etchingsRemoved(place.replaces, itemId, ours), etchingInsert({ id: etchId, item: itemId, etching, slot: place.slot, tier, now }, ours)],
  });
  const answer = await usedForge(sql, user.id, forgeId);
  if (answer) return answer;
  return { ok: false, status: 409, message: op === "refused" && (await firstLeg(sql, useKey(forgeId))) === null ? FORGE_LINES.changed : SPEND_RETRY };
}

// ---------------- The Forge Crate (the Item Forger quest's, part 4) ----------------

/** Why the Forge Crate couldn't be opened. */
export const NO_FORGE_CRATE = "You have no Forge Crate to open.";

/** The Forge Crate's open key: one per account, ever (its ledger id). */
const crateOpenKey = (account: string) => `forge-crate-open:${account}`;

/**
 * Opens your Forge Crate (once; Eric, Dec 16 night: "it doesn't even need ... a shuffle thing"): one item, evenly from every forgeable
 * Legendary and Mythic item that isn't a ride (core rollForgeCrate), the server's roll, into your locker as a copy never tradeable
 * (`items.no_trade`) and forgeable (its crate FORGE_CRATE_ID). With a crate opening's etching roll (`etch`: as every crate open's,
 * TRACKERS.crateChance; the API decides it as for crates). One ledger op (`forge-crate-open:<ledger id>`), applied only while it's
 * unopened. Again with it opened: the copy it gave, as stored (`again`). Behind TRACKERS.enabled (off: admins only).
 */
export async function openForgeCrate(
  sql: Sql,
  userId: string,
  now: number,
  admin = false,
  opts: { etch?: boolean; rng?: Rng } = {},
): Promise<{ ok: true; roll: CrateRoll; item: ItemInstance; etching?: OpenedEtching; again: boolean } | { ok: false; status: number; message: string }> {
  if (!trackersOpen(admin)) return { ok: false, status: 403, message: FORGE_LINES.off };
  const me = await ledgerAccount(sql, userId);
  if (!me) return { ok: false, status: 400, message: NO_FORGE_CRATE };
  const op = crateOpenKey(me.account);
  const row = await sql.first<{ opened_at: number | null }>("SELECT opened_at FROM forge_crates WHERE user_id = ?", userId);
  if (!row) return { ok: false, status: 400, message: NO_FORGE_CRATE };
  let again = row.opened_at !== null;
  if (!again) {
    const rng = opts.rng ?? openingRng();
    const roll = rollForgeCrate(rng);
    const id = newId(9);
    const etch = etchingOf(rng, { etch: opts.etch === true }, roll, id, FORGE_CRATE_ID);
    const done = await applyOp(sql, me, {
      id: op,
      reason: "forge crate open",
      now,
      when: cond("EXISTS (SELECT 1 FROM forge_crates WHERE user_id = ? AND opened_at IS NULL)", userId),
      legs: [leg.forgeCrateOut(userId, { id, def: roll.def }, now), leg.item(userId, { ...roll, id, noTrade: true }, FORGE_CRATE_ID, now)],
      ...openEtching([{ item: id, etch }], now),
    });
    again = done !== "applied";
  }
  // (Every attempt answers the copy as stored: this one's, or the first's.)
  const opened = await openedItem(sql, userId, op);
  return opened ? { ok: true, ...opened, again } : { ok: false, status: 400, message: NO_FORGE_CRATE };
}

/** The Item Forger's "Quest complete!" pop-up closed, for good (it shows once). */
export async function seenForgeCrate(sql: Sql, userId: string, now: number): Promise<void> {
  await sql.run("UPDATE forge_crates SET seen_at = ? WHERE user_id = ? AND seen_at IS NULL", now, userId);
}
