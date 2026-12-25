import { afterEach, describe, expect, it, vi } from "vitest";
import { BUY_LINES, PAYMENTS, REFUND_LINES, shopItem } from "@chessroyale/core";
import { buyItem, createGuest, createSession, ensureSchema, equipItem, grantReward, profile, shopState, signInWithIdentity, userFromToken, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { applyOp, ledgerAccount, ledgerMismatches, leg } from "../src/ledger.ts";
import { handleOpsAdmin } from "../src/ops-admin.ts";
import {
  chargeback,
  chargebackNoticeSeen,
  claimRefund,
  closedSignIn,
  creditPurchase,
  dashboardRefund,
  itemReturns,
  orderNumber,
  purchaseList,
  refundCoins,
  refundComment,
  returnItem,
  retryRefunds,
  stuckRefunds,
  type SendRefund,
} from "../src/purchases.ts";
import { answerBand, buyStatus, recordCheckout } from "./buying.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Refunds, item returns and chargebacks (Dec 2, payments PR 9; purchases.ts; docs/decisions/2026-12-02-refunds.md): each rule of
 * Eric's (notes/briefs/payments-answers.md): unspent bought coins refundable for 14 days, earned coins spent first, coins first then
 * money, a purchase refunded once, never another account's; 2 item returns for life, each for its coins back where they came from; a
 * chargeback takes the purchase's coins back (below zero if it must), the 2nd closes the account and its sign-in is refused; the quiet
 * flag's 3rd (refunds and chargebacks together) starts the hold.
 */

// (The engine server is a Container, which needs the Workers runtime: the ops page, which holds support's refund route, imports it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));

// (The coin shop is free while SHOP_FREE is on: these buy with coins, so it's off unless a test turns it on, as shop-buy.test.ts does.)
// (Coin packs are on sale in these tests: PAYMENTS.live is the server's switch, off until the design's PR 12; purchases.ts salesOpen.)
const shop = vi.hoisted(() => ({ free: false }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return {
    ...real,
    PAYMENTS: { ...real.PAYMENTS, live: true },
    get SHOP_FREE() {
      return shop.free;
    },
  };
});
afterEach(() => {
  shop.free = false;
});

const T0 = Date.UTC(2026, 11, 2, 12, 0);
const DAY = 86_400_000;
const MIN = 60_000;
const HOUR = 3_600_000;
const STORM = "king-storm";
const EMERALD = "king-emerald";
const HELLFIRE = "king-hellfire";
const VOID = "king-void";
const price = (id: string) => shopItem(id)!.price;
const pack = (coins: number) => PAYMENTS.packs.find((p) => p.coins === coins)!;

async function world() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  return { sql, db, d1 };
}
/** A signed-in account that may buy (its band answered 18+). */
async function signedIn(sql: Sql, email: string, now = T0) {
  // (One session: the guest's, now the account's. Only tests sign a guest up in place since #1415, and it keeps its session: Dec 14.)
  const user = await signInWithIdentity(sql, (await createGuest(sql, now, "Player")).user, "email", email, {}, now);
  expect(await answerBand(sql, user.id, "18+", "US", now)).toMatchObject({ ok: true });
  return user;
}
/** A pack bought and paid at `now` (tax 12 cents), as PR 8's checkout and webhook will. Answers its order number. */
async function buy(sql: Sql, user: User, coins: number, session: string, now = T0): Promise<string> {
  expect(await recordCheckout(sql, user, pack(coins).id, session, now - 60_000, "US", false)).toMatchObject({ ok: true });
  const p = pack(coins);
  const paid = { id: session, paid: true, subtotalCents: p.cents, taxCents: 12, currency: "usd", paymentIntent: `pi_${session}`, cardCountry: "US" };
  expect(await creditPurchase(sql, paid, now)).toMatchObject({ ok: true, credited: "now", coins });
  return orderNumber(session);
}
const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
const rowOf = (sql: Sql, session: string) => sql.first<{ remaining: number; status: string; refunded_cents: number }>("SELECT remaining, status, refunded_cents FROM purchases WHERE session_id = ?", session);
const countsOf = (sql: Sql, id: string) =>
  sql.first<{ refund_count: number; hold_until: number | null; chargebacks: number; closed_at: number | null; closed_reason: string | null }>(
    "SELECT refund_count, hold_until, chargebacks, closed_at, closed_reason FROM users WHERE id = ?",
    id,
  );
const earn = (sql: Sql, id: string, coins: number, now = T0) => grantReward(sql, id, coins, 0, undefined, now);
/**
 * The race probe (the review's finding 2): this Sql, but its first batch (a refund's write) runs `meanwhile` first, on the plain Sql, so
 * that action lands between the refund's read and its write.
 */
function landsBetween(sql: Sql, meanwhile: () => Promise<unknown>): Sql {
  let fired = false;
  return {
    ...sql,
    async batch(statements) {
      if (!fired) {
        fired = true;
        await meanwhile();
      }
      return sql.batch(statements);
    },
  };
}
/** The money side, recorded: every call, and Stripe's answer. */
function money(ok = true) {
  const calls: Parameters<SendRefund>[0][] = [];
  const send: SendRefund = async (r) => (calls.push(r), ok ? { ok: true, ref: `re_${calls.length}` } : { ok: false });
  return { calls, send };
}

