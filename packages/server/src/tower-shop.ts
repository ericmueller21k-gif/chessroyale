import { DICE_ITEM, TOWER_SHOP, floorTickets, isTowerItem, itemNote, pausedLine, shopItems, shopStock, towerItem, type ShopItemView, type TowerItemDef, type TowerItemId } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { applyOp, cond, firstLeg, keyFor, leg, ledgerAccount, newId, opKeys, opOutcome, opStatements, requestId, type Cond, type LedgerAccount, type Op } from "./ledger.ts";

/**
 * The Battle Tower's Tickets and the seal's shop (Eric, Dec 5; docs/decisions/2026-12-05-tower-tickets.md; the rules: core tower-shop.ts).
 *
 *   - **Tickets** are the wallet's `tickets` (an account's, kept across climbs), moved only through the ledger (asset kind `tickets`), as
 *     coins and boss tokens are: a guest's join the account it signs in to (ledger.ts mergeMoves), deleting closes them (eraseMoves), the
 *     daily check reconciles them. A floor WON pays floorTickets(floor) once (ticketsOp: op `tower-tickets:<floor's fight id>:<ledger id>`),
 *     however often its result is sent or written: the solo finish pays in its result's own batch, so a result taken is a floor paid
 *     (takeWithTickets; the review of #1276, M1), and a result sent again only answers what it paid (ticketsPaidFor); a party floor's
 *     match room pays each copy's holder before writing their copy (payTickets; tower.ts partyFloorWrite), as a crate floor's crate.
 *     Where signing in is set up only a signed-in account earns them, as XP and boss tokens (a guest can't climb there anyway: api.ts
 *     refuses the tower's routes).
 *   - **The counter** shows TOWER_SHOP.show items (core shopStock), drawn from the account's ledger id (random, private: never its public
 *     id, which anyone could run shopStock with; the review of #1276, m2) and its `roll` (`tower_shop`: how many floors it has cleared
 *     since the shop began, raised by the same op that pays a floor's tickets), so it changes only when you clear a floor, never by
 *     reloading.
 *   - **Carried items** (`tower_items`, a count per item; asset kind `tower_item`): bought with tickets (buyTowerItem: op
 *     `tower-buy:<ledger id>:<request id>`), at most TOWER_SHOP.carry at a time, carried into your next floor (carriedItem, read as a floor
 *     begins) and used once when it lands (useTowerItem, op `tower-use:<fight>:<ledger id>`; given back once if the floor is left free:
 *     giveBackTowerItem, op `tower-back:<fight>:<ledger id>`). The three piece items are on sale since step
 *     2 (Dec 5; chess tower-items.ts lands them); the rest show greyed "Coming soon" and the buy refuses them.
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
  /** A buy refused while the card, read again, says it can be bought (something changed and changed back meanwhile): rare. */
  again: "That didn't go through. Please try again.",
  /** A buy that went through. */
  bought: (name: string) => `You're carrying ${name} into your next floor.`,
  /** A buy while a floor you're playing has used its item (a free leave would give it back: usedMidFloor). */
  midFloor: "Finish the floor you're playing before you buy another item.",
} as const;

/**
 * Whether the seal says his hint after this Dice Block buy (Eric, Dec 6: "an easy way, but not obnoxious way, to let people know you tap
 * the king to use it"; his words are the app's, TowerShop.tsx SEAL_HINT): once a run ("the flag lives with the run, on the server, so a
 * reload doesn't repeat it"). The run is your open solo climb, else an open party copy, else none yet (said once until a climb begins);
 * `tower_shop.hinted_run` keeps the one it was last said for, so a new climb hears it again.
 */
async function sealHint(sql: Sql, userId: string, now: number): Promise<boolean> {
  const run = await sql.first<{ id: string }>("SELECT id FROM tower_runs WHERE user_id = ? AND status = 'open' ORDER BY kind = 'solo' DESC, updated_at DESC LIMIT 1", userId);
  const key = run?.id ?? "none";
  return !!(await sql.first(
    `INSERT INTO tower_shop (user_id, roll, at, hinted_run) VALUES (?, 0, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET hinted_run = excluded.hinted_run WHERE tower_shop.hinted_run IS NULL OR tower_shop.hinted_run != excluded.hinted_run
     RETURNING user_id`,
    userId,
    now,
    key,
  ));
}

/** A floor's tickets op's key: once per floor (its fight id) and account (its ledger id). */
const ticketsOpId = (fight: string, account: string) => `tower-tickets:${fight}:${account}`;

