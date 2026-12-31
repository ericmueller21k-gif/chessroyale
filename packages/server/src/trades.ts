import {
  TRACKERS,
  TRADES,
  TRADE_LINES,
  adminCopies,
  checkLine,
  copyTradeable,
  copyHold,
  heldAt,
  holdLine,
  readOffer,
  tradeDay,
  traderHold,
  type TradeCheck,
  type TradeHolds,
  type TradeWhys,
  type TradeItem,
  type TradePulse,
  type TradeView,
  type TraderHold,
} from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { countRefused } from "./account-limits.ts";
import { LIMITED } from "./fairplay-schema.ts";
import { ledgerAccount, moveCopiesStatements, newId, opOutcome, type LedgerAccount } from "./ledger.ts";
import { etchingsOn, trackersOpen, type EtchingView } from "./scoresheets-store.ts";
import { coinsGivenAt } from "./testers.ts";
import { TRADE_CHECK_SCHEMA, clearHeld, codeOut, heldByCheck, offerCheck, pruneChecks, tradeChecks, withinChecks } from "./trade-check.ts";

/**
 * Friend trades (Dec 16; docs/decisions/2026-12-16-friend-trades.md; the rules: core trades.ts). Two friends move locker copies to each
 * other: a trade both ways, or a gift one way (one side empty; the other still accepts). A trade is kept here, so it works whether the
 * friend is online or not, and either of them can come back to it.
 *
 * Every change to the offer makes a new version and clears both Ready and both confirmations. Ready and Confirm are stored as the version
 * they were pressed on, so a press on an older version never counts. Once both are Ready, each sees the final list and confirms; the
 * second confirmation moves every copy in one D1 batch (`moveStatements`): one ledger op `trade:<id>:<version>` with a leg out of the
 * giver's account and a leg into the receiver's for each copy, its first leg guarded on the trade (open, that version, both Ready, the
 * other's confirmation), on each copy still its giver's, on the two still friends, open and not banned. So a retry, a double tap or both
 * confirming at once moves the copies once, a copy that moved meanwhile (another trade, a gift, a delete) moves nothing, and nothing is
 * duped or lost. The ledger's legs keep the daily balance check whole: each copy's sum is 0 for its giver and 1 for its receiver.
 *
 * Who may trade: friends (`friends`), each with an email on the account, on a device signed in TRADES.sessionHours, no way in added in
 * TRADES.wayInDays, the account made TRADES.newAccountDays ago, its coins not below zero, buying and trading not on hold (users.hold_until,
 * Dec 23; core traderHold); neither closed, banned or a resident. A
 * hold that starts ends the account's open trades (heldTradesOff), and the move checks it again. With TRADES.enabled off, only admins, on both sides.
 * Which copies: core copyHold (never an admin copy, the Welcome Crate's ride, a locked crate's or one that came after the account was given
 * starting coins; after a coin purchase, a wait). After TRADES.checkEvery copies received in a week, an account confirms by an emailed code
 * before a trade brings it more (trade-check.ts, Dec 25): until then its own offers with copies for it, its Ready and its confirmation are
 * refused, it isn't Ready whatever it pressed (all the other person sees), and the move checks it again. Giving never waits.
 *
 * Everything ends: an open trade nobody changes for TRADES.openHours expires; a finished one's record is kept TRADES.keepDays for a
 * stolen account's case, looked into by hand (pruneTrades, the Worker's schedule). Deleting an account cancels its open trades and
 * leaves its finished ones naming nobody (tradeErase). (Only types come from accounts.ts: it imports this file's schema while it loads.)
 */
export const TRADES_SCHEMA = [
  // One row a trade: its two people (`a` started it), where it stands, its version, and the version each pressed Ready and Confirm on
  // (0: not). `nonce`: the last write's, so the statements after it in its batch run only if it did. `ended_by`: who canceled it.
  `CREATE TABLE IF NOT EXISTS trades (
    id TEXT PRIMARY KEY,
    a TEXT NOT NULL,
    b TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('open', 'done', 'canceled', 'expired')),
    version INTEGER NOT NULL,
    a_ready INTEGER NOT NULL DEFAULT 0,
    b_ready INTEGER NOT NULL DEFAULT 0,
    a_ok INTEGER NOT NULL DEFAULT 0,
    b_ok INTEGER NOT NULL DEFAULT 0,
    nonce TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    ended_at INTEGER,
    ended_by TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS trades_a ON trades (a, status)`,
  `CREATE INDEX IF NOT EXISTS trades_b ON trades (b, status)`,
  `CREATE INDEX IF NOT EXISTS trades_age ON trades (status, updated_at)`,
  // The copies in a trade: who gives each, and what it is (its item and color, kept for the record once the copy has moved on).
  `CREATE TABLE IF NOT EXISTS trade_items (
    trade_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    from_user TEXT NOT NULL,
    def TEXT NOT NULL,
    color TEXT NOT NULL,
    PRIMARY KEY (trade_id, item_id)
  )`,
  `CREATE INDEX IF NOT EXISTS trade_items_item ON trade_items (item_id)`,
  ...TRADE_CHECK_SCHEMA,
];

/**
 * Columns added for trades: when a trade brought a copy to its owner (items.got_at; NULL: never), and when an email or a Google account
 * was last added to an account (users.way_in_at; NULL: never since it was made). Older rows read NULL, which is right for both.
 */
export const TRADES_COLUMNS = [
  { table: "items", column: "got_at", type: "INTEGER" },
  { table: "users", column: "way_in_at", type: "INTEGER" },
];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

/** What a request brings: when, its session's sign-in time, and who's an admin. */
export interface TradeCtx {
  now: number;
  /** This request's session's sign-in time (sessions.created_at; null: none). */
  sessionAt: number | null;
  /** Whether an account (by its email) is an admin (admin.ts isAdmin, with the Worker's ADMIN_EMAILS). */
  isAdmin: (u: { email: string | null }) => boolean;
  /**
   * This request's device sees the game as a player (admin.ts seenAsPlayer): trading is as closed to an admin there as to a player. It opens
   * nothing: an admin still trades only with an admin.
   */
  asPlayer?: boolean;
}

/** An answer: done (with the trade as it is now), or refused with a line and a status. */
export type TradeAnswer = { ok: true; trade: TradeView; done?: boolean } | { ok: false; message: string; status: number; trade?: TradeView };