describe("a refund: unspent bought coins, within 14 days, no questions asked", () => {
  it("a pack untouched: its coins off and its whole price back (the tax in proportion); coins first, then the money once, by the session, never the ref", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await earn(sql, ann.id, 50);
    const order = await buy(sql, ann, 200, "cs_test_ann_1");
    const m = money();
    expect(await refundCoins(sql, ann.id, order, T0 + DAY, m.send)).toEqual({ ok: true, coins: 200, cents: 199, sent: true });
    // The coins came off (the earned 50 stay), the purchase holds none, refunded in full, before tax.
    expect(await coinsOf(sql, ann.id)).toBe(50);
    expect(await rowOf(sql, "cs_test_ann_1")).toEqual({ remaining: 0, status: "refunded", refunded_cents: 199 });
    // The money: the price and its whole tax, keyed by the session and the kind; nothing that names the ledger.
    expect(m.calls).toEqual([{ session: "cs_test_ann_1", paymentIntent: "pi_cs_test_ann_1", cents: 211, key: "cs_test_ann_1:coins", paid: 211 }]);
    const ref = (await sql.first<{ ref: string }>("SELECT ref FROM purchases WHERE session_id = 'cs_test_ann_1'"))!.ref;
    expect(JSON.stringify(m.calls)).not.toContain(ref);
    expect(db.prepare("SELECT op_id, kind, cents, coins, stripe_ref, status, comment FROM refunds").all()).toEqual([
      { op_id: `refund:${ref}`, kind: "coins", cents: 199, coins: 200, stripe_ref: "re_1", status: "sent", comment: null },
    ]);
    expect((await countsOf(sql, ann.id))?.refund_count).toBe(1);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
    // A second refund of it is refused, and changes nothing (nor sends money again).
    expect(await refundCoins(sql, ann.id, order, T0 + DAY, m.send)).toEqual({ ok: false, message: REFUND_LINES.refunded });
    // Pressed again after an answer that never came (Dec 23): the refund made is answered, and no more money or coins move.
    expect(await refundCoins(sql, ann.id, order, T0 + DAY + 1, m.send, true)).toEqual({ ok: true, coins: 200, cents: 199, sent: true });
    expect(m.calls).toHaveLength(1);
    expect(await coinsOf(sql, ann.id)).toBe(50);
    expect((await countsOf(sql, ann.id))?.refund_count).toBe(1);
  });

  it("earned coins are spent first, so what's refunded is the purchase's unspent part, its price in proportion (rounded down); opened items stay", async () => {
    const { sql } = await world();
    const bo = await signedIn(sql, "bo@example.com");
    await earn(sql, bo.id, 100);
    const order = await buy(sql, bo, 520, "cs_test_bo_1");
    // 300 coins: the 100 earned first, then 200 of the purchase's.
    expect(await buyItem(sql, bo.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    expect((await rowOf(sql, "cs_test_bo_1"))?.remaining).toBe(320);
    const list = await purchaseList(sql, bo.id, T0 + 2);
    expect(list.purchases[0]).toMatchObject({ refund: { coins: 320, cents: 307 }, refundLine: null });
    expect(list.refundable).toBe(320);
    expect(await refundCoins(sql, bo.id, order, T0 + 2, money().send)).toMatchObject({ ok: true, coins: 320, cents: Math.floor((499 * 320) / 520) });
    expect(await rowOf(sql, "cs_test_bo_1")).toEqual({ remaining: 0, status: "part_refunded", refunded_cents: 307 });
    expect(await coinsOf(sql, bo.id)).toBe(0);
    // The item bought with them stays.
    expect((await shopState(sql, bo.id)).owned).toContain(STORM);
    // The page now says why its Refund is greyed.
    expect((await purchaseList(sql, bo.id, T0 + 3)).purchases[0]).toMatchObject({ status: "part_refunded", refund: null, refundLine: REFUND_LINES.refunded });
    expect(await ledgerMismatches(sql, bo.id)).toEqual([]);
  });

  it("14 days: refunded the moment before; at 14 days (24-hour days from the payment) refused with its line, and nothing changes", async () => {
    const { sql } = await world();
    const cy = await signedIn(sql, "cy@example.com");
    const a = await buy(sql, cy, 200, "cs_test_cy_a");
    const b = await buy(sql, cy, 200, "cs_test_cy_b");
    expect(await refundCoins(sql, cy.id, a, T0 + 14 * DAY - 1, money().send)).toMatchObject({ ok: true, coins: 200 });
    expect(await refundCoins(sql, cy.id, b, T0 + 14 * DAY, money().send)).toEqual({ ok: false, message: REFUND_LINES.old });
    expect(await rowOf(sql, "cs_test_cy_b")).toEqual({ remaining: 200, status: "paid", refunded_cents: 0 });
    expect((await purchaseList(sql, cy.id, T0 + 14 * DAY)).purchases.find((p) => p.status === "paid")).toMatchObject({ refund: null, refundLine: REFUND_LINES.old });
  });

  it("all spent: refused with its line; another account's purchase (its real order number) and a made-up one: refused, nothing changes", async () => {
    const { sql } = await world();
    const di = await signedIn(sql, "di@example.com");
    const ed = await signedIn(sql, "ed@example.com");
    const dis = await buy(sql, di, 200, "cs_test_di_1");
    const eds = await buy(sql, ed, 200, "cs_test_ed_1");
    await earn(sql, di.id, 100);
    expect(await buyItem(sql, di.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    expect(await refundCoins(sql, di.id, dis, T0 + 2, money().send)).toEqual({ ok: false, message: REFUND_LINES.spent });
    expect(await refundCoins(sql, di.id, eds, T0 + 2, money().send)).toEqual({ ok: false, message: REFUND_LINES.notFound });
    expect(await refundCoins(sql, di.id, "0000-0000-0000-0000-0000-0000", T0 + 2, money().send)).toEqual({ ok: false, message: REFUND_LINES.notFound });
    expect(await refundCoins(sql, di.id, { order: eds }, T0 + 2, money().send)).toEqual({ ok: false, message: REFUND_LINES.notFound });
    expect(await rowOf(sql, "cs_test_ed_1")).toEqual({ remaining: 200, status: "paid", refunded_cents: 0 });
    expect(await coinsOf(sql, ed.id)).toBe(200);
  });

  it("two refunds of one purchase at once: one applies, the other is refused, the money goes once", async () => {
    const { sql } = await world();
    const fi = await signedIn(sql, "fi@example.com");
    const order = await buy(sql, fi, 520, "cs_test_fi_1");
    const m = money();
    const both = await Promise.all([refundCoins(sql, fi.id, order, T0 + 1, m.send), refundCoins(sql, fi.id, order, T0 + 1, m.send)]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(both.find((r) => !r.ok)).toEqual({ ok: false, message: REFUND_LINES.refunded });
    expect(m.calls).toHaveLength(1);
    expect(await coinsOf(sql, fi.id)).toBe(0);
    expect((await countsOf(sql, fi.id))?.refund_count).toBe(1);
  });

  it("a spend or an item return landing between the refund's read and its write: the refund reads again and gives back what's unspent then (never a throw, nothing stuck)", async () => {
    const { sql } = await world();
    // A spend meanwhile: 520 read as unspent, then 300 of them spent. The write's guard (the purchase's unspent coins and the wallet as
    // read) refuses the stale 520; read again, the 220 left go back, priced as 220.
    const ivy = await signedIn(sql, "ivy@example.com");
    const a = await buy(sql, ivy, 520, "cs_test_ivy_1");
    const m = money();
    const spend = landsBetween(sql, async () => expect(await buyItem(sql, ivy.id, STORM, T0 + 1)).toMatchObject({ ok: true }));
    expect(await refundCoins(spend, ivy.id, a, T0 + 2, m.send)).toEqual({ ok: true, coins: 220, cents: Math.floor((499 * 220) / 520), sent: true });
    expect(await rowOf(sql, "cs_test_ivy_1")).toEqual({ remaining: 0, status: "part_refunded", refunded_cents: Math.floor((499 * 220) / 520) });
    expect(await coinsOf(sql, ivy.id)).toBe(0);
    expect((await shopState(sql, ivy.id)).owned).toContain(STORM);
    expect(m.calls).toHaveLength(1);
    expect(await ledgerMismatches(sql, ivy.id)).toEqual([]);
    // An item return meanwhile: 220 read as unspent, then the item's 300 come back into the purchase. Read again, the whole pack goes
    // back (all 520 coins, the whole price), so no bought coins are left in a purchase that can't be refunded again.
    const jo = await signedIn(sql, "jo@example.com");
    const b = await buy(sql, jo, 520, "cs_test_jo_1");
    expect(await buyItem(sql, jo.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    const m2 = money();
    const giveBack = landsBetween(sql, async () => expect(await returnItem(sql, jo.id, STORM, T0 + 2)).toEqual({ ok: true, coins: price(STORM) }));
    expect(await refundCoins(giveBack, jo.id, b, T0 + 3, m2.send)).toEqual({ ok: true, coins: 520, cents: 499, sent: true });
    expect(await rowOf(sql, "cs_test_jo_1")).toEqual({ remaining: 0, status: "refunded", refunded_cents: 499 });
    expect(await coinsOf(sql, jo.id)).toBe(0);
    expect(m2.calls).toEqual([{ session: "cs_test_jo_1", paymentIntent: "pi_cs_test_jo_1", cents: 511, key: "cs_test_jo_1:coins", paid: 511 }]);
    expect(await ledgerMismatches(sql, jo.id)).toEqual([]);
  });

  it("the money failing leaves the refund pending (the coins are off); the stand-in sends its own purchases' at once", async () => {
    const { sql, db } = await world();
    const gu = await signedIn(sql, "gu@example.com");
    const order = await buy(sql, gu, 200, "cs_test_gu_1");
    expect(await refundCoins(sql, gu.id, order, T0 + 1, money(false).send)).toMatchObject({ ok: true, sent: false });
    expect(db.prepare("SELECT status, stripe_ref FROM refunds").all()).toEqual([{ status: "pending", stripe_ref: null }]);
    expect(await coinsOf(sql, gu.id)).toBe(0);
    // (The stand-in: a `fake_` session took no money, so it's sent at once; any other waits for PR 8.)
    const fake = await buy(sql, gu, 200, "fake_gu_2");
    expect(await refundCoins(sql, gu.id, fake, T0 + 2)).toMatchObject({ ok: true, sent: true });
  });

  it("the 3rd refund starts the 90-day hold: buying greyed with the hold's line, and Refund greyed with its own (Eric, Dec 2: \"abuse quietly greys refunds\"); support's email path still refunds; after the hold, Refund is back", async () => {
    const { sql } = await world();
    const ha = await signedIn(sql, "ha@example.com");
    const orders = [await buy(sql, ha, 200, "cs_test_ha_1"), await buy(sql, ha, 200, "cs_test_ha_2"), await buy(sql, ha, 200, "cs_test_ha_3"), await buy(sql, ha, 200, "cs_test_ha_4")];
    for (const [i, o] of orders.slice(0, 2).entries()) expect(await refundCoins(sql, ha.id, o, T0 + i + 1, money().send)).toMatchObject({ ok: true });
    expect(await countsOf(sql, ha.id)).toMatchObject({ refund_count: 2, hold_until: null });
    expect((await buyStatus(sql, ha.id, "US", T0 + 3)).line).toBeNull();
    expect(await refundCoins(sql, ha.id, orders[2], T0 + 3, money().send)).toMatchObject({ ok: true });
    expect(await countsOf(sql, ha.id)).toMatchObject({ refund_count: 3, hold_until: T0 + 3 + 90 * DAY });
    expect(await buyStatus(sql, ha.id, "US", T0 + 4)).toMatchObject({ line: BUY_LINES.held, held: true });
    // Held, a purchase from before can't be refunded by its button: greyed with the hold's line, refused, nothing changes.
    const heldList = await purchaseList(sql, ha.id, T0 + 5);
    expect(heldList.purchases.find((p) => p.status === "paid")).toMatchObject({ refund: null, refundLine: REFUND_LINES.held });
    // And nothing is refundable while held (the profile's line, Purchases' line and Delete account's offer), though 200 bought are unspent.
    expect(heldList).toMatchObject({ coins: 200, refundable: 0 });
    const m = money();
    expect(await refundCoins(sql, ha.id, orders[3], T0 + 5, m.send)).toEqual({ ok: false, message: REFUND_LINES.held });
    expect(m.calls).toEqual([]);
    expect(await rowOf(sql, "cs_test_ha_4")).toEqual({ remaining: 200, status: "paid", refunded_cents: 0 });
    expect(await countsOf(sql, ha.id)).toMatchObject({ refund_count: 3, hold_until: T0 + 3 + 90 * DAY });
    // Support's email path still refunds it, and counts (restarting the 90 days).
    expect(await claimRefund(sql, orders[3]!, T0 + 6, m.send)).toMatchObject({ ok: true, coins: 200 });
    expect(await countsOf(sql, ha.id)).toMatchObject({ refund_count: 4, hold_until: T0 + 6 + 90 * DAY });
    // Once the hold ends, Refund is back (inside a purchase's own 14 days).
    const later = T0 + 6 + 90 * DAY + 60_000;
    const o5 = await buy(sql, ha, 200, "cs_test_ha_5", later);
    const freeList = await purchaseList(sql, ha.id, later + 1);
    expect(freeList.purchases[0]).toMatchObject({ refund: { coins: 200 }, refundLine: null });
    expect(freeList.refundable).toBe(200);
    expect(await refundCoins(sql, ha.id, o5, later + 1, money().send)).toMatchObject({ ok: true, coins: 200 });
  });

  it("a hold starting between a refund's read and its write (another purchase's refund, the 3rd) greys this one too: refused with the hold's line", async () => {
    const { sql } = await world();
    const ka = await signedIn(sql, "ka@example.com");
    const [k1, k2, k3, k4] = [await buy(sql, ka, 200, "cs_test_ka_1"), await buy(sql, ka, 200, "cs_test_ka_2"), await buy(sql, ka, 200, "cs_test_ka_3"), await buy(sql, ka, 200, "cs_test_ka_4")];
    for (const o of [k1, k2]) expect(await refundCoins(sql, ka.id, o, T0 + 1, money().send)).toMatchObject({ ok: true });
    const third = landsBetween(sql, async () => expect(await refundCoins(sql, ka.id, k3, T0 + 2, money().send)).toMatchObject({ ok: true }));
    expect(await refundCoins(third, ka.id, k4, T0 + 2, money().send)).toEqual({ ok: false, message: REFUND_LINES.held });
    expect(await rowOf(sql, "cs_test_ka_4")).toEqual({ remaining: 200, status: "paid", refunded_cents: 0 });
    expect(await countsOf(sql, ka.id)).toMatchObject({ refund_count: 3, hold_until: T0 + 2 + 90 * DAY });
  });
});

describe("the refund message's comment", () => {
  it("kept once on the account's own refund; empty or too long refused; none before a refund; another account's purchase refused; erased with the account", async () => {
    const { sql, db } = await world();
    const ia = await signedIn(sql, "ia@example.com");
    const jo = await signedIn(sql, "jo@example.com");
    const order = await buy(sql, ia, 200, "cs_test_ia_1");
    const other = await buy(sql, jo, 200, "cs_test_jo_1");
    expect(await refundComment(sql, ia.id, order, "More bosses please")).toEqual({ ok: false, message: REFUND_LINES.noRefund });
    await refundCoins(sql, ia.id, order, T0 + 1, money().send);
    await refundCoins(sql, jo.id, other, T0 + 1, money().send);
    expect(await refundComment(sql, ia.id, order, "   ")).toEqual({ ok: false, message: REFUND_LINES.commentEmpty });
    expect(await refundComment(sql, ia.id, order, "x".repeat(PAYMENTS.commentMax + 1))).toEqual({ ok: false, message: REFUND_LINES.commentLong });
    expect(await refundComment(sql, ia.id, other, "Not mine")).toEqual({ ok: false, message: REFUND_LINES.notFound });
    expect(await refundComment(sql, ia.id, order, "  More bosses please  ")).toEqual({ ok: true });
    // (A second one keeps the first.)
    expect(await refundComment(sql, ia.id, order, "Something else")).toEqual({ ok: true });
    expect(db.prepare("SELECT session_id, comment FROM refunds ORDER BY session_id").all()).toEqual([
      { session_id: "cs_test_ia_1", comment: "More bosses please" },
      { session_id: "cs_test_jo_1", comment: null },
    ]);
    await deleteAccount(sql, ia, T0 + 2);
    expect(db.prepare("SELECT comment FROM refunds WHERE session_id = 'cs_test_ia_1'").get()).toEqual({ comment: null });
  });
});

describe("item returns: 2 in all, for life, each for its coins back where they came from", () => {
  it("pressed again after no answer: the return already made, its coins once; with none made, or without `again`, not owned as before", async () => {
    const { sql } = await world();
    const pa = await signedIn(sql, "pa@example.com");
    await earn(sql, pa.id, 3000);
    expect(await returnItem(sql, pa.id, STORM, T0, true)).toEqual({ ok: false, message: REFUND_LINES.notOwned });
    expect(await buyItem(sql, pa.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    // (Pressed again when the first never arrived: returned now.)
    expect(await returnItem(sql, pa.id, STORM, T0 + 2, true)).toEqual({ ok: true, coins: price(STORM) });
    const coins = await coinsOf(sql, pa.id);
    expect(await returnItem(sql, pa.id, STORM, T0 + 3, true)).toEqual({ ok: true, coins: price(STORM) });
    expect(await returnItem(sql, pa.id, STORM, T0 + 4)).toEqual({ ok: false, message: REFUND_LINES.notOwned });
    expect(await returnItem(sql, pa.id, EMERALD, T0 + 4, true)).toEqual({ ok: false, message: REFUND_LINES.notOwned });
    expect(await coinsOf(sql, pa.id)).toBe(coins);
    expect(await itemReturns(sql, pa.id)).toEqual({ left: 1, items: [] });
    expect(await ledgerMismatches(sql, pa.id)).toEqual([]);
  });

  it("an item bought with a purchase's coins: gone (taken off if worn), its coins back into that purchase (refundable again), 1 of 2 used", async () => {
    const { sql, db } = await world();
    const ka = await signedIn(sql, "ka@example.com");
    const order = await buy(sql, ka, 520, "cs_test_ka_1");
    expect(await buyItem(sql, ka.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    await equipItem(sql, ka.id, STORM);
    expect(await itemReturns(sql, ka.id)).toEqual({ left: 2, items: [{ item: STORM, coins: price(STORM), boughtAt: T0 + 1 }] });
    expect((await rowOf(sql, "cs_test_ka_1"))?.remaining).toBe(520 - price(STORM));
    expect(await returnItem(sql, ka.id, STORM, T0 + 2)).toEqual({ ok: true, coins: price(STORM) });
    const shop = await shopState(sql, ka.id);
    expect(shop.owned).not.toContain(STORM);
    expect(shop.equipped.king).not.toBe(STORM);
    expect(db.prepare("SELECT COUNT(*) AS n FROM equipped WHERE item_id = ?").get(STORM)).toEqual({ n: 0 });
    expect(await coinsOf(sql, ka.id)).toBe(520);
    expect((await rowOf(sql, "cs_test_ka_1"))?.remaining).toBe(520);
    expect(await itemReturns(sql, ka.id)).toEqual({ left: 1, items: [] });
    // (Its coins are bought again, so the whole pack refunds.)
    expect(await refundCoins(sql, ka.id, order, T0 + 3, money().send)).toMatchObject({ ok: true, coins: 520, cents: 499 });
    expect(await ledgerMismatches(sql, ka.id)).toEqual([]);
    // Returns cost no money, so they don't count toward the hold.
    expect((await countsOf(sql, ka.id))?.refund_count).toBe(1);
  });

  it("put on as it's returned (Dec 21): the return lands between the equip's read and its write, so no row names it, and bought again it isn't on; a starter and an admin's effect, never in the inventory, still go on", async () => {
    const { sql, db } = await world();
    const di = await signedIn(sql, "di@example.com");
    await earn(sql, di.id, 3000);
    const row = () => db.prepare("SELECT item_id FROM equipped WHERE user_id = ? AND slot = 'king'").get(di.id);
    expect(await buyItem(sql, di.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    // (The equip's read is shopState's: the return lands once its reads have answered, before anything is written.)
    let armed = true;
    const racing: Sql = {
      ...sql,
      async all<T>(q: string, ...p: unknown[]) {
        const rows = await sql.all<T>(q, ...p);
        if (armed && q.includes("FROM inventory")) {
          armed = false;
          expect(await returnItem(sql, di.id, STORM, T0 + 2)).toMatchObject({ ok: true });
        }
        return rows;
      },
    };
    expect(await equipItem(racing, di.id, STORM)).toEqual({ ok: false, message: "Get it first." });
    expect(armed).toBe(false);
    expect(row()).toBeUndefined();
    expect(await buyItem(sql, di.id, STORM, T0 + 3)).toMatchObject({ ok: true });
    expect((await shopState(sql, di.id)).equipped.king).toBe("king-holy");
    // Not racing, it goes on; so does the starter, and an effect an admin doesn't own.
    expect(await equipItem(sql, di.id, STORM)).toMatchObject({ ok: true, shop: { equipped: { king: STORM } } });
    expect(await equipItem(sql, di.id, "king-holy")).toMatchObject({ ok: true, shop: { equipped: { king: "king-holy" } } });
    expect(await equipItem(sql, di.id, VOID)).toEqual({ ok: false, message: "Get it first." });
    expect(await equipItem(sql, di.id, VOID, true)).toMatchObject({ ok: true, shop: { equipped: { king: VOID } } });
  });

  it("bought with earned coins: back as earned; the purchase it drew on refunded since: that share back as earned too", async () => {
    const { sql } = await world();
    const lu = await signedIn(sql, "lu@example.com");
    await earn(sql, lu.id, price(STORM));
    expect(await buyItem(sql, lu.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    const order = await buy(sql, lu, 520, "cs_test_lu_1", T0 + 2);
    // 350 of the purchase's coins (no earned left).
    expect(await buyItem(sql, lu.id, EMERALD, T0 + 3)).toMatchObject({ ok: true });
    expect(await refundCoins(sql, lu.id, order, T0 + 4, money().send)).toMatchObject({ ok: true, coins: 520 - price(EMERALD) });
    expect(await coinsOf(sql, lu.id)).toBe(0);
    expect(await returnItem(sql, lu.id, STORM, T0 + 5)).toEqual({ ok: true, coins: price(STORM) });
    expect(await returnItem(sql, lu.id, EMERALD, T0 + 6)).toEqual({ ok: true, coins: price(EMERALD) });
    // Both as earned: the refunded purchase holds nothing again, so it can't be refunded twice.
    expect(await coinsOf(sql, lu.id)).toBe(price(STORM) + price(EMERALD));
    expect(await rowOf(sql, "cs_test_lu_1")).toMatchObject({ remaining: 0, status: "part_refunded" });
    expect((await purchaseList(sql, lu.id, T0 + 7)).refundable).toBe(0);
    expect(await ledgerMismatches(sql, lu.id)).toEqual([]);
  });

  it("the 3rd is refused (two at once with one left: one applies); a returned item can be bought again; a free one, a starter or one not owned can't be returned", async () => {
    const { sql } = await world();
    const mo = await signedIn(sql, "mo@example.com");
    await earn(sql, mo.id, 3000);
    for (const item of [STORM, EMERALD, HELLFIRE, VOID]) expect(await buyItem(sql, mo.id, item, T0 + 1)).toMatchObject({ ok: true });
    expect(await returnItem(sql, mo.id, STORM, T0 + 2)).toMatchObject({ ok: true });
    // Bought again, after its return (its first buy's op is spent): charged once more, and listed again.
    const before = await coinsOf(sql, mo.id);
    expect(await buyItem(sql, mo.id, STORM, T0 + 3)).toMatchObject({ ok: true });
    expect(await coinsOf(sql, mo.id)).toBe(before - price(STORM));
    expect((await itemReturns(sql, mo.id)).items.map((i) => i.item).sort()).toEqual([EMERALD, HELLFIRE, STORM, VOID].sort());
    const both = await Promise.all([returnItem(sql, mo.id, EMERALD, T0 + 4), returnItem(sql, mo.id, HELLFIRE, T0 + 4)]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(both.find((r) => !r.ok)).toEqual({ ok: false, message: REFUND_LINES.returnsUsed });
    expect(await returnItem(sql, mo.id, VOID, T0 + 5)).toEqual({ ok: false, message: REFUND_LINES.returnsUsed });
    expect(await itemReturns(sql, mo.id)).toMatchObject({ left: 0 });
    expect((await shopState(sql, mo.id)).owned).toContain(VOID);
    expect(await ledgerMismatches(sql, mo.id)).toEqual([]);
    // Not owned, not a shop item, a starter, or got free while SHOP_FREE was on: nothing to return.
    const no = await signedIn(sql, "no@example.com");
    expect(await returnItem(sql, no.id, STORM, T0)).toEqual({ ok: false, message: REFUND_LINES.notOwned });
    expect(await returnItem(sql, no.id, "nope", T0)).toEqual({ ok: false, message: REFUND_LINES.notOwned });
    shop.free = true;
    expect(await buyItem(sql, no.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    expect(await returnItem(sql, no.id, STORM, T0 + 2)).toEqual({ ok: false, message: REFUND_LINES.notBought });
    expect(await itemReturns(sql, no.id)).toEqual({ left: 2, items: [] });
  });
});

describe("a chargeback: never fought; the purchase's coins come back", () => {
  it("takes every coin of the purchase not refunded (below zero), its unspent coins to 0, disputed, counted; once; its message shows once", async () => {
    const { sql, db } = await world();
    const ny = await signedIn(sql, "ny@example.com");
    await buy(sql, ny, 520, "cs_test_ny_1");
    expect(await buyItem(sql, ny.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    expect(await chargeback(sql, { paymentIntent: "pi_cs_test_ny_1" }, T0 + 2, "dp_1", T0 + 2)).toEqual({ ok: true, taken: 520, closed: false });
    // 520 − 300 spent − 520 back: below zero, and earned coins pay it back before any can be spent.
    expect(await coinsOf(sql, ny.id)).toBe(-price(STORM));
    expect(await rowOf(sql, "cs_test_ny_1")).toMatchObject({ remaining: 0, status: "disputed" });
    expect(await countsOf(sql, ny.id)).toMatchObject({ chargebacks: 1, refund_count: 1, closed_at: null });
    expect(db.prepare("SELECT kind, cents, coins, stripe_ref, status FROM refunds").all()).toEqual([{ kind: "chargeback", cents: 499, coins: 520, stripe_ref: "dp_1", status: "lost" }]);
    expect(await ledgerMismatches(sql, ny.id)).toEqual([]);
    // Once: the same event again, or by its session, changes nothing.
    expect(await chargeback(sql, { paymentIntent: "pi_cs_test_ny_1" }, T0 + 3, "dp_1", T0 + 3)).toEqual({ ok: true, before: true });
    expect(await chargeback(sql, { session: "cs_test_ny_1" }, T0 + 3, null, T0 + 3)).toEqual({ ok: true, before: true });
    expect(await coinsOf(sql, ny.id)).toBe(-price(STORM));
    expect((await countsOf(sql, ny.id))?.chargebacks).toBe(1);
    expect(await chargeback(sql, { session: "cs_test_nobody" }, T0 + 3, null, T0 + 3)).toEqual({ ok: false, why: "unknown" });
    // The message, once.
    expect((await profile(sql, ny)).chargebackNotice).toBe(true);
    await chargebackNoticeSeen(sql, ny.id);
    expect((await profile(sql, ny)).chargebackNotice).toBeUndefined();
    // Earned coins pay it back before anything is spent.
    await earn(sql, ny.id, price(STORM) + 100);
    expect(await buyItem(sql, ny.id, EMERALD, T0 + 4)).toEqual({ ok: false, message: "Not enough coins." });
  });

  it("below zero after it, no pack can be bought until earned coins pay it back (Dec 3, the money review's probe 4, which expected a pack bought there to refund in full: no pack is sold there instead)", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // A first pack, part of it spent in the coin shop, then charged back: every coin of it comes off, so the balance is below zero.
    await buy(sql, ann, 520, "cs_test_neg0000001");
    expect(await buyItem(sql, ann.id, STORM, T0 + MIN)).toMatchObject({ ok: true });
    expect(await chargeback(sql, { session: "cs_test_neg0000001" }, T0 + HOUR, null, T0 + HOUR)).toMatchObject({ ok: true, taken: 520 });
    expect(await coinsOf(sql, ann.id)).toBe(-price(STORM));
    // Buy says why, on every pack, and the checkout is refused: $4.99 would have shown 520 coins and given 220.
    const status = await buyStatus(sql, ann.id, "US", T0 + 2 * HOUR);
    expect(status).toMatchObject({ line: BUY_LINES.belowZero, held: false });
    expect(status.packs.map((p) => p.line)).toEqual(PAYMENTS.packs.map(() => BUY_LINES.belowZero));
    expect(await recordCheckout(sql, ann, pack(520).id, "cs_test_neg0000002", T0 + 2 * HOUR, "US", false)).toEqual({ ok: false, message: BUY_LINES.belowZero });
    // Paid back by playing: buying again.
    await earn(sql, ann.id, price(STORM), T0 + 3 * HOUR);
    expect((await buyStatus(sql, ann.id, "US", T0 + 3 * HOUR)).line).toBeNull();
    expect(await recordCheckout(sql, ann, pack(520).id, "cs_test_neg0000002", T0 + 3 * HOUR, "US", false)).toMatchObject({ ok: true });
  });

  it("the checkout's statement refuses a balance that went below zero between its read and its write", async () => {
    const { sql } = await world();
    const bo = await signedIn(sql, "bo@example.com");
    await buy(sql, bo, 520, "cs_test_race000001");
    expect(await buyItem(sql, bo.id, STORM, T0 + MIN)).toMatchObject({ ok: true });
    let raced = false;
    const racing: Sql = {
      ...sql,
      run: async (q, ...p) => {
        if (!raced && /^\s*INSERT INTO purchases/.test(q)) {
          raced = true;
          await chargeback(sql, { session: "cs_test_race000001" }, T0 + HOUR, null, T0 + HOUR);
        }
        return sql.run(q, ...p);
      },
    };
    expect(await recordCheckout(racing, bo, pack(200).id, "cs_test_race000002", T0 + HOUR, "US", false)).toEqual({ ok: false, message: BUY_LINES.belowZero });
    expect(raced).toBe(true);
    expect(await sql.first("SELECT COUNT(*) AS n FROM purchases WHERE session_id = 'cs_test_race000002'")).toEqual({ n: 0 });
  });

  it("a purchase whose coins weren't spent, with the wallet emptied by another's chargeback: its Refund never says \"spent\"", async () => {
    const { sql } = await world();
    const cy = await signedIn(sql, "cy@example.com");
    await buy(sql, cy, 520, "cs_test_low0000001");
    const second = await buy(sql, cy, 520, "cs_test_low0000002", T0 + MIN);
    // (Earned first, then the oldest: the first pack's 300 spent; its chargeback takes all 520 back, 300 of them out of the second's.)
    expect(await buyItem(sql, cy.id, STORM, T0 + 2 * MIN)).toMatchObject({ ok: true });
    expect(await chargeback(sql, { session: "cs_test_low0000001" }, T0 + HOUR, null, T0 + HOUR)).toMatchObject({ ok: true, taken: 520 });
    expect(await coinsOf(sql, cy.id)).toBe(1040 - price(STORM) - 520);
    // Part of the second pack left in the wallet: that part.
    const part = await coinsOf(sql, cy.id);
    expect(await refundCoins(sql, cy.id, second, T0 + 2 * HOUR, async () => ({ ok: true, ref: "re_1" }))).toMatchObject({ ok: true, coins: part });
    // Another account: its wallet at zero, its pack's coins unspent: the low balance's line, never "spent".
    const di = await signedIn(sql, "di@example.com");
    await buy(sql, di, 520, "cs_test_low0000003");
    const third = await buy(sql, di, 520, "cs_test_low0000004", T0 + MIN);
    expect(await buyItem(sql, di.id, STORM, T0 + 2 * MIN)).toMatchObject({ ok: true });
    expect(await buyItem(sql, di.id, EMERALD, T0 + 3 * MIN)).toMatchObject({ ok: true });
    await chargeback(sql, { session: "cs_test_low0000003" }, T0 + HOUR, null, T0 + HOUR);
    expect(await coinsOf(sql, di.id)).toBeLessThanOrEqual(0);
    expect(await refundCoins(sql, di.id, third, T0 + 2 * HOUR)).toEqual({ ok: false, message: REFUND_LINES.lowBalance });
  });

  it("after our refund's money failed to go: it doesn't count against you, and the refund is void; the spent coins come back, as the bank repaid the whole price (Dec 3, the money review's probe 5 and the review of #1192, S3; the terms' carve-out)", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const order = await buy(sql, ann, 520, "cs_test_owe0000001");
    // Part of it spent in the coin shop, then Refund of the rest: the coins come off, the money fails and stays pending.
    expect(await buyItem(sql, ann.id, STORM, T0 + MIN)).toMatchObject({ ok: true });
    expect(await refundCoins(sql, ann.id, order, T0 + HOUR, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
    const coins = await coinsOf(sql, ann.id);
    // Weeks later the money still hasn't come, so the player goes to the bank (the dispute opened after the Refund).
    expect(await chargeback(sql, { session: "cs_test_owe0000001" }, T0 + 20 * DAY, "dp_1", T0 + 20 * DAY - MIN)).toEqual({ ok: true, taken: price(STORM), closed: false });
    expect(await countsOf(sql, ann.id)).toMatchObject({ chargebacks: 0, refund_count: 1, closed_at: null });
    expect(await coinsOf(sql, ann.id)).toBe(coins - price(STORM));
    expect(await rowOf(sql, "cs_test_owe0000001")).toMatchObject({ status: "disputed", remaining: 0 });
    expect(db.prepare("SELECT kind, coins, status FROM refunds ORDER BY created_at").all()).toEqual([
      { kind: "coins", coins: 520 - price(STORM), status: "void" },
      { kind: "chargeback", coins: price(STORM), status: "lost" },
    ]);
    expect((await profile(sql, ann)).chargebackNotice).toBeUndefined();
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
    // (A part refund whose money went still counts: the next test.)
  });

  it("R6 (the review of #1192, S3): a Refund pressed after the bank's dispute opened failed because of it, so the dispute is a chargeback as any other", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const order = await buy(sql, ann, 520, "cs_test_race000002");
    expect(await buyItem(sql, ann.id, STORM, T0 + MIN)).toMatchObject({ ok: true });
    // The dispute opens at the bank (Stripe has it, our webhook not yet), then the player taps Refund: Stripe refuses a refund on a
    // disputed charge, so the money fails and the row stays pending.
    const opened = T0 + HOUR - MIN;
    expect(await refundCoins(sql, ann.id, order, T0 + HOUR, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
    const coins = await coinsOf(sql, ann.id);
    expect(await chargeback(sql, { session: "cs_test_race000002" }, T0 + HOUR + MIN, "dp_1", opened)).toEqual({ ok: true, taken: price(STORM), closed: false });
    expect(await countsOf(sql, ann.id)).toMatchObject({ chargebacks: 1 });
    expect(await coinsOf(sql, ann.id)).toBe(coins - price(STORM));
    expect(db.prepare("SELECT kind, status FROM refunds ORDER BY created_at").all()).toEqual([
      { kind: "coins", status: "void" },
      { kind: "chargeback", status: "lost" },
    ]);
    expect((await profile(sql, ann)).chargebackNotice).toBeDefined();
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a Refund in full pressed after the dispute opened counts too, with 0 coins to take; the chargeback records the whole price, its voided refund's included (the delta review of #1192, Nit 1 and Nit 3)", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const order = await buy(sql, ann, 520, "cs_test_full000001");
    const cents = (await sql.first<{ cents: number }>("SELECT cents FROM purchases WHERE session_id = ?", "cs_test_full000001"))!.cents;
    // (Nothing spent: the Refund takes the whole pack back and marks the purchase refunded, while Stripe refuses the money.)
    expect(await refundCoins(sql, ann.id, order, T0 + HOUR, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
    expect(await chargeback(sql, { session: "cs_test_full000001" }, T0 + HOUR + MIN, "dp_1", T0 + 30 * MIN)).toEqual({ ok: true, taken: 0, closed: false });
    expect(await countsOf(sql, ann.id)).toMatchObject({ chargebacks: 1 });
    expect(db.prepare("SELECT kind, cents, coins, status FROM refunds ORDER BY created_at").all()).toEqual([
      { kind: "coins", cents, coins: 520, status: "void" },
      { kind: "chargeback", cents, coins: 0, status: "lost" },
    ]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
    // (`opened` is required, in milliseconds (the delta review's S2): left out, every pending refund would pass as one pressed before.)
    // @ts-expect-error: the dispute's time can't be left out
    void (() => chargeback(sql, { session: "cs_test_full000001" }, T0, "dp_1"));
  });

  it("a refund whose money failed is sent again by the schedule inside Stripe's 24 hours, once; never after, nor once its purchase is disputed", async () => {
    const { sql, db } = await world();
    const bo = await signedIn(sql, "bo@example.com");
    const failing: SendRefund = async () => ({ ok: false });
    const sent: string[] = [];
    const sending: SendRefund = async (r) => (sent.push(`${r.key} ${r.cents}`), { ok: true, ref: `re_${sent.length}` });
    const a = await buy(sql, bo, 200, "cs_test_retry00001");
    const b = await buy(sql, bo, 520, "cs_test_retry00002", T0 + MIN);
    expect(await refundCoins(sql, bo.id, a, T0 + HOUR, failing)).toMatchObject({ sent: false });
    expect(await refundCoins(sql, bo.id, b, T0 + HOUR, failing)).toMatchObject({ sent: false });
    // Still failing: nothing changes, both wait.
    expect(await retryRefunds(sql, T0 + 2 * HOUR, failing)).toBe(0);
    // The first one past PAYMENTS.refundRetryHours waits for support; the other goes, with its tax, by the same key, once.
    await db.prepare("UPDATE refunds SET created_at = ? WHERE session_id = 'cs_test_retry00001'").run(T0 + HOUR - PAYMENTS.refundRetryHours * HOUR);
    expect(await retryRefunds(sql, T0 + 2 * HOUR, sending)).toBe(1);
    expect(sent).toEqual([`cs_test_retry00002:coins ${499 + 12}`]);
    expect(await retryRefunds(sql, T0 + 3 * HOUR, sending)).toBe(0);
    expect(db.prepare("SELECT session_id, status, stripe_ref FROM refunds ORDER BY session_id").all()).toEqual([
      { session_id: "cs_test_retry00001", status: "pending", stripe_ref: null },
      { session_id: "cs_test_retry00002", status: "sent", stripe_ref: "re_1" },
    ]);
    // Disputed meanwhile: void, never sent.
    const c = await buy(sql, bo, 200, "cs_test_retry00003", T0 + 2 * MIN);
    await sql.run("UPDATE users SET hold_until = NULL WHERE id = ?", bo.id);
    expect(await refundCoins(sql, bo.id, c, T0 + 4 * HOUR, failing)).toMatchObject({ sent: false });
    await chargeback(sql, { session: "cs_test_retry00003" }, T0 + 5 * HOUR, null, T0 + 5 * HOUR);
    expect(await retryRefunds(sql, T0 + 6 * HOUR, sending)).toBe(0);
    expect(db.prepare("SELECT status FROM refunds WHERE session_id = 'cs_test_retry00003' AND kind = 'coins'").get()).toEqual({ status: "void" });
  });

  it("after a refund of part of it: only the coins not refunded already", async () => {
    const { sql } = await world();
    const ol = await signedIn(sql, "ol@example.com");
    await earn(sql, ol.id, 1000);
    const order = await buy(sql, ol, 520, "cs_test_ol_1");
    // Earned first: 1000 earned, then 0 of the purchase's for a 300 item. Make the purchase partly spent: 1000 + 350 more.
    for (const item of [HELLFIRE, VOID, STORM]) expect(await buyItem(sql, ol.id, item, T0 + 1)).toMatchObject({ ok: true });
    const left = (await rowOf(sql, "cs_test_ol_1"))!.remaining;
    expect(left).toBe(520 - (price(HELLFIRE) + price(VOID) + price(STORM) - 1000));
    expect(await refundCoins(sql, ol.id, order, T0 + 2, money().send)).toMatchObject({ ok: true, coins: left });
    expect(await chargeback(sql, { session: "cs_test_ol_1" }, T0 + 3, null, T0 + 3)).toEqual({ ok: true, taken: 520 - left, closed: false });
    expect(await coinsOf(sql, ol.id)).toBe(-(520 - left));
    expect(await countsOf(sql, ol.id)).toMatchObject({ refund_count: 2, chargebacks: 1 });
    expect(await ledgerMismatches(sql, ol.id)).toEqual([]);
  });

  it("the 2nd closes the account: its sessions ended, buying greyed, its sign-in refused (closedSignIn); another account untouched", async () => {
    const { sql, db } = await world();
    const g = await createGuest(sql, T0, "Pia");
    // (Its one session is the guest's, now the account's.)
    const pia = await signInWithIdentity(sql, g.user, "email", "pia@example.com", {}, T0);
    await answerBand(sql, pia.id, "18+", "US", T0);
    const qu = await signedIn(sql, "qu@example.com");
    await buy(sql, pia, 200, "cs_test_pia_1");
    await buy(sql, pia, 200, "cs_test_pia_2");
    await buy(sql, qu, 200, "cs_test_qu_1");
    expect(db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(pia.id)).toEqual({ n: 1 });
    expect(await chargeback(sql, { session: "cs_test_pia_1" }, T0 + 1, null, T0 + 1)).toEqual({ ok: true, taken: 200, closed: false });
    expect(await chargeback(sql, { session: "cs_test_pia_2" }, T0 + 2, null, T0 + 2)).toEqual({ ok: true, taken: 200, closed: true });
    expect(await countsOf(sql, pia.id)).toMatchObject({ chargebacks: 2, refund_count: 2, closed_at: T0 + 2, closed_reason: "chargebacks" });
    expect(db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(pia.id)).toEqual({ n: 0 });
    expect((await buyStatus(sql, pia.id, "US", T0 + 3)).line).toBe(BUY_LINES.closed);
    expect(await closedSignIn(sql, "email", "pia@example.com")).not.toBeNull();
    expect(await closedSignIn(sql, "email", "qu@example.com")).toBeNull();
    expect(await closedSignIn(sql, "google", "g-sub-unknown", "pia@example.com")).not.toBeNull();
    // A session made after the closing batch (a sign-in that passed closedSignIn just before it, an admin's test account, a resident)
    // counts for nothing: a closed account's session never signs a request in (the review's finding 6).
    const late = await createSession(sql, pia.id, T0 + 3);
    expect(await userFromToken(sql, late, T0 + 4)).toBeNull();
    expect((await userFromToken(sql, await createSession(sql, qu.id, T0 + 3), T0 + 4))?.id).toBe(qu.id);
    // (The sign-in's own refusal, through the whole Worker: ban-sign-in.test.ts, "a closed account can't sign in".)
    expect(await coinsOf(sql, qu.id)).toBe(200);
    expect(await countsOf(sql, qu.id)).toMatchObject({ chargebacks: 0, closed_at: null });
  });

  it("a dispute on a purchase refunded in full already (by the player or by support): recorded and marked disputed, but never a chargeback (no count, no hold, no message, never closing); once", async () => {
    const { sql, db } = await world();
    const vera = await signedIn(sql, "vera@example.com");
    // Two packs refunded with the button, and a third by support, then the bank asked about each while "5 to 10 days" ran.
    const [o1, o2, o3] = [await buy(sql, vera, 200, "cs_test_vera_1"), await buy(sql, vera, 200, "cs_test_vera_2"), await buy(sql, vera, 520, "cs_test_vera_3")];
    expect(await refundCoins(sql, vera.id, o1, T0 + 1, money().send)).toMatchObject({ ok: true, coins: 200 });
    expect(await refundCoins(sql, vera.id, o2, T0 + 2, money().send)).toMatchObject({ ok: true, coins: 200 });
    expect(await claimRefund(sql, o3, T0 + 3, money().send)).toMatchObject({ ok: true, coins: 520 });
    const before = await countsOf(sql, vera.id);
    expect(before).toMatchObject({ refund_count: 3, chargebacks: 0, closed_at: null });
    for (const [i, session] of ["cs_test_vera_1", "cs_test_vera_2", "cs_test_vera_3"].entries())
      expect(await chargeback(sql, { paymentIntent: `pi_${session}` }, T0 + 10 + i, `dp_vera_${i}`, T0 + 10 + i)).toEqual({ ok: true, taken: 0, closed: false });
    // Nothing counted: the refunds' own counts stand, no chargeback, the hold no longer than the refunds made it, the account open and
    // signed in, and no message.
    expect(await countsOf(sql, vera.id)).toEqual(before);
    expect(db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(vera.id)).toEqual({ n: 1 });
    expect((await profile(sql, vera)).chargebackNotice).toBeUndefined();
    expect(await closedSignIn(sql, "email", "vera@example.com")).toBeNull();
    // Recorded: each purchase disputed, a chargeback row with the price the bank takes back again (lost: never fought), no coins.
    for (const session of ["cs_test_vera_1", "cs_test_vera_2", "cs_test_vera_3"]) expect((await rowOf(sql, session))?.status).toBe("disputed");
    expect(db.prepare("SELECT session_id, cents, coins, stripe_ref, status FROM refunds WHERE kind = 'chargeback' ORDER BY session_id").all()).toEqual([
      { session_id: "cs_test_vera_1", cents: 199, coins: 0, stripe_ref: "dp_vera_0", status: "lost" },
      { session_id: "cs_test_vera_2", cents: 199, coins: 0, stripe_ref: "dp_vera_1", status: "lost" },
      { session_id: "cs_test_vera_3", cents: 499, coins: 0, stripe_ref: "dp_vera_2", status: "lost" },
    ]);
    expect(await coinsOf(sql, vera.id)).toBe(0);
    expect(await ledgerMismatches(sql, vera.id)).toEqual([]);
    // Once: the same event again changes nothing.
    expect(await chargeback(sql, { session: "cs_test_vera_1" }, T0 + 20, "dp_vera_0", T0 + 20)).toEqual({ ok: true, before: true });
    expect(db.prepare("SELECT COUNT(*) AS n FROM refunds WHERE kind = 'chargeback'").get()).toEqual({ n: 3 });
    // (A part refund's dispute still counts: "after a refund of part of it", above.)
  });

  it("a deleted account's kept purchase: only its record (no ledger, no account), once", async () => {
    const { sql, db } = await world();
    const ro = await signedIn(sql, "ro@example.com");
    await buy(sql, ro, 200, "cs_test_ro_1");
    await deleteAccount(sql, ro, T0 + 1);
    const legs = (db.prepare("SELECT COUNT(*) AS n FROM ledger").get() as { n: number }).n;
    expect(await chargeback(sql, { session: "cs_test_ro_1" }, T0 + 2, null, T0 + 2)).toEqual({ ok: true, taken: 0, closed: false });
    expect(await chargeback(sql, { session: "cs_test_ro_1" }, T0 + 3, null, T0 + 3)).toEqual({ ok: true, before: true });
    expect(db.prepare("SELECT status FROM purchases WHERE session_id = 'cs_test_ro_1'").get()).toEqual({ status: "disputed" });
    expect(db.prepare("SELECT kind, coins, status FROM refunds WHERE session_id = 'cs_test_ro_1'").all()).toEqual([{ kind: "chargeback", coins: 0, status: "lost" }]);
    expect((db.prepare("SELECT op_id FROM refunds WHERE session_id = 'cs_test_ro_1'").get() as { op_id: string }).op_id).toMatch(/^deleted:[0-9a-f]{24}$/);
    expect((db.prepare("SELECT COUNT(*) AS n FROM ledger").get() as { n: number }).n).toBe(legs);
  });
});

describe("the hold and the chargebacks follow the person (Dec 3, the money review's issue 4 and its probes 3a and 3b)", () => {
  const send: SendRefund = async () => ({ ok: true, ref: "re_1" });
  it("held after 3 refunds: Delete account, then the same email (any spelling) or its Google id, is still held, until the hold's own end", async () => {
    const { sql } = await world();
    let ann = await signedIn(sql, "ann@example.com");
    ann = await signInWithIdentity(sql, ann, "google", "g-ann", {}, T0);
    for (let i = 0; i < 3; i++) {
      const order = await buy(sql, ann, 200, `cs_test_refund000${i}`, T0 + i * MIN);
      expect(await refundCoins(sql, ann.id, order, T0 + i * MIN + 1, send)).toMatchObject({ ok: true });
    }
    const held = (await countsOf(sql, ann.id))!;
    expect(held).toMatchObject({ refund_count: 3, chargebacks: 0 });
    expect((await buyStatus(sql, ann.id, "US", T0 + HOUR)).held).toBe(true);
    await deleteAccount(sql, ann, T0 + HOUR);
    // (Kept hashed, with no account: the counts and the hold's end, once a kind.)
    expect(await sql.all("SELECT kind, refund_count, chargebacks, hold_until, at FROM payment_counts ORDER BY kind")).toEqual([
      { kind: "email", refund_count: 3, chargebacks: 0, hold_until: held.hold_until, at: T0 + HOUR },
      { kind: "google", refund_count: 3, chargebacks: 0, hold_until: held.hold_until, at: T0 + HOUR },
    ]);
    // The same email, spelled another way: held again (so no age is asked), the count as it was, and the kept rows taken back.
    const again = await signInWithIdentity(sql, (await createGuest(sql, T0 + 2 * HOUR, "Player")).user, "email", "Ann+new@Example.com", {}, T0 + 2 * HOUR);
    expect(await countsOf(sql, again.id)).toMatchObject({ refund_count: 3, hold_until: held.hold_until });
    expect(await buyStatus(sql, again.id, "US", T0 + 2 * HOUR)).toMatchObject({ held: true, line: BUY_LINES.held });
    // (The Google id's row waits for a sign-in with it: this account has none.)
    expect(await sql.all("SELECT kind FROM payment_counts")).toEqual([{ kind: "google" }]);
    // Its next refund is the 4th: a new 90 days from it.
    expect(await answerBand(sql, again.id, "18+", "US", held.hold_until!)).toMatchObject({ ok: true });
    const order = await buy(sql, again, 200, "cs_test_refund0009", held.hold_until! + MIN);
    expect(await refundCoins(sql, again.id, order, held.hold_until! + MIN + 1, send)).toMatchObject({ ok: true });
    expect(await countsOf(sql, again.id)).toMatchObject({ refund_count: 4, hold_until: held.hold_until! + MIN + 1 + PAYMENTS.hold.days * 86_400_000 });
    // (The Google id alone brings them back too, after this account is deleted in its turn.)
    await deleteAccount(sql, again, held.hold_until! + 2 * HOUR);
    const viaGoogle = await signInWithIdentity(sql, (await createGuest(sql, held.hold_until! + 3 * HOUR, "Player")).user, "google", "g-ann", {}, held.hold_until! + 3 * HOUR);
    expect(await countsOf(sql, viaGoogle.id)).toMatchObject({ refund_count: 3 });
  });

  it("one chargeback, Delete account, the same email again: the next chargeback is the 2nd and closes; its message isn't shown again", async () => {
    const { sql } = await world();
    let ann = await signedIn(sql, "ann@example.com");
    await buy(sql, ann, 6550, "cs_test_cb00000001");
    expect(await chargeback(sql, { session: "cs_test_cb00000001" }, T0 + HOUR, null, T0 + HOUR)).toMatchObject({ ok: true, taken: 6550 });
    expect((await countsOf(sql, ann.id))?.chargebacks).toBe(1);
    await deleteAccount(sql, ann, T0 + 2 * HOUR);
    ann = await signedIn(sql, "ann@example.com", T0 + 3 * HOUR);
    expect(await countsOf(sql, ann.id)).toMatchObject({ chargebacks: 1, refund_count: 1, closed_at: null });
    expect((await profile(sql, ann)).chargebackNotice).toBeFalsy();
    await buy(sql, ann, 6550, "cs_test_cb00000002", T0 + 3 * HOUR);
    expect(await chargeback(sql, { session: "cs_test_cb00000002" }, T0 + 4 * HOUR, null, T0 + 4 * HOUR)).toMatchObject({ ok: true, closed: true });
  });

  it("nothing kept for an account with nothing to keep; kept rows go after PAYMENTS.closed.barYears and are then ignored", async () => {
    const { sql } = await world();
    const bo = await signedIn(sql, "bo@example.com");
    await deleteAccount(sql, bo, T0);
    expect(await sql.first("SELECT COUNT(*) AS n FROM payment_counts")).toEqual({ n: 0 });
    // (A kept row older than barYears: a new account doesn't take it back.)
    let cy = await signedIn(sql, "cy@example.com");
    const order = await buy(sql, cy, 200, "cs_test_old0000001");
    expect(await refundCoins(sql, cy.id, order, T0 + 1, send)).toMatchObject({ ok: true });
    await deleteAccount(sql, cy, T0 + HOUR);
    const later = T0 + HOUR + PAYMENTS.closed.barYears * 365 * 86_400_000 + 1;
    cy = await signedIn(sql, "cy@example.com", later);
    expect(await countsOf(sql, cy.id)).toMatchObject({ refund_count: 0 });
  });
});

describe("a debt follows the person, as the counts do (Dec 23)", () => {
  /** Three effects bought with a pack that's then charged back: the balance goes below zero. Answers the account and what it owes. */
  async function owing(sql: Sql, email = "ann@example.com", google = false) {
    let ann = await signedIn(sql, email);
    if (google) ann = await signInWithIdentity(sql, ann, "google", "g-ann", {}, T0);
    const session = `cs_test_debt_${email.split("@")[0]}`;
    await buy(sql, ann, 1100, session);
    let spent = 0;
    for (const id of [STORM, EMERALD, HELLFIRE]) {
      expect(await buyItem(sql, ann.id, id, T0 + 1)).toMatchObject({ ok: true });
      spent += price(id);
    }
    expect(await chargeback(sql, { session }, T0 + HOUR, null, T0 + HOUR)).toMatchObject({ ok: true, taken: 1100 });
    expect(await coinsOf(sql, ann.id)).toBe(-spent);
    return { ann, owed: spent };
  }
  const guest = async (sql: Sql, now: number) => (await createGuest(sql, now, "Player")).user;
  /** The same person's new account, by email (its age band isn't asked while it's below zero). */
  const back = async (sql: Sql, now: number, email = "ann@example.com") => signInWithIdentity(sql, await guest(sql, now), "email", email, {}, now);

  it("a deleted account's balance below zero: a new account with the same email starts there and can't buy until it's earned back; taken once", async () => {
    const { sql } = await world();
    const { ann, owed } = await owing(sql);
    await deleteAccount(sql, ann, T0 + 2 * HOUR);
    const again = await back(sql, T0 + 3 * HOUR, "Ann+new@Example.com");
    expect(await coinsOf(sql, again.id)).toBe(-owed);
    expect(await buyStatus(sql, again.id, "US", T0 + 3 * HOUR)).toMatchObject({ line: BUY_LINES.belowZero });
    expect(await ledgerMismatches(sql, again.id)).toEqual([]);
    // Another sign-in, and two at once: not taken again.
    await Promise.all([1, 2].map(() => signInWithIdentity(sql, null, "email", "ann@example.com", {}, T0 + 4 * HOUR)));
    expect(await coinsOf(sql, again.id)).toBe(-owed);
    // Coins earned pay it back. What's still owed follows a second delete.
    await earn(sql, again.id, 100);
    await deleteAccount(sql, again, T0 + 5 * HOUR);
    const third = await back(sql, T0 + 6 * HOUR);
    expect(await coinsOf(sql, third.id)).toBe(100 - owed);
    await earn(sql, third.id, owed);
    expect(await coinsOf(sql, third.id)).toBe(100);
    expect((await buyStatus(sql, third.id, "US", T0 + 6 * HOUR)).line).toBeNull();
    expect(await ledgerMismatches(sql, third.id)).toEqual([]);
  });

  it("two first sign-ins at once take it once; a guest's coins count toward it", async () => {
    const { sql } = await world();
    const { ann, owed } = await owing(sql);
    await deleteAccount(sql, ann, T0 + 2 * HOUR);
    const g = await guest(sql, T0 + 3 * HOUR);
    await earn(sql, g.id, 40);
    const [a, b] = await Promise.all([1, 2].map(() => signInWithIdentity(sql, g, "email", "ann@example.com", {}, T0 + 3 * HOUR)));
    expect(a!.id).toBe(b!.id);
    const had = a!.id === g.id ? 40 : 0;
    expect(await coinsOf(sql, a!.id)).toBe(had - owed);
    expect(await ledgerMismatches(sql, a!.id)).toEqual([]);
  });

  it("an account with an email and a Google id: whichever comes back first takes it, and the other owes nothing", async () => {
    const { sql } = await world();
    const { ann, owed } = await owing(sql, "ann@example.com", true);
    await deleteAccount(sql, ann, T0 + 2 * HOUR);
    const byEmail = await back(sql, T0 + 3 * HOUR);
    const byGoogle = await signInWithIdentity(sql, await guest(sql, T0 + 4 * HOUR), "google", "g-ann", {}, T0 + 4 * HOUR);
    expect(byGoogle.id).not.toBe(byEmail.id);
    expect([await coinsOf(sql, byEmail.id), await coinsOf(sql, byGoogle.id)]).toEqual([-owed, 0]);
    // (The counts follow both, as before.)
    expect([(await countsOf(sql, byEmail.id))?.chargebacks, (await countsOf(sql, byGoogle.id))?.chargebacks]).toEqual([1, 1]);
  });

  it("another account of the same mailbox deleted while its debt is coming back: that one's is kept for the next sign-in", async () => {
    const { sql } = await world();
    const { ann, owed } = await owing(sql);
    // (A second account by a Google id, its email the same mailbox under another spelling.)
    const two = await guest(sql, T0);
    await deleteAccount(sql, ann, T0 + 2 * HOUR);
    await sql.run("UPDATE users SET email = 'ann+two@example.com', google_sub = 'g-two' WHERE id = ?", two.id);
    await sql.run("INSERT INTO wallets (user_id, coins) VALUES (?1, ?2) ON CONFLICT (user_id) DO UPDATE SET coins = ?2", two.id, -owed - 500);
    let once = true;
    const between: Sql = {
      ...sql,
      async all<T>(...a: Parameters<Sql["all"]>) {
        const rows = await sql.all<T>(...a);
        if (once && String(a[0]).includes("FROM payment_counts")) {
          once = false;
          await deleteAccount(sql, (await sql.first<User>("SELECT * FROM users WHERE id = ?", two.id))!, T0 + 3 * HOUR);
        }
        return rows;
      },
    };
    const again = await signInWithIdentity(between, await guest(sql, T0 + 3 * HOUR), "email", "ann@example.com", {}, T0 + 3 * HOUR);
    expect(once).toBe(false);
    expect(await coinsOf(sql, again.id)).toBe(0);
    await signInWithIdentity(sql, null, "email", "ann@example.com", {}, T0 + 4 * HOUR);
    expect(await coinsOf(sql, again.id)).toBe(-owed - 500);
  });

  it("its email and its Google id signing in to two accounts at the same moment: one of the two takes it, the whole of it, once", async () => {
    const { sql } = await world();
    const { ann, owed } = await owing(sql, "ann@example.com", true);
    await deleteAccount(sql, ann, T0 + 2 * HOUR);
    const at = T0 + 3 * HOUR;
    const [g, h] = [await guest(sql, at), await guest(sql, at)];
    // (Each step of one waits for the other's, so both have read the debt before either takes it.)
    let waiting: (() => void)[] = [];
    const together: Sql = {
      ...sql,
      async all<T>(...a: Parameters<Sql["all"]>) {
        const rows = await sql.all<T>(...a);
        if (String(a[0]).includes("FROM payment_counts"))
          await new Promise<void>((go) => (waiting.push(go), waiting.length === 2 && (waiting.forEach((w) => w()), (waiting = []))));
        return rows;
      },
    };
    const [byEmail, byGoogle] = await Promise.all([signInWithIdentity(together, g, "email", "ann@example.com", {}, at), signInWithIdentity(together, h, "google", "g-ann", {}, at)]);
    expect(byEmail.id).not.toBe(byGoogle.id);
    const both = [await coinsOf(sql, byEmail.id), await coinsOf(sql, byGoogle.id)];
    expect(both.sort((a, b) => a - b)).toEqual([-owed, 0]);
    expect(await sql.first("SELECT COUNT(*) AS n FROM ledger WHERE reason = 'debt'")).toEqual({ n: 1 });
    expect(await sql.first("SELECT COUNT(*) AS n FROM payment_counts")).toEqual({ n: 0 });
    for (const id of [byEmail.id, byGoogle.id]) expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("a balance of zero or more is never kept; a debt goes with the kept row after PAYMENTS.closed.barYears", async () => {
    const { sql } = await world();
    const bo = await signedIn(sql, "bo@example.com");
    await earn(sql, bo.id, 500);
    await deleteAccount(sql, bo, T0 + 1);
    expect(await sql.first("SELECT COUNT(*) AS n FROM payment_counts")).toEqual({ n: 0 });
    const { ann } = await owing(sql);
    await deleteAccount(sql, ann, T0 + 2 * HOUR);
    const later = await back(sql, T0 + 2 * HOUR + PAYMENTS.closed.barYears * 365 * DAY + 1);
    expect(await coinsOf(sql, later.id)).toBe(0);
  });

  it("the dispute is won after all: the coins given back to the new account bring it to where it would have been", async () => {
    const { sql } = await world();
    const { ann, owed } = await owing(sql);
    await deleteAccount(sql, ann, T0 + 2 * HOUR);
    const again = await back(sql, T0 + 3 * HOUR);
    const me = (await ledgerAccount(sql, again.id))!;
    expect(await applyOp(sql, me, { id: "test:won", reason: "test", now: T0 + 4 * HOUR, legs: [leg.coins(again.id, 1100)] })).toBe("applied");
    expect(await coinsOf(sql, again.id)).toBe(1100 - owed);
    expect((await buyStatus(sql, again.id, "US", T0 + 4 * HOUR)).line).toBeNull();
  });
});

describe("a refund still on its way when its account is deleted (Dec 23)", () => {
  const failing: SendRefund = async () => ({ ok: false });
  const LATE = Date.UTC(2026, 11, 2, 23, 30);
  const day = (t: number) => t - (t % DAY);
  const refundRows = (sql: Sql) => sql.all<{ op_id: string; user_id: string; status: string; stripe_ref: string | null; created_at: number }>("SELECT op_id, user_id, status, stripe_ref, created_at FROM refunds");

  for (const [when, at] of [["at noon", T0], ["late in the day", LATE]] as const)
    it(`pressed ${when}: it's still sent, once, and then only its day is kept`, async () => {
      const { sql } = await world();
      const ann = await signedIn(sql, "ann@example.com", at - HOUR);
      const order = await buy(sql, ann, 200, "cs_test_pend00001", at - HOUR);
      expect(await refundCoins(sql, ann.id, order, at, failing)).toMatchObject({ ok: true, sent: false });
      await deleteAccount(sql, ann, at + MIN);
      const m = money();
      expect(await retryRefunds(sql, at + 15 * MIN, m.send)).toBe(1);
      expect(await retryRefunds(sql, at + 30 * MIN, m.send)).toBe(0);
      expect(m.calls.map((c) => c.key)).toEqual(["cs_test_pend00001:coins"]);
      // (The refund's own time goes to Stripe's check for one made by hand since, not the day's start.)
      expect(m.calls[0]!.since).toBe(at);
      expect(await stuckRefunds(sql, at + 3 * DAY)).toBe(0);
      expect(await refundRows(sql)).toEqual([{ op_id: expect.stringMatching(/^deleted:[0-9a-f]{24}$/), user_id: "deleted", status: "sent", stripe_ref: "re_1", created_at: day(at) }]);
    });

  it("deleted while the money is being sent: it's marked sent, with only its day, and never sent again (the player's refund and support's)", async () => {
    for (const kind of ["coins", "claim"] as const) {
      const { sql } = await world();
      const ann = await signedIn(sql, "ann@example.com", LATE - HOUR);
      const order = await buy(sql, ann, 200, "cs_test_pend00002", LATE - HOUR);
      const m = money();
      const deletes: SendRefund = async (r) => (await deleteAccount(sql, ann, LATE + 1), m.send(r));
      const done = kind === "coins" ? await refundCoins(sql, ann.id, order, LATE, deletes) : await claimRefund(sql, order, LATE, deletes);
      expect(done, kind).toMatchObject({ ok: true, sent: true });
      expect(await retryRefunds(sql, LATE + 15 * MIN, m.send), kind).toBe(0);
      expect(m.calls, kind).toHaveLength(1);
      expect(await refundRows(sql), kind).toMatchObject([{ user_id: "deleted", status: "sent", stripe_ref: "re_1", created_at: day(LATE) }]);
    }
  });

  it("settled by hand in Stripe's Dashboard, or void once the bank gave the money back: only its day is kept from then on", async () => {
    for (const how of ["by hand", "disputed"] as const) {
      const { sql } = await world();
      const ann = await signedIn(sql, "ann@example.com", LATE - HOUR);
      const order = await buy(sql, ann, 200, "cs_test_pend00003", LATE - HOUR);
      expect(await refundCoins(sql, ann.id, order, LATE, failing)).toMatchObject({ sent: false });
      await deleteAccount(sql, ann, LATE + MIN);
      expect((await refundRows(sql))[0], how).toMatchObject({ status: "pending", created_at: LATE });
      if (how === "by hand") expect(await dashboardRefund(sql, "pi_cs_test_pend00003", { id: "re_hand", amount: 211, created: (LATE + HOUR) / 1000 }, LATE + HOUR)).toMatchObject({ settled: "coins" });
      else expect(await chargeback(sql, { session: "cs_test_pend00003" }, LATE + HOUR, "dp_1", LATE + HOUR)).toMatchObject({ ok: true });
      const row = (await refundRows(sql)).find((r) => r.op_id.startsWith("deleted:") && r.status !== "lost")!;
      expect(row, how).toMatchObject({ status: how === "by hand" ? "sent" : "void", created_at: day(LATE) });
      const m = money();
      expect(await retryRefunds(sql, LATE + 2 * HOUR, m.send), how).toBe(0);
      expect(m.calls, how).toEqual([]);
    }
  });
});

describe("the email path: support refunds a purchase in full by the order number a player emailed", () => {
  it("at any age, spent coins too (below zero), refunded in full, one count toward the hold; once; typed any way; a deleted account's sale: the money and the record", async () => {
    const { sql, db } = await world();
    const sue = await signedIn(sql, "sue@example.com");
    const order = await buy(sql, sue, 520, "cs_test_sue_1");
    expect(await buyItem(sql, sue.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    const m = money();
    // 30 days on (past the player's own window), typed in lower case with spaces.
    const typed = order.toLowerCase().replace(/-/g, " ");
    expect(await claimRefund(sql, typed, T0 + 30 * DAY, m.send)).toEqual({ ok: true, coins: 520, cents: 499, sent: true });
    expect(await coinsOf(sql, sue.id)).toBe(-price(STORM));
    expect(await rowOf(sql, "cs_test_sue_1")).toEqual({ remaining: 0, status: "refunded", refunded_cents: 499 });
    expect(m.calls).toEqual([{ session: "cs_test_sue_1", paymentIntent: "pi_cs_test_sue_1", cents: 511, key: "cs_test_sue_1:claim", paid: 511 }]);
    expect(await countsOf(sql, sue.id)).toMatchObject({ refund_count: 1, chargebacks: 0 });
    expect((await shopState(sql, sue.id)).owned).toContain(STORM);
    expect(await ledgerMismatches(sql, sue.id)).toEqual([]);
    expect(await claimRefund(sql, order, T0 + 31 * DAY, m.send)).toEqual({ ok: false, message: REFUND_LINES.refunded });
    expect(await claimRefund(sql, "0000-0000-0000-0000-0000-0000", T0, m.send)).toMatchObject({ ok: false });
    expect(m.calls).toHaveLength(1);
    // After the player's own refund of the unspent part: the rest of the money and the spent coins.
    const tia = await signedIn(sql, "tia@example.com");
    const o2 = await buy(sql, tia, 520, "cs_test_tia_1");
    expect(await buyItem(sql, tia.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    expect(await refundCoins(sql, tia.id, o2, T0 + 2, money().send)).toMatchObject({ ok: true, coins: 220, cents: Math.floor((499 * 220) / 520) });
    expect(await claimRefund(sql, o2, T0 + 3, money().send)).toEqual({ ok: true, coins: 300, cents: 499 - Math.floor((499 * 220) / 520), sent: true });
    expect(await rowOf(sql, "cs_test_tia_1")).toEqual({ remaining: 0, status: "refunded", refunded_cents: 499 });
    expect(await coinsOf(sql, tia.id)).toBe(-300);
    expect(await countsOf(sql, tia.id)).toMatchObject({ refund_count: 2 });
    expect(await ledgerMismatches(sql, tia.id)).toEqual([]);
    // A deleted account's kept sale.
    const uma = await signedIn(sql, "uma@example.com");
    const o3 = await buy(sql, uma, 200, "cs_test_uma_1");
    await deleteAccount(sql, uma, T0 + 1);
    const legs = (db.prepare("SELECT COUNT(*) AS n FROM ledger").get() as { n: number }).n;
    expect(await claimRefund(sql, o3, T0 + 2, money().send)).toEqual({ ok: true, coins: 0, cents: 199, sent: true });
    expect(await claimRefund(sql, o3, T0 + 3, money().send)).toEqual({ ok: false, message: REFUND_LINES.refunded });
    expect((db.prepare("SELECT COUNT(*) AS n FROM ledger").get() as { n: number }).n).toBe(legs);
  });
  it("support's route (POST /api/admin/payments/refund): admins only, from the site itself; each refund logged with the admin's email and the order", async () => {
    const { sql, d1 } = await world();
    const wes = await signedIn(sql, "wes@example.com");
    const order = await buy(sql, wes, 200, "fake_wes_1");
    const admin = await signedIn(sql, "admin@example.com");
    const env = { DB: d1, ADMIN_EMAILS: "admin@example.com" };
    const call = async (u: User, body: unknown, origin = "https://hunchess.test") =>
      (await handleOpsAdmin(
        new Request("https://hunchess.test/api/admin/payments/refund", {
          method: "POST",
          headers: { cookie: `hc_session=${await createSession(sql, u.id, Date.now())}`, origin, "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
        env as never,
      ))!;
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      expect((await call(wes, { order })).status).toBe(404);
      // (A change from another site is refused before any route, by index.ts's one Origin check: accounts-audit.test.ts, Dec 3.)
      expect(log).not.toHaveBeenCalled();
      const r = await call(admin, { order: order.toLowerCase() });
      expect([r.status, await r.json()]).toEqual([200, { coins: 200, cents: 199, sent: true }]);
      expect(log.mock.calls.map((c) => String(c[0]))).toEqual([`support refund of order ${order} by admin:admin@example.com: 200 coins, 199 cents, sent`]);
      // A refusal moves nothing, so there's nothing to log.
      expect((await call(admin, { order })).status).toBe(409);
      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });
});

describe("the API: from this site, signed in", () => {
  it("refund, comment, return and the notice: refused from elsewhere, as not JSON, or for a guest; answers each refusal's line", async () => {
    const { sql, d1 } = await world();
    const origin = "https://hunchess.com";
    const call = async (path: string, body: unknown, cookie: string, headers: Record<string, string> = { origin, "content-type": "application/json" }) =>
      (await handleAccountApi(new Request(origin + path, { method: "POST", headers: { ...headers, cookie }, body: JSON.stringify(body) }), { DB: d1 } as never))!;
    const g = await createGuest(sql, Date.now(), "Sam");
    const sam = await signInWithIdentity(sql, g.user, "email", "sam@example.com", {}, Date.now());
    await answerBand(sql, sam.id, "18+", "US", Date.now());
    // (Its own session, as the API's sign-in gives one: signing a guest up in place ends the guest's, the review of #1193's S1.)
    const cookie = `hc_session=${await createSession(sql, sam.id, Date.now())}`;
    const order = await buy(sql, sam, 200, "cs_test_sam_1", Date.now());
    expect((await call("/api/buy/refund", { order }, cookie, { origin })).status).toBe(415);
    const guest = await createGuest(sql, Date.now(), "Gus");
    const gr = await call("/api/buy/refund", { order }, `hc_session=${guest.token}`);
    expect([gr.status, await gr.json()]).toEqual([403, { message: REFUND_LINES.guest }]);
    const r = await call("/api/buy/refund", { order }, cookie);
    expect([r.status, await r.json()]).toEqual([200, { coins: 200, cents: 199 }]);
    const again = await call("/api/buy/refund", { order }, cookie);
    expect([again.status, await again.json()]).toEqual([409, { message: REFUND_LINES.refunded }]);
    expect((await call("/api/buy/refund/comment", { order, comment: "Fun game" }, cookie)).status).toBe(200);
    const empty = await call("/api/buy/refund/comment", { order, comment: "" }, cookie);
    expect([empty.status, await empty.json()]).toEqual([400, { message: REFUND_LINES.commentEmpty }]);
    const ret = await call("/api/buy/return", { item: STORM }, cookie);
    expect([ret.status, await ret.json()]).toEqual([409, { message: REFUND_LINES.notOwned }]);
    expect((await call("/api/buy/notice", {}, cookie)).status).toBe(200);
    // The Purchases page's read: each purchase's Refund, and the returns.
    const me = await ledgerAccount(sql, sam.id);
    expect(me).not.toBeNull();
    const list = await (await handleAccountApi(new Request(`${origin}/api/buy/purchases`, { headers: { cookie } }), { DB: d1 } as never))!.json();
    expect(list).toMatchObject({ coins: 0, refundable: 0, returns: { left: 2, items: [] }, purchases: [{ status: "refunded", refund: null, refundLine: REFUND_LINES.refunded }] });
  });
});
