import { afterEach, describe, expect, it, vi } from "vitest";
import { HUNCHESS_RIDES, PAYMENTS, SIGN_IN, SUPPORT_EMAIL, TRADES, TRADE_LINES, WEEKLY_CUP, WELCOME_CRATE_ID, copyTradeableAt, crateBuyingHere, readOffer, traderHold, tradeDay } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, equipItem, getUser, setBoard, shopState, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { rateLimited } from "../src/limits.ts";
import { CAPACITY } from "@chessroyale/core";
import { applyOp, cond, deleteItems, ledgerAccount, ledgerCheck, ledgerMismatches, leg, moveCopiesStatements, newId } from "../src/ledger.ts";
import { REVERSAL_LINES, REVERSE_ACTION, oneSided, reversalOpId, reversalPlan, reverseTrade, sideTallies } from "../src/trade-reversal.ts";
import { deleteAccount, accountDownload } from "../src/account-data.ts";
import { block, removeFriend } from "../src/friends.ts";
import { chargeback, refundCoins, orderNumber, creditPurchase } from "../src/purchases.ts";
import { recordCheckout, answerBand } from "./buying.ts";
import {
  cancelTrade,
  confirmTrade,
  moveStatements,
  myTrades,
  oneTrade,
  openTrade,
  pruneTrades,
  setOffer,
  setReady,
  tradeOpId,
  tradePulse,
  type TradeCtx,
} from "../src/trades.ts";
import { handleTradesApi } from "../src/trades-api.ts";
import { checkMail } from "../src/code-mail.ts";
import { checkPassed, checkedAccounts, hasPassword } from "../src/trade-check.ts";
import { equipLocker, lockerState } from "../src/locker.ts";
import { addTester } from "../src/testers.ts";
import { memoryDb } from "./memory-db.ts";

const T0 = 1_800_000_000_000;
/** A fair-play case row: the account and its status (fairplay-schema.ts). */
const CASE_COLS = "user_id, status, opened_at, updated_at";
const CASE_VALS = `?, ?, ${1_800_000_000_000}, ${1_800_000_000_000}`;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A request's context: signed in on this device a week before, both admins (who trade with each other whether TRADES.enabled is on or off). */
const ctx = (now = T0, o: Partial<TradeCtx> = {}): TradeCtx => ({ now, sessionAt: now - 7 * DAY, isAdmin: () => true, ...o });

/** The switch, on or off for one test, back to the setting after it. */
const SET = TRADES.enabled;
const tradingFor = (on: boolean) => void ((TRADES as { enabled: boolean }).enabled = on);
afterEach(() => tradingFor(SET));

async function world(names = ["Ann", "Bo", "Cy"]) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const ids: string[] = [];
  for (const n of names) {
    const g = await createGuest(sql, T0 - 30 * DAY, n);
    await sql.run("UPDATE users SET email = ? WHERE id = ?", `${n.toLowerCase()}@example.com`, g.user.id);
    ids.push(g.user.id);
  }
  return { sql, d1, ids };
}
const befriend = async (sql: Sql, a: string, b: string) => sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, ?), (?, ?, ?)", a, b, T0, b, a, T0);
/** A copy in `user`'s locker through the ledger (as a crate's opening puts it there), made at `at`, from `crate`. Answers its id. */
async function copy(sql: Sql, user: string, def = "santa-hat", at = T0 - 20 * DAY, crate = "winter-1") {
  const me = (await ledgerAccount(sql, user))!;
  const id = newId(9);
  await applyOp(sql, me, { id: `test-item:${id}`, reason: "test", now: at, legs: [leg.item(user, { id, def, color: "red", blemish: 10, seed: 3, fischer: false }, crate, at)] });
  return id;
}
const owner = async (sql: Sql, item: string) => (await sql.first<{ user_id: string }>("SELECT user_id FROM items WHERE id = ?", item))?.user_id ?? null;
const legsOf = async (sql: Sql, op: string) => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ledger WHERE op_id = ?", op))!.n;
/** Both press Ready on the trade as it stands. */
async function bothReady(sql: Sql, a: string, b: string, id: string, now = T0) {
  const v = (await oneTrade(sql, a, id, now))!.trade.version;
  expect(await setReady(sql, a, id, { version: v, ready: true }, ctx(now))).toMatchObject({ ok: true });
  expect(await setReady(sql, b, id, { version: v, ready: true }, ctx(now))).toMatchObject({ ok: true, trade: { final: true } });
  return v;
}
/** A trade from `a` to `b`: open, the offer, both Ready. Answers its id and version. */
async function readyTrade(sql: Sql, a: string, b: string, give: string[], get: string[], now = T0) {
  const t = await openTrade(sql, a, b, ctx(now));
  if (!t.ok) throw new Error(t.message);
  const o = await setOffer(sql, a, t.trade.id, { version: t.trade.version, give, get }, ctx(now));
  if (!o.ok) throw new Error(o.message);
  return { id: t.trade.id, version: await bothReady(sql, a, b, t.trade.id, now) };
}

/** A trade that went through: open, the offer, both Ready, both confirm at `now`. */
async function doneTrade(sql: Sql, a: string, b: string, give: string[], get: string[], now = T0) {
  const t = await readyTrade(sql, a, b, give, get, now);
  await confirmTrade(sql, a, t.id, { version: t.version }, ctx(now));
  expect(await confirmTrade(sql, b, t.id, { version: t.version }, ctx(now))).toMatchObject({ ok: true, done: true });
  return t;
}
/** `sql`, but the first read starting `read` runs `then` (a trade landing, say) after it answers, before its caller goes on. */
function landingAfter(sql: Sql, read: string, then: () => Promise<unknown>): Sql {
  let armed = true;
  return {
    ...sql,
    async first<T>(q: string, ...p: unknown[]) {
      const r = await sql.first<T>(q, ...p);
      if (armed && q.startsWith(read)) {
        armed = false;
        await then();
      }
      return r;
    },
  };
}
/** The copy-ownership read both equips make before their write (accounts.ts equipItem, locker.ts equipLocker). */
const OWNS_READ = "SELECT def FROM items WHERE id = ? AND user_id = ?";

describe("a trade (Dec 16)", () => {
  it("both ways: the offer, both Ready, the final list, both confirm; every copy moves in one op, taken off if worn, and the ledger agrees", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann, "santa-hat");
    const cane = await copy(sql, ann, "candy-cane");
    const tube = await copy(sql, bo, "gift-tube");
    await sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, 'head', ?)", ann, hat);
    const { id, version } = await readyTrade(sql, ann, bo, [hat, cane], [tube]);
    const seen = (await oneTrade(sql, bo, id, T0))!.trade;
    expect(seen).toMatchObject({ final: true, started: false, with: { name: "Ann" } });
    expect(seen.get.map((i) => i.id).sort()).toEqual([hat, cane].sort());
    expect(seen.give.map((i) => i.id)).toEqual([tube]);
    // Ann confirms: kept, nothing moves yet.
    expect(await confirmTrade(sql, ann, id, { version }, ctx())).toMatchObject({ ok: true, trade: { confirmed: { me: true, them: false }, status: "open" } });
    expect(await owner(sql, hat)).toBe(ann);
    // Bo confirms: everything moves.
    expect(await confirmTrade(sql, bo, id, { version }, ctx(T0 + 5))).toMatchObject({ ok: true, done: true, trade: { status: "done" } });
    expect([await owner(sql, hat), await owner(sql, cane), await owner(sql, tube)]).toEqual([bo, bo, ann]);
    expect((await sql.first<{ got_at: number }>("SELECT got_at FROM items WHERE id = ?", hat))!.got_at).toBe(T0 + 5);
    expect(await sql.first("SELECT 1 FROM equipped_items WHERE item_id = ?", hat)).toBeNull();
    expect(await legsOf(sql, tradeOpId({ id, version }))).toBe(6);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
    expect(await ledgerMismatches(sql, bo)).toEqual([]);
  });

  it("a gift: one side empty, the other still accepts it; nothing moves until they do", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    // An empty trade can't be Ready.
    expect(await setReady(sql, ann, t.trade.id, { version: 1, ready: true }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.empty });
    const o = await setOffer(sql, ann, t.trade.id, { version: 1, give: [hat], get: [] }, ctx());
    expect(o).toMatchObject({ ok: true, trade: { version: 2, give: [{ id: hat }], get: [] } });
    const v = await bothReady(sql, ann, bo, t.trade.id);
    expect(await confirmTrade(sql, ann, t.trade.id, { version: v }, ctx())).toMatchObject({ ok: true });
    expect(await owner(sql, hat)).toBe(ann);
    expect(await confirmTrade(sql, bo, t.trade.id, { version: v }, ctx())).toMatchObject({ ok: true, done: true });
    expect(await owner(sql, hat)).toBe(bo);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
    expect(await ledgerMismatches(sql, bo)).toEqual([]);
  });

  it("a changed offer after Ready clears both Ready and confirmations; a press on the older version is refused", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const tube = await copy(sql, bo, "gift-tube");
    const { id, version } = await readyTrade(sql, ann, bo, [hat], []);
    expect(await confirmTrade(sql, ann, id, { version }, ctx())).toMatchObject({ ok: true });
    // Bo adds his tube at the last second: a new version, nobody Ready, Ann's confirmation gone.
    const o = await setOffer(sql, bo, id, { version, give: [tube], get: [hat] }, ctx());
    expect(o).toMatchObject({ ok: true, trade: { version: version + 1, ready: { me: false, them: false }, confirmed: { me: false, them: false }, final: false } });
    // Bo's confirm on the old version: refused, nothing moves.
    expect(await confirmTrade(sql, bo, id, { version }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.changed, status: 409 });
    // A change on an old version: refused.
    expect(await setOffer(sql, ann, id, { version, give: [], get: [] }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.changed });
    // Confirming before both are Ready: refused.
    expect(await confirmTrade(sql, ann, id, { version: version + 1 }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.notReady });
    expect([await owner(sql, hat), await owner(sql, tube)]).toEqual([ann, bo]);
    // Back on the final list (Ready taken back) clears both confirmations.
    const v2 = await bothReady(sql, ann, bo, id);
    expect(await confirmTrade(sql, ann, id, { version: v2 }, ctx())).toMatchObject({ ok: true });
    expect(await setReady(sql, ann, id, { version: v2, ready: false }, ctx())).toMatchObject({ ok: true, trade: { confirmed: { me: false, them: false }, final: false } });
  });

  it("a retry with the same op id moves nothing again: the confirmation answers done, and the batch run again is a replay", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const { id, version } = await readyTrade(sql, ann, bo, [hat], []);
    await confirmTrade(sql, ann, id, { version }, ctx());
    expect(await confirmTrade(sql, bo, id, { version }, ctx())).toMatchObject({ ok: true, done: true });
    // The same confirmation again (a retry after a lost answer), from either side: done, nothing more written.
    expect(await confirmTrade(sql, bo, id, { version }, ctx())).toMatchObject({ ok: true, done: true });
    expect(await confirmTrade(sql, ann, id, { version }, ctx())).toMatchObject({ ok: true, done: true });
    // The move's statements again, a new attempt with the same op id: nothing changes.
    const [la, lb] = [(await ledgerAccount(sql, ann))!, (await ledgerAccount(sql, bo))!];
    await sql.batch(moveStatements({ id, a: ann, b: bo, version }, "b", [la, lb], [{ item: hat, from: ann, to: bo }], T0, newId(9)));
    expect(await legsOf(sql, tradeOpId({ id, version }))).toBe(2);
    expect(await owner(sql, hat)).toBe(bo);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
    expect(await ledgerMismatches(sql, bo)).toEqual([]);
  });

  it("both confirming at once: each reaches the move, it runs once, both are answered done", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const tube = await copy(sql, bo, "gift-tube");
    const { id, version } = await readyTrade(sql, ann, bo, [hat], [tube]);
    const [x, y] = await Promise.all([confirmTrade(sql, ann, id, { version }, ctx()), confirmTrade(sql, bo, id, { version }, ctx())]);
    // (In memory the two interleave at each await; whichever sees the other's confirmation moves the copies.)
    expect([x.ok, y.ok]).toEqual([true, true]);
    expect([x, y].some((r) => r.ok && r.done)).toBe(true);
    expect([await owner(sql, hat), await owner(sql, tube)]).toEqual([bo, ann]);
    expect(await legsOf(sql, tradeOpId({ id, version }))).toBe(4);
  });
});

describe("one copy, two trades", () => {
  it("two trades racing on one copy: the first batch moves it, the second moves nothing and its copy is taken out", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    const hat = await copy(sql, ann);
    const one = await readyTrade(sql, ann, bo, [hat], []);
    const two = await readyTrade(sql, ann, cy, [hat], []);
    await confirmTrade(sql, bo, one.id, { version: one.version }, ctx());
    await confirmTrade(sql, cy, two.id, { version: two.version }, ctx());
    // Both batches made before either runs (the race), then run in turn: D1 runs one batch at a time.
    const accts = [(await ledgerAccount(sql, ann))!, (await ledgerAccount(sql, bo))!, (await ledgerAccount(sql, cy))!];
    await sql.run("UPDATE trades SET a_ok = version WHERE id IN (?, ?)", one.id, two.id);
    const first = moveStatements({ id: one.id, a: ann, b: bo, version: one.version }, "a", accts, [{ item: hat, from: ann, to: bo }], T0, "n1");
    const second = moveStatements({ id: two.id, a: ann, b: cy, version: two.version }, "a", accts, [{ item: hat, from: ann, to: cy }], T0, "n2");
    await sql.batch(first);
    await sql.batch(second);
    expect(await owner(sql, hat)).toBe(bo);
    expect(await legsOf(sql, tradeOpId(one))).toBe(2);
    expect(await legsOf(sql, tradeOpId(two))).toBe(0);
    // The second trade lost the copy: a new version, nobody Ready, the copy out of it.
    const left = (await oneTrade(sql, cy, two.id, T0))!.trade;
    expect(left).toMatchObject({ status: "open", version: two.version + 1, get: [], ready: { me: false, them: false } });
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u)).toEqual([]);
  });

  it("a copy given away or deleted mid-trade: the trade that still lists it can't go through, and the copy is taken out", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    const hat = await copy(sql, ann);
    const cane = await copy(sql, ann, "candy-cane");
    const toBo = await readyTrade(sql, ann, bo, [hat, cane], []);
    // Ann gifts the hat to Cy meanwhile: Bo's trade loses it at once (a new version).
    const gift = await readyTrade(sql, ann, cy, [hat], []);
    await confirmTrade(sql, ann, gift.id, { version: gift.version }, ctx());
    expect(await confirmTrade(sql, cy, gift.id, { version: gift.version }, ctx())).toMatchObject({ ok: true, done: true });
    const bo1 = (await oneTrade(sql, bo, toBo.id, T0))!.trade;
    expect(bo1).toMatchObject({ version: toBo.version + 1, final: false });
    expect(bo1.get.map((i) => i.id)).toEqual([cane]);
    // Ann deletes the cane from her locker while it's in the trade: confirming finds it gone and takes it out.
    const v = await bothReady(sql, ann, bo, toBo.id);
    await confirmTrade(sql, ann, toBo.id, { version: v }, ctx());
    await deleteItems(sql, (await ledgerAccount(sql, ann))!, [cane], T0);
    const r = await confirmTrade(sql, bo, toBo.id, { version: v }, ctx());
    expect(r).toMatchObject({ ok: false, message: TRADE_LINES.moved, status: 409, trade: { version: v + 1, get: [] } });
    expect([await owner(sql, hat), await owner(sql, cane)]).toEqual([cy, null]);
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u)).toEqual([]);
  });
});

