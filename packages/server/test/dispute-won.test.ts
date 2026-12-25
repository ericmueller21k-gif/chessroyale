import { afterEach, describe, expect, it, vi } from "vitest";
import { PAYMENTS, shopItem } from "@chessroyale/core";
import { buyItem, createGuest, createSession, ensureSchema, grantReward, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { accountDownload, deleteAccount, eraseClosed } from "../src/account-data.ts";
import { ledgerCheck } from "../src/ledger.ts";
import { PAY_LINES, eraseAccount, handlePaymentsAdmin, reopen, takeCoins, undoOrder, undoRefusal } from "../src/payments-admin.ts";
import { chargeback, claimRefund, closedBefore, closedSignIn, creditPurchase, dashboardRefund, holdCount, orderNumber, purchaseList, refundCoins, type SendRefund } from "../src/purchases.ts";
import type { AskDisputes } from "../src/stripe.ts";
import { answerBand, buyStatus, recordCheckout } from "./buying.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * A chargeback the bank decided in our favor, undone by an admin (Dec 25; docs/decisions/2026-12-25-dispute-won.md; purchases.ts
 * undoChargeback, payments-admin.ts undoOrder), and coins given by mistake taken back (takeCoins). What the webhook does about a dispute
 * after its undo: stripe.test.ts. Every test ends with the daily ledger check.
 */

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return { ...real, SHOP_FREE: false, PAYMENTS: { ...real.PAYMENTS, live: true } };
});

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 25, 12, 0);
const ERIC = "admin:eric@example.com";
const WHY = "The buyer withdrew it";
const STORM = "king-storm";
const PRICE = shopItem(STORM)!.price;
const won: AskDisputes = async () => [{ id: "dp_1", status: "won" }];

let checked: Sql | null = null;
afterEach(async () => {
  vi.useRealTimers();
  if (checked) expect(await ledgerCheck(checked, 50)).toEqual([]);
  checked = null;
});
async function world() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  checked = sql;
  return { sql, db, d1 };
}
async function signedIn(sql: Sql, email: string, now = T0) {
  const user = await signInWithIdentity(sql, (await createGuest(sql, now, email.split("@")[0]!)).user, "email", email, {}, now);
  expect(await answerBand(sql, user.id, "18+", "US", now)).toMatchObject({ ok: true });
  return user;
}
/** A pack bought and paid (tax 12 cents). Answers its order number. */
async function buy(sql: Sql, user: User, coins: number, session: string, now = T0): Promise<string> {
  const p = PAYMENTS.packs.find((x) => x.coins === coins)!;
  expect(await recordCheckout(sql, user, p.id, session, now - 60_000, "US", false)).toMatchObject({ ok: true });
  expect(await creditPurchase(sql, { id: session, paid: true, subtotalCents: p.cents, taxCents: 12, currency: "usd", paymentIntent: `pi_${session}`, cardCountry: "US" }, now)).toMatchObject({ ok: true });
  return orderNumber(session);
}
const charged = (sql: Sql, session: string, now: number, opened = now) => chargeback(sql, { session }, now, `dp_${session}`, opened);
const undo = (sql: Sql, user: string, order: string, now: number, send?: SendRefund, ask = won, by = ERIC) => undoOrder(sql, by, user, order, WHY, now, ask, send);
const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
const purchase = (sql: Sql, session: string) => sql.first<{ status: string; remaining: number }>("SELECT status, remaining FROM purchases WHERE session_id = ?", session);
const row = (sql: Sql, session: string) => sql.all<{ kind: string; status: string; coins: number }>("SELECT kind, status, coins FROM refunds WHERE session_id = ? ORDER BY created_at, op_id", session);
const account = (sql: Sql, id: string) =>
  sql.first<{ refund_count: number; chargebacks: number; hold_until: number | null; closed_at: number | null; closed_reason: string | null }>("SELECT refund_count, chargebacks, hold_until, closed_at, closed_reason FROM users WHERE id = ?", id);
const logOf = (sql: Sql, id: string) => sql.all<{ by: string; action: string; detail: string; reason: string | null }>("SELECT by, action, detail, reason FROM payments_log WHERE user_id = ? ORDER BY id", id);
/** Strikes toward the hold that aren't chargebacks, as refunds count them. */
const strikes = async (sql: Sql, id: string, n: number, now: number) => {
  for (let i = 0; i < n; i++) await sql.batch([holdCount(id, now + i)]);
};
/** The money side: every call, and whether it goes. */
function money(works = true) {
  const calls: Parameters<SendRefund>[0][] = [];
  const send: SendRefund = async (r) => (calls.push(r), works ? { ok: true, ref: `re_${calls.length}` } : { ok: false });
  return { calls, send };
}
/** `sql` with `then` run once just before the next batch: a change landing between the undo's read and its write. */
function beforeBatch(sql: Sql, then: () => Promise<unknown>): Sql {
  let armed = true;
  return { run: sql.run, first: sql.first, all: sql.all, batch: async (s) => (armed && ((armed = false), await then()), sql.batch(s)) };
}

