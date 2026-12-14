import {
  CRYSTAL_BALL,
  DICE_ITEM,
  TOWER_ITEM_IDS,
  TOWER_SHOP,
  bestMoveTickets,
  floorTickets,
  stackTickets,
  isTowerItem,
  itemNote,
  moreToUnlock,
  pausedLine,
  refreshHasNew,
  sellPrice,
  shopItems,
  shopShelf,
  towerItem,
  type ShopItemView,
  type TowerItemDef,
  type TowerItemId,
} from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { applyOp, cond, firstLeg, keyFor, leg, ledgerAccount, newId, opKeys, opOutcome, opStatements, requestId, type Cond, type LedgerAccount, type Op } from "./ledger.ts";

/**
 * The Battle Tower's Tickets and the seal's shop (Eric, Dec 5; docs/decisions/2026-12-05-tower-tickets.md; the rules: core tower-shop.ts).
 *
 *   - **Tickets** are the wallet's `tickets` (an account's, for one climb: a climb's end takes them, Dec 8: tower.ts endTickets), moved
 *     only through the ledger (asset kind `tickets`), as coins and boss tokens are: a guest's join the account it signs in to (ledger.ts
 *     mergeMoves), deleting closes them (eraseMoves), the daily check reconciles them. A floor WON pays floorTickets(floor) once (ticketsOp: op `tower-tickets:<floor's fight id>:<ledger id>`),
 *     however often its result is sent or written: the solo finish pays in its result's own batch, so a result taken is a floor paid
 *     (takeWithTickets; the review of #1276, M1), and a result sent again only answers what it paid (ticketsPaidFor); a party floor's
 *     match room pays each copy's holder before writing their copy (payTickets; tower.ts partyFloorWrite), as a crate floor's crate.
 *     Where signing in is set up only a signed-in account earns them, as XP and boss tokens (a guest can't climb there anyway: api.ts
 *     refuses the tower's routes).
 *   - **The counter** shows TOWER_SHOP.show items (core shopStock: by weight, from what's built and unlocked; v2, Dec 7), drawn from the
 *     account's ledger id (random, private: never its public id, which anyone could run shopStock with; the review of #1276, m2), its
 *     `roll` (`tower_shop`: one more each time a floor of yours ends, won, lost or drawn, never a free leave: shopRoll) and its draw (0, or 1
 *     once this visit's free refresh is used: `tower_shop.refreshed`, the roll it was used on; refreshTowerShop), then each spot bought
 *     dealt a new item in place (core shopShelf; `tower_shop.shelf`, Dec 8), so it changes only between floors, with the refresh and with a
 *     buy, never by reloading.
 *   - **Held items** (`tower_items`, a count per item; asset kind `tower_item`; the account's for one climb: a climb's end takes them with
 *     its tickets, Dec 8: tower.ts endHoldings): bought with tickets (buyTowerItem: op
 *     `tower-buy:<ledger id>:<request id>`), at most TOWER_SHOP.carry at a time (an item's `holdMax` of one), sold back for half
 *     (sellTowerItem: op `tower-sell:<ledger id>:<request id>`), carried into every floor, one of each item (carriedItems, read as a floor
 *     begins) and each used once when it lands or is used (useTowerItem, op `tower-use:<fight>:<ledger id>:<item>`; given back once if the
 *     floor is left free: leaveFreeWithItems, op `tower-back:<fight>:<ledger id>:<item>`). Only built items (`ready`) are for sale.
 * (Only types come from accounts.ts: it imports this file's schema while it loads.)
 */

/**
 * A host's party floor under way with others in it (tower.ts Fight.with: every other member's account, as its START began it), over a
 * tower_runs row (`t`: its alias and a dot, or ""): the partial index tower_runs_guests holds exactly these rows, so a look-up for a guest
 * reads only them. (CASE: json_type fails on text that isn't JSON.)
 */
export const guestsOn = (t: string) => `${t}status = 'open' AND ${t}kind = 'solo' AND (CASE WHEN json_valid(${t}fight) THEN json_type(${t}fight, '$.with') END) = 'array'`;

export const TOWER_SHOP_SCHEMA = [
  // The tower items you carry (Dec 5), a count per item: a balance, written only by ledger.ts (leg.towerItems).
  `CREATE TABLE IF NOT EXISTS tower_items (
    user_id TEXT NOT NULL,
    item TEXT NOT NULL,
    n INTEGER NOT NULL CHECK (n >= 0),
    PRIMARY KEY (user_id, item)
  )`,
  // The seal's counter's roll (Dec 5): how many floors of the account's have ended since the shop began (v2, Dec 7; a floor cleared
  // before: its counter is drawn from it), and when it last moved. No row: none yet (roll 0). (`hinted_run`, `refreshed`, `floor`: tower.ts
  // TOWER_COLUMNS.)
  `CREATE TABLE IF NOT EXISTS tower_shop (
    user_id TEXT PRIMARY KEY,
    roll INTEGER NOT NULL,
    at INTEGER NOT NULL
  )`,
  // A host's party floors under way with others in them (the review of #1316, M1: guestsOn), so finding the one you're a guest on reads
  // only those, never every open climb.
  `CREATE INDEX IF NOT EXISTS tower_runs_guests ON tower_runs (id) WHERE ${guestsOn("")}`,
];

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

/** The words the shop answers with (the card shows them; the same words the core's notes use for a greyed item). */
export const TOWER_SHOP_LINES = {
  bad: "Bad request",
  /** The item isn't on the counter now (a floor ended, or the refresh used, since the card was read). */
  gone: "The shop has new items. Take another look.",
  /** A buy refused while the card, read again, says it can be bought (something changed and changed back meanwhile): rare. */
  again: "That didn't go through. Please try again.",
  /** A buy that went through. */
  bought: (name: string) => `You're carrying ${name} into your next floor.`,
  /** An Extra Life bought (v2): a life for your climb now. */
  boughtLife: "You have one more life for this climb.",
  /**
   * A buy of an item you hold its `holdMax` of already (the card greys it "You have one"; only a stale page or a second tab sends one): the
   * Dice Block (Eric, Dec 9: "Only allow 1 dice block in your inventory at a time"), the Crystal Ball and Queen's Return.
   */
  holdOne: (name: string) => `You can only carry one ${name} at a time.`,
  /** A buy while a floor you're playing has used its item (a free leave would give it back: usedMidFloor). */
  midFloor: "Finish the floor you're playing before you buy another item.",
  /** A sale that went through (the seal pays half: core sellPrice). */
  sold: (name: string, n: number) => `The seal paid you ${n} ${n === 1 ? "ticket" : "tickets"} for ${name}.`,
  /** A sale while a floor of yours is under way: what you hold is in it. */
  sellMidFloor: "Finish the floor you're playing before you sell an item.",
  /** A sale of an item you don't hold (sold or used since the card was read). */
  notHeld: "You don't have that item now.",
  /** The refresh asked for again on a visit that has used it. */
  refreshed: "You've used this visit's free refresh.",
  /** The refresh asked for while it can't show anything new (refreshHasNew: no item outside the first three). */
  noneNew: "The seal has no new items to show yet.",
  /**
   * A buy, refresh or sale with no climb of yours open, outside a tower party (Dec 8): the page shows none of them there (the seal's line
   * alone, app TowerShop.tsx SEAL_CLOSED), so only a stale page or a hand-made request sends one, and it spends nothing.
   */
  closed: "Start a climb to shop.",
} as const;