describe("who may trade, and which copies", () => {
  it("not friends, the switch off for a non-admin, no email, a new sign-in, a new way in: each refused with its line", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    expect(await openTrade(sql, ann, cy, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.notFriends });
    // (The same for a resident; one who is a friend can't trade.)
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", cy);
    expect(await openTrade(sql, ann, cy, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.notFriends });
    await befriend(sql, ann, cy);
    expect(await openTrade(sql, ann, cy, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.cantTrade("Cy") });
    expect(await openTrade(sql, ann, ann, ctx())).toMatchObject({ ok: false });
    // The switch off (TRADES.enabled false): only admins, on both sides.
    tradingFor(false);
    expect(await openTrade(sql, ann, bo, ctx(T0, { isAdmin: () => false }))).toMatchObject({ ok: false, message: TRADE_LINES.off });
    expect(await openTrade(sql, ann, bo, ctx(T0, { isAdmin: (u) => u.email === "ann@example.com" }))).toMatchObject({ ok: false, message: TRADE_LINES.off });
    // A device signed in less than TRADES.sessionHours ago (an admin skips this wait: Eric's second account for trying it).
    const notAdmins = { isAdmin: () => false };
    const switchOn = async <T>(f: () => Promise<T>) => {
      tradingFor(true);
      try {
        return await f();
      } finally {
        tradingFor(false);
      }
    };
    expect(await openTrade(sql, ann, bo, ctx(T0, { sessionAt: T0 - HOUR }))).toMatchObject({ ok: true });
    await sql.run("UPDATE trades SET status = 'canceled'");
    const fresh = await switchOn(() => openTrade(sql, ann, bo, ctx(T0, { sessionAt: T0 - HOUR, ...notAdmins })));
    expect(fresh).toMatchObject({ ok: false, message: TRADE_LINES.newSignIn(tradeDay(T0 - HOUR + TRADES.sessionHours * HOUR)) });
    // (Once the switch is on, admins wait as anyone.)
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0, { sessionAt: T0 - HOUR })))).toMatchObject({ ok: false, message: fresh.ok ? "" : fresh.message });
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0, { sessionAt: T0 - TRADES.sessionHours * HOUR, ...notAdmins })))).toMatchObject({ ok: true });
    // A way in added in the last TRADES.wayInDays (an admin skips it too).
    await sql.run("UPDATE users SET way_in_at = ? WHERE id = ?", T0 - DAY, ann);
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0, notAdmins)))).toMatchObject({ ok: false, message: TRADE_LINES.wayIn(tradeDay(T0 - DAY + TRADES.wayInDays * DAY)) });
    expect(await openTrade(sql, ann, bo, ctx())).toMatchObject({ ok: true });
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0 + TRADES.wayInDays * DAY, notAdmins)))).toMatchObject({ ok: true });
    // No email on the account.
    await sql.run("UPDATE users SET email = NULL, google_sub = 'g-ann' WHERE id = ?", ann);
    expect(await openTrade(sql, ann, bo, ctx(T0 + 30 * DAY))).toMatchObject({ ok: false, message: TRADE_LINES.email });
    expect(await switchOn(() => openTrade(sql, ann, bo, ctx(T0 + 30 * DAY, notAdmins)))).toMatchObject({ ok: false, message: TRADE_LINES.email });
    // A closed or banned friend: can't trade.
    await sql.run("UPDATE users SET closed_at = ? WHERE id = ?", T0, bo);
    expect(await openTrade(sql, ann, bo, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.cantTrade("Bo") });
    // (The closed account itself: its own line and 403, the review's N4.)
    expect(await openTrade(sql, bo, ann, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.accountCant, status: 403 });
  });

  it("an account in fair play's review or pool trades as anyone does: no line or hold of its own (the pool is quiet)", async () => {
    for (const status of ["review", "pool"]) {
      const { sql, ids } = await world();
      const [ann, bo] = ids as [string, string];
      await befriend(sql, ann, bo);
      await sql.run(`INSERT INTO fairplay_cases (${CASE_COLS}) VALUES (${CASE_VALS})`, ann, status);
      const hat = await copy(sql, ann);
      const tube = await copy(sql, bo, "gift-tube");
      const { id, version } = await readyTrade(sql, ann, bo, [hat], [tube]);
      expect(await myTrades(sql, ann, ctx())).toMatchObject({ off: false, hold: null });
      await confirmTrade(sql, bo, id, { version }, ctx());
      expect(await confirmTrade(sql, ann, id, { version }, ctx())).toMatchObject({ ok: true, done: true });
      expect([await owner(sql, hat), await owner(sql, tube)]).toEqual([bo, ann]);
    }
  });

  it("once the switch is on, an admin trades only with admins (the review's M1); off, admin to admin as before", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const annAdmin = { isAdmin: (u: { email: string | null }) => u.email === "ann@example.com" };
    tradingFor(true);
    try {
      expect(await openTrade(sql, ann, bo, ctx(T0, annAdmin))).toMatchObject({ ok: false, message: TRADE_LINES.adminsOnly, status: 403 });
      expect(await openTrade(sql, bo, ann, ctx(T0, annAdmin))).toMatchObject({ ok: false, message: TRADE_LINES.adminsOnly });
      expect(await openTrade(sql, ann, bo, ctx(T0, { isAdmin: () => false }))).toMatchObject({ ok: true });
      // (An open trade between them, one made an admin since: no Ready, no Confirm.)
      const t = (await openTrade(sql, ann, bo, ctx(T0, { isAdmin: () => false })))!;
      if (!t.ok) throw new Error(t.message);
      expect(await setReady(sql, bo, t.trade.id, { version: t.trade.version, ready: true }, ctx(T0, annAdmin))).toMatchObject({ ok: false, message: TRADE_LINES.adminsOnly });
    } finally {
      tradingFor(false);
    }
    expect(await openTrade(sql, ann, bo, ctx())).toMatchObject({ ok: true });
  });

  it("an admin's holds list its admin copies as never (the review's L4)", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    const holds = (await oneTrade(sql, ann, t.trade.id, T0, true))!.holds;
    expect(holds["admin:santa-hat"]).toBeNull();
    expect(Object.keys(holds).every((k) => k.startsWith("admin:"))).toBe(true);
    expect((await oneTrade(sql, ann, t.trade.id, T0, false))!.holds).toEqual({});
  });

  it("adding a Google account to an email account sets the way-in time (trading waits TRADES.wayInDays)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const u = await signInWithIdentity(sql, (await createGuest(sql, T0, "Player")).user, "email", "dee@example.com", {}, T0);
    const before = (await sql.first<{ way_in_at: number | null }>("SELECT way_in_at FROM users WHERE id = ?", u!.id))!.way_in_at;
    await signInWithIdentity(sql, u, "google", "g-dee", { email: "dee@example.com" }, T0 + DAY);
    expect((await sql.first<{ way_in_at: number | null }>("SELECT way_in_at FROM users WHERE id = ?", u!.id))!.way_in_at).toBe(T0 + DAY);
    expect(before === null || before === T0).toBe(true);
    expect(traderHold({ email: "dee@example.com", createdAt: 0, coins: 0, sessionAt: T0 - 9 * DAY, wayInAt: T0 + DAY, holdUntil: null }, T0 + 2 * DAY)).toMatchObject({ kind: "wayIn", until: T0 + DAY + TRADES.wayInDays * DAY });
  });

  it("holds on copies: one got after a coin purchase waits TRADES.boughtDays; one a trade brought waits TRADES.receivedDays; the starter and admin copies never", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, bo, cy);
    const paidAt = T0 - 10 * DAY;
    await sql.run(
      "INSERT INTO purchases (session_id, ref, user_id, pack, coins, remaining, cents, status, created_at, paid_at) VALUES ('cs_1', NULL, ?, 'p200', 200, 0, 199, 'paid', ?, ?)",
      ann,
      paidAt,
      paidAt,
    );
    const before = await copy(sql, ann, "santa-hat", paidAt - DAY);
    const after = await copy(sql, ann, "candy-cane", paidAt + HOUR);
    const starter = await copy(sql, ann, "party-hat", T0 - 20 * DAY, WELCOME_CRATE_ID);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    const until = paidAt + TRADES.boughtDays * DAY;
    expect(await setOffer(sql, ann, t.trade.id, { version: 1, give: [after], get: [] }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.heldLine(tradeDay(until)) });
    expect(await setOffer(sql, ann, t.trade.id, { version: 1, give: [starter], get: [] }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.neverLine });
    expect(await setOffer(sql, ann, t.trade.id, { version: 1, give: ["admin:santa-hat"], get: [] }, ctx())).toMatchObject({ ok: false });
    // The window greys them with their day (null: never).
    expect((await oneTrade(sql, ann, t.trade.id, T0))!.holds).toEqual({ [after]: until, [starter]: null });
    // The copy from before the purchase goes; past its day, the other one too.
    expect(await setOffer(sql, ann, t.trade.id, { version: 1, give: [before], get: [] }, ctx())).toMatchObject({ ok: true });
    const later = until + 1;
    const t2 = (await oneTrade(sql, ann, t.trade.id, T0))!.trade;
    expect(await setOffer(sql, ann, t.trade.id, { version: t2.version, give: [before, after], get: [] }, ctx(later))).toMatchObject({ ok: false, message: TRADE_LINES.gone });
    const again = await openTrade(sql, ann, bo, ctx(later));
    if (!again.ok) throw new Error(again.message);
    expect(await setOffer(sql, ann, again.trade.id, { version: again.trade.version, give: [before, after], get: [] }, ctx(later))).toMatchObject({ ok: true });
    const v = await bothReady(sql, ann, bo, again.trade.id, later);
    await confirmTrade(sql, ann, again.trade.id, { version: v }, ctx(later));
    expect(await confirmTrade(sql, bo, again.trade.id, { version: v }, ctx(later))).toMatchObject({ ok: true, done: true });
    // Bo can't pass the hat on to Cy for TRADES.receivedDays.
    const onward = await openTrade(sql, bo, cy, ctx(later));
    if (!onward.ok) throw new Error(onward.message);
    expect(await setOffer(sql, bo, onward.trade.id, { version: 1, give: [before], get: [] }, ctx(later))).toMatchObject({
      ok: false,
      message: TRADE_LINES.heldLine(tradeDay(later + TRADES.receivedDays * DAY)),
    });
  });

  it("the rules alone (core): a copy's day, the offer's shape, the trader's holds, Belgium", () => {
    const c = { id: "x", def: "santa-hat", crate: "winter-1", createdAt: 100 * DAY, gotAt: null };
    expect(copyTradeableAt(c, [])).toBe(0);
    expect(copyTradeableAt(c, [101 * DAY])).toBe(0);
    expect(copyTradeableAt(c, [50 * DAY, 99 * DAY])).toBe(99 * DAY + TRADES.boughtDays * DAY);
    expect(copyTradeableAt({ ...c, gotAt: 120 * DAY }, [99 * DAY])).toBe(120 * DAY + TRADES.receivedDays * DAY);
    expect(copyTradeableAt({ ...c, crate: WELCOME_CRATE_ID }, [])).toBeNull();
    expect(copyTradeableAt({ ...c, id: "admin:santa-hat" }, [])).toBeNull();
    // (Core's `tradeable`: a HunChess ride and the Weekly Cup chest's item never trade, wherever they came from.)
    expect(copyTradeableAt({ ...c, def: HUNCHESS_RIDES[0]!.id }, [])).toBeNull();
    expect(copyTradeableAt({ ...c, crate: WEEKLY_CUP.chestCrate }, [])).toBeNull();
    expect(readOffer({ give: ["a", "b"], get: [] })).toEqual({ give: ["a", "b"], get: [] });
    expect(readOffer({ give: Array.from({ length: TRADES.maxItems + 1 }, (_, i) => `i${i}`), get: [] })).toEqual({ line: TRADE_LINES.tooMany });
    expect(readOffer({ give: ["a"], get: ["a"] })).toEqual({ line: TRADE_LINES.changed });
    expect(readOffer({ give: [7], get: [] })).toEqual({ line: TRADE_LINES.changed });
    expect(traderHold({ email: null, createdAt: 0, coins: 0, sessionAt: 0, wayInAt: null, holdUntil: null }, DAY * 10)).toEqual({ kind: "email", until: null });
    expect(traderHold({ email: "a@b.c", createdAt: 0, coins: 0, sessionAt: null, wayInAt: null, holdUntil: null }, DAY * 10)).toMatchObject({ kind: "newSignIn" });
    expect(traderHold({ email: "a@b.c", createdAt: 0, coins: 0, sessionAt: 0, wayInAt: null, holdUntil: null }, DAY * 10)).toBeNull();
    expect([crateBuyingHere("BE"), crateBuyingHere("be"), crateBuyingHere("NL"), crateBuyingHere("US"), crateBuyingHere(null)]).toEqual([false, false, true, true, true]);
  });
});