/** `sql` with `then` run once just before undoChargeback reads the purchase again, its plan already made. */
function betweenReads(sql: Sql, then: () => Promise<unknown>): Sql {
  let reads = 0;
  const first: Sql["first"] = async (q, ...p) => {
    if (/FROM purchases WHERE session_id = \?$/.test(q) && ++reads === 3) await then();
    return sql.first(q, ...p);
  };
  return { run: sql.run, first, all: sql.all, batch: sql.batch };
}

describe("Undo chargeback", () => {
  it("gives back exactly the coins it took, the unspent ones to the purchase, takes it off the count, and leaves nothing on the buyer's page", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const order = await buy(sql, ann, 520, "cs_test_ann_1");
    expect(await buyItem(sql, ann.id, STORM, T0 + 1)).toMatchObject({ ok: true });
    expect(await charged(sql, "cs_test_ann_1", T0 + 2)).toMatchObject({ ok: true, taken: 520 });
    expect(await coinsOf(sql, ann.id)).toBe(-PRICE);
    // (Coins earned meanwhile stay the buyer's.)
    await grantReward(sql, ann.id, 50, 0, undefined, T0 + 3);

    expect(await undo(sql, ann.id, order, T0 + DAY)).toBe(`Undid the chargeback of order ${order}: 520 coins given back; 0 chargebacks and 0 refunds and chargebacks counted now.`);
    expect(await coinsOf(sql, ann.id)).toBe(520 - PRICE + 50);
    expect(await purchase(sql, "cs_test_ann_1")).toEqual({ status: "paid", remaining: 520 - PRICE });
    expect(await row(sql, "cs_test_ann_1")).toEqual([{ kind: "chargeback", status: "won", coins: 520 }]);
    expect(await account(sql, ann.id)).toMatchObject({ refund_count: 0, chargebacks: 0, hold_until: null, closed_at: null });
    // The buyer's page: paid, and refundable as it was before.
    const list = await purchaseList(sql, ann.id, T0 + DAY);
    expect(list.purchases[0]).toMatchObject({ status: "paid", refundLine: null, refund: { coins: 520 - PRICE } });
    // The reason is the admins' alone; the download says what and when.
    expect(await logOf(sql, ann.id)).toEqual([{ by: ERIC, action: "undo chargeback", detail: `order ${order}: 520 coins given back; 0 chargebacks and 0 refunds and chargebacks counted now`, reason: WHY }]);
    const file = JSON.stringify(await accountDownload(sql, ann, T0 + DAY));
    expect(file).toContain("undo chargeback");
    expect(file).not.toContain(WHY);
  });

  it("only while Stripe says the bank closed every dispute of the payment in our favor", async () => {
    const line = (...s: string[]) => undoRefusal(s.map((status) => ({ status })));
    expect(undoRefusal(null)).toBe(PAY_LINES.noAnswer);
    for (const s of ["needs_response", "under_review", "appeal_under_review", "something_new"]) expect([line(s), line("won", s)], s).toEqual([PAY_LINES.stillOpen, PAY_LINES.stillOpen]);
    expect([line("lost"), line("won", "lost")]).toEqual([PAY_LINES.lost, PAY_LINES.lost]);
    expect([line(), line("warning_closed"), line("prevented")]).toEqual([PAY_LINES.noneWon, PAY_LINES.noneWon, PAY_LINES.noneWon]);
    expect([line("won"), line("won", "won"), line("warning_closed", "won")]).toEqual([null, null, null]);

    const { sql } = await world();
    const bo = await signedIn(sql, "bo@example.com");
    const order = await buy(sql, bo, 520, "cs_test_bo_1");
    expect(await undo(sql, bo.id, order, T0 + 1)).toBe(PAY_LINES.notDisputed);
    await charged(sql, "cs_test_bo_1", T0 + 2);
    expect(await undo(sql, bo.id, order, T0 + 3, undefined, async () => null)).toBe(PAY_LINES.noAnswer);
    expect(await undo(sql, bo.id, order, T0 + 3, undefined, async () => [{ id: "dp_1", status: "lost" }])).toBe(PAY_LINES.lost);
    expect(await undoOrder(sql, ERIC, bo.id, order, " no ", T0 + 3, won)).toBe(PAY_LINES.why);
    const cy = await signedIn(sql, "cy@example.com");
    expect(await undo(sql, cy.id, order, T0 + 3)).toBe(PAY_LINES.notThis);
    expect([await coinsOf(sql, bo.id), (await purchase(sql, "cs_test_bo_1"))!.status, await logOf(sql, bo.id)]).toEqual([0, "disputed", []]);
  });

  it("once: two admins at once, a second press and a retry give the coins once, with one log row", async () => {
    const { sql } = await world();
    const di = await signedIn(sql, "di@example.com");
    const order = await buy(sql, di, 520, "cs_test_di_1");
    await charged(sql, "cs_test_di_1", T0 + 1);
    const both = await Promise.all([undo(sql, di.id, order, T0 + 2), undo(sql, di.id, order, T0 + 2, undefined, won, "admin:zoe@example.com")]);
    expect([both.filter((l) => l.startsWith("Undid the chargeback")).length, both.filter((l) => l === PAY_LINES.notDisputed).length]).toEqual([1, 1]);
    expect(await undo(sql, di.id, order, T0 + 3)).toBe(PAY_LINES.notDisputed);
    expect([await coinsOf(sql, di.id), (await logOf(sql, di.id)).length]).toEqual([520, 1]);
    // (The same dispute's word again takes nothing by itself here: the webhook asks Stripe first. Taken back for real, it's a new one, undone once too.)
    expect(await charged(sql, "cs_test_di_1", T0 + 4)).toMatchObject({ ok: true, taken: 520 });
    expect(await charged(sql, "cs_test_di_1", T0 + 5)).toEqual({ ok: true, before: true });
    expect(await account(sql, di.id)).toMatchObject({ refund_count: 1, chargebacks: 1 });
    expect(await undo(sql, di.id, order, T0 + 6)).toMatch(/^Undid/);
    expect([await coinsOf(sql, di.id), await account(sql, di.id)]).toEqual([520, expect.objectContaining({ refund_count: 0, chargebacks: 0 })]);
  });

  it("its one-time message: never shown once undone, and shown again for the next chargeback", async () => {
    const { sql } = await world();
    const ed = await signedIn(sql, "ed@example.com");
    const order = await buy(sql, ed, 520, "cs_test_ed_1");
    const due = async () => (await sql.first<{ n: number }>("SELECT chargebacks > chargeback_seen AS n FROM users WHERE id = ?", ed.id))!.n;
    await charged(sql, "cs_test_ed_1", T0 + 1);
    expect(await due()).toBe(1);
    await undo(sql, ed.id, order, T0 + 2);
    expect(await due()).toBe(0);
    await charged(sql, "cs_test_ed_1", T0 + 3);
    await sql.run("UPDATE users SET chargeback_seen = chargebacks WHERE id = ?", ed.id);
    await undo(sql, ed.id, order, T0 + 4);
    await charged(sql, "cs_test_ed_1", T0 + 5);
    expect(await due()).toBe(1);
  });

  it("the hold: lifted when this one set it; back to an earlier one's end; kept when a later one stands without it", async () => {
    const { sql } = await world();
    const held = PAYMENTS.hold.days * DAY;
    // The 3rd: it set the hold.
    const flo = await signedIn(sql, "flo@example.com");
    const a = await buy(sql, flo, 520, "cs_test_flo_1");
    await strikes(sql, flo.id, 2, T0);
    await charged(sql, "cs_test_flo_1", T0 + DAY);
    expect((await account(sql, flo.id))!.hold_until).toBe(T0 + DAY + held);
    expect(await undo(sql, flo.id, a, T0 + 2 * DAY)).toContain("the hold ended");
    expect(await account(sql, flo.id)).toMatchObject({ refund_count: 2, hold_until: T0 + 2 * DAY });
    expect((await buyStatus(sql, flo.id, "US", T0 + 2 * DAY)).held).toBe(false);
    // The 4th: the hold goes back to the 3rd's end, so a dispute withdrawn never frees anyone early.
    const gil = await signedIn(sql, "gil@example.com");
    const b = await buy(sql, gil, 520, "cs_test_gil_1");
    await strikes(sql, gil.id, 3, T0);
    await charged(sql, "cs_test_gil_1", T0 + 10 * DAY);
    await undo(sql, gil.id, b, T0 + 20 * DAY);
    expect(await account(sql, gil.id)).toMatchObject({ refund_count: 3, hold_until: T0 + 2 + held });
    // A 5th after it: its hold stays.
    const hal = await signedIn(sql, "hal@example.com");
    const c = await buy(sql, hal, 520, "cs_test_hal_1");
    await strikes(sql, hal.id, 3, T0);
    await charged(sql, "cs_test_hal_1", T0 + 10 * DAY);
    await strikes(sql, hal.id, 1, T0 + 15 * DAY);
    await undo(sql, hal.id, c, T0 + 20 * DAY);
    expect(await account(sql, hal.id)).toMatchObject({ refund_count: 4, hold_until: T0 + 15 * DAY + held });
    // The 3rd with a 4th after it: without this one there'd be too few for any hold.
    const ida = await signedIn(sql, "ida@example.com");
    const d = await buy(sql, ida, 520, "cs_test_ida_1");
    await strikes(sql, ida.id, 1, T0);
    await charged(sql, "cs_test_ida_1", T0 + DAY);
    await strikes(sql, ida.id, 1, T0 + 2 * DAY);
    await undo(sql, ida.id, d, T0 + 3 * DAY);
    expect(await account(sql, ida.id)).toMatchObject({ refund_count: 2, hold_until: T0 + 3 * DAY });
  });

  it("the closing: the account opens again and its email may buy, whichever of the two is undone; past its 90 days it stays closed", async () => {
    const { sql } = await world();
    for (const [i, first] of [true, false].entries()) {
      const email = `jo${i}@example.com`;
      const jo = await signedIn(sql, email);
      const orders = [await buy(sql, jo, 520, `cs_test_jo${i}_1`), await buy(sql, jo, 520, `cs_test_jo${i}_2`, T0 + 1)];
      await charged(sql, `cs_test_jo${i}_1`, T0 + DAY);
      expect(await charged(sql, `cs_test_jo${i}_2`, T0 + 2 * DAY)).toMatchObject({ closed: true });
      expect(await closedBefore(sql, { email, google_sub: null }, T0 + 2 * DAY)).toBe(true);
      expect(await undo(sql, jo.id, orders[first ? 0 : 1]!, T0 + 3 * DAY)).toContain("the account reopened");
      expect(await account(sql, jo.id)).toMatchObject({ chargebacks: 1, closed_at: null, closed_reason: null });
      expect([await closedSignIn(sql, "email", email), await closedBefore(sql, { email, google_sub: null }, T0 + 3 * DAY)]).toEqual([null, false]);
    }
    const kay = await signedIn(sql, "kay@example.com");
    await buy(sql, kay, 520, "cs_test_kay_1");
    const order = await buy(sql, kay, 520, "cs_test_kay_2", T0 + 1);
    await charged(sql, "cs_test_kay_1", T0 + DAY);
    await charged(sql, "cs_test_kay_2", T0 + 2 * DAY);
    const at90 = T0 + 2 * DAY + PAYMENTS.closed.keepDays * DAY;
    expect(await undo(sql, kay.id, order, at90)).toContain("the account stays closed");
    expect(await account(sql, kay.id)).toMatchObject({ chargebacks: 1, closed_at: T0 + 2 * DAY, closed_reason: "chargebacks" });
    expect(await coinsOf(sql, kay.id)).toBe(520);
  });

  it("the closing with three: undoing one of them leaves it closed, and undoing the one that closed a reopened account opens it", async () => {
    const { sql } = await world();
    const lea = await signedIn(sql, "lea@example.com");
    const orders: string[] = [];
    for (let i = 1; i <= 3; i++) orders.push(await buy(sql, lea, 520, `cs_test_lea_${i}`, T0 + i));
    for (let i = 1; i <= 3; i++) await charged(sql, `cs_test_lea_${i}`, T0 + i * DAY);
    expect(await undo(sql, lea.id, orders[1]!, T0 + 4 * DAY)).toContain("the account stays closed");
    expect(await account(sql, lea.id)).toMatchObject({ chargebacks: 2, closed_at: T0 + 2 * DAY });

    const mo = await signedIn(sql, "mo@example.com");
    const last: string[] = [];
    for (let i = 1; i <= 3; i++) last.push(await buy(sql, mo, 520, `cs_test_mo_${i}`, T0 + i));
    for (let i = 1; i <= 2; i++) await charged(sql, `cs_test_mo_${i}`, T0 + i * DAY);
    await reopen(sql, ERIC, mo.id, T0 + 3 * DAY);
    await charged(sql, "cs_test_mo_3", T0 + 4 * DAY);
    expect(await undo(sql, mo.id, last[2]!, T0 + 5 * DAY)).toContain("the account reopened");
    expect(await account(sql, mo.id)).toMatchObject({ chargebacks: 2, closed_at: null });
  });

  it("a refund made before the dispute: in full, only the records change; in part, the rest comes back; one that didn't count stays uncounted", async () => {
    const { sql } = await world();
    const ned = await signedIn(sql, "ned@example.com");
    const full = await buy(sql, ned, 520, "cs_test_ned_1");
    expect(await refundCoins(sql, ned.id, full, T0 + 1, money().send)).toMatchObject({ ok: true, coins: 520 });
    await charged(sql, "cs_test_ned_1", T0 + DAY);
    expect(await undo(sql, ned.id, full, T0 + 2 * DAY)).toContain("0 coins given back");
    expect([await coinsOf(sql, ned.id), await purchase(sql, "cs_test_ned_1"), (await account(sql, ned.id))!.refund_count]).toEqual([0, { status: "refunded", remaining: 0 }, 1]);

    const oz = await signedIn(sql, "oz@example.com");
    const part = await buy(sql, oz, 520, "cs_test_oz_1");
    await buyItem(sql, oz.id, STORM, T0 + 1);
    expect(await refundCoins(sql, oz.id, part, T0 + 2, money().send)).toMatchObject({ ok: true, coins: 520 - PRICE });
    await charged(sql, "cs_test_oz_1", T0 + DAY);
    expect(await coinsOf(sql, oz.id)).toBe(-PRICE);
    const m = money();
    await undo(sql, oz.id, part, T0 + 2 * DAY, m.send);
    expect([await coinsOf(sql, oz.id), await purchase(sql, "cs_test_oz_1"), await account(sql, oz.id), m.calls]).toEqual([0, { status: "part_refunded", remaining: 0 }, expect.objectContaining({ refund_count: 1, chargebacks: 0 }), []]);
  });

  it("a refund the dispute stopped is sent once it's undone, or stays pending for the stuck alert if it fails", async () => {
    const { sql } = await world();
    for (const [i, works] of [true, false].entries()) {
      const who = await signedIn(sql, `pam${i}@example.com`);
      const session = `cs_test_pam${i}`;
      const order = await buy(sql, who, 520, session);
      // Pressed after the dispute opened, so Stripe refused it: the dispute counts, and took no coins.
      expect(await refundCoins(sql, who.id, order, T0 + 10, money(false).send)).toMatchObject({ ok: true, sent: false });
      expect(await charged(sql, session, T0 + 20, T0 + 5)).toMatchObject({ taken: 0 });
      expect(await account(sql, who.id)).toMatchObject({ refund_count: 2, chargebacks: 1 });
      const m = money(works);
      const line = await undo(sql, who.id, order, T0 + 30 * DAY, m.send);
      expect(line).toContain("1 refund the dispute stopped, to be sent ($4.99 before tax)");
      expect(line.endsWith(works ? "1 refund sent." : "1 refund didn't go: check it in Stripe.")).toBe(true);
      expect((await logOf(sql, who.id))[0]!.detail).toContain("1 refund the dispute stopped, to be sent ($4.99 before tax)");
      expect(m.calls.map((c) => [c.cents, c.key])).toEqual([[511, `${session}:coins`]]);
      expect(await row(sql, session)).toEqual(expect.arrayContaining([expect.objectContaining({ kind: "coins", status: works ? "sent" : "pending" }), expect.objectContaining({ kind: "chargeback", status: "won" })]));
      // The refund itself still counts; the chargeback doesn't.
      expect([await account(sql, who.id), await purchase(sql, session), await coinsOf(sql, who.id)]).toEqual([expect.objectContaining({ refund_count: 1, chargebacks: 0 }), { status: "refunded", remaining: 0 }, 0]);
    }
  });

  it("money sent back by hand while it was disputed keeps its coins, and no later refund takes them twice", async () => {
    const { sql } = await world();
    const qi = await signedIn(sql, "qi@example.com");
    const all = await buy(sql, qi, 520, "cs_test_qi_1");
    await charged(sql, "cs_test_qi_1", T0 + 1);
    expect(await dashboardRefund(sql, "pi_cs_test_qi_1", { id: "re_hand_1", amount: 511, created: Math.floor((T0 + DAY) / 1000) }, T0 + DAY)).toMatchObject({ ok: true, coins: 0, cents: 499 });
    expect(await undo(sql, qi.id, all, T0 + 2 * DAY)).toContain("0 coins given back of 520");
    expect([await coinsOf(sql, qi.id), await purchase(sql, "cs_test_qi_1")]).toEqual([0, { status: "refunded", remaining: 0 }]);

    const ro = await signedIn(sql, "ro@example.com");
    const half = await buy(sql, ro, 520, "cs_test_ro_1");
    await charged(sql, "cs_test_ro_1", T0 + 1);
    await dashboardRefund(sql, "pi_cs_test_ro_1", { id: "re_hand_2", amount: 256, created: Math.floor((T0 + DAY) / 1000) }, T0 + DAY);
    const keeps = Math.floor((520 * 250) / 499);
    await undo(sql, ro.id, half, T0 + 2 * DAY);
    expect([await coinsOf(sql, ro.id), await purchase(sql, "cs_test_ro_1")]).toEqual([520 - keeps, { status: "part_refunded", remaining: 0 }]);
    expect(await claimRefund(sql, half, T0 + 3 * DAY, money().send)).toMatchObject({ ok: true, coins: 520 - keeps });
    expect(await coinsOf(sql, ro.id)).toBe(0);
  });

  it("a refund by hand that lands after the plan was read is seen: booked, or for the refund the dispute stopped", async () => {
    const { sql } = await world();
    const abe = await signedIn(sql, "abe@example.com");
    const all = await buy(sql, abe, 520, "cs_test_abe_1");
    await charged(sql, "cs_test_abe_1", T0 + 1);
    const hand = (pi: string, amount: number) => () => dashboardRefund(sql, `pi_${pi}`, { id: `re_hand_${pi}`, amount, created: Math.floor((T0 + DAY) / 1000) }, T0 + DAY);
    expect(await undo(betweenReads(sql, hand("cs_test_abe_1", 511)), abe.id, all, T0 + 2 * DAY)).toContain("0 coins given back of 520");
    expect([await coinsOf(sql, abe.id), await purchase(sql, "cs_test_abe_1")]).toEqual([0, { status: "refunded", remaining: 0 }]);

    const bea = await signedIn(sql, "bea@example.com");
    const order = await buy(sql, bea, 520, "cs_test_bea_1");
    await refundCoins(sql, bea.id, order, T0 + 10, money(false).send);
    await charged(sql, "cs_test_bea_1", T0 + 20, T0 + 5);
    const m = money();
    expect(await undo(betweenReads(sql, hand("cs_test_bea_1", 511)), bea.id, order, T0 + 2 * DAY, m.send)).not.toContain("sent");
    expect([m.calls, await coinsOf(sql, bea.id), (await row(sql, "cs_test_bea_1")).map((x) => `${x.kind} ${x.status}`).sort()]).toEqual([[], 0, ["chargeback won", "coins sent"]]);
  });

  it("two or three chargebacks undone in any order: the hold ends the same", async () => {
    const { sql } = await world();
    const orders3 = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
    for (const [n, before, order] of [...[[0, 1], [1, 0]].map((o) => [2, 2, o] as const), ...orders3.flatMap((o) => [[3, 2, o] as const, [3, 3, o] as const])]) {
      const what = `${before} counted, undone ${order.join(" ")}`;
      const who = `cal${n}${before}${order.join("")}`;
      const cal = await signedIn(sql, `${who}@example.com`);
      const numbers: string[] = [];
      for (let i = 0; i < n; i++) numbers.push(await buy(sql, cal, 520, `cs_test_${who}_${i}`, T0 + i));
      await strikes(sql, cal.id, before, T0);
      const first = (await account(sql, cal.id))!.hold_until;
      for (let i = 0; i < n; i++) await charged(sql, `cs_test_${who}_${i}`, T0 + (i + 1) * 10 * DAY);
      const at = T0 + 40 * DAY;
      for (const i of order) expect(await undo(sql, cal.id, numbers[i]!, at + i), what).toMatch(/^Undid/);
      const now = at + n;
      const u = (await account(sql, cal.id))!;
      expect([u.refund_count, u.chargebacks, (u.hold_until ?? 0) > now ? u.hold_until : null], what).toEqual([before, 0, first]);
    }
  });

  it("a refund counted between two chargebacks: undone in either order, too few are left for a hold", async () => {
    const { sql } = await world();
    for (const order of [[0, 1], [1, 0]]) {
      const who = `dot${order.join("")}`;
      const dot = await signedIn(sql, `${who}@example.com`);
      const numbers = [await buy(sql, dot, 520, `cs_test_${who}_0`, T0), await buy(sql, dot, 520, `cs_test_${who}_1`, T0 + 1)];
      await strikes(sql, dot.id, 1, T0 + 5 * DAY);
      await charged(sql, `cs_test_${who}_0`, T0 + 10 * DAY);
      await strikes(sql, dot.id, 1, T0 + 15 * DAY);
      await charged(sql, `cs_test_${who}_1`, T0 + 20 * DAY);
      for (const i of order) expect(await undo(sql, dot.id, numbers[i]!, T0 + 30 * DAY + i), `undone ${order.join(" ")}`).toMatch(/^Undid/);
      const u = (await account(sql, dot.id))!;
      expect([u.refund_count, u.chargebacks, u.hold_until! <= T0 + 30 * DAY + 1], `undone ${order.join(" ")}`).toEqual([2, 0, true]);
    }
  });

  it("a deleted account, before it or between its read and its write: only the records change, naming nobody", async () => {
    const { sql } = await world();
    const sal = await signedIn(sql, "sal@example.com");
    const before = await buy(sql, sal, 520, "cs_test_sal_1");
    await charged(sql, "cs_test_sal_1", T0 + 1);
    await deleteAccount(sql, sal, T0 + DAY);
    const both = await Promise.all([1, 2].map(() => undo(sql, "deleted", before, T0 + 2 * DAY)));
    expect([both.filter((l) => l.includes("the account was deleted, so no coins went back")).length, both.filter((l) => l === PAY_LINES.notDisputed).length]).toEqual([1, 1]);
    const ty = await signedIn(sql, "ty@example.com");
    const between = await buy(sql, ty, 520, "cs_test_ty_1");
    await charged(sql, "cs_test_ty_1", T0 + 1);
    expect(await undo(beforeBatch(sql, () => deleteAccount(sql, ty, T0 + DAY)), ty.id, between, T0 + 2 * DAY)).toContain("the account was deleted");
    for (const s of ["cs_test_sal_1", "cs_test_ty_1"]) expect([(await purchase(sql, s))!.status, (await row(sql, s))[0]!.status]).toEqual(["paid", "won"]);
    expect(await undo(sql, "deleted", before, T0 + 3 * DAY)).toBe(PAY_LINES.notDisputed);
    expect(await sql.all("SELECT DISTINCT user_id, reason FROM payments_log")).toEqual([{ user_id: "deleted", reason: null }]);
    // (A hold's end leads to its op's time, so a kept row has none.)
    expect(await sql.all("SELECT 1 FROM refunds WHERE hold_before IS NOT NULL OR hold_after IS NOT NULL")).toEqual([]);
    for (const id of [sal.id, ty.id]) expect(await sql.first("SELECT 1 FROM wallets WHERE user_id = ?", id)).toBeNull();
  });

  it("a closed account erased by the schedule or an admin: the same, and the bar on its email stays", async () => {
    const { sql } = await world();
    for (const [i, how] of ["schedule", "admin"].entries()) {
      const email = `una${i}@example.com`;
      const una = await signedIn(sql, email);
      await buy(sql, una, 520, `cs_test_una${i}_1`);
      const order = await buy(sql, una, 520, `cs_test_una${i}_2`, T0 + 1);
      await charged(sql, `cs_test_una${i}_1`, T0 + 2);
      await charged(sql, `cs_test_una${i}_2`, T0 + 3);
      const later = T0 + 3 + 90 * DAY;
      if (how === "schedule") await eraseClosed(sql, later);
      else await eraseAccount(sql, ERIC, una.id, T0 + 4);
      expect(await undo(sql, "deleted", order, later), how).toContain("the account was deleted");
      expect(await closedBefore(sql, { email, google_sub: null }, later)).toBe(true);
    }
  });

  it("a change between its read and its write is planned again: a refund by hand, or another chargeback", async () => {
    const { sql } = await world();
    const vic = await signedIn(sql, "vic@example.com");
    const order = await buy(sql, vic, 520, "cs_test_vic_1");
    await buy(sql, vic, 520, "cs_test_vic_2", T0 + 1);
    await charged(sql, "cs_test_vic_1", T0 + 2);
    const byHand = () => dashboardRefund(sql, "pi_cs_test_vic_1", { id: "re_hand_3", amount: 511, created: Math.floor((T0 + DAY) / 1000) }, T0 + DAY);
    expect(await undo(beforeBatch(sql, byHand), vic.id, order, T0 + 2 * DAY)).toContain("0 coins given back of 520");

    const wes = await signedIn(sql, "wes@example.com");
    const first = await buy(sql, wes, 520, "cs_test_wes_1");
    await buy(sql, wes, 520, "cs_test_wes_2", T0 + 1);
    await charged(sql, "cs_test_wes_1", T0 + 2);
    expect(await undo(beforeBatch(sql, () => charged(sql, "cs_test_wes_2", T0 + DAY)), wes.id, first, T0 + 2 * DAY)).toContain("the account reopened");
    expect([await coinsOf(sql, wes.id), await account(sql, wes.id)]).toEqual([520, expect.objectContaining({ chargebacks: 1, closed_at: null })]);
  });
});