/**
 * No climb of yours open (the card's `climbing`) and the request not from a tower party (`party: true`: a host's guest holds no climb of
 * their own and still buys for its floors; the server can't see a party between floors, so the page says so). Dec 8: the seal
 * sells nothing outside a climb and buys nothing back. Checked before the buy or sale, not in its statement: a climb ending in between
 * takes the item bought with the rest (tower.ts endHoldings), and a sale after it finds none held to sell.
 */
const shopClosed = (shop: TowerShopState, party: unknown): boolean => !shop.climbing && party !== true;

/**
 * Whether the seal says his hint after this buy of an item used from the God King's menu (a `king` item: the Dice Block; Eric, Dec 6: "an easy way, but not obnoxious way, to let people know you tap
 * the king to use it"; his words are the app's, seal-lines.ts SEAL_HINT): once a run ("the flag lives with the run, on the server, so a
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

/**
 * A floor's tickets op (ticketsPay): its tickets in, once per floor and account: floorTickets plus 1 for each best move found on it, at
 * most TOWER_SHOP.bestMove.perFloor (`best`: a solo floor's device's word, a party's room's count; v2, Dec 7, phase C), in the same op, so a
 * floor's best moves are paid once, only on a win, with its tickets. (The counter's roll moves with the floor's end: shopRoll.) Boingo's
 * tower on it (Dec 14: `stack`, each run's height) pays in the same op whatever the floor's end (`won` false: its tickets alone).
 */
export function ticketsOp(a: LedgerAccount, p: { fight: string; floor: number; now: number; best?: unknown; stack?: unknown; won?: boolean }): Op | null {
  const base = floorTickets(p.floor);
  const n = base > 0 ? (p.won === false ? 0 : base + bestMoveTickets(p.best)) + stackTickets(p.stack) : 0;
  if (n <= 0) return null;
  return {
    id: ticketsOpId(p.fight, a.account),
    reason: "tower-floor",
    now: p.now,
    legs: [leg.tickets(a.user, n, `tower:${p.fight}`)],
  };
}

/**
 * A floor of this account's has ended, won, lost or drawn (a free leave never counts: v2, Dec 7, "a visit is between floors"): the counter's
 * roll up by one, so the next visit has a new counter and a new free refresh. Only while `when` holds: the floor still under way, in its
 * end's own batch, before the end's write (tower.ts: a solo result or counted leave, a party copy's write and its host's guests'), so a
 * retry never moves it twice.
 *
 * The weights' floor goes with the roll (`tower_shop.floor`; the review of #1316, m1): the floor you play next as the roll moves, so the
 * counter stays the same until the next floor ends, whatever moves your climbs meanwhile (a climb replaced, a party's START). `next`: the
 * climb this end is on (its id) and its floor after it (0: the climb is over), as the end's write leaves it; the floor is the deepest of
 * that and your other open climbs, 1 with none.
 */
export const shopRoll = (userId: string, now: number, when?: Cond, next?: { run: string; floor: number }): Stmt =>
  stmt(
    `INSERT INTO tower_shop (user_id, roll, at, floor)
     SELECT ?, 1, ?, MAX(?, COALESCE((SELECT MAX(floor) FROM tower_runs WHERE user_id = ? AND status = 'open' AND id IS NOT ?), 1)) WHERE ${when?.sql ?? "1"}
     ON CONFLICT (user_id) DO UPDATE SET roll = roll + 1, at = excluded.at, floor = excluded.floor`,
    userId,
    now,
    next?.floor ?? 1,
    userId,
    next?.run ?? null,
    ...(when?.params ?? []),
  );

/**
 * What a floor paid: the tickets it earned (as stored: a retry answers the first attempt's), your tickets now, and how many of them were for
 * best moves (`best`: what it earned over the floor's own, so the result screen says it; v2, Dec 7, phase C; none: left out).
 */