interface Party {
  id: string;
  name: string;
  icon: string;
  email: string | null;
  created_at: number;
  coins: number;
  way_in_at: number | null;
  closed_at: number | null;
  hold_until: number | null;
  resident: number | null;
  banned: number;
  /** Trades with nobody for now (account-limits.ts). */
  limited: number;
}
interface TradeRow {
  id: string;
  a: string;
  b: string;
  status: TradeView["status"];
  version: number;
  a_ready: number;
  b_ready: number;
  a_ok: number;
  b_ok: number;
  nonce: string;
  created_at: number;
  updated_at: number;
  ended_at: number | null;
  /** 1 while that person's coins are below zero: they aren't Ready, whatever they pressed (isReady). */
  a_low: number;
  /** 1 while that person's account has no confirmed email (needsEmail). */
  a_no_email: number;
  b_no_email: number;
  b_low: number;
  /** The emailed check each side has to pass before this trade brings it its copies (trade-check.ts; null: none, or the trade has ended). */
  a_check: TradeCheck | null;
  b_check: TradeCheck | null;
}
interface CopyRow {
  id: string;
  user_id: string;
  def: string;
  color: string;
  color2: string | null;
  blemish: number;
  seed: number;
  crate: string;
  fischer: number;
  created_at: number;
  got_at: number | null;
  /** Scoresheets (Dec 17): when a forge was last used on it, and never tradeable (the Forge Crate's). */
  forged_at: number | null;
  no_trade: number | null;
}

const party = (sql: Sql, id: string) =>
  sql.first<Party>(
    `SELECT u.id, u.name, u.icon, u.email, u.created_at, COALESCE((SELECT coins FROM wallets WHERE user_id = u.id), 0) AS coins, u.way_in_at, u.closed_at, u.hold_until, u.resident,
       EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = u.id AND c.status = 'banned') AS banned, ${LIMITED("u.id")} AS limited
     FROM users u WHERE u.id = ?`,
    id,
  );
const TRADE = `SELECT t.*, EXISTS (SELECT 1 FROM wallets WHERE user_id = t.a AND coins < 0) AS a_low, EXISTS (SELECT 1 FROM wallets WHERE user_id = t.b AND coins < 0) AS b_low,
  EXISTS (SELECT 1 FROM users WHERE id = t.a AND email IS NULL) AS a_no_email, EXISTS (SELECT 1 FROM users WHERE id = t.b AND email IS NULL) AS b_no_email FROM trades t`;
type RowRead = Omit<TradeRow, "a_check" | "b_check">;
/** A trade row with each side's emailed check, read for an open one. */
const withChecks = async (sql: Sql, t: RowRead, now: number): Promise<TradeRow> => {
  const c = isOpen(t, now) ? await tradeChecks(sql, t, now) : { a: null, b: null };
  return { ...t, a_check: c.a, b_check: c.b };
};
const tradeRow = async (sql: Sql, id: string, now: number): Promise<TradeRow | null> => {
  const t = await sql.first<RowRead>(`${TRADE} WHERE id = ?`, id);
  return t && withChecks(sql, t, now);
};
const areFriends = async (sql: Sql, a: string, b: string) => !!(await sql.first("SELECT 1 FROM friends WHERE user_id = ? AND friend_id = ?", a, b));
/** What an account's copies' holds depend on besides the copy (core copyHold): each paid coin purchase's time, and when it was given starting coins. */
interface OwnerTimes {
  paid: number[];
  givenAt: number | null;
}
const ownerTimes = async (sql: Sql, userId: string): Promise<OwnerTimes> => {
  const [paid, given] = await Promise.all([
    sql.all<{ paid_at: number }>("SELECT paid_at FROM purchases WHERE user_id = ? AND paid_at IS NOT NULL", userId),
    sql.first<{ at: number | null }>(`SELECT ${coinsGivenAt("?")} AS at`, userId),
  ]);
  return { paid: paid.map((r) => r.paid_at), givenAt: given?.at ?? null };
};
const copies = (sql: Sql, ids: readonly string[]) =>
  ids.length
    ? sql.all<CopyRow>(
        "SELECT id, user_id, def, color, color2, blemish, seed, crate, fischer, created_at, got_at, forged_at, no_trade FROM items WHERE id IN (SELECT value FROM json_each(?))",
        JSON.stringify(ids),
      )
    : Promise.resolve([] as CopyRow[]);
const lockerOf = (sql: Sql, userId: string) =>
  sql.all<CopyRow>("SELECT id, user_id, def, color, color2, blemish, seed, crate, fischer, created_at, got_at, forged_at, no_trade FROM items WHERE user_id = ?", userId);
const asCopy = (r: CopyRow) => ({ id: r.id, def: r.def, crate: r.crate, createdAt: r.created_at, gotAt: r.got_at, forgedAt: r.forged_at, noTrade: r.no_trade === 1 });
const holdOn = (c: CopyRow, o: OwnerTimes) => copyHold(asCopy(c), o.paid, o.givenAt);
const asItem = (r: { id: string; def: string; color: string; color2?: string | null; blemish: number; seed: number; fischer?: number }): TradeItem => ({
  id: r.id,
  def: r.def,
  color: r.color,
  ...(r.color2 ? { color2: r.color2 } : {}),
  blemish: r.blemish,
  seed: r.seed,
  ...(r.fischer ? { fischer: true } : {}),
});

/** Whether a trade row is still open (an open one nobody changed for TRADES.openHours has ended, whether the schedule has marked it yet or not). */
const isOpen = (t: Pick<TradeRow, "status" | "updated_at">, now: number) => t.status === "open" && now - t.updated_at < TRADES.openHours * HOUR;
const sideOf = (t: TradeRow, me: string): "a" | "b" | null => (t.a === me ? "a" : t.b === me ? "b" : null);
const other = (s: "a" | "b") => (s === "a" ? "b" : "a");
/** Whether a side is Ready on the trade as it stands: pressed on this version, its coins not below zero, and no emailed check to pass first. */
const isReady = (t: TradeRow, x: "a" | "b") => t[`${x}_ready`] === t.version && !t[`${x}_low`] && !t[`${x}_check`];
/** Your own emailed check, for your pulse: never the other person's. */
const ownCheck = (t: TradeRow, s: "a" | "b") => (t[`${s}_check`] ? { check: t[`${s}_check`]! } : {});
/** Whether a side of an open trade has no confirmed email on its account: the one need of a friend's that's said (TradeView, TradePulse). */
const needsEmail = (t: TradeRow, x: "a" | "b", open: boolean) => (open && t[`${x}_no_email`] ? { needsEmail: true as const } : {});