describe("everything ends, and deleting an account", () => {
  it("an open trade nobody changes for TRADES.openHours ends; old records go after TRADES.keepDays; one open trade a pair", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    // The same pair again (either side): the same trade.
    expect(await openTrade(sql, bo, ann, ctx())).toMatchObject({ ok: true, trade: { id: t.trade.id } });
    expect((await myTrades(sql, bo, ctx())).trades.map((x) => x.id)).toEqual([t.trade.id]);
    const late = T0 + TRADES.openHours * HOUR;
    expect((await myTrades(sql, ann, ctx(late))).trades).toEqual([]);
    expect(await setReady(sql, ann, t.trade.id, { version: 1, ready: true }, ctx(late))).toMatchObject({ ok: false, message: TRADE_LINES.gone });
    await pruneTrades(sql, late);
    expect((await oneTrade(sql, ann, t.trade.id, late))!.trade.status).toBe("expired");
    expect(await pruneTrades(sql, late + TRADES.keepDays * DAY + 1)).toBe(1);
    expect(await oneTrade(sql, ann, t.trade.id, late)).toBeNull();
  });

  it("cancel: either side ends it; deleting an account cancels its open trades and leaves its records naming nobody, its download listing them", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    const hat = await copy(sql, ann);
    const done = await readyTrade(sql, ann, bo, [hat], []);
    await confirmTrade(sql, ann, done.id, { version: done.version }, ctx());
    await confirmTrade(sql, bo, done.id, { version: done.version }, ctx());
    const open = await openTrade(sql, ann, cy, ctx());
    if (!open.ok) throw new Error(open.message);
    const dl = (await accountDownload(sql, (await getUser(sql, ann))!, T0)) as unknown as { trades: { with: string; status: string; gave: unknown[] }[] };
    expect(dl.trades.map((x) => [x.with, x.status, x.gave.length])).toEqual([
      ["Bo", "done", 1],
      ["Cy", "open", 0],
    ]);
    await deleteAccount(sql, (await getUser(sql, ann))!, T0);
    expect((await oneTrade(sql, cy, open.trade.id, T0))!.trade).toMatchObject({ status: "canceled", with: { name: "Deleted account" } });
    expect((await oneTrade(sql, bo, done.id, T0))!.trade).toMatchObject({ status: "done", with: { name: "Deleted account" } });
    expect(await sql.first("SELECT 1 FROM trades WHERE a = ?1 OR b = ?1 OR ended_by = ?1", ann)).toBeNull();
    expect(await sql.first("SELECT 1 FROM trade_items WHERE from_user = ?", ann)).toBeNull();
    // Cancel by either side.
    await befriend(sql, bo, cy);
    const t = await openTrade(sql, bo, cy, ctx());
    if (!t.ok) throw new Error(t.message);
    expect(await cancelTrade(sql, cy, t.trade.id, T0)).toMatchObject({ ok: true, trade: { status: "canceled" } });
    expect(await cancelTrade(sql, ann, t.trade.id, T0)).toMatchObject({ ok: false });
  });
});

describe("Belgium: no crates or keys for coins (TRADES.noCrateBuying)", () => {
  it("the key's and the crate's buys answer the line there, and go on as before elsewhere", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const env = { DB: d1 };
    const origin = "http://localhost";
    const g = await createGuest(sql, T0, "Ann");
    const call = async (path: string, country?: string) => {
      const req = new Request(origin + path, { method: "POST", headers: { origin, "content-type": "application/json", cookie: `hc_session=${g.token}` }, body: JSON.stringify({ request: "req-12345678", offer: "beta" }) });
      if (country) Object.assign(req, { cf: { country } });
      const res = (await handleAccountApi(req, env as never, (async () => new Response("{}")) as unknown as typeof fetch))!;
      return { status: res.status, body: (await res.json()) as { message?: string } };
    };
    expect(await call("/api/shop/key", "BE")).toEqual({ status: 403, body: { message: TRADE_LINES.noCrateBuying } });
    expect(await call("/api/shop/crate", "BE")).toEqual({ status: 403, body: { message: TRADE_LINES.noCrateBuying } });
    // Elsewhere, the usual answer (no coins: the short line).
    expect((await call("/api/shop/key", "US")).body.message).not.toBe(TRADE_LINES.noCrateBuying);
    expect((await call("/api/shop/crate", "NL")).body.message).not.toBe(TRADE_LINES.noCrateBuying);
  });
});

describe("rate limit (CAPACITY.rateLimits.trades)", () => {
  it("an account's trade changes past the limit in a window wait; a new window lets them through", () => {
    const L = CAPACITY.rateLimits.trades;
    const session = "t".repeat(43);
    const at = 7_000_000_000_000;
    for (let i = 0; i < L.limit; i++) expect(rateLimited({ ip: null, session, play: false, trades: true }, at)).toBeNull();
    expect(rateLimited({ ip: null, session, play: false, trades: true }, at)).toBeGreaterThan(0);
    // (Its reads aren't counted here, only toward the account's own limit.)
    expect(rateLimited({ ip: null, session, play: false }, at)).toBeNull();
    expect(rateLimited({ ip: null, session, play: false, trades: true }, at + L.windowMs)).toBeNull();
  });
});

describe("the review of #1438 (L1, L2, L3, L5, N2)", () => {
  it("unfriending or blocking ends the pair's open trade, and their locker stops showing (L2)", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    await copy(sql, bo, "gift-tube");
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    expect((await oneTrade(sql, ann, t.trade.id, T0))!.theirs).toHaveLength(1);
    // (Their locker shows only while friends, even before the trade's row says it ended.)
    await sql.run("DELETE FROM friends WHERE (user_id = ?1 AND friend_id = ?2) OR (user_id = ?2 AND friend_id = ?1)", ann, bo);
    expect((await oneTrade(sql, ann, t.trade.id, T0))!.theirs).toEqual([]);
    await befriend(sql, ann, bo);
    await removeFriend(sql, bo, ann, T0 + 1);
    expect((await oneTrade(sql, ann, t.trade.id, T0 + 2))!.trade).toMatchObject({ status: "canceled" });
    const withCy = await openTrade(sql, ann, cy, ctx());
    if (!withCy.ok) throw new Error(withCy.message);
    await block(sql, cy, ann, T0 + 3);
    expect((await oneTrade(sql, ann, withCy.trade.id, T0 + 4))!.trade).toMatchObject({ status: "canceled" });
    expect((await oneTrade(sql, ann, withCy.trade.id, T0 + 4))!.theirs).toEqual([]);
  });

  it("a friend who unfriends you, or deletes their account, as you open a trade: none opens (Dec 24)", async () => {
    for (const [then, line] of [
      [(sql: Sql, bo: string, ann: string) => removeFriend(sql, bo, ann, T0), TRADE_LINES.notFriends],
      [async (sql: Sql, bo: string) => deleteAccount(sql, (await getUser(sql, bo))!, T0), TRADE_LINES.cantTrade("That player")],
    ] as const) {
      const { sql, ids } = await world();
      const [ann, bo] = ids as [string, string];
      await befriend(sql, ann, bo);
      // (It lands after the checks, before the trade is written.)
      const racing: Sql = { ...sql, run: async (q, ...p) => (q.trimStart().startsWith("INSERT INTO trades") && (await then(sql, bo, ann)), sql.run(q, ...p)) };
      expect(await openTrade(racing, ann, bo, ctx())).toMatchObject({ ok: false, message: line });
      expect(await sql.all("SELECT id FROM trades")).toEqual([]);
    }
  });

  it("the open-trade cap counts both sides (L3)", async () => {
    const names = ["Ann", "Bo", ...Array.from({ length: TRADES.openPerAccount }, (_, i) => `P${i}`)];
    const { sql, ids } = await world(names);
    const [ann, bo, ...others] = ids as [string, string, ...string[]];
    for (const o of others) {
      await befriend(sql, bo, o);
      expect(await openTrade(sql, o, bo, ctx())).toMatchObject({ ok: true });
    }
    await befriend(sql, ann, bo);
    // Bo has TRADES.openPerAccount open, all opened by others: Ann can't open one more with him.
    expect(await openTrade(sql, ann, bo, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.theyTooManyOpen("Bo"), status: 409 });
    expect(await openTrade(sql, bo, ann, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.tooManyOpen });
  });

  it("a trade past TRADES.openHours that the schedule hasn't marked stays ended when another trade moves its copy (L1)", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    const hat = await copy(sql, ann);
    const stale = await readyTrade(sql, ann, bo, [hat], []);
    const later = T0 + TRADES.openHours * HOUR + HOUR;
    const gift = await readyTrade(sql, ann, cy, [hat], [], later);
    await confirmTrade(sql, ann, gift.id, { version: gift.version }, ctx(later));
    expect(await confirmTrade(sql, cy, gift.id, { version: gift.version }, ctx(later))).toMatchObject({ ok: true, done: true });
    const row = (await sql.first<{ version: number; updated_at: number; status: string }>("SELECT version, updated_at, status FROM trades WHERE id = ?", stale.id))!;
    expect(row).toEqual({ version: stale.version, updated_at: T0, status: "open" });
    expect((await oneTrade(sql, bo, stale.id, later))!.trade.status).toBe("expired");
    expect((await myTrades(sql, bo, ctx(later))).trades).toEqual([]);
  });

  it("the pulse: one row, the version and the last change, who's Ready and confirmed (L5)", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error(t.message);
    expect(await tradePulse(sql, bo, t.trade.id, T0)).toEqual({ version: 1, status: "open", at: T0, ready: { me: false, them: false }, confirmed: { me: false, them: false } });
    await setOffer(sql, ann, t.trade.id, { version: 1, give: [hat], get: [] }, ctx(T0 + 1));
    await setReady(sql, ann, t.trade.id, { version: 2, ready: true }, ctx(T0 + 2));
    expect(await tradePulse(sql, bo, t.trade.id, T0 + 3)).toEqual({ version: 2, status: "open", at: T0 + 2, ready: { me: false, them: true }, confirmed: { me: false, them: false } });
    expect(await tradePulse(sql, ids[2]!, t.trade.id, T0)).toBeNull();
  });

  it("a new account, by email or by Google, has no way-in time; adding the other way in later sets it (the delta review's low 1)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const byEmail = await signInWithIdentity(sql, null, "email", "fay@example.com", {}, T0);
    const byGoogle = await signInWithIdentity(sql, null, "google", "g-gus", { email: "gus@gmail.com" }, T0);
    const row = (id: string) => sql.first<{ email: string | null; way_in_at: number | null }>("SELECT email, way_in_at FROM users WHERE id = ?", id);
    expect(await row(byEmail.id)).toEqual({ email: "fay@example.com", way_in_at: null });
    expect(await row(byGoogle.id)).toEqual({ email: "gus@gmail.com", way_in_at: null });
    await signInWithIdentity(sql, byEmail, "google", "g-fay", { email: "fay@example.com" }, T0 + DAY);
    expect((await row(byEmail.id))!.way_in_at).toBe(T0 + DAY);
  });

  it("a Google account's email adopted by an account sets the way-in time too (N2)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const g = await createGuest(sql, T0, "Player");
    await sql.run("UPDATE users SET google_sub = 'g-eve' WHERE id = ?", g.user.id);
    const u = (await getUser(sql, g.user.id))!;
    await signInWithIdentity(sql, u, "google", "g-eve", { email: "eve@gmail.com" }, T0 + DAY);
    expect(await sql.first("SELECT email, way_in_at FROM users WHERE id = ?", u.id)).toEqual({ email: "eve@gmail.com", way_in_at: T0 + DAY });
  });
});

/**
 * Reversing a trade (Dec 17; trade-reversal.ts; docs/decisions/2026-12-17-trade-reversal.md): an admin puts a trade's copies back. A copy goes
 * back to its giver when the account that got it still holds it; the rest stay, each with why. One ledger op per press, keyed by the form's
 * request id; every move guarded on the copy's holder, so the ledger stays balanced and a copy never moves twice.
 */