describe("Take coins", () => {
  const form = (coins: unknown, request = "req-take-0001", reason: unknown = "Given twice by mistake") => ({ request, coins, reason });
  it("takes exactly the coins asked, once, with a reason; more than the account has takes none and says so", async () => {
    const { sql } = await world();
    const xan = await signedIn(sql, "xan@example.com");
    await buy(sql, xan, 520, "cs_test_xan_1");
    await grantReward(sql, xan.id, 100, 0, undefined, T0 + 1);
    for (const bad of ["", "0", "-5", "1.5", "ten"]) expect(await takeCoins(sql, ERIC, xan.id, form(bad), T0 + 2)).toBe(PAY_LINES.badCoins);
    expect(await takeCoins(sql, ERIC, xan.id, form(50, "req-take-0001", "x"), T0 + 2)).toBe(PAY_LINES.why);
    expect(await takeCoins(sql, ERIC, xan.id, form(50, ""), T0 + 2)).toBe(PAY_LINES.stale);
    expect(await takeCoins(sql, ERIC, xan.id, form(621), T0 + 2)).toBe("Nothing was taken. The account has 620 coins, so taking 621 would put it below zero.");
    expect(await coinsOf(sql, xan.id)).toBe(620);
    // Earned first, then bought.
    const two = await Promise.all([takeCoins(sql, ERIC, xan.id, form("150"), T0 + 3), takeCoins(sql, ERIC, xan.id, form("150"), T0 + 3)]);
    expect(two.sort()).toEqual([PAY_LINES.tookAlready, "Took 150 coins. The account has 470 now."].sort());
    expect(await takeCoins(sql, ERIC, xan.id, form("150"), T0 + 4)).toBe(PAY_LINES.tookAlready);
    expect([await coinsOf(sql, xan.id), (await purchase(sql, "cs_test_xan_1"))!.remaining]).toEqual([470, 470]);
    expect(await logOf(sql, xan.id)).toEqual([{ by: ERIC, action: "take coins", detail: "150 coins taken", reason: "Given twice by mistake" }]);
    expect(await takeCoins(sql, ERIC, "deleted", form(5), T0 + 5)).toBe(PAY_LINES.dataGone);
  });
});