/** Why this person can't trade with that one (the switch, signed in, friends, neither closed, banned or a resident), or null. */
async function refusal(sql: Sql, me: Party | null, them: Party | null, ctx: TradeCtx): Promise<{ message: string; status: number } | null> {
  if (!me) return { message: TRADE_LINES.signIn, status: 401 };
  // (A closed or banned account can't sign in at all: its own requests stop at the gates. Here too, so a trade never runs for one: the
  // review's N4. A limited account trades with nobody (Eric, Dec 31: account-limits.ts); before that stage, one in fair play's review or
  // pool trades as anyone does (the delta review of #1438).)
  if (me.closed_at !== null || me.banned) return { message: TRADE_LINES.accountCant, status: 403 };
  if (!them || them.closed_at !== null || them.banned) return { message: TRADE_LINES.cantTrade(them?.name ?? "That player"), status: 403 };
  // (Theirs, a hold: the same line, which never says why.)
  if (heldAt(them.hold_until, ctx.now)) return { message: TRADE_LINES.cantTrade(them.name), status: 403 };
  if (me.limited || them.limited) {
    await countRefused(sql, me.limited ? me.id : them.id, "trade");
    return { message: me.limited ? TRADE_LINES.notNow : TRADE_LINES.cantTrade(them.name), status: 403 };
  }
  // (Coins below zero aren't said of the other person: they're only never Ready, isReady.)
  if (them.id === me.id) return { message: TRADE_LINES.self, status: 400 };
  if (!TRADES.enabled && (ctx.asPlayer || !(ctx.isAdmin(me) && ctx.isAdmin(them)))) return { message: TRADE_LINES.off, status: 403 };
  // (An admin's locker holds a copy of every item and can open crates it's granted: admins trade only with each other, so nothing they
  // make reaches a player's locker. The review's M1. While the switch is off, only admins trade anyway.)
  if (ctx.isAdmin(me) !== ctx.isAdmin(them)) return { message: TRADE_LINES.adminsOnly, status: 403 };
  if (!(await areFriends(sql, me.id, them.id))) return { message: TRADE_LINES.notFriends, status: 403 };
  if (them.resident) return { message: TRADE_LINES.cantTrade(them.name), status: 403 };
  const hold = holdOf(me, ctx);
  if (hold) return { message: holdLine(hold), status: 403 };
  return null;
}

/**
 * Someone's own hold (core traderHold). While TRADES.enabled is off, an admin skips the waits: the new device's, the new way in's and the
 * new account's (the email, an account's hold and coins below zero still count), so Eric can try trades on the live site with a second admin account signed in today. Once it's on,
 * admins wait as anyone.
 */
const holdOf = (me: Pick<Party, "email" | "created_at" | "coins" | "way_in_at" | "hold_until" | "limited">, ctx: TradeCtx): TraderHold | null => {
  if (me.limited) return { kind: "account", until: null, now: true };
  const h = traderHold({ email: me.email, createdAt: me.created_at, coins: me.coins, sessionAt: ctx.sessionAt, wayInAt: me.way_in_at, holdUntil: me.hold_until }, ctx.now);
  return h && h.kind !== "email" && h.kind !== "account" && !TRADES.enabled && !ctx.asPlayer && ctx.isAdmin(me) ? null : h;
};

/** Your own hold, if any (the window shows it before you try): the switch first, then core traderHold. */
export async function myTradeHold(sql: Sql, userId: string, ctx: TradeCtx): Promise<{ off: boolean; hold: TraderHold | null }> {
  const me = await party(sql, userId);
  if (!me) return { off: !TRADES.enabled, hold: { kind: "email", until: null } };
  return { off: !TRADES.enabled && (!!ctx.asPlayer || !ctx.isAdmin(me)), hold: holdOf(me, ctx) };
}

/** A trade as one of its people sees it. */
async function view(sql: Sql, t: TradeRow, me: string, now: number): Promise<TradeView> {
  const s = sideOf(t, me)!;
  const o = other(s);
  const them = await party(sql, t[o]);
  const rows = await sql.all<{ item_id: string; from_user: string; def: string; color: string; color2: string | null; blemish: number | null; seed: number | null; fischer: number | null }>(
    `SELECT t.item_id, t.from_user, t.def, t.color, i.color2, i.blemish, i.seed, i.fischer FROM trade_items t LEFT JOIN items i ON i.id = t.item_id
     WHERE t.trade_id = ? ORDER BY t.rowid`,
    t.id,
  );
  const item = (r: (typeof rows)[number]) => asItem({ id: r.item_id, def: r.def, color: r.color, color2: r.color2, blemish: r.blemish ?? 0, seed: r.seed ?? 0, fischer: r.fischer ?? 0 });
  const open = isOpen(t, now);
  const ready = (x: "a" | "b") => open && isReady(t, x);
  const ok = (x: "a" | "b") => (t.status === "done" ? true : open && t[`${x}_ok`] === t.version);
  // (Your own check, with the code already sent for it if it still works.)
  const own = t[`${s}_check`];
  const check = own ? { check: { ...own, ...(await codeOut(sql, me, now)) } } : {};
  return {
    id: t.id,
    with: { id: t[o], name: them?.name ?? "Deleted account", icon: them?.icon ?? "♟" },
    status: t.status === "open" && !open ? "expired" : t.status,
    version: t.version,
    give: rows.filter((r) => r.from_user === me).map(item),
    get: rows.filter((r) => r.from_user !== me).map(item),
    ready: { me: ready(s), them: ready(o) },
    ...needsEmail(t, o, open),
    ...check,
    confirmed: { me: ok(s), them: ok(o) },
    final: ready(s) && ready(o),
    started: s === "a",
    endsAt: t.status === "open" ? t.updated_at + TRADES.openHours * HOUR : (t.ended_at ?? t.updated_at),
  };
}

/**
 * Your copies that can't be traded now, each with when it can (null: never) and why: the window greys them with their day, and a tap says
 * why. An admin's locker also shows admin copies (never stored, never tradeable: the review's L4), each null here.
 */