describe("reversing a trade (Dec 17)", () => {
  const ERIC = "admin:eric@example.com";
  const why = { reason: "Ann's account was stolen; she emailed support" };
  const logOf = (sql: Sql, user: string) =>
    sql.all<{ at: number; by: string; action: string; detail: string; reason: string | null }>("SELECT at, by, action, detail, reason FROM payments_log WHERE user_id = ? ORDER BY id", user);
  /** What "Download my data" gives `user` of the admins' actions. */
  const downloaded = async (sql: Sql, user: string, now: number) => {
    const d = (await accountDownload(sql, (await getUser(sql, user))!, now)) as { purchases: { adminActions: { at: string; action: string; detail: string }[] } };
    return { all: JSON.stringify(d), actions: d.purchases.adminActions };
  };
  const fates = async (sql: Sql, id: string) => Object.fromEntries((await reversalPlan(sql, id))!.copies.map((c) => [c.item, c.fate]));

  it("both ways: every copy goes back to its giver in one op (worn ones taken off), the ledger agrees, and both accounts' logs say who and why", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann, "santa-hat");
    const cane = await copy(sql, ann, "candy-cane");
    const tube = await copy(sql, bo, "gift-tube");
    const t = await doneTrade(sql, ann, bo, [hat, cane], [tube]);
    await sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, 'head', ?)", bo, hat);
    // The preview: each copy, who has it, and that it goes back.
    const plan = (await reversalPlan(sql, t.id))!;
    expect(plan.refusal).toBeNull();
    expect(plan.copies.map((c) => [c.item, c.from, c.to, c.holder, c.fate])).toEqual([
      [hat, ann, bo, bo, "back"],
      [cane, ann, bo, bo, "back"],
      [tube, bo, ann, ann, "back"],
    ]);
    expect(plan.copies[0]).toMatchObject({ name: "Santa Hat", colorName: "Red" });
    const at = T0 + DAY;
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-one-0001", ...why }, at)).toBe(REVERSAL_LINES.done(3, 0));
    expect([await owner(sql, hat), await owner(sql, cane), await owner(sql, tube)]).toEqual([ann, ann, bo]);
    expect(await sql.first("SELECT 1 FROM equipped_items WHERE item_id = ?", hat)).toBeNull();
    // One op: a leg out and a leg in for each copy, reason trade-reversal, from the trade. The returned copies wait as traded ones do.
    const legs = await sql.all<{ reason: string; source_id: string; delta: number }>("SELECT reason, source_id, delta FROM ledger WHERE op_id = ?", reversalOpId(t.id, "req-one-0001"));
    expect(legs).toHaveLength(6);
    expect(legs.every((l) => l.reason === "trade-reversal" && l.source_id === t.id)).toBe(true);
    expect((await sql.first<{ got_at: number }>("SELECT got_at FROM items WHERE id = ?", hat))!.got_at).toBe(at);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
    expect(await ledgerMismatches(sql, bo)).toEqual([]);
    expect(await ledgerCheck(sql, 10)).toEqual([]);
    // Logged on both accounts: who, what moved (the day of a kept row only: no time of day in the detail), and why, apart from it.
    const detail = `trade ${t.id}: 3 back (Santa Hat (Red), Candy Cane (Red), Gift-Wrap Tube (Red))`;
    expect(await logOf(sql, ann)).toEqual([{ at, by: ERIC, action: REVERSE_ACTION, detail, reason: why.reason }]);
    expect(await logOf(sql, bo)).toEqual([{ at, by: ERIC, action: REVERSE_ACTION, detail, reason: why.reason }]);
    expect((await reversalPlan(sql, t.id))!.past).toEqual([{ at, by: ERIC, detail, reason: why.reason }]);
    // Why is the admins' alone (the outside review, Dec 17): each account's "Download my data" says what moved and when, and nothing in
    // the file carries the admin's words (here, that Ann emailed support) or who the admin was.
    for (const u of [ann, bo]) {
      const d = await downloaded(sql, u, at + 1);
      expect(d.actions).toEqual([{ at: new Date(at).toISOString(), action: REVERSE_ACTION, detail }]);
      expect(d.all).not.toContain("stolen");
      expect(d.all).not.toContain("emailed support");
      expect(d.all).not.toContain("eric@example.com");
    }
  });

  it("a side deletes its account afterwards: the reversal is still listed once, with the other side's time and reason; the kept row has its day and no reason", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const t = await doneTrade(sql, ann, bo, [hat], []);
    const at = T0 + DAY + 5 * HOUR;
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-kept-001", ...why }, at)).toBe(REVERSAL_LINES.done(1, 0));
    const detail = `trade ${t.id}: 1 back (Santa Hat (Red))`;
    expect((await reversalPlan(sql, t.id))!.past).toEqual([{ at, by: ERIC, detail, reason: why.reason }]);
    // Bo (the taker) deletes his account: his row is the shared deleted account's, with only its day and without the admin's words.
    await deleteAccount(sql, (await getUser(sql, bo))!, at + DAY);
    expect(await logOf(sql, "deleted")).toEqual([{ at: at - (at % DAY), by: ERIC, action: REVERSE_ACTION, detail, reason: null }]);
    expect(await logOf(sql, ann)).toEqual([{ at, by: ERIC, action: REVERSE_ACTION, detail, reason: why.reason }]);
    // The trade's page still lists one reversal (the two rows differ in their time now), at Ann's row's time and with its reason.
    const plan = (await reversalPlan(sql, t.id))!;
    expect(plan.b).toMatchObject({ gone: true });
    expect(plan.past).toEqual([{ at, by: ERIC, detail, reason: why.reason }]);
    // Ann deletes hers too: one reversal still, with the day, and the admin's words kept nowhere.
    await deleteAccount(sql, (await getUser(sql, ann))!, at + 2 * DAY);
    expect((await reversalPlan(sql, t.id))!.past).toEqual([{ at: at - (at % DAY), by: ERIC, detail, reason: null }]);
    expect(await sql.all("SELECT 1 FROM payments_log WHERE reason IS NOT NULL")).toEqual([]);
  });

  it("the log's `reason` column on a database from before it (a deployed one today): added by the schema run, the rows there kept, with none", async () => {
    const { sql } = await world();
    // As deployed before this change: no `reason`, an older schema version recorded, an admin's row already there.
    await sql.run("ALTER TABLE payments_log DROP COLUMN reason");
    await sql.run("UPDATE meta SET value = 'older' WHERE key = 'schema'");
    await sql.run("INSERT INTO payments_log (at, by, user_id, action, detail) VALUES (1, ?, 'u1', 'lift hold', 'd')", ERIC);
    const columns = async () => (await sql.all<{ name: string }>("PRAGMA table_info(payments_log)")).map((c) => c.name);
    expect(await columns()).toEqual(["id", "at", "by", "user_id", "action", "detail", "op_id"]);
    // (A new Worker instance: the schema run is once per instance.)
    await ensureSchema(sql, {});
    expect(await columns()).toEqual(["id", "at", "by", "user_id", "action", "detail", "op_id", "reason"]);
    expect(await sql.all("SELECT at, by, user_id, action, detail, op_id, reason FROM payments_log")).toEqual([{ at: 1, by: ERIC, user_id: "u1", action: "lift hold", detail: "d", op_id: null, reason: null }]);
  });

  it("a one-sided reversal is counted and warned of first: the owner's copy can't come back (deleted, or moved on) while the taker's still would", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, bo, cy);
    // Ann's account was used to trade her hat to Bo for his tube. Bo deletes the hat.
    const hat = await copy(sql, ann, "santa-hat");
    const tube = await copy(sql, bo, "gift-tube");
    const t = await doneTrade(sql, ann, bo, [hat], [tube]);
    const even = (await reversalPlan(sql, t.id))!;
    expect(sideTallies(even).map(({ gave, back, home, short }) => ({ gave, back, home, short }))).toEqual([
      { gave: 1, back: 1, home: 0, short: 0 },
      { gave: 1, back: 1, home: 0, short: 0 },
    ]);
    expect(sideTallies(even).map(REVERSAL_LINES.tally)).toEqual(["Ann gets back 1 of 1.", "Bo gets back 1 of 1."]);
    expect(oneSided(even)).toEqual([]);
    await deleteItems(sql, (await ledgerAccount(sql, bo))!, [hat], T0 + DAY);
    const plan = (await reversalPlan(sql, t.id))!;
    expect(Object.fromEntries(plan.copies.map((c) => [c.item, c.fate]))).toEqual({ [hat]: "gone", [tube]: "back" });
    expect(sideTallies(plan).map(REVERSAL_LINES.tally)).toEqual(["Ann gets back 0 of 1; 1 can't come back now.", "Bo gets back 1 of 1."]);
    expect(oneSided(plan)).toEqual([REVERSAL_LINES.oneSided("Ann", 1, "Bo", 1)]);
    expect(oneSided(plan)[0]).toBe("Check before you reverse: Ann can't get back 1 copy Ann gave (deleted, or with someone else now), but Bo still gets 1 copy back from Ann.");

    // Moved on instead of deleted, with more on each side: the same warning until the later trade is reversed, then none.
    const cane = await copy(sql, ann, "candy-cane");
    const star = await copy(sql, ann, "santa-hat");
    const gift = await copy(sql, bo, "gift-tube");
    const u = await doneTrade(sql, ann, bo, [cane, star], [gift], T0 + 2 * DAY);
    const later = T0 + (TRADES.receivedDays + 3) * DAY;
    const on = await doneTrade(sql, bo, cy, [cane], [], later);
    const lop = (await reversalPlan(sql, u.id))!;
    expect(sideTallies(lop).map(REVERSAL_LINES.tally)).toEqual(["Ann gets back 1 of 2; 1 can't come back now.", "Bo gets back 1 of 1."]);
    expect(oneSided(lop)).toEqual([REVERSAL_LINES.oneSided("Ann", 1, "Bo", 1)]);
    expect(await reverseTrade(sql, ERIC, on.id, { request: "req-side-001", ...why }, later + DAY)).toBe(REVERSAL_LINES.done(1, 0));
    expect(oneSided((await reversalPlan(sql, u.id))!)).toEqual([]);
    // A gift has one side: nothing to warn of. After it's reversed its count says the copy is home.
    const g = await doneTrade(sql, ann, bo, [await copy(sql, ann, "candy-cane")], [], later + 2 * DAY);
    expect(sideTallies((await reversalPlan(sql, g.id))!).map(REVERSAL_LINES.tally)).toEqual(["Ann gets back 1 of 1.", "Bo gave nothing."]);
    expect(await reverseTrade(sql, ERIC, g.id, { request: "req-side-002", ...why }, later + 3 * DAY)).toBe(REVERSAL_LINES.done(1, 0));
    expect(sideTallies((await reversalPlan(sql, g.id))!).map(REVERSAL_LINES.tally)).toEqual(["Ann gets back 0 of 1; 1 is home already.", "Bo gave nothing."]);
  });

  it("a copy moved on more than once (Ann to Bo to Cy to Dee): its later trades are named newest first, and reversing them in that order brings it home", async () => {
    const { sql, ids } = await world(["Ann", "Bo", "Cy", "Dee"]);
    const [ann, bo, cy, dee] = ids as [string, string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, bo, cy);
    await befriend(sql, cy, dee);
    const hat = await copy(sql, ann);
    const wait = (TRADES.receivedDays + 1) * DAY;
    const t1 = await doneTrade(sql, ann, bo, [hat], []);
    const t2 = await doneTrade(sql, bo, cy, [hat], [], T0 + wait);
    const t3 = await doneTrade(sql, cy, dee, [hat], [], T0 + 2 * wait);
    const first = (await reversalPlan(sql, t1.id))!.copies[0]!;
    expect(first).toMatchObject({ fate: "moved", holder: dee, holderName: "Dee", later: [t3.id, t2.id] });
    // The middle trade can't bring it back yet either (Cy doesn't hold it): it names the newest one too.
    expect((await reversalPlan(sql, t2.id))!.copies[0]).toMatchObject({ fate: "moved", later: [t3.id] });
    expect(await reverseTrade(sql, ERIC, t2.id, { request: "req-chain-00", ...why }, T0 + 3 * wait)).toBe(REVERSAL_LINES.nothing);
    // Newest first, each then the next: Dee to Cy, Cy to Bo, Bo to Ann.
    let at = T0 + 3 * wait;
    for (const [t, to] of [[t3, cy], [t2, bo], [t1, ann]] as const) {
      expect((await reversalPlan(sql, t.id))!.copies[0]).toMatchObject({ fate: "back" });
      expect(await reverseTrade(sql, ERIC, t.id, { request: `req-chain-${t.id.slice(0, 6)}`, ...why }, (at += DAY))).toBe(REVERSAL_LINES.done(1, 0));
      expect(await owner(sql, hat)).toBe(to);
    }
    for (const u of ids) expect(await ledgerMismatches(sql, u)).toEqual([]);
    expect(await ledgerCheck(sql, 10)).toEqual([]);
  });

  it("a copy that moves between the preview and the move stops the whole reversal: no copy goes back alone, and none is taken from the account it went to", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, bo, cy);
    const hat = await copy(sql, ann, "santa-hat");
    const cane = await copy(sql, ann, "candy-cane");
    const t = await doneTrade(sql, ann, bo, [hat, cane], []);
    // Bo's trade of the cane (the second copy) to Cy waits for Cy's confirm.
    const later = T0 + (TRADES.receivedDays + 1) * DAY;
    const on = await readyTrade(sql, bo, cy, [cane], [], later);
    expect(await confirmTrade(sql, bo, on.id, { version: on.version }, ctx(later))).toMatchObject({ ok: true });
    // The reversal reads both copies with Bo; Cy's confirm lands just before its batch.
    const racing: Sql = {
      run: (q, ...p) => sql.run(q, ...p),
      first: (q, ...p) => sql.first(q, ...p),
      all: (q, ...p) => sql.all(q, ...p),
      batch: async (statements) => {
        expect(await confirmTrade(sql, cy, on.id, { version: on.version }, ctx(later))).toMatchObject({ ok: true, done: true });
        await sql.batch(statements);
      },
    };
    expect(await reverseTrade(racing, ERIC, t.id, { request: "req-moved-01", ...why }, later + 1)).toBe(REVERSAL_LINES.changed);
    // Nothing moved: the hat is still Bo's (it didn't go back alone), the cane is Cy's, no leg and no log row were written.
    expect([await owner(sql, hat), await owner(sql, cane)]).toEqual([bo, cy]);
    expect(await legsOf(sql, reversalOpId(t.id, "req-moved-01"))).toBe(0);
    expect(await sql.first("SELECT 1 FROM ledger WHERE reason = 'trade-reversal'")).toBeNull();
    expect(await logOf(sql, ann)).toEqual([]);
    expect(await logOf(sql, bo)).toEqual([]);
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u)).toEqual([]);
    expect(await ledgerCheck(sql, 10)).toEqual([]);
    // Looked at again: the hat goes back, the cane is with Cy (reverse that trade first).
    expect(await fates(sql, t.id)).toEqual({ [hat]: "back", [cane]: "moved" });
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-moved-02", ...why }, later + 2)).toBe(REVERSAL_LINES.done(1, 1));
    expect([await owner(sql, hat), await owner(sql, cane)]).toEqual([ann, cy]);
  });

  it("a taker who deleted their account leaves nothing to bring back (deleted, never 'with someone else'); a giver whose account is closed still gets theirs back", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    // Ann gave Bo a hat for his tube; Bo deleted his account, and his locker went with it.
    const hat = await copy(sql, ann, "santa-hat");
    const tube = await copy(sql, bo, "gift-tube");
    const t = await doneTrade(sql, ann, bo, [hat], [tube]);
    await deleteAccount(sql, (await getUser(sql, bo))!, T0 + DAY);
    const plan = (await reversalPlan(sql, t.id))!;
    expect(plan.b).toMatchObject({ gone: true });
    expect(Object.fromEntries(plan.copies.map((c) => [c.item, [c.fate, c.holder]]))).toEqual({ [hat]: ["gone", null], [tube]: ["noGiver", ann] });
    expect(plan.refusal).toBe(REVERSAL_LINES.nothing);
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-taker-01", ...why }, T0 + 2 * DAY)).toBe(REVERSAL_LINES.nothing);
    expect(await owner(sql, tube)).toBe(ann);

    // Ann's account is closed (her 2nd chargeback) but not erased: the cane she gave Cy still goes back to it, and the ledger agrees.
    const cane = await copy(sql, ann, "candy-cane");
    const u = await doneTrade(sql, ann, cy, [cane], [], T0 + 2 * DAY);
    await sql.run("UPDATE users SET closed_at = ?, closed_reason = 'chargebacks' WHERE id = ?", T0 + 3 * DAY, ann);
    const closed = (await reversalPlan(sql, u.id))!;
    expect(closed.a).toMatchObject({ id: ann, gone: false, closed: true });
    expect(closed.copies[0]).toMatchObject({ fate: "back" });
    expect(await reverseTrade(sql, ERIC, u.id, { request: "req-closed-1", ...why }, T0 + 4 * DAY)).toBe(REVERSAL_LINES.done(1, 0));
    expect(await owner(sql, cane)).toBe(ann);
    for (const x of [ann, cy]) expect(await ledgerMismatches(sql, x)).toEqual([]);
    expect(await ledgerCheck(sql, 10)).toEqual([]);
  });

  it("twice is once: the same form again moves nothing; a new press finds every copy home; two presses at once move each copy once", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const t = await doneTrade(sql, ann, bo, [hat], []);
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-twice-01", ...why }, T0 + DAY)).toBe(REVERSAL_LINES.done(1, 0));
    // The same form sent again (a retry, a double press): its op is there, nothing more.
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-twice-01", ...why }, T0 + DAY + 1)).toBe(REVERSAL_LINES.already);
    // A new press: the hat is home, so Reverse is greyed and refuses.
    expect(await fates(sql, t.id)).toEqual({ [hat]: "home" });
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-twice-02", ...why }, T0 + DAY + 2)).toBe(REVERSAL_LINES.nothing);
    expect(await legsOf(sql, reversalOpId(t.id, "req-twice-02"))).toBe(0);
    expect((await logOf(sql, ann)).length).toBe(1);

    // Two presses at once on another trade (two tabs): one moves the copy, the other moves nothing.
    const cane = await copy(sql, ann, "candy-cane");
    const u = await doneTrade(sql, ann, bo, [cane], [], T0 + 2 * DAY);
    const [x, y] = await Promise.all([
      reverseTrade(sql, ERIC, u.id, { request: "req-race-001", ...why }, T0 + 3 * DAY),
      reverseTrade(sql, ERIC, u.id, { request: "req-race-002", ...why }, T0 + 3 * DAY),
    ]);
    expect([x, y].filter((m) => m === REVERSAL_LINES.done(1, 0))).toHaveLength(1);
    expect([REVERSAL_LINES.changed, REVERSAL_LINES.nothing]).toContain([x, y].find((m) => m !== REVERSAL_LINES.done(1, 0)));
    expect((await legsOf(sql, reversalOpId(u.id, "req-race-001"))) + (await legsOf(sql, reversalOpId(u.id, "req-race-002")))).toBe(2);
    expect(await owner(sql, cane)).toBe(ann);
    expect(await ledgerCheck(sql, 10)).toEqual([]);
  });

  it("partial: a copy deleted since stays, one moved on stays (reverse the later trade first, then this one again), the rest go back", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, bo, cy);
    const hat = await copy(sql, ann, "santa-hat");
    const cane = await copy(sql, ann, "candy-cane");
    const tube = await copy(sql, ann, "gift-tube");
    const t1 = await doneTrade(sql, ann, bo, [hat, cane, tube], []);
    // Bo deletes the cane, and once the hat may be traded again (TRADES.receivedDays) sends it on to Cy.
    await deleteItems(sql, (await ledgerAccount(sql, bo))!, [cane], T0 + DAY);
    const later = T0 + (TRADES.receivedDays + 1) * DAY;
    const t2 = await doneTrade(sql, bo, cy, [hat], [], later);
    const plan = (await reversalPlan(sql, t1.id))!;
    expect(Object.fromEntries(plan.copies.map((c) => [c.item, c.fate]))).toEqual({ [hat]: "moved", [cane]: "gone", [tube]: "back" });
    expect(plan.copies.find((c) => c.item === hat)).toMatchObject({ holder: cy, holderName: "Cy", later: [t2.id] });
    // Reverse: only the tube goes back; the log says what stayed and why.
    expect(await reverseTrade(sql, ERIC, t1.id, { request: "req-part-001", ...why }, later + DAY)).toBe(REVERSAL_LINES.done(1, 2));
    expect([await owner(sql, hat), await owner(sql, cane), await owner(sql, tube)]).toEqual([cy, null, ann]);
    expect((await logOf(sql, ann))[0]!.detail).toBe(`trade ${t1.id}: 1 back (Gift-Wrap Tube (Red)); 2 stayed (Santa Hat (Red): with someone else now, Candy Cane (Red): deleted)`);
    // The later trade reversed: the hat back to Bo. Then this one again: the hat back to Ann; the tube is home, the cane gone.
    expect(await reverseTrade(sql, ERIC, t2.id, { request: "req-part-002", ...why }, later + 2 * DAY)).toBe(REVERSAL_LINES.done(1, 0));
    expect(await owner(sql, hat)).toBe(bo);
    expect(await fates(sql, t1.id)).toEqual({ [hat]: "back", [cane]: "gone", [tube]: "home" });
    expect(await reverseTrade(sql, ERIC, t1.id, { request: "req-part-003", ...why }, later + 3 * DAY)).toBe(REVERSAL_LINES.done(1, 2));
    expect(await owner(sql, hat)).toBe(ann);
    expect((await reversalPlan(sql, t1.id))!.past).toHaveLength(2);
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u)).toEqual([]);
    expect(await ledgerCheck(sql, 10)).toEqual([]);
  });

  it("a forged copy goes back with its etchings, and leaves the taker's open trade with someone else (a new version, Ready cleared); a banned taker's copies come back too", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, bo, cy);
    const hat = await copy(sql, ann);
    const t = await doneTrade(sql, ann, bo, [hat], []);
    const later = T0 + (TRADES.receivedDays + 1) * DAY;
    // Bo puts the hat in a trade with Cy, both Ready; then forges it (an etching of his own on it).
    const open = await readyTrade(sql, bo, cy, [hat], [], later);
    await sql.run("UPDATE items SET forged_at = ? WHERE id = ?", later + 1, hat);
    await sql.run("INSERT INTO etchings (id, item_id, etching, slot, tier, count, made_at) VALUES ('etch-1', ?, 'pawns', 1, 'gold', 4, ?)", hat, later + 1);
    // Banned since (fair play's Ban): the reversal doesn't care.
    await sql.run(`INSERT INTO fairplay_cases (${CASE_COLS}) VALUES (${CASE_VALS})`, bo, "banned");
    const plan = (await reversalPlan(sql, t.id))!;
    expect(plan.b).toMatchObject({ id: bo, banned: true });
    expect(plan.copies[0]).toMatchObject({ fate: "back", etchings: [{ id: "etch-1", etching: "pawns", tier: "gold", count: 4 }] });
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-forge-01", ...why }, later + 2)).toBe(REVERSAL_LINES.done(1, 0));
    expect(await owner(sql, hat)).toBe(ann);
    expect(await sql.first("SELECT item_id FROM etchings WHERE id = 'etch-1'")).toEqual({ item_id: hat });
    // Bo's open trade with Cy lost the hat: a new version, nobody Ready.
    const seen = (await oneTrade(sql, cy, open.id, later + 3))!.trade;
    expect(seen).toMatchObject({ version: open.version + 1, get: [], ready: { me: false, them: false } });
    expect(await ledgerCheck(sql, 10)).toEqual([]);
  });

  it("refused before anything moves: a trade that didn't go through, no reason, a form with no request id, no such trade; a deleted giver's copies stay", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    // Open (both Ready, not confirmed), then canceled.
    const open = await readyTrade(sql, ann, bo, [hat], []);
    expect((await reversalPlan(sql, open.id))!.refusal).toBe(REVERSAL_LINES.notDone("open"));
    expect(await reverseTrade(sql, ERIC, open.id, { request: "req-open-001", ...why }, T0)).toBe(REVERSAL_LINES.notDone("open"));
    await cancelTrade(sql, ann, open.id, T0);
    expect(await reverseTrade(sql, ERIC, open.id, { request: "req-open-002", ...why }, T0)).toBe(REVERSAL_LINES.notDone("canceled"));
    const t = await doneTrade(sql, ann, bo, [hat], [], T0 + 1);
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-why-0001", reason: "  bad " }, T0 + 2)).toBe(REVERSAL_LINES.why);
    expect(await reverseTrade(sql, ERIC, t.id, { request: "short", ...why }, T0 + 2)).toBe(REVERSAL_LINES.stale);
    expect(await reverseTrade(sql, ERIC, t.id, { request: null, ...why }, T0 + 2)).toBe(REVERSAL_LINES.stale);
    expect(await reverseTrade(sql, ERIC, "no-such-trade", { request: "req-none-001", ...why }, T0 + 2)).toBe(REVERSAL_LINES.notFound);
    expect(await owner(sql, hat)).toBe(bo);
    expect(await sql.first("SELECT 1 FROM ledger WHERE reason = 'trade-reversal'")).toBeNull();
    expect(await logOf(sql, ann)).toEqual([]);
    // Ann deletes her account: the hat has no giver to go back to, so it stays with Bo and Reverse refuses.
    await deleteAccount(sql, (await getUser(sql, ann))!, T0 + 3);
    const plan = (await reversalPlan(sql, t.id))!;
    expect(plan.a).toMatchObject({ gone: true });
    expect(plan.copies.map((c) => c.fate)).toEqual(["noGiver"]);
    expect(await reverseTrade(sql, ERIC, t.id, { request: "req-gone-001", ...why }, T0 + 4)).toBe(REVERSAL_LINES.nothing);
    expect(await owner(sql, hat)).toBe(bo);
  });
});