export interface TicketsPaid {
  earned: number;
  total: number;
  best?: number;
  /** Of them, Boingo's tower's (Dec 14), when it paid some. */
  stack?: number;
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
export async function ticketsPay(sql: Sql, userId: string, p: { fight: string; floor: number; now: number; signedInOnly?: boolean; best?: unknown; stack?: unknown; won?: boolean }): Promise<TicketsPay | null> {
  if (p.signedInOnly && !(await sql.first("SELECT 1 AS x FROM users WHERE id = ? AND (email IS NOT NULL OR google_sub IS NOT NULL)", userId))) return null;
  const a = await ledgerAccount(sql, userId);
  if (!a) return null;
  const op = ticketsOp(a, p);
  return op ? { a, op } : null;
}

/**
 * What op `opId` paid for `floor` (as stored: a retry answers the first attempt's) and your tickets now; null: it never applied. `stack`: of
 * them, Boingo's tower's (as the result recorded them); `won`: the floor's own and its best moves are in it.
 */
async function paidBy(sql: Sql, userId: string, opId: string, floor: number, stack = 0, won = true): Promise<TicketsPaid | null> {
  const first = await firstLeg(sql, opId);
  if (!first) return null;
  const tower = Math.min(stack, first.delta);
  const best = won ? Math.max(0, first.delta - tower - floorTickets(floor)) : 0;
  return { earned: first.delta, total: await ticketsOf(sql, userId), ...(best ? { best } : {}), ...(tower ? { stack: tower } : {}) };
}

/**
 * A floor WON: its tickets paid to this account, once (ticketsOp), and the counter re-rolled with them, in a batch of their own (a party
 * floor's match room, before it writes the member's copy: tower.ts partyFloorWrite). Null: nothing paid (ticketsPay). Sent again (the
 * room's retry), it pays nothing more and answers what the first paid.
 */
export async function payTickets(sql: Sql, userId: string, p: { fight: string; floor: number; now: number; signedInOnly?: boolean; best?: unknown; stack?: unknown; won?: boolean }): Promise<TicketsPaid | null> {
  const pay = await ticketsPay(sql, userId, p);
  if (!pay || (await applyOp(sql, pay.a, pay.op)) === "refused") return null;
  return paidBy(sql, userId, pay.op.id, p.floor, stackTickets(p.stack), p.won !== false);
}

/**
 * A solo floor's result and its tickets in one batch (Dec 5; the review of #1276, M1: a pay apart from its result could be missed for
 * good once a later result was written over the row's `last`): the pay's statements, applying only while `underWay` holds (the result's
 * own write's condition), then the result's writes (`take`: the counter's roll, guarded the same way, and the result). So they go in
 * together or not at all, and the ledger says which. True: this attempt took the result and paid it. False: the floor wasn't under way,
 * nothing written (or, never for a solo floor, its op was already in: the caller reads the result again).
 */
export async function takeWithTickets(sql: Sql, pay: TicketsPay, underWay: Cond, take: readonly Stmt[]): Promise<boolean> {
  const nonce = newId(9);
  await sql.batch([...opStatements(pay.a, { ...pay.op, when: underWay }, nonce), ...take]);
  return (await opOutcome(sql, pay.op.id, nonce)) === "applied";
}

/** What floor `floor` (`fight`) paid this account, only read (a solo result sent again: tower.ts resultAgain); null: nothing paid. */
export async function ticketsPaidFor(sql: Sql, userId: string, fight: string, floor: number, stack = 0, won = true): Promise<TicketsPaid | null> {
  const a = await sql.first<{ account: string }>("SELECT account FROM ledger_accounts WHERE user_id = ?", userId);
  return a ? paidBy(sql, userId, ticketsOpId(fight, a.account), floor, stack, won) : null;
}

// ---------------- Using a carried item (step 2, Dec 5: the piece items; v2: up to 3 a floor) ----------------

/** An item's use op's key on a floor: once per floor (its fight id), account (its ledger id) and item. (usedMidFloor builds the same key in SQL.) */
const useOpId = (fight: string, account: string, item: TowerItemId) => `tower-use:${fight}:${account}:${item}`;

/**
 * A solo floor of yours under way with an item used on it (a use in: useOpId's key, built from the run's fight and its items here): a free
 * leave of it gives the item back (leaveFreeWithItems), so a buy meanwhile is refused, never left to carry you past TOWER_SHOP.carry once
 * it's back (the delta review of #1283, finding 6: used, a buy from a second tab, the free leave). A party floor never gives one back. (A
 * fight that doesn't parse is read as none, as fightOf does, never an error that stops every buy.)
 */
const FIGHT_OF = (key: string) => `CASE WHEN json_valid(r.fight) THEN json_extract(r.fight, '$.${key}') END`;
const usedMidFloor = (userId: string, account: string): Cond =>
  cond(
    `EXISTS (SELECT 1 FROM tower_runs r, json_each(CASE WHEN json_valid(r.fight) THEN r.fight ELSE '{}' END, '$.items') i
       JOIN ledger l ON l.op_id = 'tower-use:' || ${FIGHT_OF("id")} || ':' || ? || ':' || i.value AND l.leg = 0
       WHERE r.user_id = ? AND r.status = 'open' AND r.fight IS NOT NULL AND ${FIGHT_OF("lobby")} IS NULL)`,
    account,
    userId,
  );
/** guestOnFloor in SQL, the account given as SQL (`who`: a `?`, or a column of the statement around it). */
const guestOnFloorSql = (who: string) =>
  `EXISTS (SELECT 1 FROM tower_runs r, json_each(CASE WHEN json_valid(r.fight) THEN r.fight ELSE '{}' END, '$.with') w WHERE ${guestsOn("r.")} AND w.value = ${who})`;
/** You're in a host's party floor under way (the review of #1316, M1): everything you held as it began went into its room. */
export const guestOnFloor = (userId: string): Cond => cond(guestOnFloorSql("?"), userId);
/** floorUnderWay in SQL, the account given as SQL (`who`: a `?` (twice), or a column of the statement around it). */
export const floorUnderWaySql = (who: string) =>
  `(EXISTS (SELECT 1 FROM tower_runs u WHERE u.user_id = ${who} AND u.status = 'open' AND u.fight IS NOT NULL) OR ${guestOnFloorSql(who)})`;
/**
 * A floor of yours under way: your solo climb's, your party copy's, or a host's you're in (guestOnFloor). What you held as it began is in
 * it, so nothing is sold meanwhile (sellTowerItem), the card's Sell greys (`busy`), no other floor of yours begins (tower.ts
 * startTowerFloor, in its own UPDATE) and a party's START carries none of yours in (carriedItems' `idle`).
 */
export const floorUnderWay = (userId: string): Cond => cond(floorUnderWaySql("?"), userId, userId);

/** The items an account carries into its next floor: one of each item it holds (v2: "everything you hold goes into every floor"). */
export async function carriedItemsOf(sql: Sql, userId: string): Promise<TowerItemId[]> {
  return (await carriedItems(sql, [userId])).map((c) => c.item);
}

/**
 * The items these accounts carry into a floor (v2, Dec 7: everything each holds, one of each item, each used at most once a floor), in the
 * order given and, for each, the card's order (cheapest first: core TOWER_ITEM_IDS): a party's START (tower.ts preparePartyFloor) and a
 * solo floor's (carriedItemsOf), `holder` each one's account. At most TOWER_SHOP.carry each (a guest's merged in could hold more: the
 * first ones). Accounts carrying none are left out. `idle` (a party's START): an account with a floor under way elsewhere carries none in,
 * since what it holds is in that floor (the delta review of #1316, n2: the same item used twice for one payment); the party still starts.
 */
export async function carriedItems(sql: Sql, uids: readonly string[], opts: { idle?: boolean } = {}): Promise<{ item: TowerItemId; holder: string }[]> {
  if (!uids.length) return [];
  const idle = opts.idle ? ` AND NOT ${floorUnderWaySql("t.user_id")}` : "";
  const rows = await sql.all<{ user_id: string; item: string }>(`SELECT user_id, item FROM tower_items t WHERE n > 0 AND user_id IN (${uids.map(() => "?").join(", ")})${idle}`, ...uids);
  return uids.flatMap((u) =>
    TOWER_ITEM_IDS.filter((id) => rows.some((r) => r.user_id === u && r.item === id))
      .slice(0, TOWER_SHOP.carry)
      .map((item) => ({ item, holder: u })),
  );
}

/**
 * A carried item landed or used on a floor (`fight`: its id): taken from `tower_items` once, whatever the floor's end (Eric's design: "a
 * floor lost or left after the item landed still uses it"), however often it's sent (the device's call and its result's `used`; a party
 * room's retry): op `tower-use:<fight>:<ledger id>:<item>`, only while one is held (`n > 0`) and, for a solo floor, only while `underWay`
 * holds (the floor still under way as read: a call that arrives after the floor ended takes nothing, so a free leave's give-back never
 * misses one). True: used now or already; false: none held to use, or the floor no longer under way.
 */
export async function useTowerItem(sql: Sql, userId: string, fight: string, item: TowerItemId, now: number, underWay?: Cond): Promise<boolean> {
  const a = await ledgerAccount(sql, userId);
  if (!a) return false;
  const held = cond("EXISTS (SELECT 1 FROM tower_items WHERE user_id = ? AND item = ? AND n > 0)", userId, item);
  const out = await applyOp(sql, a, {
    id: useOpId(fight, a.account, item),
    reason: "tower-item",
    now,
    when: underWay ? cond(`${held.sql} AND ${underWay.sql}`, ...held.params, ...underWay.params) : held,
    legs: [leg.towerItems(userId, item, -1, `tower:${fight}`)],
  });
  return out !== "refused";
}

/** The ledger's source of a Crystal Ball spent on a solo floor's move: the floor and the board's ply it helped (useCrystalBall). */
const ballSource = (fight: string, ply: number) => `tower:${fight}@${ply}`;

/**
 * A solo floor's Crystal Ball (v2, Dec 7, phase C; tower.ts useFloorItem): the device asks before it shows anything, naming the board's ply
 * (`ply`) the lines are for. Spent once a floor (useTowerItem's op, the ply kept as its source), only while it's held and the floor under
 * way. True: it's spent for this ply, now or by this same ask before (a retry whose answer was lost), so the device shows the lines. False:
 * nothing spent and nothing marked (none held, the floor over, or the floor's ball already spent on another ply), so the lines don't show.
 * One a floor, so at most 1 helped move a floor however many a device sends (TOWER_SHOP.helpedMax is the room's and the runner's guard).
 */
export async function useCrystalBall(sql: Sql, userId: string, fight: string, ply: number, now: number, underWay?: Cond): Promise<boolean> {
  const a = await ledgerAccount(sql, userId);
  if (!a) return false;
  const held = cond("EXISTS (SELECT 1 FROM tower_items WHERE user_id = ? AND item = ? AND n > 0)", userId, CRYSTAL_BALL);
  const id = useOpId(fight, a.account, CRYSTAL_BALL);
  const out = await applyOp(sql, a, {
    id,
    reason: "tower-item",
    now,
    when: underWay ? cond(`${held.sql} AND ${underWay.sql}`, ...held.params, ...underWay.params) : held,
    legs: [leg.towerItems(userId, CRYSTAL_BALL, -1, ballSource(fight, ply))],
  });
  if (out === "applied") return true;
  if (out === "refused") return false;
  return (await sql.first<{ source_id: string | null }>("SELECT source_id FROM ledger WHERE op_id = ? AND leg = 0", id))?.source_id === ballSource(fight, ply);
}

/** Which of `items` a floor (`fight`: its id) used of this account's: each one's use is in the ledger (useTowerItem's op), in their order. */
export async function itemsUsedOn(sql: Sql, userId: string, fight: string, items: readonly TowerItemId[]): Promise<TowerItemId[]> {
  const a = items.length ? await sql.first<{ account: string }>("SELECT account FROM ledger_accounts WHERE user_id = ?", userId) : null;
  if (!a) return [];
  const ids = items.map((i) => useOpId(fight, a.account, i));
  const rows = await sql.all<{ op_id: string }>(`SELECT op_id FROM ledger WHERE leg = 0 AND op_id IN (${ids.map(() => "?").join(", ")})`, ...ids);
  return items.filter((_, k) => rows.some((r) => r.op_id === ids[k]));
}

/**
 * A solo floor left free with items carried in (tower.ts stopTower; the review of #1283, finding 5): a free leave is as if the floor never
 * began, so each item (of `items`: the floor's that a free leave gives back, never a rolled Dice Block) its landing used (op
 * `tower-use:<fight>:<ledger id>:<item>`) is given back, once (op `tower-back:<fight>:<ledger id>:<item>`), to land again on the replay.
 * The give-backs and the leave's write (`take`: the run's UPDATE, applying only while `underWay`, the floor still under way as read) go in
 * together or not at all (the delta review of #1283, finding 3: apart, an error between the two lost the item for good, the retry finding
 * the floor already ended). Each statement also holds only while the items read as not used are still not used, so a use arriving
 * meanwhile stops the batch, and the leave is tried again, giving that one back too; after the leave none can follow (useTowerItem's
 * `underWay`). True: this attempt took the leave (and gave back what was used); false: the floor wasn't under way, nothing written.
 */
export async function leaveFreeWithItems(sql: Sql, userId: string, fight: string, items: readonly TowerItemId[], now: number, underWay: Cond, take: Stmt): Promise<boolean> {
  const a = await ledgerAccount(sql, userId);
  if (!a) return !!(await sql.first(`${take.sql} RETURNING id`, ...take.params));
  const used = (item: TowerItemId) => cond("EXISTS (SELECT 1 FROM ledger WHERE op_id = ? AND leg = 0)", useOpId(fight, a.account, item));
  for (let attempt = 0; attempt < 3; attempt++) {
    const back = await itemsUsedOn(sql, userId, fight, items);
    // (What must still hold as the batch goes in: the floor under way, and nothing used beyond what this attempt read.)
    const still = [underWay, ...items.filter((i) => !back.includes(i)).map((i) => cond(`NOT ${used(i).sql}`, ...used(i).params))];
    const holds = cond(still.map((c) => `(${c.sql})`).join(" AND "), ...still.flatMap((c) => c.params));
    if (!back.length) {
      if (await sql.first(`${take.sql} AND ${holds.sql} RETURNING id`, ...take.params, ...holds.params)) return true;
    } else {
      const ops: Op[] = back.map((item) => ({ id: `tower-back:${fight}:${a.account}:${item}`, reason: "tower-item-back", now, when: holds, legs: [leg.towerItems(userId, item, 1, `tower:${fight}`)] }));
      const nonce = newId(9);
      await sql.batch([...ops.flatMap((op) => opStatements(a, op, nonce)), { sql: `${take.sql} AND ${holds.sql}`, params: [...take.params, ...holds.params] }]);
      if ((await opOutcome(sql, ops[0]!.id, nonce)) === "applied") return true;
    }
    // (Refused: the floor ended (nothing to do), or a use came in meanwhile (read again, and give that one back too).)
    if (!(await sql.first(`SELECT 1 AS x WHERE ${underWay.sql}`, ...underWay.params))) return false;
  }
  return false;
}

/**
 * A party member's free leave of a party floor (tower.ts partyFloorWrite, guestEnd; the review of #1318, m2), as a solo one's
 * (leaveFreeWithItems): each item of theirs the floor (`fight`: its id) used is given back, once (op `tower-back:<fight>:<ledger id>:<item>`),
 * never a rolled Dice Block (its roll was seen). The statements go first in the leave's own batch, each only while `when` holds (the floor
 * still under way as read), so the leave and its give-backs go in together or not at all. Every use of theirs on the floor is written before
 * their end (lobby-do.ts writeTowerEnds' usesOwed). None used, or no ledger account: none.
 */
export async function giveBackFree(sql: Sql, userId: string, fight: string, now: number, when: Cond): Promise<Stmt[]> {
  const back = await itemsUsedOn(sql, userId, fight, TOWER_ITEM_IDS.filter((i) => i !== DICE_ITEM));
  const a = back.length ? await ledgerAccount(sql, userId) : null;
  if (!a) return [];
  const nonce = newId(9);
  return back.flatMap((item) => opStatements(a, { id: `tower-back:${fight}:${a.account}:${item}`, reason: "tower-item-back", now, when, legs: [leg.towerItems(userId, item, 1, `tower:${fight}`)] }, nonce));
}

/** The seal's card: your tickets, the items you hold, the counter (each item with its state for you: core itemState) and the refresh. */
export interface TowerShopState {
  tickets: number;
  /** The items you hold, by id (only those you hold). */
  held: Partial<Record<TowerItemId, number>>;
  /** The counter's roll (one more each time a floor of yours ends): a buy sends it back, so a counter changed since is refused. */
  roll: number;
  /** Which draw of this visit the counter shows: 0, or 1 once the free refresh is used (a buy sends it back too). */
  draw: 0 | 1;
  /**
   * This visit's free refresh: still there, used (its button greyed "Refreshed"), or `none` while it can't show anything new (core
   * refreshHasNew: greyed "No new items").
   */
  refresh: "free" | "used" | "none";
  items: ShopItemView[];
  /** A floor of yours is under way (what you hold is in it): nothing can be sold until it ends. */
  busy: boolean;
  /** Some item still unlocks deeper than your best floor (core moreToUnlock): the card's foot says so. */
  more: boolean;
  /**
   * A climb of yours is open, solo or your own party copy (Eric, Dec 7: "it shouldn't be showing you anything in the shop"; Dec 8: outside
   * one the page is the seal's line alone, and a buy, refresh or sale is refused: shopClosed). A host's guest holds none: the page counts
   * being in a tower party too, and says so (`party`).
   */
  climbing: boolean;
}

/** What the card is drawn from, in one read: tickets, the roll and its refresh, the items held, the next floor, a floor under way, the seed. */
interface Facts {
  tickets: number;
  roll: number;
  draw: 0 | 1;
  held: Partial<Record<TowerItemId, number>>;
  heldN: number;
  /** The rarer tiers' weights' floor (core shopWeight): the one kept with the roll (shopRoll), 1 before the first. */
  floor: number;
  /** The same as stored: null before the first roll that kept one. */
  kept: number | null;
  busy: boolean;
  /** The counter's seed: the ledger id (null: none made yet). */
  account: string | null;
  /** Your open solo climb (Extra Life's): a floor of it under way, and the lives bought for it. Null: none open. */
  climb: { busy: boolean; extra: number } | null;
  /** Any climb of yours open, solo or a party copy. */
  climbing: boolean;
  /** `tower_shop.shelf` as stored (a buy's guard: the shelf unchanged since read), and the spots bought at this roll and draw's counter. */
  shelf: string | null;
  bought: number[];
}
async function shopFacts(sql: Sql, userId: string): Promise<Facts> {
  const busy = floorUnderWay(userId);
  const row = await sql.first<{ tickets: number | null; roll: number | null; refreshed: number | null; items: string | null; floor: number | null; busy: number; account: string | null; climb: string | null; climbing: number; shelf: string | null }>(
    `SELECT (SELECT tickets FROM wallets WHERE user_id = ?) AS tickets, s.roll AS roll, s.refreshed AS refreshed, s.floor AS floor, s.shelf AS shelf,
       (SELECT json_group_object(item, n) FROM tower_items WHERE user_id = ? AND n > 0) AS items,
       ${busy.sql} AS busy,
       (SELECT account FROM ledger_accounts WHERE user_id = ?) AS account,
       (SELECT json_object('busy', fight IS NOT NULL, 'extra', ${EXTRA_OF}) FROM tower_runs WHERE user_id = ? AND kind = 'solo' AND status = 'open') AS climb,
       EXISTS (SELECT 1 FROM tower_runs WHERE user_id = ? AND status = 'open') AS climbing
     FROM (SELECT 1) LEFT JOIN tower_shop s ON s.user_id = ?`,
    userId,
    userId,
    ...busy.params,
    userId,
    userId,
    userId,
    userId,
  );
  const climb = row?.climb ? (JSON.parse(row.climb) as { busy: number; extra: number }) : null;
  const held: Partial<Record<TowerItemId, number>> = {};
  let heldN = 0;
  for (const [id, n] of Object.entries(JSON.parse(row?.items ?? "{}") as Record<string, number>)) {
    if (!isTowerItem(id) || !(n > 0)) continue;
    held[id] = n;
    heldN += n;
  }
  const roll = row?.roll ?? 0;
  // (No row yet: roll 0, never refreshed.)
  const draw = row?.refreshed === roll ? 1 : 0;
  return {
    tickets: row?.tickets ?? 0,
    roll,
    draw,
    held,
    heldN,
    floor: Math.max(1, row?.floor ?? 1),
    kept: row?.floor ?? null,
    busy: !!row?.busy,
    account: row?.account ?? null,
    climb: climb ? { busy: !!climb.busy, extra: Number(climb.extra) || 0 } : null,
    climbing: !!row?.climbing,
    shelf: row?.shelf ?? null,
    bought: boughtAt(row?.shelf ?? null, roll, draw),
  };
}

/** The spots bought at the counter of this roll and draw, from `tower_shop.shelf` (none: null, not JSON, or another roll's or draw's). */
function boughtAt(shelf: string | null, roll: number, draw: 0 | 1): number[] {
  let v: unknown = null;
  try {
    v = shelf ? JSON.parse(shelf) : null;
  } catch {
    return [];
  }
  const s = v as { roll?: unknown; draw?: unknown; bought?: unknown } | null;
  return s && s.roll === roll && s.draw === draw && Array.isArray(s.bought) ? s.bought.filter((k): k is number => Number.isInteger(k)) : [];
}

/** The lives bought for a climb (its `met`'s `extra`: tower.ts runOf), in SQL over a tower_runs row. */
const EXTRA_OF = "COALESCE(CASE WHEN json_valid(met) THEN json_extract(met, '$.extra') END, 0)";

/**
 * GET /api/tower/shop: the seal's card. `best`: your best floor, solo or squad (what's unlocked: tower.ts towerBests, the higher);
 * `items`: the item defs (TOWER_SHOP.items; a test stands in ready ones).
 */
export async function towerShopState(sql: Sql, userId: string, best: number, items: (id: TowerItemId) => TowerItemDef = towerItem): Promise<TowerShopState> {
  return (await readCard(sql, userId, best, items)).card;
}

/** The card (towerShopState) and the shelf it was drawn with: `tower_shop.shelf` as stored and the spots bought at this counter. */
async function readCard(sql: Sql, userId: string, best: number, items: (id: TowerItemId) => TowerItemDef): Promise<{ card: TowerShopState; shelf: string | null; bought: number[] }> {
  const f = await shopFacts(sql, userId);
  // (Seeded by the ledger id, made here the first time it's needed; never the public account id: the review of #1276, m2. No such
  // account: nothing it could buy.)
  const seed = f.account ?? (await ledgerAccount(sql, userId))?.account ?? "";
  const stock = shopShelf(seed, f.roll, f.draw, { best, floor: f.floor }, f.bought, TOWER_ITEM_IDS, items);
  const facts = { tickets: f.tickets, best, held: f.heldN, heldOf: f.held, ...(f.climb ? { climb: f.climb } : {}) };
  const refresh = f.draw === 1 ? "used" : refreshHasNew({ best }, TOWER_ITEM_IDS, items) ? "free" : "none";
  const card: TowerShopState = { tickets: f.tickets, held: f.held, roll: f.roll, draw: f.draw, refresh, items: shopItems(stock, facts, items), busy: f.busy, more: moreToUnlock(best), climbing: f.climbing };
  return { card, shelf: f.shelf, bought: f.bought };
}

/** An answer: its HTTP status and body. */
export interface ShopAnswer {
  status: number;
  body: Record<string, unknown>;
}

const isDraw = (v: unknown): v is 0 | 1 => v === 0 || v === 1;
/** The shelf as read (`tower_shop.shelf`: the spots bought at the counter) still the same, in a buy's own statement: no other buy since. */
const shelfIs = (userId: string, shelf: string | null): Cond => cond("(SELECT shelf FROM tower_shop WHERE user_id = ?) IS ?", userId, shelf);
/**
 * A buy's spot dealt a new item (Eric, Dec 8: "when you buy an item, it refreshes the item that you just bought and puts a new one in its
 * place"): `tower_shop.shelf` with this spot added to the counter's (core shopShelf draws it), written only if the buy applies (`ours`).
 */
const dealInto = (userId: string, now: number, shelf: string, ours: Cond): Stmt =>
  stmt(
    `INSERT INTO tower_shop (user_id, roll, at, shelf) SELECT ?, 0, ?, ? WHERE ${ours.sql}
     ON CONFLICT (user_id) DO UPDATE SET shelf = excluded.shelf`,
    userId,
    now,
    shelf,
    ...ours.params,
  );
/** The counter as read still the one the card showed: its roll, and its draw (0, or 1 once refreshed), in a buy's own statement. */
const counterIs = (userId: string, roll: number, draw: 0 | 1): Cond =>
  cond(
    "COALESCE((SELECT roll FROM tower_shop WHERE user_id = ?), 0) = ? AND COALESCE((SELECT refreshed = roll FROM tower_shop WHERE user_id = ?), 0) = ?",
    userId,
    roll,
    userId,
    draw,
  );

/**
 * POST /api/tower/shop/refresh {roll}: this visit's free refresh (Eric, Dec 6: "1 refresh is free every time you go to the shop"): the
 * counter's draw 1 for this roll (`tower_shop.refreshed` = the roll), once a visit, never by device. Sent again for a visit already
 * refreshed (a double tap, a second device): answered with the card as it is. Refused (409) with the card and why when the counter moved
 * on (a floor ended since: "The shop has new items"), or while it can't show anything new (core refreshHasNew; the review of #1316, m2):
 * kept for when it can, and with no climb of yours open outside a tower party (`party`; Dec 8, round 2: "Start a climb to shop."). The shop
 * paused (PAUSE_SHOP): 503.
 */
export async function refreshTowerShop(sql: Sql, userId: string, now: number, body: { roll?: unknown; party?: unknown }, opts: { best: number; paused?: boolean; items?: (id: TowerItemId) => TowerItemDef }): Promise<ShopAnswer> {
  const items = opts.items ?? towerItem;
  if (typeof body.roll !== "number" || !Number.isInteger(body.roll) || body.roll < 0) return { status: 400, body: { message: TOWER_SHOP_LINES.bad } };
  if (opts.paused) return { status: 503, body: { message: pausedLine("shop"), paused: "shop" } };
  const roll = body.roll;
  // (Outside a climb and a party: refused with the card, the refresh kept. Dec 8, round 2.)
  const before = await towerShopState(sql, userId, opts.best, items);
  if (shopClosed(before, body.party)) return { status: 409, body: { message: TOWER_SHOP_LINES.closed, shop: before } };
  // (Nothing new to show (the pool no bigger than the counter): the refresh is kept, the card as it is.)
  if (!refreshHasNew({ best: opts.best }, TOWER_ITEM_IDS, items)) return { status: 409, body: { message: before.roll === roll ? TOWER_SHOP_LINES.noneNew : TOWER_SHOP_LINES.gone, shop: before } };
  // (Only on the roll the card was read at, and only once: no row yet is roll 0.)
  const done =
    roll === 0
      ? await sql.first(
          `INSERT INTO tower_shop (user_id, roll, at, refreshed) SELECT ?, 0, ?, 0 WHERE 1
           ON CONFLICT (user_id) DO UPDATE SET refreshed = tower_shop.roll WHERE tower_shop.roll = 0 AND tower_shop.refreshed IS NOT tower_shop.roll RETURNING user_id`,
          userId,
          now,
        )
      : await sql.first("UPDATE tower_shop SET refreshed = roll WHERE user_id = ? AND roll = ? AND refreshed IS NOT roll RETURNING user_id", userId, roll);
  const shop = await towerShopState(sql, userId, opts.best, items);
  if (done || (shop.roll === roll && shop.refresh === "used")) return { status: 200, body: { shop } };
  return { status: 409, body: { message: TOWER_SHOP_LINES.gone, shop } };
}

/**
 * POST /api/tower/shop/buy {item, roll, draw, request}: buys an item on the counter with tickets (core itemState must say `buy`), into the
 * items you hold, and deals its spot a new item (Eric, Dec 8: core shopShelf; `tower_shop.shelf`, so a reload or a second tab shows the
 * same). Once per `request` (the app's id for the tap: a retry or a double tap buys once, and answers as the first did). The
 * ledger's guard checks it all again in the same statement as the buy: the tickets there, room to hold it (TOWER_SHOP.carry, its
 * `holdMax`), the counter still the one read (`roll`, `draw`, and no other buy since: shelfIs). Refused (409) with the card as it is now and
 * why (refusedWhy): the counter changed (`gone`: a floor ended, the refresh used, or the item bought from another tab), or the item greyed
 * (its note: "Your hands are full", "Not enough tickets", ...; one held at its `holdMax`, the Dice Block's 1 since Dec 10: "You can only
 * carry one Dice Block at a time."), or no climb of yours open and the
 * request not from a tower party (`party: true`; Dec 8, round 2: "Start a climb to shop."). The shop paused (PAUSE_SHOP): 503,
 * after a buy already made has been answered as it was. `best`: your best floor (towerShopState); `items`: the item defs (a test stands
 * in ready ones). (A card from before the refresh sends no `draw`: 0.)
 */
export async function buyTowerItem(
  sql: Sql,
  userId: string,
  now: number,
  body: { item?: unknown; roll?: unknown; draw?: unknown; request?: unknown; party?: unknown },
  opts: { best: number; paused?: boolean; items?: (id: TowerItemId) => TowerItemDef },
): Promise<ShopAnswer> {
  const items = opts.items ?? towerItem;
  const request = requestId(body.request);
  const draw = body.draw === undefined ? 0 : body.draw;
  if (!isTowerItem(body.item) || request === null || typeof body.roll !== "number" || !Number.isInteger(body.roll) || !isDraw(draw)) return { status: 400, body: { message: TOWER_SHOP_LINES.bad } };
  const id = body.item;
  const roll = body.roll;
  const a = await ledgerAccount(sql, userId);
  if (!a) return { status: 400, body: { message: TOWER_SHOP_LINES.bad } };
  const opId = keyFor(opKeys.request("tower-buy", request), a);
  // (A buy already made with this request: answered as it was, whatever the counter shows now, and even while the shop rests: a retry
  // of a buy that went through is told so. The review of #1276, m4.)
  const made = await firstLeg(sql, opId);
  // (What it bought: its item leg's; an Extra Life has none, its tickets' source names it.)
  const what = await sql.first<{ item: string | null; source: string | null }>("SELECT (SELECT asset_id FROM ledger WHERE op_id = ? AND leg = 1) AS item, (SELECT source_id FROM ledger WHERE op_id = ? AND leg = 0) AS source", opId, opId);
  const sourced = what?.source?.split(":").at(-1);
  if (made) return { status: 200, body: { bought: what?.item ?? (isTowerItem(sourced) ? sourced : id), shop: await towerShopState(sql, userId, opts.best, items) } };
  if (opts.paused) return { status: 503, body: { message: pausedLine("shop"), paused: "shop" } };
  const { card: shop, shelf, bought: spots } = await readCard(sql, userId, opts.best, items);
  // (No climb of yours open, outside a tower party: the seal sells nothing (Dec 8, round 2).)
  if (shopClosed(shop, body.party)) return { status: 409, body: { message: TOWER_SHOP_LINES.closed, shop } };
  if (shop.roll !== roll || shop.draw !== draw || shop.items.find((i) => i.id === id)?.state !== "buy") return { status: 409, body: { message: refusedWhy(shop, id, roll, draw), shop } };
  const mid = usedMidFloor(userId, a.account);
  const midNow = async () => !!(await sql.first(`SELECT 1 AS x WHERE ${mid.sql}`, ...mid.params));
  if (await midNow()) return { status: 409, body: { message: TOWER_SHOP_LINES.midFloor, shop } };
  const def = items(id);
  // (The counter as read: its roll and draw, and its shelf (no other buy since). The spot bought is dealt a new item with the buy: dealInto.)
  const read = [counterIs(userId, roll, draw), shelfIs(userId, shelf)];
  const counter = cond(read.map((c) => c.sql).join(" AND "), ...read.flatMap((c) => c.params));
  const dealt = JSON.stringify({ roll, draw, bought: [...spots, shop.items.findIndex((i) => i.id === id)] });
  // (An item used as it's bought (Extra Life, v2): no slot; a life for your open solo climb, in the buy's own batch, only while no floor of it
  // is under way and it has fewer than the item's perClimb bought, all checked in the buy's own statement.)
  if (def.use === "bought") {
    const run = await sql.first<{ id: string }>("SELECT id FROM tower_runs WHERE user_id = ? AND kind = 'solo' AND status = 'open'", userId);
    if (!run) return { status: 409, body: { message: refusedWhy(shop, id, roll, draw), shop } };
    const climb = cond(`EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND status = 'open' AND fight IS NULL AND ${EXTRA_OF} < ?)`, run.id, def.perClimb ?? 1);
    const bought = await applyOp(sql, a, {
      id: opId,
      reason: "tower-shop",
      now,
      when: cond(`EXISTS (SELECT 1 FROM wallets WHERE user_id = ? AND tickets >= ?) AND ${counter.sql} AND ${climb.sql}`, userId, def.price, ...counter.params, ...climb.params),
      legs: [leg.tickets(userId, -def.price, `${request}:${id}`)],
      also: (ours) => [
        stmt(
          `UPDATE tower_runs SET met = json_set(met, '$.extra', ${EXTRA_OF} + 1) WHERE id = ? AND json_valid(met) AND ${ours.sql}`,
          run.id,
          ...ours.params,
        ),
        dealInto(userId, now, dealt, ours),
      ],
    });
    const now2 = await towerShopState(sql, userId, opts.best, items);
    if (bought === "refused") return { status: 409, body: { message: shopClosed(now2, body.party) ? TOWER_SHOP_LINES.closed : refusedWhy(now2, id, roll, draw), shop: now2 } };
    return { status: 200, body: { bought: id, message: TOWER_SHOP_LINES.boughtLife, shop: now2 } };
  }
  const one = def.holdMax !== undefined ? cond("COALESCE((SELECT n FROM tower_items WHERE user_id = ? AND item = ?), 0) < ?", userId, id, def.holdMax) : cond("1");
  const out = await applyOp(sql, a, {
    id: opId,
    reason: "tower-shop",
    now,
    // (All of it in the buy's own statement: the tickets there, room to hold it (and its own limit), the counter the one the card was read
    // from, and no floor under way whose used item a free leave could give back.)
    // (Plain `?`s: the ledger's own parameters come first in the statement: ledger.ts opStatements.)
    when: cond(
      `EXISTS (SELECT 1 FROM wallets WHERE user_id = ? AND tickets >= ?) AND COALESCE((SELECT SUM(n) FROM tower_items WHERE user_id = ?), 0) < ?
       AND ${one.sql} AND ${counter.sql} AND NOT ${mid.sql}`,
      userId,
      def.price,
      userId,
      TOWER_SHOP.carry,
      ...one.params,
      ...counter.params,
      ...mid.params,
    ),
    legs: [leg.tickets(userId, -def.price, request), leg.towerItems(userId, id, 1, request)],
    also: (ours) => [dealInto(userId, now, dealt, ours)],
  });
  const after = await towerShopState(sql, userId, opts.best, items);
  // (Refused by the guard (a race: two tabs, a floor ended meanwhile): why, from the card as it is now. The review of #1276, m3. Your climb
  // ended meanwhile, with none open now: "Start a climb to shop.", as the sale says (the delta review of #1335, n2).)
  if (out === "refused") return { status: 409, body: { message: shopClosed(after, body.party) ? TOWER_SHOP_LINES.closed : (await midNow()) ? TOWER_SHOP_LINES.midFloor : refusedWhy(after, id, roll, draw), shop: after } };
  // (An item used from the God King's menu: the seal says so, once a run.)
  const hint = def.use === "king" && (await sealHint(sql, userId, now));
  return { status: 200, body: { bought: id, message: TOWER_SHOP_LINES.bought(def.name), shop: after, ...(hint ? { hint: true } : {}) } };
}

/**
 * Why a buy of `id` from the counter of `roll` and `draw` can't go through, by the card as it is now (`shop`): the counter changed (a floor
 * ended, or the refresh used, since: "The shop has new items"), else the item's own note ("Your hands are full", "Not enough tickets",
 * ...). An item the card says can be bought (something changed and changed back while the buy was tried): "try again".
 */
function refusedWhy(shop: TowerShopState, id: TowerItemId, roll: number, draw: 0 | 1): string {
  const on = shop.items.find((i) => i.id === id);
  if (!on || shop.roll !== roll || shop.draw !== draw) return TOWER_SHOP_LINES.gone;
  // (You hold its limit already: the seal says so in a whole sentence, the card's "You have one" being the slot's few words.)
  if (on.state === "have") return TOWER_SHOP_LINES.holdOne(on.name);
  return itemNote(on) ?? TOWER_SHOP_LINES.again;
}

/**
 * POST /api/tower/shop/sell {item, request, party?}: the seal buys back one item you hold (Dec 6, the director's call on Eric's "we need to
 * make sure items get used ... maybe you can sell items"), for half what you paid (Eric, Dec 8: "half of what you paid for it": what you
 * hold was bought this climb, at its price), rounded down (core sellPrice), so a slot frees without forcing a use. Once per `request`,
 * answered as the first did. Never while a floor of yours is under way, solo or a party's: what you hold is in it (409, "Finish the floor
 * you're playing ..."). The ledger's guard checks both again in the sale's own statement. Refused (409) with the card and why: no climb of
 * yours open and the request not from a tower party (Dec 8, round 6: "Start a climb to shop.", as a buy and the refresh), none held (sold or
 * used since, or taken by the climb's end: a sale racing the end finds none and pays nothing). The shop paused: 503.
 */
export async function sellTowerItem(
  sql: Sql,
  userId: string,
  now: number,
  body: { item?: unknown; request?: unknown; party?: unknown },
  opts: { best: number; paused?: boolean; items?: (id: TowerItemId) => TowerItemDef },
): Promise<ShopAnswer> {
  const items = opts.items ?? towerItem;
  const request = requestId(body.request);
  if (!isTowerItem(body.item) || request === null) return { status: 400, body: { message: TOWER_SHOP_LINES.bad } };
  const id = body.item;
  const a = await ledgerAccount(sql, userId);
  if (!a) return { status: 400, body: { message: TOWER_SHOP_LINES.bad } };
  const opId = keyFor(opKeys.request("tower-sell", request), a);
  const def = items(id);
  const pay = sellPrice(def);
  // (A sale already made with this request: answered from the ledger, as the buy is: the item it sold (leg 0) and what it paid (leg 1;
  // none for an item that paid 0), whatever this request names or the prices are now. The review of #1316, m4.)
  const made = await firstLeg(sql, opId);
  if (made) {
    const was = isTowerItem(made.asset_id) ? made.asset_id : id;
    const paid = (await sql.first<{ delta: number }>("SELECT delta FROM ledger WHERE op_id = ? AND leg = 1", opId))?.delta ?? 0;
    return { status: 200, body: { sold: was, message: TOWER_SHOP_LINES.sold(items(was).name, paid), shop: await towerShopState(sql, userId, opts.best, items) } };
  }
  if (opts.paused) return { status: 503, body: { message: pausedLine("shop"), paused: "shop" } };
  // (No climb of yours open, outside a tower party: nothing to sell (Dec 8, round 6). A climb's end takes what you hold, so a sale racing it
  // finds none held in its own statement.)
  const before = await towerShopState(sql, userId, opts.best, items);
  if (shopClosed(before, body.party)) return { status: 409, body: { message: TOWER_SHOP_LINES.closed, shop: before } };
  const busy = floorUnderWay(userId);
  const out = await applyOp(sql, a, {
    id: opId,
    reason: "tower-sell",
    now,
    when: cond(`EXISTS (SELECT 1 FROM tower_items WHERE user_id = ? AND item = ? AND n > 0) AND NOT ${busy.sql}`, userId, id, ...busy.params),
    legs: [leg.towerItems(userId, id, -1, request), ...(pay > 0 ? [leg.tickets(userId, pay, request)] : [])],
  });
  const after = await towerShopState(sql, userId, opts.best, items);
  if (out === "refused") return { status: 409, body: { message: shopClosed(after, body.party) ? TOWER_SHOP_LINES.closed : after.busy ? TOWER_SHOP_LINES.sellMidFloor : TOWER_SHOP_LINES.notHeld, shop: after } };
  return { status: 200, body: { sold: id, message: TOWER_SHOP_LINES.sold(def.name, pay), shop: after } };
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
    "INSERT INTO tower_shop (user_id, roll, at, hinted_run, refreshed, floor, shelf) SELECT ?, roll, at, hinted_run, refreshed, floor, shelf FROM tower_shop WHERE user_id = ? ON CONFLICT (user_id) DO UPDATE SET hinted_run = COALESCE(tower_shop.hinted_run, excluded.hinted_run)",
    to,
    from,
  ),
  stmt("DELETE FROM tower_shop WHERE user_id = ?", from),
];

/** Deleting the account: its counter's roll. (Its tickets and carried items close with the ledger: eraseMoves.) */
export const towerShopDeletes = (userId: string): Stmt[] => [stmt("DELETE FROM tower_shop WHERE user_id = ?", userId)];

/**
 * The account's part of "Download my data": your tickets, the items you hold, how many times the counter has re-rolled, its refresh, the
 * floor its odds were weighed for (null: none kept yet) and the spots bought at the counter now (each dealt a new item).
 */
export async function towerShopDownload(sql: Sql, userId: string): Promise<{ tickets: number; carrying: unknown[]; shopRoll: number; shopRefreshed: boolean; shopFloor: number | null; shopBought: number[] }> {
  const f = await shopFacts(sql, userId);
  return { tickets: f.tickets, carrying: Object.entries(f.held).map(([item, n]) => ({ item, n })), shopRoll: f.roll, shopRefreshed: f.draw === 1, shopFloor: f.kept, shopBought: f.bought };
}