export async function tradeHolds(sql: Sql, userId: string, now: number, admin = false): Promise<{ holds: TradeHolds; whys: TradeWhys }> {
  const [mine, times] = await Promise.all([lockerOf(sql, userId), ownerTimes(sql, userId)]);
  const holds: TradeHolds = {};
  const whys: TradeWhys = {};
  for (const c of mine) {
    const { at, why } = holdOn(c, times);
    if (copyTradeable(at, now)) continue;
    holds[c.id] = at;
    if (why) whys[c.id] = why;
  }
  if (admin) for (const c of adminCopies(mine)) holds[c.id] = null;
  return { holds, whys };
}

/** The other person's copies that can be traded now (option B's "Ask" picks from these). */
async function tradeableOf(sql: Sql, userId: string, now: number): Promise<TradeItem[]> {
  const [theirs, times] = await Promise.all([lockerOf(sql, userId), ownerTimes(sql, userId)]);
  return theirs.filter((c) => copyTradeable(holdOn(c, times).at, now)).map((c) => asItem(c));
}

/** GET /api/trades: your trades still open, newest change first, and your own hold (if any). */
export async function myTrades(sql: Sql, userId: string, ctx: TradeCtx): Promise<{ trades: TradeView[]; off: boolean; hold: TraderHold | null }> {
  const rows = await sql.all<RowRead>(
    `${TRADE} WHERE (a = ?1 OR b = ?1) AND status = 'open' AND updated_at > ?2 ORDER BY updated_at DESC`,
    userId,
    ctx.now - TRADES.openHours * HOUR,
  );
  const trades: TradeView[] = [];
  for (const r of rows) trades.push(await view(sql, await withChecks(sql, r, ctx.now), userId, ctx.now));
  return { trades, ...(await myTradeHold(sql, userId, ctx)) };
}

/** GET /api/trades/ID: one trade (yours), with your copies' holds and the other person's tradeable copies. */
export async function oneTrade(
  sql: Sql,
  userId: string,
  id: string,
  now: number,
  admin = false,
): Promise<{ trade: TradeView; holds: TradeHolds; whys: TradeWhys; theirs: TradeItem[]; etchings?: Record<string, EtchingView[]> } | null> {
  const t = await tradeRow(sql, id, now);
  const s = t && sideOf(t, userId);
  if (!t || !s) return null;
  // (Their locker only while the trade is open and you're still friends: the review's L2.)
  const show = isOpen(t, now) && (await areFriends(sql, userId, t[other(s)]));
  const [trade, mine, theirs] = await Promise.all([view(sql, t, userId, now), tradeHolds(sql, userId, now, admin), show ? tradeableOf(sql, t[other(s)], now) : []]);
  // (Scoresheets, Dec 17: the etchings on the trade's copies and on theirs you can ask for, so each shows its Scoresheet; yours come with
  // your locker. Only where scoresheets are open to you: TRACKERS.enabled, or an admin while it's off. One read.)
  const etchings = trackersOpen(admin) ? await etchingsOn(sql, [...trade.give, ...trade.get, ...theirs].map((i) => i.id)) : null;
  return { trade, ...mine, theirs, ...(etchings && Object.keys(etchings).length ? { etchings } : {}) };
}

/**
 * GET /api/trades/ID/pulse: an open window's cheap check (the review's L5), one row read (and both wallets, for isReady): the version, where it stands, when it last
 * changed (`at`: any write, Ready and Confirm too) and who's Ready and confirmed. The window reads the whole trade (oneTrade) only when
 * `version` or `at` moves.
 */
export async function tradePulse(sql: Sql, userId: string, id: string, now: number): Promise<TradePulse | null> {
  const t = await tradeRow(sql, id, now);
  const s = t && sideOf(t, userId);
  if (!t || !s) return null;
  const o = other(s);
  const open = isOpen(t, now);
  const ready = (x: "a" | "b") => open && isReady(t, x);
  const ok = (x: "a" | "b") => (t.status === "done" ? true : open && t[`${x}_ok`] === t.version);
  return {
    version: t.version,
    status: t.status === "open" && !open ? "expired" : t.status,
    at: t.updated_at,
    ready: { me: ready(s), them: ready(o) },
    ...needsEmail(t, o, open),
    ...ownCheck(t, s),
    confirmed: { me: ok(s), them: ok(o) },
  };
}

/**
 * Opens a trade with a friend (POST /api/trades {with}), or answers the open one the two already have. One open trade a pair (its insert
 * is guarded on none being open), at most TRADES.openPerAccount open for whoever opens it.
 */
export async function openTrade(sql: Sql, userId: string, friendId: string, ctx: TradeCtx): Promise<TradeAnswer> {
  const [me, them] = await Promise.all([party(sql, userId), party(sql, friendId)]);
  const no = await refusal(sql, me, them, ctx);
  if (no) return { ok: false, ...no };
  const fresh = ctx.now - TRADES.openHours * HOUR;
  const between = "status = 'open' AND updated_at > ?3 AND ((a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1))";
  const found = async () => {
    const t = await sql.first<RowRead>(`${TRADE} WHERE ${between}`, userId, friendId, fresh);
    return t && withChecks(sql, t, ctx.now);
  };
  const have = await found();
  if (have) return { ok: true, trade: await view(sql, have, userId, ctx.now) };
  const id = newId(12);
  await sql.run(
    `INSERT INTO trades (id, a, b, status, version, nonce, created_at, updated_at)
     SELECT ?4, ?1, ?2, 'open', 1, ?5, ?6, ?6
     WHERE NOT EXISTS (SELECT 1 FROM trades WHERE ${between})
       AND (SELECT COUNT(*) FROM trades WHERE (a = ?1 OR b = ?1) AND status = 'open' AND updated_at > ?3) < ?7
       AND (SELECT COUNT(*) FROM trades WHERE (a = ?2 OR b = ?2) AND status = 'open' AND updated_at > ?3) < ?7
       AND (SELECT COUNT(*) FROM users WHERE id IN (?1, ?2) AND closed_at IS NULL AND (hold_until IS NULL OR hold_until <= ?6) AND NOT ${LIMITED("users.id")}) = 2
       AND EXISTS (SELECT 1 FROM friends WHERE user_id = ?1 AND friend_id = ?2)`,
    userId,
    friendId,
    fresh,
    id,
    newId(9),
    ctx.now,
    TRADES.openPerAccount,
  );
  const t = await found();
  if (!t) {
    // (Since the check above, a hold started, an account went or the two stopped being friends: Dec 24, each ends a pair's open trades, so
    // none opens after it either.)
    const late = await refusal(sql, await party(sql, userId), await party(sql, friendId), ctx);
    if (late) return { ok: false, ...late };
    // (Who's full: you, or them (the review's L3: both sides' open trades count).)
    const mine = await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM trades WHERE (a = ?1 OR b = ?1) AND status = 'open' AND updated_at > ?2", userId, fresh);
    return { ok: false, message: (mine?.n ?? 0) >= TRADES.openPerAccount ? TRADE_LINES.tooManyOpen : TRADE_LINES.theyTooManyOpen(them!.name), status: 409 };
  }
  return { ok: true, trade: await view(sql, t, userId, ctx.now) };
}