describe("a crate board on your boards (Dec 21)", () => {
  /** The board row on `user`'s boards (the shop's `equipped`, slot "board"), or null. */
  const boardRow = async (sql: Sql, user: string) => (await sql.first<{ item_id: string }>("SELECT item_id FROM equipped WHERE user_id = ? AND slot = 'board'", user))?.item_id ?? null;
  /** What "Download my data" lists as on `user`'s shop slots. */
  const downloadedEquipped = async (sql: Sql, user: string, now: number) =>
    ((await accountDownload(sql, (await getUser(sql, user))!, now)) as { shop: { equipped: { slot: string; item_id: string }[] } }).shop.equipped;

  it("traded away, it goes off its giver's boards and out of their download; traded back, it stays off; reversed or deleted, off too", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const board = await copy(sql, ann, "christmas-board", T0 - 20 * DAY, "claus-1");
    const wait = (TRADES.receivedDays + 1) * DAY;
    expect((await equipItem(sql, ann, board)).ok).toBe(true);
    expect(await downloadedEquipped(sql, ann, T0)).toEqual([{ slot: "board", item_id: board }]);
    // Ann gives it to Bo: her row goes in the trade's own batch.
    await doneTrade(sql, ann, bo, [board], [], T0);
    expect([await owner(sql, board), await boardRow(sql, ann)]).toEqual([bo, null]);
    expect((await shopState(sql, ann)).board).toBeNull();
    expect(await downloadedEquipped(sql, ann, T0 + 1)).toEqual([]);
    // Bo wears it, then gives it back: off Bo's boards, and not on Ann's until she puts it on.
    expect((await equipItem(sql, bo, board)).ok).toBe(true);
    const back = await doneTrade(sql, bo, ann, [board], [], T0 + wait);
    expect([await owner(sql, board), await boardRow(sql, bo), await boardRow(sql, ann)]).toEqual([ann, null, null]);
    expect((await shopState(sql, ann)).board).toBeNull();
    // Ann wears it; the trade back is reversed: it goes to Bo, off Ann's boards.
    expect((await equipItem(sql, ann, board)).ok).toBe(true);
    expect(await reverseTrade(sql, "admin:eric@example.com", back.id, { request: "req-board-001", reason: "a test of the board row" }, T0 + wait + DAY)).toBe(REVERSAL_LINES.done(1, 0));
    expect([await owner(sql, board), await boardRow(sql, ann), await boardRow(sql, bo)]).toEqual([bo, null, null]);
    // Bo wears it and deletes it from his locker: off his boards in the delete's batch.
    expect((await equipItem(sql, bo, board)).ok).toBe(true);
    await deleteItems(sql, (await ledgerAccount(sql, bo))!, [board], T0 + wait + 2 * DAY);
    expect([await owner(sql, board), await boardRow(sql, bo)]).toEqual([null, null]);
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u)).toEqual([]);
  });

  it("on for Black alone (Dec 30): traded away, Black's place is the free colors, never White's board; White's stays, and traded back it stays off", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const board = await copy(sql, ann, "christmas-board", T0 - 20 * DAY, "claus-1");
    const boards = async () => (await shopState(sql, ann)).boards;
    expect((await setBoard(sql, ann, "w", "random")).ok).toBe(true);
    expect((await setBoard(sql, ann, "b", board)).ok).toBe(true);
    expect(await downloadedEquipped(sql, ann, T0)).toEqual([{ slot: "board", item_id: "random" }, { slot: "board_b", item_id: board }]);
    await doneTrade(sql, ann, bo, [board], [], T0);
    expect(await boards()).toEqual({ w: "random", b: null });
    await doneTrade(sql, bo, ann, [board], [], T0 + (TRADES.receivedDays + 1) * DAY);
    expect(await boards()).toEqual({ w: "random", b: null });
    // On both, then deleted from her locker: both free.
    expect((await setBoard(sql, ann, "both", board)).ok).toBe(true);
    await setBoard(sql, ann, "b", board);
    await deleteItems(sql, (await ledgerAccount(sql, ann))!, [board], T0 + (TRADES.receivedDays + 2) * DAY);
    expect(await boards()).toEqual({ w: null, b: null });
  });

  it("a swap with both boards worn: both rows go in the one batch; swapped back, neither comes on", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const x = await copy(sql, ann, "christmas-board", T0 - 20 * DAY, "claus-1");
    const y = await copy(sql, bo, "christmas-board", T0 - 20 * DAY, "claus-1");
    expect((await equipItem(sql, ann, x)).ok).toBe(true);
    expect((await equipItem(sql, bo, y)).ok).toBe(true);
    await doneTrade(sql, ann, bo, [x], [y], T0);
    expect([await owner(sql, x), await owner(sql, y), await boardRow(sql, ann), await boardRow(sql, bo)]).toEqual([bo, ann, null, null]);
    await doneTrade(sql, bo, ann, [x], [y], T0 + (TRADES.receivedDays + 1) * DAY);
    expect([await owner(sql, x), await owner(sql, y), await boardRow(sql, ann), await boardRow(sql, bo)]).toEqual([ann, bo, null, null]);
    expect([(await shopState(sql, ann)).board, (await shopState(sql, bo)).board]).toEqual([null, null]);
  });

  it("put on as it's traded away (the review of #1597, S1): the trade lands between the equip's read and its write, so no row names Bo's copy", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const board = await copy(sql, ann, "christmas-board", T0 - 20 * DAY, "claus-1");
    const t = await readyTrade(sql, ann, bo, [board], [], T0);
    await confirmTrade(sql, ann, t.id, { version: t.version }, ctx(T0));
    // Ann's tap reads her copy; Bo's confirm lands before her write: refused as a copy that isn't hers.
    const racing = landingAfter(sql, OWNS_READ, async () => expect(await confirmTrade(sql, bo, t.id, { version: t.version }, ctx(T0))).toMatchObject({ ok: true, done: true }));
    expect(await equipItem(racing, ann, board)).toEqual({ ok: false, message: "That item isn't in the shop." });
    expect([await owner(sql, board), await boardRow(sql, ann)]).toEqual([bo, null]);
    expect(await downloadedEquipped(sql, ann, T0 + 1)).toEqual([]);
    // Traded back, it stays off.
    await doneTrade(sql, bo, ann, [board], [], T0 + (TRADES.receivedDays + 1) * DAY);
    expect([await boardRow(sql, ann), (await shopState(sql, ann)).board]).toEqual([null, null]);
  });

  it("a trade takes only the moved copy's row: the receiver's own board and an untouched giver's stay on", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const mine = await copy(sql, ann, "christmas-board", T0 - 20 * DAY, "claus-1");
    const given = await copy(sql, ann, "christmas-board", T0 - 20 * DAY, "claus-1");
    const bos = await copy(sql, bo, "christmas-board", T0 - 20 * DAY, "claus-1");
    expect((await equipItem(sql, ann, mine)).ok).toBe(true);
    expect((await equipItem(sql, bo, bos)).ok).toBe(true);
    await doneTrade(sql, ann, bo, [given], [], T0);
    expect([await boardRow(sql, ann), await boardRow(sql, bo)]).toEqual([mine, bos]);
    // (By the givers' keys: a search of the table, never a scan of every account's rows.)
    const m = memoryDb();
    await ensureSchema(m.sql);
    const accounts = [{ user: ann, account: "a" }, { user: bo, account: "b" }];
    const off = moveCopiesStatements({ id: "t", reason: "trade", source: "t", now: T0, when: cond("1") }, accounts, [{ item: given, from: ann, to: bo }], "n").find((x) =>
      x.sql.startsWith("DELETE FROM equipped WHERE"),
    )!;
    const plan = (m.db.prepare(`EXPLAIN QUERY PLAN ${off.sql}`).all(...(off.params as never[])) as { detail: string }[]).map((r) => r.detail).join(" | ");
    expect(plan).toMatch(/SEARCH equipped USING INDEX sqlite_autoindex_equipped_1 \(user_id=\? AND slot=\?\)/);
    expect(plan).not.toMatch(/SCAN equipped/);
  });

  it("rows left before the fix go at the deploy's schema run: one naming a copy traded away or deleted; a keeper's board, an admin copy's and a copy you hold stay; a rerun changes nothing", async () => {
    const { sql, ids } = await world(["Ann", "Bo", "Cy", "Dee", "Eve"]);
    const [ann, bo, cy, dee, eve] = ids as [string, string, string, string, string];
    const traded = await copy(sql, bo, "christmas-board", T0 - 20 * DAY, "claus-1");
    const held = await copy(sql, dee, "christmas-board", T0 - 20 * DAY, "claus-1");
    const put = (user: string, item: string) => sql.run("INSERT INTO equipped (user_id, slot, item_id) VALUES (?, 'board', ?)", user, item);
    // (As main's data can hold them: Ann's names a copy Bo has now; Bo's a copy deleted since.)
    await put(ann, traded);
    await put(bo, "c0ffee0c0ffee0c0ffee");
    await put(cy, "board-walnut");
    await put(dee, held);
    await put(eve, "admin:christmas-board");
    await sql.run("UPDATE meta SET value = 'older' WHERE key = 'schema'");
    await ensureSchema(sql, {});
    const rows = async () => (await sql.all<{ item_id: string }>("SELECT item_id FROM equipped WHERE slot = 'board' ORDER BY item_id")).map((r) => r.item_id);
    expect(await rows()).toEqual(["admin:christmas-board", "board-walnut", held].sort());
    await sql.run("UPDATE meta SET value = 'older' WHERE key = 'schema'");
    await ensureSchema(sql, {});
    expect(await rows()).toEqual(["admin:christmas-board", "board-walnut", held].sort());
  });
});