describe("the page", () => {
  it("shows what Undo chargeback does before it's pressed, greyed until Stripe says we won; admins only; then says what it did", async () => {
    const now = Date.now();
    const { sql, d1 } = await world();
    const eric = await signedIn(sql, "eric@example.com", now);
    const yan = await signedIn(sql, "yan@example.com", now);
    await strikes(sql, yan.id, 1, now - 3000);
    const one = await buy(sql, yan, 520, "cs_test_yan_1", now - 2000);
    await buy(sql, yan, 520, "cs_test_yan_2", now - 1900);
    await charged(sql, "cs_test_yan_2", now - 1500);
    await charged(sql, "cs_test_yan_1", now - 1000);
    let state: string | null = "under_review";
    const ask: AskDisputes = async (pi) => (state ? [{ id: `dp_${pi}`, status: pi === "pi_cs_test_yan_1" ? state : "lost" }] : null);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" };
    const cookie = async (u: User) => `hc_session=${await createSession(sql, u.id, now)}`;
    const [admin, player] = [await cookie(eric), await cookie(await signedIn(sql, "zed@example.com", now))];
    const path = `https://hunchess.test/admin/payments/account/${yan.id}`;
    const get = async () => (await (await handlePaymentsAdmin(new Request(path, { headers: { cookie: admin } }), env, undefined, ask))!.text()).replaceAll("&#39;", "'");
    const press = (c: string) =>
      handlePaymentsAdmin(new Request(path, { method: "POST", body: new URLSearchParams({ action: "undo-chargeback", order: one, reason: WHY }), headers: { cookie: c, origin: "https://hunchess.test" } }), env, undefined, ask);
    const card = (html: string) => html.split(`<p>Order <b>${one}</b>`)[1]!.split("</div>")[0]!;

    expect(card(await get())).toContain("disabled>Undo chargeback");
    expect(card(await get())).toContain(PAY_LINES.stillOpen);
    state = null;
    expect(card(await get())).toContain(PAY_LINES.noAnswer);
    state = "won";
    const says = [
      "yan gets back the 520 coins it took, so the balance goes from 0 to 520.",
      "It no longer counts: 2 chargebacks becomes 1, and 3 refunds and chargebacks becomes 2.",
      "The hold ends now.",
      "The account is no longer closed.",
      "The purchase is marked paid again.",
    ];
    const html = card(await get());
    expect(html).not.toContain("disabled>Undo chargeback");
    for (const s of says) expect(html).toContain(`<li>${s}</li>`);
    expect(html).toContain(`data-confirm="Undo the chargeback of order ${one}? ${says.join(" ")}"`);
    expect((await press(player))!.status).toBe(404);
    expect((await account(sql, yan.id))!.chargebacks).toBe(2);
    const back = await press(admin);
    expect(new URL(back!.headers.get("location")!).searchParams.get("note")).toMatch(/^Undid the chargeback of order .* 520 coins given back; 1 chargeback and 2 refunds and chargebacks counted now; the hold ended; the account reopened\.$/);
    const after = await get();
    expect(after).not.toContain(`<p>Order <b>${one}</b>`);
    expect(after).toContain(`Why: ${WHY}`);
    // The list: the undone one says so, and the other is the 1st now.
    const list = await (await handlePaymentsAdmin(new Request("https://hunchess.test/admin/payments", { headers: { cookie: admin } }), env, undefined, ask))!.text();
    const which = [...list.split('id="chargebacks"')[1]!.split("</table>")[0]!.matchAll(/coins<\/td><td>([^<]*)<\/td>/g)].map((m) => m[1]);
    expect(which).toEqual(["undone", "1st"]);
  });

  it("a deleted account's: the card says no coins go back, and what a new account of theirs keeps", async () => {
    const now = Date.now();
    const { sql, d1 } = await world();
    const eric = await signedIn(sql, "eric@example.com", now);
    const zoe = await signedIn(sql, "zoe@example.com", now);
    const order = await buy(sql, zoe, 520, "cs_test_zoe_1", now - 2000);
    await buyItem(sql, zoe.id, STORM, now - 1500);
    await charged(sql, "cs_test_zoe_1", now - 1000);
    await deleteAccount(sql, zoe, now - 500);
    const cookie = `hc_session=${await createSession(sql, eric.id, now)}`;
    const html = await (await handlePaymentsAdmin(new Request(`https://hunchess.test/admin/payments/account/deleted?order=${order}`, { headers: { cookie } }), { DB: d1, ADMIN_EMAILS: "eric@example.com" }, undefined, won))!.text();
    expect(html.replaceAll("&#39;", "'")).toContain(
      "<li>The account was deleted, so its 520 coins can't go back and nothing is taken off its count. Only the records change. If the buyer signed up again, the new account keeps the count and any debt this chargeback left.</li>",
    );
    // (As it says: the undo leaves the new account's debt and count.)
    expect(await undo(sql, "deleted", order, now)).toMatch(/^Undid/);
    const again = await signInWithIdentity(sql, null, "email", "zoe@example.com", {}, now + 1);
    expect([await coinsOf(sql, again.id), await account(sql, again.id)]).toEqual([-PRICE, expect.objectContaining({ refund_count: 1, chargebacks: 1 })]);
  });
});