/** A trade that's yours and open, with both people read, or why not. */
async function openOf(sql: Sql, userId: string, id: string, ctx: TradeCtx) {
  const t = typeof id === "string" ? await tradeRow(sql, id, ctx.now) : null;
  const s = t && sideOf(t, userId);
  if (!t || !s) return { ok: false as const, message: TRADE_LINES.gone, status: 404 };
  if (!isOpen(t, ctx.now)) return { ok: false as const, message: TRADE_LINES.gone, status: 409, trade: await view(sql, t, userId, ctx.now) };
  const [me, them] = await Promise.all([party(sql, userId), party(sql, t[other(s)])]);
  const no = await refusal(sql, me, them, ctx);
  if (no) return { ok: false as const, ...no, trade: await view(sql, t, userId, ctx.now) };
  return { ok: true as const, t, s, me: me!, them: them! };
}

/**
 * Checks every copy in an offer: each `give` is yours and tradeable now, each `get` is theirs and tradeable now. Answers the rows, or the
 * line that refuses it.
 */
async function checkCopies(sql: Sql, me: Party, them: Party, give: readonly string[], get: readonly string[], now: number): Promise<{ rows: CopyRow[] } | { message: string }> {
  const rows = await copies(sql, [...give, ...get]);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const times = new Map<string, OwnerTimes>();
  for (const [ids, owner, gone] of [
    [give, me, TRADE_LINES.notYours],
    [get, them, TRADE_LINES.notTheirs(them.name)],
  ] as const) {
    for (const id of ids) {
      const r = byId.get(id);
      if (!r || r.user_id !== owner.id) return { message: gone };
      if (!times.has(owner.id)) times.set(owner.id, await ownerTimes(sql, owner.id));
      const { at } = holdOn(r, times.get(owner.id)!);
      if (at === null) return { message: TRADE_LINES.neverLine };
      if (!copyTradeable(at, now)) return { message: TRADE_LINES.heldLine(tradeDay(at)) };
    }
  }
  return { rows };
}

/**
 * Changes the offer (PUT /api/trades/ID {version, give, get}): what you give and what you get, both lists whole. Only on the version you
 * saw (another change meanwhile: "The trade changed"), and every copy checked (checkCopies). It makes a new version, which clears both
 * Ready and both confirmations.
 */
export async function setOffer(sql: Sql, userId: string, id: string, body: unknown, ctx: TradeCtx): Promise<TradeAnswer> {
  const o = await openOf(sql, userId, id, ctx);
  if (!o.ok) return o;
  const { t, me, them } = o;
  const version = (body as { version?: unknown } | null)?.version;
  if (version !== t.version) return { ok: false, message: TRADE_LINES.changed, status: 409, trade: await view(sql, t, userId, ctx.now) };
  const offer = readOffer(body);
  if ("line" in offer) return { ok: false, message: offer.line, status: 400, trade: await view(sql, t, userId, ctx.now) };
  const checked = await checkCopies(sql, me, them, offer.give, offer.get, ctx.now);
  if ("message" in checked) return { ok: false, message: checked.message, status: 409, trade: await view(sql, t, userId, ctx.now) };
  // (Only your own emailed check refuses: an offer that takes the other person past theirs leaves them not Ready, and says nothing.)
  const check = await offerCheck(sql, me.id, offer.get.length, ctx.now);
  if (check) return { ok: false, message: checkLine(check), status: 403, trade: await view(sql, t, userId, ctx.now) };
  const byId = new Map(checked.rows.map((r) => [r.id, r]));
  const nonce = newId(9);
  const ours = "EXISTS (SELECT 1 FROM trades WHERE id = ? AND nonce = ?)";
  const items = [...offer.give.map((i) => [i, me.id] as const), ...offer.get.map((i) => [i, them.id] as const)];
  await sql.batch([
    stmt(
      `UPDATE trades SET version = version + 1, a_ready = 0, b_ready = 0, a_ok = 0, b_ok = 0, nonce = ?, updated_at = ?
       WHERE id = ? AND status = 'open' AND version = ? AND updated_at > ?`,
      nonce,
      ctx.now,
      t.id,
      t.version,
      ctx.now - TRADES.openHours * HOUR,
    ),
    stmt(`DELETE FROM trade_items WHERE trade_id = ? AND ${ours}`, t.id, t.id, nonce),
    ...items.map(([item, from]) =>
      stmt(`INSERT INTO trade_items (trade_id, item_id, from_user, def, color) SELECT ?, ?, ?, ?, ? WHERE ${ours}`, t.id, item, from, byId.get(item)!.def, byId.get(item)!.color, t.id, nonce),
    ),
  ]);
  const now = (await tradeRow(sql, t.id, ctx.now))!;
  if (now.nonce !== nonce) return { ok: false, message: changedOrGone(now), status: 409, trade: await view(sql, now, userId, ctx.now) };
  return { ok: true, trade: await view(sql, now, userId, ctx.now) };
}

/** Why a write to a trade found it another way than it was read: it ended meanwhile (canceled, or a hold ended it), or it changed. */
const changedOrGone = (now: TradeRow) => (now.status === "open" ? TRADE_LINES.changed : TRADE_LINES.gone);

/** The copies in a trade, with who gives each. */
const tradeCopies = (sql: Sql, tradeId: string) => sql.all<{ item_id: string; from_user: string }>("SELECT item_id, from_user FROM trade_items WHERE trade_id = ?", tradeId);

/**
 * Ready or not (POST /api/trades/ID/ready {version, ready}), on the version you saw. Ready needs at least one copy in the trade and every
 * copy still tradeable. Taking Ready back (Back on the final list too) clears both confirmations.
 */