describe("a copy put on as it's traded away (Dec 21)", () => {
  it("a worn slot: the trade lands between the equip's read and its write, so no row names Bo's copy; traded back, it isn't worn", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann, "santa-hat");
    const t = await readyTrade(sql, ann, bo, [hat], [], T0);
    await confirmTrade(sql, ann, t.id, { version: t.version }, ctx(T0));
    const racing = landingAfter(sql, OWNS_READ, async () => expect(await confirmTrade(sql, bo, t.id, { version: t.version }, ctx(T0))).toMatchObject({ ok: true, done: true }));
    expect(await equipLocker(racing, ann, "head", hat)).toEqual({ ok: false, message: "That isn't yours." });
    expect([await owner(sql, hat), await sql.first("SELECT 1 FROM equipped_items WHERE item_id = ?", hat)]).toEqual([bo, null]);
    await doneTrade(sql, bo, ann, [hat], [], T0 + (TRADES.receivedDays + 1) * DAY);
    expect((await lockerState(sql, ann)).equipped).toEqual({});
    // (Not racing, it goes on as before.)
    expect(await equipLocker(sql, ann, "head", hat)).toMatchObject({ ok: true, locker: { equipped: { head: hat } } });
  });
});

describe("the hold covers trades (Eric, Nov 18: \"a 90-day hold on trading and purchasing\"; Dec 23)", () => {
  const PACK = PAYMENTS.packs[0]!;
  /** A pack bought and paid at `at`, then refunded a minute later: one more toward the hold. Answers the refund's answer. */
  async function refunded(sql: Sql, id: string, n: number, at: number) {
    const user = (await getUser(sql, id))!;
    await answerBand(sql, id, "18+", "US", at, false, true);
    const session = `cs_test_hold_${n}`;
    expect(await recordCheckout(sql, user, PACK.id, session, at - 60_000, "US", false, true)).toMatchObject({ ok: true });
    const paid = { id: session, paid: true, subtotalCents: PACK.cents, taxCents: 0, currency: "usd", paymentIntent: `pi_${session}`, cardCountry: "US" };
    expect(await creditPurchase(sql, paid, at)).toMatchObject({ ok: true });
    return refundCoins(sql, id, await orderNumber(session), at + 60_000, async () => ({ ok: true, ref: `re_${session}` }));
  }
  const held = async (sql: Sql, id: string, until: number | null) => sql.run("UPDATE users SET hold_until = ? WHERE id = ?", until, id);
  const statusOf = async (sql: Sql, id: string) => sql.first<{ status: string; ended_by: string | null }>("SELECT status, ended_by FROM trades WHERE id = ?", id);

  it("while it lasts neither of the two can open, change, ready or confirm a trade: your own line names no reason or date, theirs only that they can't", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    await befriend(sql, ann, bo);
    await befriend(sql, ann, cy);
    const hat = await copy(sql, ann);
    const t = await readyTrade(sql, ann, bo, [hat], []);
    await held(sql, ann, T0 + DAY);
    // (Its open trade as it stands, had the hold not ended it: every step is refused all the same.)
    const mine = { ok: false, status: 403, message: TRADE_LINES.accountHeld };
    const theirs = { ok: false, status: 403, message: TRADE_LINES.cantTrade("Ann") };
    expect(await openTrade(sql, ann, cy, ctx())).toMatchObject(mine);
    expect(await openTrade(sql, cy, ann, ctx())).toMatchObject(theirs);
    for (const [who, no] of [[ann, mine], [bo, theirs]] as const) {
      expect(await setOffer(sql, who, t.id, { version: t.version, give: [], get: [] }, ctx())).toMatchObject(no);
      expect(await setReady(sql, who, t.id, { version: t.version, ready: true }, ctx())).toMatchObject(no);
      expect(await confirmTrade(sql, who, t.id, { version: t.version }, ctx())).toMatchObject(no);
    }
    expect(await owner(sql, hat)).toBe(ann);
    // (The window's line before a try: the hold, with no date to show. An admin has it too.)
    expect(await myTrades(sql, ann, ctx())).toMatchObject({ hold: { kind: "account", until: null } });
    expect(TRADE_LINES.accountHeld).not.toMatch(/\d|refund|chargeback|purchas/i);
    // Once it's over, trading works again.
    expect(await openTrade(sql, ann, cy, ctx(T0 + DAY))).toMatchObject({ ok: true });
  });

  it("the third refund: the account's open trades end for both, with the same line and nobody named; other people's go on", async () => {
    const { sql, ids } = await world();
    const [ann, bo, cy] = ids as [string, string, string];
    for (const [a, b] of [[ann, bo], [cy, ann], [bo, cy]] as const) await befriend(sql, a, b);
    const hat = await copy(sql, ann);
    const cane = await copy(sql, bo, "candy-cane");
    const at = (n: number) => T0 - DAY + n * 600_000;
    expect(await refunded(sql, ann, 1, at(1))).toMatchObject({ ok: true });
    expect(await refunded(sql, ann, 2, at(2))).toMatchObject({ ok: true });
    const t = await readyTrade(sql, ann, bo, [hat], []);
    const asked = await openTrade(sql, cy, ann, ctx());
    const other = await readyTrade(sql, bo, cy, [cane], []);
    // (Two refunds are no hold: the trade is open still.)
    expect(await confirmTrade(sql, ann, t.id, { version: t.version }, ctx())).toMatchObject({ ok: true, trade: { status: "open" } });
    expect(await refunded(sql, ann, 3, T0 + 120_000)).toMatchObject({ ok: true });
    for (const id of [t.id, asked.ok ? asked.trade.id : ""]) expect(await statusOf(sql, id)).toEqual({ status: "canceled", ended_by: null });
    const later = ctx(T0 + 200_000);
    for (const who of [ann, bo]) expect(await confirmTrade(sql, who, t.id, { version: t.version }, later), who).toMatchObject({ ok: false, message: TRADE_LINES.gone, trade: { status: "canceled" } });
    expect(await owner(sql, hat)).toBe(ann);
    // (Bo and Cy's own trade goes on.)
    await confirmTrade(sql, bo, other.id, { version: other.version }, later);
    expect(await confirmTrade(sql, cy, other.id, { version: other.version }, later)).toMatchObject({ ok: true, done: true });
  });

  it("a chargeback's count and a hold a sign-in brings back end them too", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    await sql.run("UPDATE users SET refund_count = 2 WHERE id = ?", ann);
    const user = (await getUser(sql, ann))!;
    await answerBand(sql, ann, "18+", "US", T0 - DAY, false, true);
    expect(await recordCheckout(sql, user, PACK.id, "cs_test_hold_cb", T0 - DAY, "US", false, true)).toMatchObject({ ok: true });
    await creditPurchase(sql, { id: "cs_test_hold_cb", paid: true, subtotalCents: PACK.cents, taxCents: 0, currency: "usd", paymentIntent: null, cardCountry: "US" }, T0 - DAY);
    const t = await openTrade(sql, ann, bo, ctx());
    expect(await chargeback(sql, { session: "cs_test_hold_cb" }, T0 + 1, null, T0 + 1)).toMatchObject({ ok: true });
    expect(await statusOf(sql, t.ok ? t.trade.id : "")).toEqual({ status: "canceled", ended_by: null });
    // Deleted, then the same email added to an account with a trade open.
    await deleteAccount(sql, user, T0 + 2);
    const gus = (await createGuest(sql, T0 - 30 * DAY, "Gus")).user;
    let g = await signInWithIdentity(sql, gus, "google", "g-gus", {}, T0 - 30 * DAY);
    await sql.run("UPDATE users SET age_ok_at = 1 WHERE id = ?", g.id);
    await befriend(sql, g.id, bo);
    const u = await openTrade(sql, bo, g.id, ctx(T0 + 3));
    expect(u).toMatchObject({ ok: true });
    g = await signInWithIdentity(sql, (await getUser(sql, g.id))!, "email", "ann@example.com", {}, T0 + 4);
    expect(await statusOf(sql, u.ok ? u.trade.id : "")).toEqual({ status: "canceled", ended_by: null });
  });

  it("a hold landing as Ready is written: not Ready, and the line says the trade has ended", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const t = await openTrade(sql, ann, bo, ctx());
    if (!t.ok) throw new Error("no trade");
    const offer = await setOffer(sql, ann, t.trade.id, { version: 1, give: [await copy(sql, ann)], get: [] }, ctx());
    if (!offer.ok) throw new Error("no offer");
    const { heldTradesOff } = await import("../src/trades.ts");
    const racing: Sql = {
      ...sql,
      async run(q, ...p) {
        if (q.includes("_ready = ?")) await held(sql, bo, T0 + DAY), await sql.batch([heldTradesOff(bo, T0)]);
        return sql.run(q, ...p);
      },
    };
    expect(await setReady(racing, ann, t.trade.id, { version: offer.trade.version, ready: true }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.gone, trade: { status: "canceled" } });
  });

  it("a hold landing between the last confirmation's checks and the move: nothing moves, and the line says the trade has ended", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const t = await readyTrade(sql, ann, bo, [hat], []);
    await confirmTrade(sql, ann, t.id, { version: t.version }, ctx());
    const [la, lb] = [(await ledgerAccount(sql, ann))!, (await ledgerAccount(sql, bo))!];
    await held(sql, ann, T0 + DAY);
    // (The move's own guard, with the trade still open.)
    const row = { id: t.id, a: ann, b: bo, version: t.version };
    await sql.batch(moveStatements(row, "b", [la, lb], [{ item: hat, from: ann, to: bo }], T0 + 1, "n1"));
    expect([await owner(sql, hat), await legsOf(sql, tradeOpId(row))]).toEqual([ann, 0]);
    // (And through the confirmation, the third refund landing just before its batch.)
    await held(sql, ann, null);
    await sql.run("UPDATE users SET refund_count = 2 WHERE id = ?", ann);
    const { holdCount } = await import("../src/purchases.ts");
    const { heldTradesOff } = await import("../src/trades.ts");
    let armed = true;
    const racing: Sql = {
      ...sql,
      async batch(s) {
        if (armed) (armed = false), await sql.batch([holdCount(ann, T0 + 1), heldTradesOff(ann, T0 + 1)]);
        return sql.batch(s);
      },
    };
    expect(await confirmTrade(racing, bo, t.id, { version: t.version }, ctx(T0 + 1))).toMatchObject({ ok: false, message: TRADE_LINES.gone, trade: { status: "canceled" } });
    expect(await owner(sql, hat)).toBe(ann);
    expect(await ledgerMismatches(sql, ann)).toEqual([]);
  });
});

