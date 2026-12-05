import { TOWER_SHOP, floorTickets, isTowerItem, itemNote, pausedLine, shopItems, shopStock, towerItem, type ShopItemView, type TowerItemDef, type TowerItemId } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { applyOp, cond, firstLeg, keyFor, leg, ledgerAccount, opKeys, requestId, type LedgerAccount, type Op } from "./ledger.ts";

/**
 * The Battle Tower's Tickets and the seal's shop (Eric, Dec 5; docs/decisions/2026-12-05-tower-tickets.md; the rules: core tower-shop.ts).
 *
 *   - **Tickets** are the wallet's `tickets` (an account's, kept across climbs), moved only through the ledger (asset kind `tickets`), as
 *     coins and boss tokens are: a guest's join the account it signs in to (ledger.ts mergeMoves), deleting closes them (eraseMoves), the
 *     daily check reconciles them. A floor WON pays floorTickets(floor) once (payTickets: op `tower-tickets:<floor's fight id>:<ledger id>`),
 *     however often its result is sent or written: the solo finish pays as its result is taken and again (the same op) for a result
 *     sent again; a party floor's match room pays each copy's holder before writing their copy (tower.ts partyFloorWrite), as a crate
 *     floor's crate. Where signing in is set up only a signed-in account earns them, as XP and boss tokens (a guest can't climb there
 *     anyway: api.ts refuses the tower's routes).
 *   - **The counter** shows TOWER_SHOP.show items (core shopStock), drawn from the account's id and its `roll` (`tower_shop`: how many floors
 *     it has cleared since the shop began, raised by the same op that pays a floor's tickets), so it changes only when you clear a floor,
 *     never by reloading.
 *   - **Carried items** (`tower_items`, a count per item; asset kind `tower_item`): bought with tickets (buyTowerItem: op
 *     `tower-buy:<ledger id>:<request id>`), at most TOWER_SHOP.carry at a time, carried into your next floor (their effects: steps 2 to
 *     4). In this build every item's `ready` is false: the card shows each greyed "Coming soon" and the buy refuses it.
 * (Only types come from accounts.ts: it imports this file's schema while it loads.)
 */
export const TOWER_SHOP_SCHEMA = [
  // The tower items you carry (Dec 5), a count per item: a balance, written only by ledger.ts (leg.towerItems).
  `CREATE TABLE IF NOT EXISTS tower_items (
    user_id TEXT NOT NULL,
    item TEXT NOT NULL,
    n INTEGER NOT NULL CHECK (n >= 0),
    PRIMARY KEY (user_id, item)
  )`,
  // The seal's counter's roll (Dec 5): how many floors the account has cleared since the shop began (its counter is drawn from it), and
  // when it last moved. No row: none yet (roll 0).
  `CREATE TABLE IF NOT EXISTS tower_shop (
    user_id TEXT PRIMARY KEY,
    roll INTEGER NOT NULL,
    at INTEGER NOT NULL
  )`,
];

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

/** The words the shop answers with (the card shows them; the same words the core's notes use for a greyed item). */
export const TOWER_SHOP_LINES = {
  bad: "Bad request",
  /** The item isn't on the counter now (a floor cleared since the card was read). */
  gone: "The shop has new items. Take another look.",
  /** A buy that went through. */
  bought: (name: string) => `You're carrying ${name} into your next floor.`,
} as const;

/** A floor's tickets op (payTickets): its tickets in, and the counter's roll up by one, once per floor and account. */
export function ticketsOp(a: LedgerAccount, p: { fight: string; floor: number; now: number }): Op | null {
  const n = floorTickets(p.floor);
  if (n <= 0) return null;
  return {
    id: `tower-tickets:${p.fight}:${a.account}`,
    reason: "tower-floor",
    now: p.now,
    legs: [leg.tickets(a.user, n, `tower:${p.fight}`)],
    // (The counter re-rolls with the floor cleared, only when this op applies: a result sent again never re-rolls it.)
    also: (ours) => [stmt(`INSERT INTO tower_shop (user_id, roll, at) SELECT ?, 1, ? WHERE ${ours.sql} ON CONFLICT (user_id) DO UPDATE SET roll = roll + 1, at = excluded.at`, a.user, p.now, ...ours.params)],
  };
}