export async function setReady(sql: Sql, userId: string, id: string, body: unknown, ctx: TradeCtx): Promise<TradeAnswer> {
  const o = await openOf(sql, userId, id, ctx);
  if (!o.ok) return o;
  const { t, s, me, them } = o;
  const b = (body ?? {}) as { version?: unknown; ready?: unknown };
  if (b.version !== t.version) return { ok: false, message: TRADE_LINES.changed, status: 409, trade: await view(sql, t, userId, ctx.now) };
  const on = b.ready === true;
  if (on) {
    const list = await tradeCopies(sql, t.id);
    if (!list.length) return { ok: false, message: TRADE_LINES.empty, status: 400, trade: await view(sql, t, userId, ctx.now) };
    const checked = await checkCopies(
      sql,
      me,
      them,
      list.filter((c) => c.from_user === me.id).map((c) => c.item_id),
      list.filter((c) => c.from_user !== me.id).map((c) => c.item_id),
      ctx.now,
    );
    if ("message" in checked) return { ok: false, message: checked.message, status: 409, trade: await view(sql, t, userId, ctx.now) };
    if (t[`${s}_check`]) return { ok: false, message: checkLine(t[`${s}_check`]!), status: 403, trade: await view(sql, t, userId, ctx.now) };
  }
  // (Never Ready on a trade the emailed check holds, even one whose count another trade used up since the read above.)
  const held = heldByCheck(s, ctx.now);
  await sql.run(
    `UPDATE trades SET ${s}_ready = ?, ${on ? "" : "a_ok = 0, b_ok = 0, "}updated_at = ? WHERE id = ? AND status = 'open' AND version = ?${on ? ` AND NOT ${held.sql}` : ""}`,
    on ? t.version : 0,
    ctx.now,
    t.id,
    t.version,
    ...(on ? held.params : []),
  );
  const now = (await tradeRow(sql, t.id, ctx.now))!;
  if (on && now.version === t.version && now[`${s}_check`]) return { ok: false, message: checkLine(now[`${s}_check`]!), status: 403, trade: await view(sql, now, userId, ctx.now) };
  if (now.status !== "open" || now.version !== t.version) return { ok: false, message: changedOrGone(now), status: 409, trade: await view(sql, now, userId, ctx.now) };
  return { ok: true, trade: await view(sql, now, userId, ctx.now) };
}

/**
 * The batch that moves every copy of a trade (version `v`, confirmed last by `side`): ledger.ts moveCopiesStatements, one op
 * `trade:<id>:<v>`, a leg out of each copy's giver and a leg into its receiver, its first leg guarded on every copy still its giver's and on
 * the trade (open, still fresh, at `v`, both Ready on `v`, the other side confirmed on `v`), the two still friends, neither closed, held,
 * banned nor with coins below zero, nor past their emailed check with these copies (trade-check.ts). With it, only if it applied: the trade marked done, and the moved copies taken out of any other open trade (which gets a new
 * version, so its Ready and confirmations clear), and the trades a receiver's emailed check now holds lose their Ready (clearHeld).
 */
export function moveStatements(
  t: Pick<TradeRow, "id" | "a" | "b" | "version">,
  side: "a" | "b",
  accounts: readonly LedgerAccount[],
  moves: readonly { item: string; from: string; to: string }[],
  now: number,
  nonce: string,
): Stmt[] {
  const ids = JSON.stringify(moves.map((m) => m.item));
  const o = other(side);
  const coming = new Map<string, number>();
  for (const m of moves) coming.set(m.to, (coming.get(m.to) ?? 0) + 1);
  const checks = withinChecks(coming, now);
  const when = {
    sql: `EXISTS (SELECT 1 FROM trades WHERE id = ? AND status = 'open' AND updated_at > ? AND version = ? AND a_ready = ? AND b_ready = ? AND ${o}_ok = ?)
      AND EXISTS (SELECT 1 FROM friends WHERE user_id = ? AND friend_id = ?)
      AND (SELECT COUNT(*) FROM users WHERE id IN (?, ?) AND closed_at IS NULL AND (hold_until IS NULL OR hold_until <= ?) AND NOT ${LIMITED("users.id")}) = 2
      AND NOT EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id IN (?, ?) AND status = 'banned')
      AND NOT EXISTS (SELECT 1 FROM wallets WHERE user_id IN (?, ?) AND coins < 0)
      AND NOT EXISTS (SELECT 1 FROM items WHERE id IN (SELECT value FROM json_each(?)) AND (no_trade = 1 OR forged_at > ?))
      AND ${checks.sql}`,
    // (Scoresheets, Dec 17: no copy marked never tradeable, and none a forge was used on in the last TRACKERS.forgedTradeDays, read in the
    // move itself, so a forge used on a copy between the confirmations' check and the move can't send it on at once.)
    params: [t.id, now - TRADES.openHours * HOUR, t.version, t.version, t.version, t.version, t.a, t.b, t.a, t.b, now, t.a, t.b, t.a, t.b, ids, now - TRACKERS.forgedTradeDays * DAY, ...checks.params],
  };
  const also = (ours: { sql: string; params: unknown[] }): Stmt[] => [
    stmt(`UPDATE trades SET status = 'done', a_ok = version, b_ok = version, ended_at = ?, updated_at = ?, nonce = ? WHERE id = ? AND ${ours.sql}`, now, now, nonce, t.id, ...ours.params),
    ...takeOutOfOpenTrades(ids, t.id, now, nonce, ours),
    ...clearHeld([...coming.keys()], now, ours),
  ];
  return moveCopiesStatements({ id: tradeOpId(t), reason: "trade", source: t.id, now, when, also }, accounts, moves, nonce);
}

/**
 * Copies that just moved (`ids`, their ids as one JSON list) taken out of every other open trade still fresh (never `except`, the trade
 * that moved them): each such trade gets a new version, so its Ready and confirmations clear, and loses those copies' rows. For the batch
 * that moves them, after its ledger op's first leg: each statement runs only if that op is this attempt's (`ours`), and `nonce` marks the
 * trades the first statement changed, so the rows go only from those. A trade's move (moveStatements) and an admin's reversal
 * (trade-reversal.ts) both use it.
 */