describe("coins below zero, and a new account", () => {
  const low = (sql: Sql, id: string, coins: number) => sql.run("INSERT INTO wallets (user_id, coins) VALUES (?1, ?2) ON CONFLICT (user_id) DO UPDATE SET coins = ?2", id, coins);

  it("below zero, an account can't offer, press Ready or confirm; its friend only sees it isn't Ready, and at zero it trades again", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    const t = await readyTrade(sql, ann, bo, [hat], []);
    await low(sql, ann, -1);
    const mine = { ok: false, status: 403, message: TRADE_LINES.accountHeld };
    expect(await openTrade(sql, ann, bo, ctx())).toMatchObject(mine);
    expect(await setOffer(sql, ann, t.id, { version: t.version, give: [], get: [] }, ctx())).toMatchObject(mine);
    expect(await setReady(sql, ann, t.id, { version: t.version, ready: true }, ctx())).toMatchObject(mine);
    expect(await confirmTrade(sql, ann, t.id, { version: t.version }, ctx())).toMatchObject(mine);
    // Bo's page and its pulse agree: Ann isn't Ready, and nothing says why.
    const seen = (await oneTrade(sql, bo, t.id, T0))!.trade;
    expect(seen).toMatchObject({ status: "open", ready: { me: true, them: false }, final: false });
    expect(seen.needsEmail).toBeUndefined();
    expect((await tradePulse(sql, bo, t.id, T0))!.ready).toEqual(seen.ready);
    expect(await confirmTrade(sql, bo, t.id, { version: t.version }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.notReady });
    // Bo may still change his side, as with any friend who isn't Ready.
    expect(await setReady(sql, bo, t.id, { version: t.version, ready: true }, ctx())).toMatchObject({ ok: true });
    await low(sql, ann, 0);
    expect((await oneTrade(sql, bo, t.id, T0))!.trade.final).toBe(true);
    await confirmTrade(sql, ann, t.id, { version: t.version }, ctx());
    expect(await confirmTrade(sql, bo, t.id, { version: t.version }, ctx())).toMatchObject({ ok: true, done: true });
  });

  it("below zero between the last confirmation's checks and the move, either side: nothing moves", async () => {
    for (const side of [0, 1]) {
      const { sql, ids } = await world();
      const [ann, bo] = ids as [string, string];
      await befriend(sql, ann, bo);
      const hat = await copy(sql, ann);
      const t = await readyTrade(sql, ann, bo, [hat], []);
      await confirmTrade(sql, ann, t.id, { version: t.version }, ctx());
      let armed = true;
      const racing: Sql = {
        ...sql,
        async batch(b) {
          if (armed) (armed = false), await low(sql, ids[side]!, -5);
          return sql.batch(b);
        },
      };
      expect(await confirmTrade(racing, bo, t.id, { version: t.version }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.changed, trade: { status: "open" } });
      expect([await owner(sql, hat), await legsOf(sql, tradeOpId(t))]).toEqual([ann, 0]);
    }
  });

  it("a new account, by email or by Google, trades TRADES.newAccountDays after it was made, once trading is open", async () => {
    const { sql, ids } = await world();
    const T = TRADES as { enabled: boolean };
    T.enabled = true;
    try {
      const nobody = { isAdmin: () => false };
      for (const [kind, value, extra] of [["email", "new@example.com", {}], ["google", "g-new", { email: "newer@example.com" }]] as const) {
        const u = await signInWithIdentity(sql, null, kind, value, extra, T0);
        await befriend(sql, u.id, ids[0]!);
        const end = T0 + TRADES.newAccountDays * DAY;
        const at = (now: number) => openTrade(sql, u.id, ids[0]!, ctx(now, { sessionAt: T0, ...nobody }));
        expect(await at(end - 1), kind).toMatchObject({ ok: false, message: TRADE_LINES.newAccount(tradeDay(end)) });
        // (Its friend may open one and make an offer; it's only not Ready.)
        expect(await openTrade(sql, ids[0]!, u.id, ctx(end - 1, nobody)), kind).toMatchObject({ ok: true, trade: { ready: { them: false } } });
        expect(await at(end), kind).toMatchObject({ ok: true });
      }
    } finally {
      T.enabled = false;
    }
  });

  it("a friend with no email on their account: the trade and its pulse say they need one, until they add it", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    await sql.run("UPDATE users SET email = NULL, google_sub = 'g-bo' WHERE id = ?", bo);
    // (The switch is off, and an admin is known by its email here: the context says both are.)
    const t = await openTrade(sql, ann, bo, ctx());
    expect(t).toMatchObject({ ok: true, trade: { needsEmail: true, ready: { them: false } } });
    if (!t.ok) return;
    const said = async (who: string) => [(await oneTrade(sql, who, t.trade.id, T0))!.trade.needsEmail, (await tradePulse(sql, who, t.trade.id, T0))!.needsEmail];
    expect([await said(ann), await said(bo)]).toEqual([[true, true], [undefined, undefined]]);
    await sql.run("UPDATE users SET email = 'bo@example.com' WHERE id = ?", bo);
    expect(await said(ann)).toEqual([undefined, undefined]);
  });
});

describe("an account given starting coins", () => {
  it("what came to it from then on never trades and says why, in the trade and in its locker; what it had before trades", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const before = await copy(sql, ann, "santa-hat", T0 - 3 * DAY);
    await addTester(sql, "ann@example.com", 1000, "", T0 - 2 * DAY);
    const after = await copy(sql, ann, "candy-cane", T0 - DAY);
    const got = await copy(sql, bo, "gift-tube");
    await doneTrade(sql, bo, ann, [got], [], T0);
    const later = T0 + 30 * DAY;
    const t = await openTrade(sql, ann, bo, ctx(later));
    if (!t.ok) throw new Error(t.message);
    const one = (await oneTrade(sql, ann, t.trade.id, later))!;
    expect([one.holds, one.whys]).toEqual([{ [after]: null, [got]: null }, { [after]: "given", [got]: "given" }]);
    // (Bo is offered only what trades.)
    expect((await oneTrade(sql, bo, t.trade.id, later))!.theirs.map((i) => i.id)).toEqual([before]);
    for (const id of [after, got]) expect(await setOffer(sql, ann, t.trade.id, { version: 1, give: [id], get: [] }, ctx(later))).toMatchObject({ ok: false, message: TRADE_LINES.neverLine });
    expect(await setOffer(sql, bo, t.trade.id, { version: 1, give: [], get: [after] }, ctx(later))).toMatchObject({ ok: false, message: TRADE_LINES.neverLine });
    const locker = Object.fromEntries((await lockerState(sql, ann)).items.map((i) => [i.id, i]));
    expect([before, after, got].map((id) => locker[id]!.noTrade)).toEqual([undefined, true, true]);
    expect(Object.keys(locker[after]!)).not.toContain("given");
    // A forge used from then on on one it had before: that one never trades either.
    await sql.run("UPDATE items SET forged_at = ? WHERE id = ?", T0 - 2 * DAY, before);
    expect(await oneTrade(sql, ann, t.trade.id, later)).toMatchObject({ holds: { [before]: null }, whys: { [before]: "givenForged" } });
    expect((await lockerState(sql, ann)).items.find((i) => i.id === before)!.noTrade).toBe(true);
    await sql.run("UPDATE items SET forged_at = ? WHERE id = ?", T0 - 3 * DAY, before);
    expect((await lockerState(sql, ann)).items.find((i) => i.id === before)!.noTrade).toBeUndefined();
    // Off the list, its copies stay as they were; the one from before goes through.
    await sql.run("DELETE FROM testers");
    expect((await oneTrade(sql, ann, t.trade.id, later))!.holds).toEqual({ [after]: null, [got]: null });
    await sql.run("UPDATE trades SET status = 'canceled'");
    await doneTrade(sql, ann, bo, [before], [], later);
    expect(await owner(sql, before)).toBe(bo);
  });

  it("a waiting copy comes with its rule", async () => {
    const { sql, ids } = await world();
    const [ann, bo] = ids as [string, string];
    await befriend(sql, ann, bo);
    const hat = await copy(sql, ann);
    await doneTrade(sql, ann, bo, [hat], []);
    const t = await openTrade(sql, bo, ann, ctx());
    if (!t.ok) throw new Error(t.message);
    expect(await oneTrade(sql, bo, t.trade.id, T0)).toMatchObject({ holds: { [hat]: T0 + TRADES.receivedDays * DAY }, whys: { [hat]: "traded" } });
  });
});