/** A floor's tickets op (ticketsPay): its tickets in, and the counter's roll up by one, once per floor and account. */
export function ticketsOp(a: LedgerAccount, p: { fight: string; floor: number; now: number }): Op | null {
  const n = floorTickets(p.floor);
  if (n <= 0) return null;
  return {
    id: ticketsOpId(p.fight, a.account),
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

/** A floor's tickets to pay one account: its ledger account and the op (ticketsOp). */
export interface TicketsPay {
  a: LedgerAccount;
  op: Op;
}

/**
 * A floor WON (`fight`: its id; `floor`: its number): the tickets to pay this account for it. Null: none (no such account, a guest where
 * signing in is set up, a floor off the tower).
 */
export async function ticketsPay(sql: Sql, userId: string, p: { fight: string; floor: number; now: number; signedInOnly?: boolean }): Promise<TicketsPay | null> {
  if (p.signedInOnly && !(await sql.first("SELECT 1 AS x FROM users WHERE id = ? AND (email IS NOT NULL OR google_sub IS NOT NULL)", userId))) return null;
  const a = await ledgerAccount(sql, userId);
  if (!a) return null;
  const op = ticketsOp(a, p);
  return op ? { a, op } : null;
}

/** What op `opId` paid (as stored: a retry answers the first attempt's) and your tickets now; null: it never applied. */
async function paidBy(sql: Sql, userId: string, opId: string): Promise<TicketsPaid | null> {
  const first = await firstLeg(sql, opId);
  return first ? { earned: first.delta, total: await ticketsOf(sql, userId) } : null;
}

/**
 * A floor WON: its tickets paid to this account, once (ticketsOp), and the counter re-rolled with them, in a batch of their own (a party
 * floor's match room, before it writes the member's copy: tower.ts partyFloorWrite). Null: nothing paid (ticketsPay). Sent again (the
 * room's retry), it pays nothing more and answers what the first paid.
 */
export async function payTickets(sql: Sql, userId: string, p: { fight: string; floor: number; now: number; signedInOnly?: boolean }): Promise<TicketsPaid | null> {
  const pay = await ticketsPay(sql, userId, p);
  if (!pay || (await applyOp(sql, pay.a, pay.op)) === "refused") return null;
  return paidBy(sql, userId, pay.op.id);
}

/**
 * A solo floor's result and its tickets in one batch (Dec 5; the review of #1276, M1: a pay apart from its result could be missed for
 * good once a later result was written over the row's `last`): the pay's statements, applying only while `underWay` holds (the result's
 * own write's condition), then the result's write (`take`). So the two go in together or not at all, and the ledger says which. True:
 * this attempt took the result and paid it. False: the floor wasn't under way, nothing written (or, never for a solo floor, its op was
 * already in: the caller reads the result again).
 */
export async function takeWithTickets(sql: Sql, pay: TicketsPay, underWay: Cond, take: Stmt): Promise<boolean> {
  const nonce = newId(9);
  await sql.batch([...opStatements(pay.a, { ...pay.op, when: underWay }, nonce), take]);
  return (await opOutcome(sql, pay.op.id, nonce)) === "applied";
}

/** What a floor (`fight`) paid this account, only read (a solo result sent again: tower.ts resultAgain); null: nothing paid. */
export async function ticketsPaidFor(sql: Sql, userId: string, fight: string): Promise<TicketsPaid | null> {
  const a = await sql.first<{ account: string }>("SELECT account FROM ledger_accounts WHERE user_id = ?", userId);
  return a ? paidBy(sql, userId, ticketsOpId(fight, a.account)) : null;
}

// ---------------- Using a carried item (step 2, Dec 5: the piece items) ----------------

/** A floor's item-use op's key: once per floor (its fight id) and account (its ledger id). (usedMidFloor builds the same key in SQL.) */
const useOpId = (fight: string, account: string) => `tower-use:${fight}:${account}`;

/**
 * A solo floor of yours under way whose item has landed (its use in: useOpId's key, built from the run's fight here): a free leave of it
 * gives the item back (leaveFreeWithItem), so a buy meanwhile is refused, never left to carry you past TOWER_SHOP.carry once it's back
 * (the delta review of #1283, finding 6: used, a buy from a second tab, the free leave). A party floor never gives one back. (A fight that
 * doesn't parse is read as none, as fightOf does, never an error that stops every buy.)
 */
const FIGHT_OF = (key: string) => `CASE WHEN json_valid(r.fight) THEN json_extract(r.fight, '$.${key}') END`;
const usedMidFloor = (userId: string, account: string): Cond =>
  cond(
    `EXISTS (SELECT 1 FROM tower_runs r JOIN ledger l ON l.op_id = 'tower-use:' || ${FIGHT_OF("id")} || ':' || ? AND l.leg = 0
       WHERE r.user_id = ? AND r.status = 'open' AND r.fight IS NOT NULL AND ${FIGHT_OF("lobby")} IS NULL)`,
    account,
    userId,
  );

/** The item an account carries now (one at most: TOWER_SHOP.carry; a guest's merged in could make more: the first by id), or null. */
export async function carriedItem(sql: Sql, userId: string): Promise<TowerItemId | null> {
  return (await carriedItems(sql, [userId]))[0]?.item ?? null;
}

/**
 * The items these accounts carry into a floor, one each (the first by id of what they hold: the review of #1276, nit 2, `n > 0`), in the
 * order given: a party's START (tower.ts preparePartyFloor), `holder` each one's account. Accounts carrying none are left out.
 */
export async function carriedItems(sql: Sql, uids: readonly string[]): Promise<{ item: TowerItemId; holder: string }[]> {
  if (!uids.length) return [];
  const rows = await sql.all<{ user_id: string; item: string }>(`SELECT user_id, item FROM tower_items WHERE n > 0 AND user_id IN (${uids.map(() => "?").join(", ")}) ORDER BY item`, ...uids);
  return uids.flatMap((u) => {
    const item = rows.find((r) => r.user_id === u && isTowerItem(r.item))?.item;
    return item && isTowerItem(item) ? [{ item, holder: u }] : [];
  });
}

/**
 * A carried item landed on a floor (`fight`: its id): taken from `tower_items` once, whatever the floor's end (Eric's design: "a floor lost
 * or left after the item landed still uses it"), however often it's sent (the device's call and its result's `used`; a party room's
 * retry): op `tower-use:<fight>:<ledger id>`, only while one is held (`n > 0`) and, for a solo floor, only while `underWay` holds (the
 * floor still under way as read: a call that arrives after the floor ended takes nothing, so a free leave's give-back never misses one).
 * True: used now or already; false: none held to use, or the floor no longer under way.
 */
export async function useTowerItem(sql: Sql, userId: string, fight: string, item: TowerItemId, now: number, underWay?: Cond): Promise<boolean> {
  const a = await ledgerAccount(sql, userId);
  if (!a) return false;
  const held = cond("EXISTS (SELECT 1 FROM tower_items WHERE user_id = ? AND item = ? AND n > 0)", userId, item);
  const out = await applyOp(sql, a, {
    id: useOpId(fight, a.account),
    reason: "tower-item",
    now,
    when: underWay ? cond(`${held.sql} AND ${underWay.sql}`, ...held.params, ...underWay.params) : held,
    legs: [leg.towerItems(userId, item, -1, `tower:${fight}`)],
  });
  return out !== "refused";
}

/** Whether a floor (`fight`: its id) used this account's item: its landing's use is in the ledger (useTowerItem's op). */
export async function itemUsedOn(sql: Sql, userId: string, fight: string): Promise<boolean> {
  const a = await sql.first<{ account: string }>("SELECT account FROM ledger_accounts WHERE user_id = ?", userId);
  return !!a && !!(await sql.first("SELECT 1 AS x FROM ledger WHERE op_id = ? AND leg = 0", useOpId(fight, a.account)));
}

/**
 * A solo floor left free with an item carried in (tower.ts stopTower; the review of #1283, finding 5): a free leave is as if the floor never
 * began, so the item its landing used (op `tower-use:<fight>:<ledger id>`) is given back, once (op `tower-back:<fight>:<ledger id>`), to
 * land again on the replay. The give-back and the leave's write (`take`: the run's UPDATE, applying only while `underWay`, the floor still
 * under way as read) go in together or not at all (the delta review of #1283, finding 3: apart, an error between the two lost the item
 * for good, the retry finding the floor already ended). Not used: the leave alone, only while it's still not used, so a use arriving
 * meanwhile is caught and given back with it; after the leave none can follow (useTowerItem's `underWay`). True: this attempt took the
 * leave (and gave back what was used); false: the floor wasn't under way, nothing written.
 */
export async function leaveFreeWithItem(sql: Sql, userId: string, fight: string, item: TowerItemId, now: number, underWay: Cond, take: Stmt): Promise<boolean> {
  const a = await ledgerAccount(sql, userId);
  if (!a) return !!(await sql.first(`${take.sql} RETURNING id`, ...take.params));
  const used = cond("EXISTS (SELECT 1 FROM ledger WHERE op_id = ? AND leg = 0)", useOpId(fight, a.account));
  // (Nothing used yet: the leave alone. Refused, a use came in meanwhile (given back below) or the floor had ended (nothing below either).)
  if (!(await sql.first(`SELECT 1 AS x WHERE ${used.sql}`, ...used.params)) && (await sql.first(`${take.sql} AND NOT ${used.sql} RETURNING id`, ...take.params, ...used.params))) return true;
  // (Used: the give-back applies only while the floor is under way, the leave's own condition, so its outcome is the leave's too.)
  const back: Op = { id: `tower-back:${fight}:${a.account}`, reason: "tower-item-back", now, when: cond(`${used.sql} AND ${underWay.sql}`, ...used.params, ...underWay.params), legs: [leg.towerItems(userId, item, 1, `tower:${fight}`)] };
  const nonce = newId(9);
  await sql.batch([...opStatements(a, back, nonce), take]);
  return (await opOutcome(sql, back.id, nonce)) === "applied";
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

/** One read of what the card needs: tickets, the roll, the items carried, and the counter's seed (the ledger id: null, none made yet). */
async function shopFacts(
  sql: Sql,
  userId: string,
): Promise<{ tickets: number; roll: number; held: Partial<Record<TowerItemId, number>>; heldN: number; account: string | null }> {
  const row = await sql.first<{ tickets: number | null; roll: number | null; items: string | null; account: string | null }>(
    `SELECT (SELECT tickets FROM wallets WHERE user_id = ?1) AS tickets, (SELECT roll FROM tower_shop WHERE user_id = ?1) AS roll,
       (SELECT json_group_object(item, n) FROM tower_items WHERE user_id = ?1 AND n > 0) AS items,
       (SELECT account FROM ledger_accounts WHERE user_id = ?1) AS account`,
    userId,
  );
  const held: Partial<Record<TowerItemId, number>> = {};
  let heldN = 0;
  for (const [id, n] of Object.entries(JSON.parse(row?.items ?? "{}") as Record<string, number>)) {
    if (!isTowerItem(id) || !(n > 0)) continue;
    held[id] = n;
    heldN += n;
  }
  return { tickets: row?.tickets ?? 0, roll: row?.roll ?? 0, held, heldN, account: row?.account ?? null };
}

/**
 * GET /api/tower/shop: the seal's card. `best`: your best floor, solo or squad (an item's `unlockAfter` reads it: tower.ts towerBests, the
 * higher); `items`: the item defs (TOWER_SHOP.items; a test stands in ready ones).
 */
export async function towerShopState(sql: Sql, userId: string, best: number, items: (id: TowerItemId) => TowerItemDef = towerItem): Promise<TowerShopState> {
  const f = await shopFacts(sql, userId);
  // (Seeded by the ledger id, made here the first time it's needed; never the public account id: the review of #1276, m2. No such
  // account: nothing it could buy.)
  const stock = shopStock(f.account ?? (await ledgerAccount(sql, userId))?.account ?? "", f.roll);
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
 * Refused (409) with the card as it is now and why (refusedWhy): the counter changed (`gone`), or the item greyed (its note: "Coming soon",
 * "Unlocks after floor N", "Not enough tickets", ...). The shop paused (PAUSE_SHOP): 503, after a buy already made has been answered as it
 * was. `best`: your best floor (towerShopState); `items`: the item defs (a test stands in ready ones).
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
  const id = body.item;
  const roll = body.roll;
  const a = await ledgerAccount(sql, userId);
  if (!a) return { status: 400, body: { message: TOWER_SHOP_LINES.bad } };
  const opId = keyFor(opKeys.request("tower-buy", request), a);
  // (A buy already made with this request: answered as it was, whatever the counter shows now, and even while the shop rests: a retry
  // of a buy that went through is told so. The review of #1276, m4.)
  const made = await firstLeg(sql, opId);
  if (made) return { status: 200, body: { bought: (await sql.first<{ asset_id: string }>("SELECT asset_id FROM ledger WHERE op_id = ? AND leg = 1", opId))?.asset_id ?? id, shop: await towerShopState(sql, userId, opts.best, items) } };
  if (opts.paused) return { status: 503, body: { message: pausedLine("shop"), paused: "shop" } };
  const shop = await towerShopState(sql, userId, opts.best, items);
  if (shop.roll !== roll || shop.items.find((i) => i.id === id)?.state !== "buy") return { status: 409, body: { message: refusedWhy(shop, id, roll), shop } };
  const mid = usedMidFloor(userId, a.account);
  const midNow = async () => !!(await sql.first(`SELECT 1 AS x WHERE ${mid.sql}`, ...mid.params));
  if (await midNow()) return { status: 409, body: { message: TOWER_SHOP_LINES.midFloor, shop } };
  const def = items(id);
  const out = await applyOp(sql, a, {
    id: opId,
    reason: "tower-shop",
    now,
    // (All of it in the buy's own statement: the tickets there, room to carry it, the counter the one the card was read from, and no floor
    // under way whose used item a free leave could give back.)
    // (Plain `?`s: the ledger's own parameters come first in the statement: ledger.ts opStatements.)
    when: cond(
      `EXISTS (SELECT 1 FROM wallets WHERE user_id = ? AND tickets >= ?) AND COALESCE((SELECT SUM(n) FROM tower_items WHERE user_id = ?), 0) < ?
       AND COALESCE((SELECT roll FROM tower_shop WHERE user_id = ?), 0) = ? AND NOT ${mid.sql}`,
      userId,
      def.price,
      userId,
      TOWER_SHOP.carry,
      userId,
      roll,
      ...mid.params,
    ),
    legs: [leg.tickets(userId, -def.price, request), leg.towerItems(userId, id, 1, request)],
  });
  const after = await towerShopState(sql, userId, opts.best, items);
  // (Refused by the guard (a race: two tabs, a floor cleared meanwhile): why, from the card as it is now. The review of #1276, m3.)
  if (out === "refused") return { status: 409, body: { message: (await midNow()) ? TOWER_SHOP_LINES.midFloor : refusedWhy(after, id, roll), shop: after } };
  // (The Dice Block is used from the God King's menu: the seal says so, once a run.)
  const hint = id === DICE_ITEM && (await sealHint(sql, userId, now));
  return { status: 200, body: { bought: id, message: TOWER_SHOP_LINES.bought(def.name), shop: after, ...(hint ? { hint: true } : {}) } };
}

/**
 * Why a buy of `id` from the counter of `roll` can't go through, by the card as it is now (`shop`): the counter changed (a floor cleared
 * since: "The shop has new items"), else the item's own note ("You're carrying an item", "Not enough tickets", ...). An item the card
 * says can be bought (something changed and changed back while the buy was tried): "try again".
 */
function refusedWhy(shop: TowerShopState, id: TowerItemId, roll: number): string {
  const on = shop.items.find((i) => i.id === id);
  if (!on || shop.roll !== roll) return TOWER_SHOP_LINES.gone;
  return itemNote(on) ?? TOWER_SHOP_LINES.again;
}

/**
 * A guest's counter joins the account it signs in to, for the sign-in's one batch (accounts.ts): the account keeps its own roll (its
 * counter doesn't change under it), or takes the guest's if it has none. (Tickets and carried items move with the ledger: mergeMoves.)
 */
export const towerShopMoves = (from: string, to: string): Stmt[] => [
  // (The account keeps its own counter. The run the seal's hint was said for comes too (the review of #1305): the guest's runs move to
  // the account (towerMoves), so the hint isn't said again in a run that heard it; an account that has a row keeps its own, or takes the
  // guest's where it has none.)
  stmt(
    "INSERT INTO tower_shop (user_id, roll, at, hinted_run) SELECT ?, roll, at, hinted_run FROM tower_shop WHERE user_id = ? ON CONFLICT (user_id) DO UPDATE SET hinted_run = COALESCE(tower_shop.hinted_run, excluded.hinted_run)",
    to,
    from,
  ),
  stmt("DELETE FROM tower_shop WHERE user_id = ?", from),
];

/** Deleting the account: its counter's roll. (Its tickets and carried items close with the ledger: eraseMoves.) */
export const towerShopDeletes = (userId: string): Stmt[] => [stmt("DELETE FROM tower_shop WHERE user_id = ?", userId)];

/** The account's part of "Download my data": your tickets, the items you carry, and how many floors the counter has re-rolled for. */
export async function towerShopDownload(sql: Sql, userId: string): Promise<{ tickets: number; carrying: unknown[]; shopRoll: number }> {
  const f = await shopFacts(sql, userId);
  return { tickets: f.tickets, carrying: Object.entries(f.held).map(([item, n]) => ({ item, n })), shopRoll: f.roll };
}