export function takeOutOfOpenTrades(ids: string, except: string, now: number, nonce: string, ours: { sql: string; params: unknown[] }): Stmt[] {
  return [
    stmt(
      // (Only open trades still fresh: one past TRADES.openHours that the schedule hasn't marked yet stays ended, never revived by a
      // new `updated_at`: the review's L1.)
      `UPDATE trades SET version = version + 1, a_ready = 0, b_ready = 0, a_ok = 0, b_ok = 0, nonce = ?, updated_at = ?
       WHERE status = 'open' AND updated_at > ? AND id <> ? AND id IN (SELECT trade_id FROM trade_items WHERE item_id IN (SELECT value FROM json_each(?))) AND ${ours.sql}`,
      nonce,
      now,
      now - TRADES.openHours * HOUR,
      except,
      ids,
      ...ours.params,
    ),
    stmt(
      `DELETE FROM trade_items WHERE trade_id <> ? AND item_id IN (SELECT value FROM json_each(?)) AND trade_id IN (SELECT id FROM trades WHERE status = 'open' AND nonce = ?) AND ${ours.sql}`,
      except,
      ids,
      nonce,
      ...ours.params,
    ),
  ];
}

/** A trade's ledger op: its id and the version both confirmed (a later version, after a change, is another op). */
export const tradeOpId = (t: Pick<TradeRow, "id" | "version">) => `trade:${t.id}:${t.version}`;

/**
 * Confirms the final list (POST /api/trades/ID/confirm {version}): both must be Ready on that version. Your confirmation is kept; if the
 * other person's is there (on this version), the copies move now (moveStatements). Two people confirming at once both reach the move,
 * which runs once (its op id): both are answered "done". A copy that moved meanwhile moves nothing: it's taken out of the trade (a new
 * version, so both press Ready again) and the line says so.
 */
export async function confirmTrade(sql: Sql, userId: string, id: string, body: unknown, ctx: TradeCtx): Promise<TradeAnswer> {
  const done = async () => {
    const t = (await tradeRow(sql, id, ctx.now))!;
    return { ok: true as const, done: true, trade: await view(sql, t, userId, ctx.now) };
  };
  const before = typeof id === "string" ? await tradeRow(sql, id, ctx.now) : null;
  const version = (body as { version?: unknown } | null)?.version;
  // (A retry of a confirmation that moved the copies: the same answer.)
  if (before && sideOf(before, userId) && before.status === "done" && before.version === version) return done();
  const o = await openOf(sql, userId, id, ctx);
  if (!o.ok) return o;
  const { t, s, me, them } = o;
  if (version !== t.version) return { ok: false, message: TRADE_LINES.changed, status: 409, trade: await view(sql, t, userId, ctx.now) };
  if (t[`${s}_check`]) return { ok: false, message: checkLine(t[`${s}_check`]!), status: 403, trade: await view(sql, t, userId, ctx.now) };
  if (!isReady(t, "a") || !isReady(t, "b")) return { ok: false, message: TRADE_LINES.notReady, status: 409, trade: await view(sql, t, userId, ctx.now) };
  const list = await tradeCopies(sql, t.id);
  const give = list.filter((c) => c.from_user === me.id).map((c) => c.item_id);
  const get = list.filter((c) => c.from_user !== me.id).map((c) => c.item_id);
  const checked = await checkCopies(sql, me, them, give, get, ctx.now);
  if ("message" in checked) return moved(sql, userId, t, ctx, checked.message);
  await sql.run(`UPDATE trades SET ${s}_ok = version, updated_at = ? WHERE id = ? AND status = 'open' AND version = ? AND a_ready = version AND b_ready = version`, ctx.now, t.id, t.version);
  const now = (await tradeRow(sql, t.id, ctx.now))!;
  if (now.status === "done") return done();
  if (now.version === t.version && now[`${s}_check`]) return { ok: false, message: checkLine(now[`${s}_check`]!), status: 403, trade: await view(sql, now, userId, ctx.now) };
  if (now.version !== t.version || now[`${s}_ok`] !== t.version) return { ok: false, message: changedOrGone(now), status: 409, trade: await view(sql, now, userId, ctx.now) };
  if (now[`${other(s)}_ok`] !== t.version) return { ok: true, trade: await view(sql, now, userId, ctx.now) };
  // (Both confirmed on this version: move the copies.)
  const [la, lb] = await Promise.all([ledgerAccount(sql, t.a), ledgerAccount(sql, t.b)]);
  if (!la || !lb) return { ok: false, message: TRADE_LINES.cantTrade(them.name), status: 403, trade: await view(sql, now, userId, ctx.now) };
  const moves = list.map((c) => ({ item: c.item_id, from: c.from_user, to: c.from_user === t.a ? t.b : t.a }));
  const nonce = newId(9);
  await sql.batch(moveStatements(t, s, [la, lb], moves, ctx.now, nonce));
  const outcome = await opOutcome(sql, tradeOpId(t), nonce);
  if (outcome !== "refused") return done();
  return moved(sql, userId, t, ctx, TRADE_LINES.moved);
}

/**
 * A trade that couldn't go through as it stands: the copies no longer their giver's are taken out (a new version: both press Ready again)
 * and the line answered. Nothing taken out (the trade changed meanwhile, or the two stopped being friends): the line alone.
 */
async function moved(sql: Sql, userId: string, t: TradeRow, ctx: TradeCtx, line: string): Promise<TradeAnswer> {
  const gone = await sql.all<{ item_id: string }>(
    "SELECT t.item_id FROM trade_items t LEFT JOIN items i ON i.id = t.item_id AND i.user_id = t.from_user WHERE t.trade_id = ? AND i.id IS NULL",
    t.id,
  );
  if (gone.length) {
    const nonce = newId(9);
    await sql.batch([
      stmt(
        "UPDATE trades SET version = version + 1, a_ready = 0, b_ready = 0, a_ok = 0, b_ok = 0, nonce = ?, updated_at = ? WHERE id = ? AND status = 'open' AND version = ?",
        nonce,
        ctx.now,
        t.id,
        t.version,
      ),
      stmt(
        "DELETE FROM trade_items WHERE trade_id = ? AND item_id IN (SELECT value FROM json_each(?)) AND EXISTS (SELECT 1 FROM trades WHERE id = ? AND nonce = ?)",
        t.id,
        JSON.stringify(gone.map((g) => g.item_id)),
        t.id,
        nonce,
      ),
    ]);
  }
  const now = (await tradeRow(sql, t.id, ctx.now))!;
  // (Your own emailed check, come due as the copies were to move, says so; nothing else that stopped them does.)
  const check = now[`${sideOf(t, userId)!}_check`];
  const other = line !== TRADE_LINES.moved ? line : check ? checkLine(check) : TRADE_LINES.changed;
  return { ok: false, message: now.status !== "open" ? TRADE_LINES.gone : gone.length ? TRADE_LINES.moved : other, status: 409, trade: await view(sql, now, userId, ctx.now) };
}