describe("the emailed check after TRADES.checkEvery items in a week (Dec 25)", () => {
  const SIX = Array.from({ length: TRADES.maxItems });
  /** `from` gives `to` `n` copies at `now`, in as many gifts as it takes. Answers the gifts. */
  const give = async (sql: Sql, from: string, to: string, n: number, now = T0) => {
    const gifts: { id: string; version: number }[] = [];
    for (let left = n; left > 0; left -= TRADES.maxItems) {
      const items: string[] = [];
      for (const _ of SIX.slice(0, left)) items.push(await copy(sql, from));
      gifts.push(await doneTrade(sql, from, to, items, [], now));
    }
    return gifts;
  };
  const three = async () => {
    const w = await world();
    const [ann, bo, cy] = w.ids as [string, string, string];
    await befriend(w.sql, ann, bo);
    await befriend(w.sql, cy, bo);
    return { ...w, ann, bo, cy };
  };
  /** An offer from `a` to `b` as it stands, nobody Ready. */
  const offered = async (sql: Sql, a: string, b: string, items: string[], now = T0) => {
    const t = await openTrade(sql, a, b, ctx(now));
    if (!t.ok) throw new Error(t.message);
    const o = await setOffer(sql, a, t.trade.id, { version: t.trade.version, give: items, get: [] }, ctx(now));
    if (!o.ok) throw new Error(o.message);
    return o.trade;
  };

  it("at the offer, at Ready and at the confirmation: the receiver's own are refused with the line; the friend sees only Not ready; giving goes on", async () => {
    const { sql, ann, bo } = await three();
    await give(sql, ann, bo, TRADES.checkEvery);
    const hat = await copy(sql, ann);
    const cane = await copy(sql, bo, "candy-cane");
    const t = await offered(sql, ann, bo, [hat]);
    const mine = { ok: false, status: 403, message: TRADE_LINES.check(TRADES.checkEvery), trade: { check: { n: TRADES.checkEvery, full: true } } };
    expect(await setOffer(sql, bo, t.id, { version: t.version, give: [cane], get: [hat] }, ctx())).toMatchObject(mine);
    expect(await setReady(sql, bo, t.id, { version: t.version, ready: true }, ctx())).toMatchObject(mine);
    expect(await setReady(sql, bo, t.id, { version: t.version, ready: false }, ctx())).toMatchObject({ ok: true });
    expect(await confirmTrade(sql, bo, t.id, { version: t.version }, ctx())).toMatchObject(mine);
    // Ann presses Ready, and sees Bo isn't: neither her trade nor her pulse says why.
    expect(await setReady(sql, ann, t.id, { version: t.version, ready: true }, ctx())).toMatchObject({ ok: true, trade: { ready: { me: true, them: false }, final: false } });
    for (const seen of [(await oneTrade(sql, ann, t.id, T0))!.trade, (await tradePulse(sql, ann, t.id, T0))!]) {
      expect(seen.ready.them).toBe(false);
      expect(seen).not.toHaveProperty("check");
    }
    expect(await confirmTrade(sql, ann, t.id, { version: t.version }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.notReady });
    // Bo's page and pulse agree.
    expect((await tradePulse(sql, bo, t.id, T0))!.check).toEqual({ n: TRADES.checkEvery, full: true });
    expect((await myTrades(sql, bo, ctx())).trades[0]!.check).toEqual({ n: TRADES.checkEvery, full: true });
    // A gift from Bo needs no code; once Ann adds an item to it, it does.
    await cancelTrade(sql, bo, t.id, T0);
    const gift = await offered(sql, bo, ann, [cane]);
    expect((await oneTrade(sql, bo, gift.id, T0))!.trade).not.toHaveProperty("check");
    expect(await setOffer(sql, ann, gift.id, { version: gift.version, give: [hat], get: [cane] }, ctx())).toMatchObject({ ok: true });
    expect((await tradePulse(sql, bo, gift.id, T0))!.check).toEqual({ n: TRADES.checkEvery, full: true });
    await cancelTrade(sql, bo, gift.id, T0);
    await doneTrade(sql, bo, ann, [cane], []);
    expect(await owner(sql, cane)).toBe(ann);
  });

  it("exactly the count goes through; a trade that would take it past waits, and says the total it comes to", async () => {
    const { sql, ann, bo } = await three();
    await give(sql, ann, bo, TRADES.checkEvery - 1);
    const [one, two] = [await copy(sql, ann), await copy(sql, ann)];
    const t = await offered(sql, ann, bo, [one, two]);
    expect(await setReady(sql, bo, t.id, { version: t.version, ready: true }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.checkWith(TRADES.checkEvery + 1), trade: { check: { n: TRADES.checkEvery + 1, full: false } } });
    // (Bo asking for both himself is refused at the offer, with nothing changed.)
    expect(await setOffer(sql, bo, t.id, { version: t.version, give: [], get: [one, two] }, ctx())).toMatchObject({ ok: false, status: 403, trade: { version: t.version } });
    await cancelTrade(sql, ann, t.id, T0);
    await doneTrade(sql, ann, bo, [one], []);
    expect(await owner(sql, one)).toBe(bo);
  });

  it("in the move's own batch: another trade landing after the last confirmation's checks, or a check passed as it runs, and nothing moves", async () => {
    for (const race of ["trade", "check"] as const) {
      const { sql, ann, bo, cy } = await three();
      await give(sql, ann, bo, TRADES.checkEvery - TRADES.maxItems);
      const six: string[] = [];
      for (const _ of SIX) six.push(await copy(sql, ann));
      const first = await readyTrade(sql, ann, bo, six, []);
      await confirmTrade(sql, ann, first.id, { version: first.version }, ctx());
      const hat = await copy(sql, cy);
      const t = await readyTrade(sql, cy, bo, [hat], []);
      await confirmTrade(sql, cy, t.id, { version: t.version }, ctx());
      let armed = true;
      const racing: Sql = {
        ...sql,
        async batch(b) {
          if (armed) {
            armed = false;
            if (race === "trade") expect(await confirmTrade(sql, bo, first.id, { version: first.version }, ctx())).toMatchObject({ ok: true, done: true });
            else await checkPassed(sql, bo, t.id, T0);
          }
          return sql.batch(b);
        },
      };
      expect(await confirmTrade(racing, bo, t.id, { version: t.version }, ctx()), race).toMatchObject({ ok: false, message: race === "trade" ? TRADE_LINES.check(TRADES.checkEvery) : TRADE_LINES.changed, trade: { status: "open" } });
      expect([await owner(sql, hat), await legsOf(sql, tradeOpId(t))], race).toEqual([cy, 0]);
      // (The same confirmation once the check is behind it goes through.)
      if (race === "check") expect(await confirmTrade(sql, bo, t.id, { version: t.version }, ctx(T0 + 1))).toMatchObject({ ok: true, done: true });
    }
  });

  it("a trade the check holds loses the receiver's Ready, so passing it in another trade never goes on with this one", async () => {
    const { sql, ann, bo, cy } = await three();
    await give(sql, ann, bo, TRADES.checkEvery - TRADES.maxItems);
    const hat = await copy(sql, cy);
    const t = await readyTrade(sql, cy, bo, [hat], []);
    await confirmTrade(sql, cy, t.id, { version: t.version }, ctx());
    // Bo's count is used in a trade with Ann: this one waits, his Ready gone, and Cy's confirmation with it.
    await give(sql, ann, bo, TRADES.maxItems);
    const row = () => sql.first("SELECT status, version, a_ready, b_ready, a_ok, b_ok FROM trades WHERE id = ?", t.id);
    const waiting = { status: "open", version: t.version, a_ready: t.version, b_ready: 0, a_ok: 0, b_ok: 0 };
    expect(await row()).toEqual(waiting);
    // He passes the check in another trade: nothing here moves, and Confirm asks for Ready again.
    await checkPassed(sql, bo, "another-trade", T0 + 1);
    expect(await row()).toEqual(waiting);
    expect((await oneTrade(sql, cy, t.id, T0 + 2))!.trade).toMatchObject({ ready: { me: true, them: false }, confirmed: { me: false, them: false }, final: false });
    for (const who of [cy, bo]) expect(await confirmTrade(sql, who, t.id, { version: t.version }, ctx(T0 + 2))).toMatchObject({ ok: false, message: TRADE_LINES.notReady });
    expect(await owner(sql, hat)).toBe(cy);
    // Pressed again, it goes through.
    await bothReady(sql, cy, bo, t.id, T0 + 2);
    await confirmTrade(sql, cy, t.id, { version: t.version }, ctx(T0 + 2));
    expect(await confirmTrade(sql, bo, t.id, { version: t.version }, ctx(T0 + 2))).toMatchObject({ ok: true, done: true });
  });

  it("another trade using the count as Ready is written: not Ready, with the check's line; a trade that brings nothing, and one within the count, keep theirs", async () => {
    const { sql, ann, bo, cy } = await three();
    await give(sql, ann, bo, TRADES.checkEvery - TRADES.maxItems - 1);
    const six: string[] = [];
    for (const _ of SIX) six.push(await copy(sql, ann));
    const first = await readyTrade(sql, ann, bo, six, []);
    await confirmTrade(sql, ann, first.id, { version: first.version }, ctx());
    const [hat, scarf] = [await copy(sql, cy), await copy(sql, cy)];
    const t = await offered(sql, cy, bo, [hat, scarf]);
    let armed = true;
    const racing: Sql = {
      ...sql,
      async run(q, ...p) {
        if (armed && q.includes("b_ready = ?")) (armed = false), await confirmTrade(sql, bo, first.id, { version: first.version }, ctx());
        return sql.run(q, ...p);
      },
    };
    expect(await setReady(racing, bo, t.id, { version: t.version, ready: true }, ctx())).toMatchObject({ ok: false, message: TRADE_LINES.checkWith(TRADES.checkEvery + 1), trade: { ready: { me: false } } });
    expect(armed).toBe(false);
    expect(await sql.first("SELECT b_ready FROM trades WHERE id = ?", t.id)).toEqual({ b_ready: 0 });
    // One item is within the count; a gift from Bo brings him nothing. The count's last use holds only the first.
    await cancelTrade(sql, cy, t.id, T0);
    const one = await readyTrade(sql, cy, bo, [hat], []);
    const gone = await copy(sql, bo, "candy-cane");
    const gift = await readyTrade(sql, bo, ann, [gone], []);
    expect((await oneTrade(sql, bo, one.id, T0))!.trade.final).toBe(true);
    await confirmTrade(sql, cy, one.id, { version: one.version }, ctx());
    expect(await confirmTrade(sql, bo, one.id, { version: one.version }, ctx())).toMatchObject({ ok: true, done: true });
    expect((await oneTrade(sql, bo, gift.id, T0))!.trade.final).toBe(true);
  });

  it("a swap at the edge: each side's own count, in the batch too", async () => {
    const { sql, ann, bo, cy } = await three();
    await befriend(sql, ann, cy);
    await give(sql, cy, bo, TRADES.checkEvery - 1);
    await give(sql, cy, ann, TRADES.checkEvery - 1);
    const [hat, cane] = [await copy(sql, ann), await copy(sql, bo, "candy-cane")];
    await doneTrade(sql, ann, bo, [hat], [cane]);
    expect([await owner(sql, hat), await owner(sql, cane)]).toEqual([bo, ann]);
  });

  it("the week moves on, and a reversed trade doesn't count", async () => {
    const { sql, ann, bo } = await three();
    const gifts = await give(sql, ann, bo, TRADES.checkEvery);
    const hat = await copy(sql, ann);
    const t = await offered(sql, ann, bo, [hat]);
    const check = async (now: number) => (await oneTrade(sql, bo, t.id, now))!.trade.check;
    expect(await check(T0 + DAY)).toEqual({ n: TRADES.checkEvery, full: true });
    expect(await reverseTrade(sql, "admin:boss@example.com", gifts[0]!.id, { request: "req-week-0001", reason: "a test" }, T0 + 1)).toBe(REVERSAL_LINES.done(TRADES.maxItems, 0));
    expect(await check(T0 + DAY)).toBeUndefined();
    const again = await three();
    await give(again.sql, again.ann, again.bo, TRADES.checkEvery);
    const later = T0 + TRADES.checkDays * DAY;
    const next = await offered(again.sql, again.ann, again.bo, [await copy(again.sql, again.ann)], later);
    expect((await oneTrade(again.sql, again.bo, next.id, later - 1))!.trade.check).toEqual({ n: TRADES.checkEvery, full: true });
    expect((await oneTrade(again.sql, again.bo, next.id, later))!.trade.check).toBeUndefined();
  });

  it("the code: emailed to the account's own address in its own words, never one with sign-in's; right, the count starts again", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: T0 });
    try {
      const { sql, d1, ann, bo } = await three();
      await give(sql, ann, bo, TRADES.checkEvery, T0 - HOUR);
      const cookies = { ann: `hc_session=${await createSession(sql, ann, T0 - 7 * DAY)}`, bo: `hc_session=${await createSession(sql, bo, T0 - 7 * DAY)}` };
      const mails: { to: string[]; subject: string; text: string; html: string }[] = [];
      const fetcher = (async (_: string, init: RequestInit) => (mails.push(JSON.parse(String(init.body))), new Response("{}"))) as unknown as typeof fetch;
      const env = { DB: d1, RESEND_API_KEY: "re_test", ADMIN_EMAILS: "ann@example.com,bo@example.com" };
      const origin = "http://localhost";
      const post = async (who: "ann" | "bo", path: string, body: unknown = {}, e: object = env) => {
        const req = new Request(origin + path, { method: "POST", headers: { origin, "content-type": "application/json", cookie: cookies[who] }, body: JSON.stringify(body) });
        const res = path.startsWith("/api/auth") ? await handleAccountApi(req, e as never, fetcher) : await handleTradesApi(req, e as never, () => undefined, fetcher);
        return { status: res!.status, body: (await res!.json()) as { message?: string; ok?: boolean; trade?: { check?: unknown } } };
      };
      const codeIn = (m: { text: string }) => /\b\d{3} ?\d{3}\b/.exec(m.text)![0].replace(" ", "");
      const t = await offered(sql, ann, bo, [await copy(sql, ann)]);
      const at = `/api/trades/${t.id}`;

      // Only the side that waits, only on its trade, and only where email is set up.
      expect(await post("ann", `${at}/code`)).toMatchObject({ status: 409, body: { message: TRADE_LINES.noCheck } });
      expect((await post("bo", `${at}/code`, {}, { ...env, RESEND_API_KEY: undefined })).status).toBe(503);
      expect(mails).toEqual([]);
      expect(await post("bo", `${at}/code`)).toEqual({ status: 200, body: { ok: true } });
      expect(mails).toHaveLength(1);
      const mail = mails[0]!;
      expect([mail.to, mail.subject]).toEqual([["bo@example.com"], "Is this you trading?"]);
      expect(mail.text).toContain(`${TRADES.checkEvery} items came to your HunChess account in trades and gifts this week.`);
      // (Bo has no password, as an account made with Google: nothing tells him to change one.)
      expect(mail.text).toContain(`If this isn't you, don't enter the code or give it to anyone. Email ${SUPPORT_EMAIL} and we'll help you secure your account.`);
      expect(checkMail(18, true)({ shown: "123 456", long: false, why: "" }).text).toContain(`Change your password in Settings and email ${SUPPORT_EMAIL}.`);
      expect(await hasPassword(sql, bo)).toBe(false);
      await sql.run("INSERT INTO passwords (user_id, hash, key_id, set_at) VALUES (?, 'x', 'x', ?)", ann, T0);
      expect(await hasPassword(sql, ann)).toBe(true);
      expect(mail.html).toContain("Is this you trading?");
      // The card opens where it was left while that code works; neither the pulse nor Ann's trade says one is out.
      const seen = async (who: string, now: number) => (await oneTrade(sql, who, t.id, now))!.trade.check;
      expect(await seen(bo, T0 + 5_000)).toEqual({ n: TRADES.checkEvery, full: true, sent: 5_000 });
      expect(await seen(ann, T0 + 5_000)).toBeUndefined();
      expect((await tradePulse(sql, bo, t.id, T0 + 5_000))!.check).toEqual({ n: TRADES.checkEvery, full: true });
      expect(await seen(bo, T0 + SIGN_IN.codeMinutes * 60_000 + 1)).toEqual({ n: TRADES.checkEvery, full: true });
      await sql.run("UPDATE email_codes SET code_long = 1");
      expect(await seen(bo, T0)).toEqual({ n: TRADES.checkEvery, full: true, sent: 0, long: true });
      await sql.run("UPDATE email_codes SET code_long = 0");
      // Sign-in's limit: a second one right away is refused.
      expect((await post("bo", `${at}/code`)).status).toBe(429);

      // Each code works for its own purpose only.
      expect(await post("bo", "/api/auth/email/start", { email: "bo@example.com" })).toMatchObject({ status: 200 });
      const [ours, signIn] = [codeIn(mail), codeIn(mails[1]!)];
      expect(signIn).not.toBe(ours);
      expect((await post("bo", "/api/auth/email/verify", { email: "bo@example.com", code: ours })).status).toBe(400);
      expect((await post("bo", `${at}/check`, { code: signIn })).status).toBe(400);
      expect((await post("bo", `${at}/check`, {})).status).toBe(400);
      expect(await sql.first("SELECT 1 FROM trade_checks")).toBeNull();

      const right = await post("bo", `${at}/check`, { code: ours });
      expect(right.status).toBe(200);
      expect(right.body.trade).not.toHaveProperty("check");
      expect(await sql.all("SELECT * FROM trade_checks")).toEqual([{ user_id: bo, at: T0, n: TRADES.checkEvery, trade_id: t.id }]);
      expect(await post("bo", `${at}/check`, { code: ours })).toMatchObject({ status: 409, body: { message: TRADE_LINES.noCheck } });

      // As many again before the next one, which says the whole week's count.
      await cancelTrade(sql, ann, t.id, T0);
      await give(sql, ann, bo, TRADES.checkEvery, T0 + 1);
      const more = await offered(sql, ann, bo, [await copy(sql, ann)], T0 + 2);
      expect((await oneTrade(sql, bo, more.id, T0 + 2))!.trade.check).toEqual({ n: 2 * TRADES.checkEvery, full: true });
    } finally {
      vi.useRealTimers();
    }
  }, 20_000);

  it("the Payments tab's accounts: TRADES.checkListed checks in TRADES.checkListDays days; download, delete and the schedule", async () => {
    const { sql, ann, bo } = await three();
    await checkPassed(sql, bo, "trade-1", T0);
    await checkPassed(sql, ann, "trade-1", T0);
    expect(await checkedAccounts(sql, T0 + 1, 10, 0)).toEqual([]);
    await checkPassed(sql, bo, "trade-2", T0 + DAY);
    expect(await checkedAccounts(sql, T0 + DAY, 10, 0)).toEqual([{ user_id: bo, name: "Bo", checks: 2, latest: T0 + DAY, trades: ["trade-2", "trade-1"] }]);
    expect(await checkedAccounts(sql, T0 + TRADES.checkListDays * DAY, 10, 0)).toEqual([]);
    // Only those days' checks are read, by their time.
    const asked: string[] = [];
    await checkedAccounts({ ...sql, all: (q, ...p) => (asked.push(q), sql.all(q, ...p)) }, T0 + DAY, 10, 0);
    const plan = async (q: string, n: number) => (await sql.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${q}`, ...Array(n).fill(0))).map((r) => r.detail).join(" | ");
    expect(await plan(asked[0]!, 4)).toMatch(/SEARCH c USING INDEX trade_checks_at \(at>\?\)/);
    expect((await Promise.all(asked.map((q, i) => plan(q, i ? 2 : 4)))).join(" | ")).not.toMatch(/SCAN (c|trade_checks)\b/);
    expect((await accountDownload(sql, (await getUser(sql, bo))!, T0 + DAY)).tradeChecks).toMatchObject({ passed: [T0, T0 + DAY].map((at) => ({ at: new Date(at).toISOString(), items: 0 })) });
    await deleteAccount(sql, (await getUser(sql, bo))!, T0 + DAY);
    expect(await sql.all("SELECT user_id FROM trade_checks")).toEqual([{ user_id: ann }]);
    await pruneTrades(sql, T0 + TRADES.keepDays * DAY);
    expect(await sql.first("SELECT 1 FROM trade_checks")).not.toBeNull();
    await pruneTrades(sql, T0 + TRADES.keepDays * DAY + 1);
    expect(await sql.first("SELECT 1 FROM trade_checks")).toBeNull();
  });
});