/** What a floor paid: the tickets it earned (as stored: a retry answers the first attempt's) and your tickets now. */
export interface TicketsPaid {
  earned: number;
  total: number;
}

/** An account's tickets now (0 for none). */
export const ticketsOf = async (sql: Sql, userId: string): Promise<number> => (await sql.first<{ tickets: number | null }>("SELECT tickets FROM wallets WHERE user_id = ?", userId))?.tickets ?? 0;

/**
 * A floor WON (`fight`: its id; `floor`: its number): its tickets paid to this account, once (ticketsOp), and the counter re-rolled with
 * them. Null: nothing paid (no such account, a guest where signing in is set up, a floor off the tower). Sent again (a retry, the room's
 * retry), it pays nothing more and answers what the first paid.
 */
export async function payTickets(sql: Sql, userId: string, p: { fight: string; floor: number; now: number; signedInOnly?: boolean }): Promise<TicketsPaid | null> {
  if (p.signedInOnly && !(await sql.first("SELECT 1 AS x FROM users WHERE id = ? AND (email IS NOT NULL OR google_sub IS NOT NULL)", userId))) return null;
  const a = await ledgerAccount(sql, userId);
  if (!a) return null;
  const op = ticketsOp(a, p);
  if (!op) return null;
  const out = await applyOp(sql, a, op);
  if (out === "refused") return null;
  const first = await firstLeg(sql, op.id);
  return { earned: first?.delta ?? 0, total: await ticketsOf(sql, userId) };
}

/** The seal's card: your tickets, the items you carry, and the counter (each item with its state for you: core itemState). */
export interface TowerShopState {
  tickets: number;
  /** The items you carry, by id (only those you hold). */
  held: Partial<Record<TowerItemId, number>>;
  /** The counter's roll (floors cleared since the shop began): the buy sends it back, so a counter changed since is refused. */
  roll: number;
  items: ShopItemView[];
}

/** One read of what the card needs: tickets, the roll, the items carried. */
async function shopFacts(sql: Sql, userId: string): Promise<{ tickets: number; roll: number; held: Partial<Record<TowerItemId, number>>; heldN: number }> {
  const row = await sql.first<{ tickets: number | null; roll: number | null; items: string | null }>(
    `SELECT (SELECT tickets FROM wallets WHERE user_id = ?1) AS tickets, (SELECT roll FROM tower_shop WHERE user_id = ?1) AS roll,
       (SELECT json_group_object(item, n) FROM tower_items WHERE user_id = ?1 AND n > 0) AS items`,
    userId,
  );
  const held: Partial<Record<TowerItemId, number>> = {};
  let heldN = 0;
  for (const [id, n] of Object.entries(JSON.parse(row?.items ?? "{}") as Record<string, number>)) {
    if (!isTowerItem(id) || !(n > 0)) continue;
    held[id] = n;
    heldN += n;
  }
  return { tickets: row?.tickets ?? 0, roll: row?.roll ?? 0, held, heldN };
}

/**
 * GET /api/tower/shop: the seal's card. `best`: your best floor, solo or squad (an item's `unlockAfter` reads it: tower.ts towerBests, the
 * higher); `items`: the item defs (TOWER_SHOP.items; a test stands in ready ones).
 */
export async function towerShopState(sql: Sql, userId: string, best: number, items: (id: TowerItemId) => TowerItemDef = towerItem): Promise<TowerShopState> {
  const f = await shopFacts(sql, userId);
  const stock = shopStock(userId, f.roll);
  const facts = { tickets: f.tickets, best, held: f.heldN };
  return { tickets: f.tickets, held: f.held, roll: f.roll, items: shopItems(stock, facts, items) };
}

/** An answer: its HTTP status and body. */
export interface ShopAnswer {
  status: number;
  body: Record<string, unknown>;
}

/**
 * POST /api/tower/shop/buy {item, roll, request}: buys an item on the counter with tickets (core itemState must say `buy`), into the items
 * you carry. Once per `request` (the app's id for the tap: a retry or a double tap buys once, and answers as the first did). The ledger's
 * guard checks it all again in the same statement as the buy: the tickets there, room to carry it, the counter still the one read (`roll`).
 * Refused (409) with the card as it is now and why: an item not on the counter now (`gone`), or greyed (its note: "Coming soon", "Unlocks
 * after floor N", ...). The shop paused (PAUSE_SHOP): 503. `best`: your best floor (towerShopState); `items`: the item defs (a test stands
 * in ready ones).
 */