/** An open trade of yours that waits for your emailed check: the address its code goes to, or why not (POST /api/trades/ID/code and /check). */
export async function checkWaiting(sql: Sql, userId: string, id: string, ctx: TradeCtx): Promise<{ ok: true; email: string } | Extract<TradeAnswer, { ok: false }>> {
  const o = await openOf(sql, userId, id, ctx);
  if (!o.ok) return o;
  // (No hold, so its email is confirmed: core traderHold.)
  return o.t[`${o.s}_check`] ? { ok: true, email: o.me.email! } : { ok: false, message: TRADE_LINES.noCheck, status: 409, trade: await view(sql, o.t, userId, ctx.now) };
}

/** Cancels a trade (POST /api/trades/ID/cancel): either of its people, while it's open. Answers it as it is after. */
export async function cancelTrade(sql: Sql, userId: string, id: string, now: number): Promise<TradeAnswer> {
  const t = typeof id === "string" ? await tradeRow(sql, id, now) : null;
  if (!t || !sideOf(t, userId)) return { ok: false, message: TRADE_LINES.gone, status: 404 };
  await sql.run("UPDATE trades SET status = 'canceled', ended_at = ?, ended_by = ?, updated_at = ?, nonce = ? WHERE id = ? AND status = 'open'", now, userId, now, newId(9), t.id);
  return { ok: true, trade: await view(sql, (await tradeRow(sql, t.id, now))!, userId, now) };
}

/**
 * The Worker's schedule (index.ts): open trades nobody changed for TRADES.openHours are marked expired, and trades that ended more than
 * TRADES.keepDays ago go, with their copies' rows. Answers how many went.
 */
/** The ended trades, as the trades_age index (status, updated_at) can read them (the review's N1). */
const ENDED = "status IN ('done', 'canceled', 'expired')";

export async function pruneTrades(sql: Sql, now: number): Promise<number> {
  const old = now - TRADES.keepDays * DAY;
  await sql.batch([
    stmt("UPDATE trades SET status = 'expired', ended_at = updated_at + ? WHERE status = 'open' AND updated_at <= ?", TRADES.openHours * HOUR, now - TRADES.openHours * HOUR),
    stmt(`DELETE FROM trade_items WHERE trade_id IN (SELECT id FROM trades WHERE ${ENDED} AND updated_at < ?)`, old),
    pruneChecks(now),
  ]);
  const n = (await sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM trades WHERE ${ENDED} AND updated_at < ?`, old))?.n ?? 0;
  if (n) await sql.run(`DELETE FROM trades WHERE ${ENDED} AND updated_at < ?`, old);
  return n;
}

/** The account's part of "Download my data": every trade it was in that's still kept, with whom, and what each side gave. */
export async function tradesDownload(sql: Sql, userId: string) {
  const rows = await sql.all<{ id: string; a: string; b: string; status: string; created_at: number; ended_at: number | null; with_name: string | null }>(
    `SELECT t.id, t.a, t.b, t.status, t.created_at, t.ended_at, u.name AS with_name FROM trades t LEFT JOIN users u ON u.id = CASE WHEN t.a = ?1 THEN t.b ELSE t.a END
     WHERE t.a = ?1 OR t.b = ?1 ORDER BY t.created_at`,
    userId,
  );
  const out = [];
  for (const r of rows) {
    const items = await sql.all<{ from_user: string; def: string; color: string }>("SELECT from_user, def, color FROM trade_items WHERE trade_id = ?", r.id);
    out.push({
      with: r.with_name ?? "Deleted account",
      status: r.status,
      started: r.created_at,
      ended: r.ended_at,
      gave: items.filter((i) => i.from_user === userId).map((i) => ({ item: i.def, color: i.color })),
      got: items.filter((i) => i.from_user !== userId).map((i) => ({ item: i.def, color: i.color })),
    });
  }
  return out;
}

/**
 * Two people stop being friends (friends.ts removeFriend, and block through it: the review's L2): their open trade ends, canceled by the
 * one who ended the friendship.
 */
export const cancelPairStatement = (meId: string, otherId: string, now: number): Stmt =>
  stmt(
    // (Only one still fresh: a trade past TRADES.openHours has ended already, and its record keeps that.)
    "UPDATE trades SET status = 'canceled', ended_at = ?1, ended_by = ?2, updated_at = ?1 WHERE status = 'open' AND updated_at > ?4 AND ((a = ?2 AND b = ?3) OR (a = ?3 AND b = ?2))",
    now,
    meId,
    otherId,
    now - TRADES.openHours * HOUR,
  );

/**
 * An account on hold (Dec 23; purchases.ts: a refund's or chargeback's count, or a sign-in that brings a hold back): its open trades end, for
 * the batch the hold is written in, after it; a limited account's too (Dec 31: account-limits.ts). Nothing while it's neither. `ended_by` stays NULL, so nobody is named; both people read that
 * the trade has ended (TRADE_LINES.gone), never why.
 */
export const heldTradesOff = (userId: string, now: number): Stmt =>
  stmt(
    `UPDATE trades SET status = 'canceled', ended_at = ?1, updated_at = ?1 WHERE status = 'open' AND updated_at > ?3 AND (a = ?2 OR b = ?2)
     AND EXISTS (SELECT 1 FROM users WHERE id = ?2 AND (hold_until > ?1 OR ${LIMITED("users.id")}))`,
    now,
    userId,
    now - TRADES.openHours * HOUR,
  );

/**
 * Deleting an account (account-data.ts): its open trades are canceled, and its trades' records stay naming nobody (`deletedId`, the
 * shared "deleted" account) for the other person's history and a case looked into by hand.
 */
export function tradeErase(userId: string, now: number, deletedId: string): Stmt[] {
  return [
    stmt("UPDATE trades SET status = 'canceled', ended_at = ?, updated_at = ? WHERE status = 'open' AND (a = ?3 OR b = ?3)", now, now, userId),
    stmt("UPDATE trades SET a = ? WHERE a = ?", deletedId, userId),
    stmt("UPDATE trades SET b = ? WHERE b = ?", deletedId, userId),
    stmt("UPDATE trades SET ended_by = ? WHERE ended_by = ?", deletedId, userId),
    stmt("UPDATE trade_items SET from_user = ? WHERE from_user = ?", deletedId, userId),
  ];
}