export async function buyTowerItem(
  sql: Sql,
  userId: string,
  now: number,
  body: { item?: unknown; roll?: unknown; request?: unknown },
  opts: { best: number; paused?: boolean; items?: (id: TowerItemId) => TowerItemDef },
): Promise<ShopAnswer> {
  const items = opts.items ?? towerItem;
  const request = requestId(body.request);
  if (!isTowerItem(body.item) || request === null || typeof body.roll !== "number" || !Number.isInteger(body.roll)) return { status: 400, body: { message: TOWER_SHOP_LINES.bad } };
  if (opts.paused) return { status: 503, body: { message: pausedLine("shop"), paused: "shop" } };
  const id = body.item;
  const a = await ledgerAccount(sql, userId);
  if (!a) return { status: 400, body: { message: TOWER_SHOP_LINES.bad } };
  const opId = keyFor(opKeys.request("tower-buy", request), a);
  // (A buy already made with this request: answered as it was, whatever the counter shows now.)
  const made = await firstLeg(sql, opId);
  if (made) return { status: 200, body: { bought: (await sql.first<{ asset_id: string }>("SELECT asset_id FROM ledger WHERE op_id = ? AND leg = 1", opId))?.asset_id ?? id, shop: await towerShopState(sql, userId, opts.best, items) } };
  const shop = await towerShopState(sql, userId, opts.best, items);
  const on = shop.items.find((i) => i.id === id);
  if (!on || shop.roll !== body.roll) return { status: 409, body: { message: TOWER_SHOP_LINES.gone, shop } };
  if (on.state !== "buy") return { status: 409, body: { message: itemNote(on), shop } };
  const def = items(id);
  const out = await applyOp(sql, a, {
    id: opId,
    reason: "tower-shop",
    now,
    // (All of it in the buy's own statement: the tickets there, room to carry it, and the counter the one the card was read from.)
    // (Plain `?`s: the ledger's own parameters come first in the statement: ledger.ts opStatements.)
    when: cond(
      `EXISTS (SELECT 1 FROM wallets WHERE user_id = ? AND tickets >= ?) AND COALESCE((SELECT SUM(n) FROM tower_items WHERE user_id = ?), 0) < ?
       AND COALESCE((SELECT roll FROM tower_shop WHERE user_id = ?), 0) = ?`,
      userId,
      def.price,
      userId,
      TOWER_SHOP.carry,
      userId,
      body.roll,
    ),
    legs: [leg.tickets(userId, -def.price, request), leg.towerItems(userId, id, 1, request)],
  });
  const after = await towerShopState(sql, userId, opts.best, items);
  if (out === "refused") return { status: 409, body: { message: TOWER_SHOP_LINES.gone, shop: after } };
  return { status: 200, body: { bought: id, message: TOWER_SHOP_LINES.bought(def.name), shop: after } };
}

/**
 * A guest's counter joins the account it signs in to, for the sign-in's one batch (accounts.ts): the account keeps its own roll (its
 * counter doesn't change under it), or takes the guest's if it has none. (Tickets and carried items move with the ledger: mergeMoves.)
 */
export const towerShopMoves = (from: string, to: string): Stmt[] => [
  stmt("INSERT INTO tower_shop (user_id, roll, at) SELECT ?, roll, at FROM tower_shop WHERE user_id = ? ON CONFLICT (user_id) DO NOTHING", to, from),
  stmt("DELETE FROM tower_shop WHERE user_id = ?", from),
];

/** Deleting the account: its counter's roll. (Its tickets and carried items close with the ledger: eraseMoves.) */
export const towerShopDeletes = (userId: string): Stmt[] => [stmt("DELETE FROM tower_shop WHERE user_id = ?", userId)];

/** The account's part of "Download my data": your tickets, the items you carry, and how many floors the counter has re-rolled for. */
export async function towerShopDownload(sql: Sql, userId: string): Promise<{ tickets: number; carrying: unknown[]; shopRoll: number }> {
  const f = await shopFacts(sql, userId);
  return { tickets: f.tickets, carrying: Object.entries(f.held).map(([item, n]) => ({ item, n })), shopRoll: f.roll };
}
