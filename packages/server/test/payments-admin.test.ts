import { afterEach, describe, expect, it, vi } from "vitest";
import { BUY_LINES, PAYMENTS, REFUND_LINES, TRADES, shopItem } from "@chessroyale/core";
import { buyItem, createGuest, createSession, ensureSchema, grantReward, shopState, signInWithIdentity, userFromToken, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount, accountDownload } from "../src/account-data.ts";
import { esc, handleAdmin, when } from "../src/admin.ts";
import { applyOp, deleteItems, ledgerAccount, ledgerMismatches, leg, newId } from "../src/ledger.ts";
import { REVERSAL_LINES } from "../src/trade-reversal.ts";
import { confirmTrade, openTrade, setOffer, setReady, type TradeCtx } from "../src/trades.ts";
import { handleOpsAdmin } from "../src/ops-admin.ts";
import { PAY_LINES, findAccount, handlePaymentsAdmin, liftHold, refundAll, refundOrder, reopen } from "../src/payments-admin.ts";
import { PAY_ADMIN_LINES, chargeback, closedSignIn, creditPurchase, orderNumber, refundCoins, refundEverything, type SendRefund } from "../src/purchases.ts";
import { answerBand, buyStatus, recordCheckout } from "./buying.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The admins' Payments tab (Dec 2, payments PR 10; payments-admin.ts; docs/decisions/2026-12-02-payments-admin.md): admins only, its
 * actions from the page only and logged with the admin, each once however often it's pressed: Refund everything (every purchase in full,
 * spent coins too, one count toward the hold), Refund in full, Lift hold, Reopen (within 90 days of the closing); the lists and Find.
 */

// (The ops page, which holds support's JSON refund route, imports the engine server's Container, which needs the Workers runtime.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));
// (The coin shop is free while SHOP_FREE is on: these buy with coins, so it's off, as refunds.test.ts has it.)
// (Coin packs are on sale in these tests: PAYMENTS.live is the server's switch, off until the design's PR 12; purchases.ts salesOpen.)
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return { ...real, SHOP_FREE: false, PAYMENTS: { ...real.PAYMENTS, live: true } };
});
afterEach(() => vi.useRealTimers());

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 2, 12, 0);
const ERIC = "admin:eric@example.com";
const STORM = "king-storm";
const pack = (coins: number) => PAYMENTS.packs.find((p) => p.coins === coins)!;

async function world() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  return { sql, db, d1 };
}
/** A signed-in account that may buy (its band answered 18+). */
async function signedIn(sql: Sql, email: string, now = T0) {
  const user = await signInWithIdentity(sql, (await createGuest(sql, now, email.split("@")[0]!)).user, "email", email, {}, now);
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
const statusOf = async (sql: Sql, session: string) => (await sql.first<{ status: string }>("SELECT status FROM purchases WHERE session_id = ?", session))?.status;
const countsOf = (sql: Sql, id: string) =>
  sql.first<{ refund_count: number; hold_until: number | null; chargebacks: number; closed_at: number | null }>("SELECT refund_count, hold_until, chargebacks, closed_at FROM users WHERE id = ?", id);
const logOf = (sql: Sql, id: string) => sql.all<{ at: number; by: string; action: string; detail: string }>("SELECT at, by, action, detail FROM payments_log WHERE user_id = ? ORDER BY id", id);
const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);
/** `sql`, with `then` run once just after the first read whose SQL has `marker` in it: a change landing between an action's read and its write. */
function afterRead(sql: Sql, marker: string, then: () => Promise<unknown>): Sql {
  let fired = false;
  const hook = async <T>(rows: T, q: string): Promise<T> => {
    if (!fired && q.includes(marker)) (fired = true), await then();
    return rows;
  };
  return {
    run: (q, ...p) => sql.run(q, ...p),
    batch: (s) => sql.batch(s),
    first: async <T>(q: string, ...p: unknown[]) => hook(await sql.first<T>(q, ...p), q),
    all: async <T>(q: string, ...p: unknown[]) => hook(await sql.all<T>(q, ...p), q),
  };
}
/** The money side, recorded: every call, and Stripe's answer. */
function money() {
  const calls: Parameters<SendRefund>[0][] = [];
  const send: SendRefund = async (r) => (calls.push(r), { ok: true, ref: `re_${calls.length}` });
  return { calls, send };
}

describe("Refund everything (claims): every purchase in full, at any age, spent coins too; one count toward the hold", () => {
  it("refunds every paid or part-refunded purchase in full, takes back every coin they gave (spent ones too, below zero), counts once, logs it with the admin; items stay", async () => {
    const { sql } = await world();
    const kid = await signedIn(sql, "kid@example.com");
    await buy(sql, kid, 520, "cs_test_kid_1", T0);
    await buy(sql, kid, 200, "cs_test_kid_2", T0 + 1);
    const o3 = await buy(sql, kid, 200, "cs_test_kid_3", T0 + 2);
    // Some bought coins spent on an item (no earned coins, so from the oldest purchase), and the newest refunded by the player already.
    expect(await buyItem(sql, kid.id, STORM, T0 + 3)).toMatchObject({ ok: true });
    expect(await refundCoins(sql, kid.id, o3, T0 + 4, money().send)).toMatchObject({ ok: true, coins: 200 });
    expect((await countsOf(sql, kid.id))?.refund_count).toBe(1);
    const m = money();
    // 40 days on: past the player's own window.
    const r = await refundAll(sql, ERIC, kid.id, T0 + 40 * DAY, m.send);
    expect(r).toBe("Refunded 2 purchases: 720 coins taken back and $6.98 before tax (2 sent, 0 pending). It counts as one refund toward the hold.");
    expect([await statusOf(sql, "cs_test_kid_1"), await statusOf(sql, "cs_test_kid_2"), await statusOf(sql, "cs_test_kid_3")]).toEqual(["refunded", "refunded", "refunded"]);
    // PR 9's rule: every coin the purchases gave that wasn't taken back, spent ones too: the wallet below zero by what was spent.
    expect(await coinsOf(sql, kid.id)).toBe(-shopItem(STORM)!.price);
    expect((await shopState(sql, kid.id)).owned).toContain(STORM);
    expect(await ledgerMismatches(sql, kid.id)).toEqual([]);
    // The money: each purchase's price not refunded yet and its tax in proportion, once each, newest first.
    expect(m.calls.map((c) => [c.session, c.cents, c.key])).toEqual([
      ["cs_test_kid_2", 211, "cs_test_kid_2:claim"],
      ["cs_test_kid_1", 511, "cs_test_kid_1:claim"],
    ]);
    // One count for the whole claim (the player's own refund made 1): 2, so no hold yet.
    expect(await countsOf(sql, kid.id)).toMatchObject({ refund_count: 2, hold_until: null });
    expect(await logOf(sql, kid.id)).toEqual([{ at: T0 + 40 * DAY, by: ERIC, action: "refund everything", detail: "2 purchases: 720 coins taken back and $6.98 before tax (2 sent, 0 pending)." }]);
  });

  it("idempotent: a second press refunds nothing more and counts nothing; two presses at once refund each purchase once and count once", async () => {
    const { sql } = await world();
    const pat = await signedIn(sql, "pat@example.com");
    for (let i = 1; i <= 4; i++) await buy(sql, pat, 200, `cs_test_pat_${i}`, T0 + i);
    const m = money();
    const both = await Promise.all([refundAll(sql, ERIC, pat.id, T0 + DAY, m.send), refundAll(sql, ERIC, pat.id, T0 + DAY, m.send)]);
    expect(both.filter((r) => r.startsWith("Refunded"))).not.toHaveLength(0);
    expect(m.calls.map((c) => c.session).sort()).toEqual(["cs_test_pat_1", "cs_test_pat_2", "cs_test_pat_3", "cs_test_pat_4"]);
    expect(await coinsOf(sql, pat.id)).toBe(0);
    expect((await countsOf(sql, pat.id))?.refund_count).toBe(1);
    // Pressed again: nothing to refund, nothing counted, nothing sent, no new log row.
    const rows = (await logOf(sql, pat.id)).length;
    expect(await refundAll(sql, ERIC, pat.id, T0 + 2 * DAY, m.send)).toBe(PAY_LINES.nothing);
    expect(m.calls).toHaveLength(4);
    expect((await countsOf(sql, pat.id))?.refund_count).toBe(1);
    expect(await logOf(sql, pat.id)).toHaveLength(rows);
    expect(await ledgerMismatches(sql, pat.id)).toEqual([]);
  });

  it("the 3rd count starts the hold; a charged-back purchase is left as it is; a deleted account's kept sales are refused (one at a time instead)", async () => {
    const { sql } = await world();
    const quin = await signedIn(sql, "quin@example.com");
    const [o1, o2] = [await buy(sql, quin, 200, "cs_test_quin_1"), await buy(sql, quin, 200, "cs_test_quin_2", T0 + 1)];
    await buy(sql, quin, 200, "cs_test_quin_3", T0 + 2);
    await buy(sql, quin, 520, "cs_test_quin_4", T0 + 3);
    expect(await refundCoins(sql, quin.id, o1, T0 + 4, money().send)).toMatchObject({ ok: true });
    expect(await refundCoins(sql, quin.id, o2, T0 + 5, money().send)).toMatchObject({ ok: true });
    expect(await chargeback(sql, { session: "cs_test_quin_3" }, T0 + 6, null, T0 + 6)).toMatchObject({ ok: true, taken: 200 });
    // (Three counted already: held. Refund everything still refunds, as support's path does while held.)
    expect((await countsOf(sql, quin.id))?.refund_count).toBe(3);
    const r = await refundEverything(sql, quin.id, ERIC, T0 + 7, money().send);
    expect(r).toMatchObject({ ok: true, purchases: 1, coins: 520, cents: 499, sent: 1, missed: [], counted: true });
    expect(await countsOf(sql, quin.id)).toMatchObject({ refund_count: 4, hold_until: T0 + 7 + PAYMENTS.hold.days * DAY });
    expect(await statusOf(sql, "cs_test_quin_3")).toBe("disputed");
    // A deleted account: refused with why.
    const ro = await signedIn(sql, "ro@example.com");
    await buy(sql, ro, 200, "cs_test_ro_1");
    await deleteAccount(sql, ro, T0 + 1);
    expect(await refundAll(sql, ERIC, "deleted", T0 + 2, money().send)).toBe(PAY_LINES.deleted);
    expect(await statusOf(sql, "cs_test_ro_1")).toBe("paid");
  });

  it("counts once whatever the timing: a press that starts while another sends its first money refunds the rest, counts nothing more and says so (the review's probe)", async () => {
    const { sql } = await world();
    const ivy = await signedIn(sql, "ivy@example.com");
    const o0 = await buy(sql, ivy, 200, "cs_test_ivy_0", T0);
    for (let i = 1; i <= 3; i++) await buy(sql, ivy, 200, `cs_test_ivy_${i}`, T0 + i);
    // One earlier refund: a second count would make 3 and start the 90-day hold.
    expect(await refundCoins(sql, ivy.id, o0, T0 + 4, money().send)).toMatchObject({ ok: true });
    const m = money();
    // Press B starts inside press A's first send (A has refunded the newest purchase and is sending its money).
    let pressB: Promise<string> | undefined;
    const sendA: SendRefund = async (r) => {
      pressB ??= refundAll(sql, "admin:other@example.com", ivy.id, T0 + DAY, m.send);
      await pressB;
      return m.send(r);
    };
    expect(await refundAll(sql, ERIC, ivy.id, T0 + DAY, sendA)).toBe("Refunded 1 purchase: 200 coins taken back and $1.99 before tax (1 sent, 0 pending). It counts as one refund toward the hold.");
    expect(await pressB).toBe(`Refunded 2 purchases: 400 coins taken back and $3.98 before tax (2 sent, 0 pending). ${PAY_LINES.countedBefore}`);
    // Each purchase refunded once; one count for the whole claim (the earlier refund made 1): 2, so no hold.
    expect(m.calls.map((c) => c.session).sort()).toEqual(["cs_test_ivy_1", "cs_test_ivy_2", "cs_test_ivy_3"]);
    expect(await countsOf(sql, ivy.id)).toMatchObject({ refund_count: 2, hold_until: null });
    // Each press's row names its admin and what it did; only the first counted.
    expect((await logOf(sql, ivy.id)).map((l) => [l.by, l.action, l.detail])).toEqual([
      [ERIC, "refund everything", "1 purchase: 200 coins taken back and $1.99 before tax (1 sent, 0 pending)."],
      ["admin:other@example.com", "refund everything", `2 purchases: 400 coins taken back and $3.98 before tax (2 sent, 0 pending). ${PAY_LINES.countedBefore}`],
    ]);
    expect(await ledgerMismatches(sql, ivy.id)).toEqual([]);
    // A purchase paid after them is a new Refund everything: it counts.
    const o4 = await buy(sql, ivy, 200, "cs_test_ivy_4", T0 + 2 * DAY);
    expect(await refundAll(sql, ERIC, ivy.id, T0 + 3 * DAY, m.send)).toMatch(/It counts as one refund toward the hold\.$/);
    expect((await countsOf(sql, ivy.id))?.refund_count).toBe(3);
    expect(await statusOf(sql, "cs_test_ivy_4")).toBe("refunded");
    expect(o4).toBeTruthy();
  });

  it("the log row is written with the first refund, before any money goes: a request cut off while sending still names the admin, and a retry counts nothing more", async () => {
    const { sql } = await world();
    const jo = await signedIn(sql, "jo@example.com");
    for (let i = 1; i <= 3; i++) await buy(sql, jo, 200, `cs_test_jo_${i}`, T0 + i);
    // The money step never answers: the request is cut off there.
    let reached!: () => void;
    const atSend = new Promise<void>((r) => (reached = r));
    const cutOff: SendRefund = () => (reached(), new Promise(() => {}));
    void refundAll(sql, ERIC, jo.id, T0 + DAY, cutOff);
    await atSend;
    expect(await statusOf(sql, "cs_test_jo_3")).toBe("refunded");
    expect(await logOf(sql, jo.id)).toEqual([{ at: T0 + DAY, by: ERIC, action: "refund everything", detail: PAY_ADMIN_LINES.started(3, 597) }]);
    expect(PAY_ADMIN_LINES.started(3, 597)).toBe("Started on 3 purchases ($5.97 before tax) and not finished: their refunds show which went.");
    expect((await countsOf(sql, jo.id))?.refund_count).toBe(1);
    // Pressed again: the rest refunded, not counted again, and its own row.
    const m = money();
    expect(await refundAll(sql, ERIC, jo.id, T0 + DAY + 60_000, m.send)).toBe(`Refunded 2 purchases: 400 coins taken back and $3.98 before tax (2 sent, 0 pending). ${PAY_LINES.countedBefore}`);
    expect((await countsOf(sql, jo.id))?.refund_count).toBe(1);
    expect((await logOf(sql, jo.id)).map((l) => l.detail)).toEqual([
      PAY_ADMIN_LINES.started(3, 597),
      `2 purchases: 400 coins taken back and $3.98 before tax (2 sent, 0 pending). ${PAY_LINES.countedBefore}`,
    ]);
    // Refund in full the same way: its row (pending) goes in with its claim, before the money; "sent" once the money went.
    const ko = await signedIn(sql, "ko@example.com");
    const order = await buy(sql, ko, 200, "cs_test_ko_1");
    let release!: () => void;
    let sending!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const atKo = new Promise<void>((r) => (sending = r));
    const slow: SendRefund = async () => (sending(), await gate, { ok: true, ref: "re_ko" });
    const full = refundOrder(sql, ERIC, order, T0 + DAY, slow);
    await atKo;
    expect((await logOf(sql, ko.id)).map((l) => [l.by, l.action, l.detail])).toEqual([[ERIC, "refund in full", `order ${order}: 200 coins taken back, $1.99 before tax, pending`]]);
    release();
    expect(await full).toMatchObject({ ok: true, sent: true });
    expect((await logOf(sql, ko.id)).map((l) => l.detail)).toEqual([`order ${order}: 200 coins taken back, $1.99 before tax, sent`]);
  });

  it("a retry after a cut-off counts nothing more, even when a newer purchase was paid and refunded in between; one paid after a press read what to refund counts (the delta review's finding 2 and nit 3)", async () => {
    const { sql } = await world();
    const lu = await signedIn(sql, "lu@example.com");
    for (let i = 1; i <= 3; i++) await buy(sql, lu, 200, `cs_test_lu_${i}`, T0 + i);
    // Press A refunds the newest (it counts: 1) and is cut off sending its money.
    let reached!: () => void;
    const atSend = new Promise<void>((r) => (reached = r));
    void refundAll(sql, ERIC, lu.id, T0 + DAY, () => (reached(), new Promise(() => {})));
    await atSend;
    expect((await countsOf(sql, lu.id))?.refund_count).toBe(1);
    // The player buys another and refunds it (2).
    const o4 = await buy(sql, lu, 200, "cs_test_lu_4", T0 + DAY + 1);
    expect(await refundCoins(sql, lu.id, o4, T0 + DAY + 2, money().send)).toMatchObject({ ok: true });
    expect((await countsOf(sql, lu.id))?.refund_count).toBe(2);
    // Pressed again: the rest refunded and not counted, as without the cut-off (a 3rd would start the hold).
    expect(await refundAll(sql, ERIC, lu.id, T0 + DAY + 60_000, money().send)).toBe(`Refunded 2 purchases: 400 coins taken back and $3.98 before tax (2 sent, 0 pending). ${PAY_LINES.countedBefore}`);
    expect(await countsOf(sql, lu.id)).toMatchObject({ refund_count: 2, hold_until: null });
    expect(await ledgerMismatches(sql, lu.id)).toEqual([]);

    // A purchase paid just after a press read what to refund isn't that press's: it counts, and so does the press that refunds it.
    const mo = await signedIn(sql, "mo@example.com");
    for (let i = 1; i <= 2; i++) await buy(sql, mo, 200, `cs_test_mo_${i}`, T0 + i);
    const paidMeanwhile = afterRead(sql, "status IN ('paid', 'part_refunded')", () => buy(sql, mo, 200, "cs_test_mo_3", T0 + DAY - 1));
    expect(await refundAll(paidMeanwhile, ERIC, mo.id, T0 + DAY, money().send)).toBe("Refunded 2 purchases: 400 coins taken back and $3.98 before tax (2 sent, 0 pending). It counts as one refund toward the hold.");
    expect(await statusOf(sql, "cs_test_mo_3")).toBe("paid");
    expect(await refundAll(sql, ERIC, mo.id, T0 + 2 * DAY, money().send)).toBe("Refunded 1 purchase: 200 coins taken back and $1.99 before tax (1 sent, 0 pending). It counts as one refund toward the hold.");
    expect((await countsOf(sql, mo.id))?.refund_count).toBe(2);
  });

  it("an account deleted between a press's read and its first refund: the money goes back, and the row is the deleted account's with only the day, no op_id, and nothing counted (the delta review's finding 1)", async () => {
    const { sql } = await world();
    const at = T0 + DAY + 3_600_000;
    // Refund everything: deleted just after it read what to refund.
    const nia = await signedIn(sql, "nia@example.com");
    for (let i = 1; i <= 2; i++) await buy(sql, nia, 200, `cs_test_nia_${i}`, T0 + i);
    const m = money();
    const deletedMeanwhile = afterRead(sql, "status IN ('paid', 'part_refunded')", () => deleteAccount(sql, nia, at - 1));
    expect(await refundAll(deletedMeanwhile, ERIC, nia.id, at, m.send)).toBe(`Refunded 2 purchases: 0 coins taken back and $3.98 before tax (2 sent, 0 pending). ${PAY_LINES.deletedMeanwhile}`);
    expect(m.calls.map((c) => c.session).sort()).toEqual(["cs_test_nia_1", "cs_test_nia_2"]);
    // Refund in full: deleted just after it found the order.
    const oz = await signedIn(sql, "oz@example.com");
    const order = await buy(sql, oz, 200, "cs_test_oz_1");
    const foundThenDeleted = afterRead(sql, "FROM purchases WHERE paid_at IS NOT NULL", () => deleteAccount(sql, oz, at - 1));
    expect(await refundOrder(foundThenDeleted, ERIC, order, at, money().send, oz.id)).toMatchObject({ ok: true, coins: 0, cents: 199, sent: true });
    // Nothing under the old ids; the rows as deleting leaves a kept one (they can't be found again to say what they did).
    expect([...(await logOf(sql, nia.id)), ...(await logOf(sql, oz.id))]).toEqual([]);
    expect(await logOf(sql, "deleted")).toEqual([
      { at: at - (at % DAY), by: ERIC, action: "refund everything", detail: PAY_ADMIN_LINES.started(2, 398) },
      { at: at - (at % DAY), by: ERIC, action: "refund in full", detail: `order ${order}: 0 coins taken back, $1.99 before tax, pending` },
    ]);
    expect(await sql.all("SELECT op_id FROM payments_log WHERE op_id IS NOT NULL")).toEqual([]);
    // A kept sale's Refund in full on the deleted account itself is logged as before: its time, and "sent" once the money went.
    const pi = await signedIn(sql, "pi@example.com");
    const kept = await buy(sql, pi, 200, "cs_test_pi_1");
    await deleteAccount(sql, pi, at);
    expect(await refundOrder(sql, ERIC, kept, at + 1, money().send, "deleted")).toMatchObject({ ok: true, sent: true });
    expect((await logOf(sql, "deleted")).at(-1)).toEqual({ at: at + 1, by: ERIC, action: "refund in full", detail: `order ${kept}: 0 coins taken back, $1.99 before tax, sent` });
  });
});

describe("Lift hold and Reopen", () => {
  it("Lift hold ends the hold now (buying back), once; the count stays, so the next refund starts a new hold; logged with the admin", async () => {
    const { sql } = await world();
    const val = await signedIn(sql, "val@example.com");
    const orders = [];
    for (let i = 1; i <= 4; i++) orders.push(await buy(sql, val, 200, `cs_test_val_${i}`, T0 + i));
    for (const [i, o] of orders.slice(0, 3).entries()) expect(await refundCoins(sql, val.id, o, T0 + 10 + i, money().send)).toMatchObject({ ok: true });
    expect((await buyStatus(sql, val.id, "US", T0 + DAY)).line).toBe(BUY_LINES.held);
    await sql.run("UPDATE users SET held_taps = 4 WHERE id = ?", val.id);
    const until = (await countsOf(sql, val.id))!.hold_until!;
    expect(await liftHold(sql, ERIC, val.id, T0 + DAY)).toBe(`Hold lifted (it ran until ${new Date(until).toISOString().slice(0, 16).replace("T", " ")} UTC). The count stays at 3, so their next refund or chargeback starts a new hold.`);
    expect(await countsOf(sql, val.id)).toMatchObject({ refund_count: 3, hold_until: T0 + DAY });
    expect((await buyStatus(sql, val.id, "US", T0 + DAY)).line).toBeNull();
    expect(await logOf(sql, val.id)).toEqual([
      { at: T0 + DAY, by: ERIC, action: "lift hold", detail: `held until ${dayOf(until)}; 3 refunds and chargebacks counted; 4 Buy taps while held` },
    ]);
    // Again: not held, nothing written.
    expect(await liftHold(sql, ERIC, val.id, T0 + DAY + 1)).toBe(PAY_LINES.notHeld);
    expect(await logOf(sql, val.id)).toHaveLength(1);
    // Two at once on a new hold: one lifts it, one log row.
    expect(await refundCoins(sql, val.id, orders[3]!, T0 + 2 * DAY, money().send)).toMatchObject({ ok: true });
    expect((await countsOf(sql, val.id))?.hold_until).toBe(T0 + 2 * DAY + PAYMENTS.hold.days * DAY);
    await Promise.all([liftHold(sql, ERIC, val.id, T0 + 3 * DAY), liftHold(sql, "admin:other@example.com", val.id, T0 + 3 * DAY)]);
    expect((await logOf(sql, val.id)).filter((l) => l.action === "lift hold")).toHaveLength(2);
    expect((await countsOf(sql, val.id))?.hold_until).toBe(T0 + 3 * DAY);
  });

  it("Reopen: a closed account within its 90 days (day 89) signs in again, once, logged; at day 91 it's refused with why, and stays closed", async () => {
    const { sql } = await world();
    const closeOne = async (email: string) => {
      const u = await signedIn(sql, email);
      await buy(sql, u, 200, `cs_test_${email[0]}_1`);
      await buy(sql, u, 200, `cs_test_${email[0]}_2`, T0 + 1);
      await chargeback(sql, { session: `cs_test_${email[0]}_1` }, T0 + 2, null, T0 + 2);
      expect(await chargeback(sql, { session: `cs_test_${email[0]}_2` }, T0 + 3, null, T0 + 3)).toMatchObject({ closed: true });
      return u;
    };
    const wes = await closeOne("wes@example.com");
    const xia = await closeOne("xia@example.com");
    expect(await closedSignIn(sql, "email", "wes@example.com")).not.toBeNull();
    // Day 89: reopened. Its chargebacks stay counted.
    expect(await reopen(sql, ERIC, wes.id, T0 + 3 + 89 * DAY)).toBe("Reopened: the account can sign in again. Its chargebacks stay counted, so another one closes it again.");
    expect(await countsOf(sql, wes.id)).toMatchObject({ closed_at: null, chargebacks: 2 });
    expect(await closedSignIn(sql, "email", "wes@example.com")).toBeNull();
    const s = await createSession(sql, wes.id, T0 + 3 + 89 * DAY);
    expect((await userFromToken(sql, s, T0 + 3 + 89 * DAY))?.id).toBe(wes.id);
    expect(await logOf(sql, wes.id)).toEqual([{ at: T0 + 3 + 89 * DAY, by: ERIC, action: "reopen", detail: `closed ${dayOf(T0 + 3)} (chargebacks)` }]);
    // Again: not closed, nothing written.
    expect(await reopen(sql, ERIC, wes.id, T0 + 90 * DAY)).toBe(PAY_LINES.notClosed);
    expect(await logOf(sql, wes.id)).toHaveLength(1);
    // Day 91 (and day 90 exactly): past the keep. Refused with why; still closed; nothing logged. (Reopen checks no window before its
    // write: day 90 is refused by the write's own guard, its keep-days clause.)
    expect(await reopen(sql, ERIC, xia.id, T0 + 3 + 90 * DAY)).toBe(PAY_LINES.pastKeep(T0 + 3, 90));
    expect(await reopen(sql, ERIC, xia.id, T0 + 3 + 91 * DAY)).toBe(PAY_LINES.pastKeep(T0 + 3, 90));
    expect((await countsOf(sql, xia.id))?.closed_at).toBe(T0 + 3);
    expect(await closedSignIn(sql, "email", "xia@example.com")).not.toBeNull();
    expect(await logOf(sql, xia.id)).toEqual([]);
  });
});

describe("the page: admins only, its actions from the page only", () => {
  async function site() {
    const w = await world();
    const eric = await signedIn(w.sql, "eric@example.com");
    const env = { DB: w.d1, ADMIN_EMAILS: "Eric@Example.com", FAIRPLAY_REVIEW_TOKEN: "test-review-token-0123456789" };
    const cookie = async (u: User) => `hc_session=${await createSession(w.sql, u.id, Date.now())}`;
    const m = money();
    const call = (path: string, init: RequestInit & { cookie?: string } = {}) =>
      handlePaymentsAdmin(new Request(`https://hunchess.test${path}`, { ...init, headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.headers ?? {}) } }), env, m.send);
    const post = (id: string, fields: Record<string, string>, c: string, origin = "https://hunchess.test") =>
      call(`/admin/payments/account/${id}`, { method: "POST", body: new URLSearchParams(fields), cookie: c, headers: { origin, "content-type": "application/x-www-form-urlencoded" } });
    return { ...w, eric, env, m, call, post, ericCookie: await cookie(eric), cookie };
  }

  it("'Not found' for anyone but an admin (a player, no session, the reviewer's token); a player's POST and another site's change nothing", async () => {
    const w = await site();
    const now = Date.now();
    const yan = await signedIn(w.sql, "yan@example.com", now);
    await buy(w.sql, yan, 200, "cs_test_yan_1", now);
    const yanCookie = await w.cookie(yan);
    expect((await w.call("/admin/payments"))!.status).toBe(404);
    expect((await w.call("/admin/payments", { cookie: yanCookie }))!.status).toBe(404);
    expect((await w.call("/admin/payments", { headers: { authorization: "Bearer test-review-token-0123456789" } }))!.status).toBe(404);
    expect((await w.call(`/admin/payments/account/${yan.id}`, { cookie: yanCookie }))!.status).toBe(404);
    expect((await w.post(yan.id, { action: "refund-all" }, yanCookie))!.status).toBe(404);
    // (A change from another site is refused before any route, by index.ts's one Origin check: accounts-audit.test.ts, Dec 3.)
    expect(await statusOf(w.sql, "cs_test_yan_1")).toBe("paid");
    expect(w.m.calls).toEqual([]);
    expect(await logOf(w.sql, yan.id)).toEqual([]);
    expect((await w.call("/admin/payments", { cookie: w.ericCookie }))!.status).toBe(200);
    // Not its paths: not handled here.
    expect(await w.call("/admin/other")).toBeNull();
  });

  it("the tab bar on both pages; the lists, newest first, paged, each Newer and Older shown (greyed when there's none)", async () => {
    const w = await site();
    const now = Date.now();
    const zed = await signedIn(w.sql, "zed@example.com", now);
    const rows = PAYMENTS.admin.pageRows;
    // (One more refund than a page holds; each refund's hold cleared, so the next purchase and refund go through.)
    for (let i = 0; i <= rows; i++) {
      await w.sql.run("UPDATE users SET hold_until = NULL WHERE id = ?", zed.id);
      const o = await buy(w.sql, zed, 200, `cs_test_zed_${String(i).padStart(2, "0")}`, now - 60 * 60_000 + 10 * i);
      expect(await refundCoins(w.sql, zed.id, o, now - 60 * 60_000 + 10 * i + 1, money().send)).toMatchObject({ ok: true });
    }
    await w.sql.run("UPDATE refunds SET comment = '<b>too pricey</b>' WHERE session_id = ?", `cs_test_zed_${String(rows).padStart(2, "0")}`);
    const html = await (await w.call("/admin/payments", { cookie: w.ericCookie }))!.text();
    expect(html).toContain('<nav class="tabs"><a href="/admin/needs">Needs you</a><a href="/admin/fairplay">Fair play</a><b>Payments</b><a href="/admin/events">Events</a><a href="/admin/testers">Testers</a></nav>');
    // Newest first: the last refund's order first, its comment escaped; one page of rows, then Older.
    const newest = await orderNumber(`cs_test_zed_${String(rows).padStart(2, "0")}`);
    const oldest = await orderNumber("cs_test_zed_00");
    expect(html.indexOf(newest)).toBeGreaterThan(-1);
    expect(html).toContain("&lt;b&gt;too pricey&lt;/b&gt;");
    expect(html).not.toContain(oldest);
    expect(html).toContain('<span class="muted">← Newer</span> · page 1 · <a href="/admin/payments?refunds=2#refunds">Older →</a>');
    const two = await (await w.call("/admin/payments?refunds=2", { cookie: w.ericCookie }))!.text();
    expect(two).toContain(oldest);
    expect(two).toContain('<a href="/admin/payments#refunds">← Newer</a> · page 2 · <span class="muted">Older →</span>');
    // The trade checks (Dec 25): an account with TRADES.checkListed of them, linked to their trades and all of its own.
    expect(html).toContain(`No account confirmed by email ${TRADES.checkListed} times in ${TRADES.checkListDays} days.`);
    for (let i = 1; i <= TRADES.checkListed; i++) await w.sql.run("INSERT INTO trade_checks (user_id, at, n, trade_id) VALUES (?, ?, 18, ?)", zed.id, now - i * 60_000, `trade${i}`);
    const checked = await (await w.call("/admin/payments", { cookie: w.ericCookie }))!.text();
    const row = checked.slice(checked.indexOf('<h2 id="checks">')).split("<tr>").find((r) => r.includes(zed.id))!;
    expect(row).toContain(`<td>${TRADES.checkListed}</td>`);
    expect(row).toContain('<a href="/admin/payments/trade/trade1">1</a>, <a href="/admin/payments/trade/trade2">2</a>');
    expect(row).toContain(`<a href="/admin/payments/account/${zed.id}#trades">All their trades</a>`);
    // The fair play page has the same bar.
    const fair = await (await handleAdmin(new Request("https://hunchess.test/admin/fairplay", { headers: { cookie: w.ericCookie } }), w.env))!.text();
    expect(fair).toContain('<nav class="tabs"><a href="/admin/needs">Needs you</a><b>Fair play</b><a href="/admin/payments">Payments</a><a href="/admin/events">Events</a><a href="/admin/testers">Testers</a></nav>');
  });

  it("chargebacks say which they were (1st, 2nd, not counted) and the account's state; holds and closures are listed", async () => {
    const w = await site();
    const now = Date.now();
    const amy = await signedIn(w.sql, "amy@example.com", now);
    const [a1] = [await buy(w.sql, amy, 200, "cs_test_amy_1", now - 5000), await buy(w.sql, amy, 200, "cs_test_amy_2", now - 4000), await buy(w.sql, amy, 200, "cs_test_amy_3", now - 3000)];
    expect(await refundCoins(w.sql, amy.id, a1, now - 2500, money().send)).toMatchObject({ ok: true });
    await chargeback(w.sql, { session: "cs_test_amy_1" }, now - 2000, null, now - 2000);
    await chargeback(w.sql, { session: "cs_test_amy_2" }, now - 1000, null, now - 1000);
    await chargeback(w.sql, { session: "cs_test_amy_3" }, now - 500, null, now - 500);
    const html = await (await w.call("/admin/payments", { cookie: w.ericCookie }))!.text();
    const cb = html.slice(html.indexOf('id="chargebacks"'), html.indexOf('id="holds"'));
    const which = [...cb.matchAll(/<td>(1st|2nd|not counted)<\/td><td>(?:<b class="banned">)?(open|closed)/g)].map((x) => `${x[1]} ${x[2]}`);
    expect(which).toEqual(["2nd closed", "1st closed", "not counted closed"]);
    const holds = html.slice(html.indexOf('id="holds"'), html.indexOf('id="closures"'));
    expect(holds).toContain(`<a href="/admin/payments/account/${amy.id}">amy</a></td><td>3</td>`);
    const closures = html.slice(html.indexOf('id="closures"'));
    expect(closures).toContain(`<a href="/admin/payments/account/${amy.id}">amy</a></td><td>`);
    expect(closures).toContain("<td>chargebacks</td>");
    // Reopen's window to the minute (refused from the closing's time of day on its 90th day), "before" it.
    const closedAt = (await countsOf(w.sql, amy.id))!.closed_at!;
    expect(closures).toContain(`<th>Can be reopened before</th></tr><tr><td><a href="/admin/payments/account/${amy.id}">amy</a></td><td>${when(closedAt)}</td><td>chargebacks</td><td>${when(closedAt + 90 * DAY)}</td>`);
    const acct = await (await w.call(`/admin/payments/account/${amy.id}`, { cookie: w.ericCookie }))!.text();
    expect(acct).toContain(`They can sign in again. It can be reopened before ${when(closedAt + 90 * DAY)} UTC.`);
  });

  it("Find by id, profile link, email, order number (typed any way), payment intent, session or a refund's Stripe id; a deleted account's sale alone; nothing: back with why", async () => {
    const w = await site();
    const now = Date.now();
    const bo = await signedIn(w.sql, "bo@example.com", now);
    const order = await buy(w.sql, bo, 200, "cs_test_bo_1", now);
    await refundCoins(w.sql, bo.id, order, now + 1, w.m.send);
    for (const q of [bo.id, `https://hunchess.com/profile/${bo.id}`, "BO@example.com", "cs_test_bo_1", "pi_cs_test_bo_1", "re_1", order.toLowerCase().replace(/-/g, " ")]) {
      const found = await findAccount(w.sql, q);
      expect(found?.id, q).toBe(bo.id);
    }
    expect(await findAccount(w.sql, "pi_cs_test_bo_1")).toEqual({ id: bo.id, order });
    const r = (await w.call(`/admin/payments/find?q=${encodeURIComponent(order)}`, { cookie: w.ericCookie }))!;
    expect([r.status, r.headers.get("location")]).toEqual([303, `https://hunchess.test/admin/payments/account/${bo.id}?order=${order}`]);
    const page = await (await w.call(`/admin/payments/account/${bo.id}?order=${order}`, { cookie: w.ericCookie }))!.text();
    expect(page).toContain(`<tr class="hard"><td>${order}</td>`);
    expect(page).toContain("bo@example.com");
    // Nothing matches: back to the lists with why.
    const none = (await w.call("/admin/payments/find?q=nobody", { cookie: w.ericCookie }))!;
    expect(decodeURIComponent(none.headers.get("location")!.replace(/\+/g, " "))).toContain(PAY_LINES.noMatch("nobody"));
    // A deleted account's kept sale: found by its order, shown alone, under the deleted account; its other kept sales never.
    const cy = await signedIn(w.sql, "cy@example.com", now);
    const kept = await buy(w.sql, cy, 520, "cs_test_cy_1", now);
    await buy(w.sql, cy, 200, "cs_test_cy_2", now + 1);
    await deleteAccount(w.sql, cy, now + 2);
    expect(await findAccount(w.sql, kept)).toEqual({ id: "deleted", order: kept });
    const sale = await (await w.call(`/admin/payments/account/deleted?order=${kept}`, { cookie: w.ericCookie }))!.text();
    expect(sale).toContain(kept);
    expect(sale).not.toContain(await orderNumber("cs_test_cy_2"));
    expect(sale).toContain(esc(PAY_LINES.deleted));
    // Its Refund in full doesn't count toward any hold, and its confirm doesn't say it does.
    expect(sale).toMatch(new RegExp(`data-confirm="Refund order ${kept} in full\\? \\$4\\.99 before tax goes back\\."`));
  });

  it("the account's actions from the page: asked first, greyed with why when they don't apply; Refund everything then back with what happened, twice is once; Refund in full by order", async () => {
    const w = await site();
    const now = Date.now();
    const di = await signedIn(w.sql, "di@example.com", now);
    await buy(w.sql, di, 520, "cs_test_di_1", now - 2000);
    const o2 = await buy(w.sql, di, 200, "cs_test_di_2", now - 1000);
    const page = async () => (await (await w.call(`/admin/payments/account/${di.id}`, { cookie: w.ericCookie }))!.text());
    const before = await page();
    // Each action asked first (the browser's confirm); the ones that don't apply greyed, with why beside them.
    expect(before).toMatch(/data-confirm="Refund everything for di\? 2 purchases, \$6\.98 before tax\./);
    expect(before).toContain(`data-confirm="Refund order ${o2} in full? $1.99 before tax goes back, and every coin of it not taken back yet, spent ones too. It counts as one refund toward the hold."`);
    expect(before).toContain(`<button class="clear" disabled>Lift hold</button><span class="muted">${esc(PAY_LINES.notHeld)}</span>`);
    expect(before).toContain(`<button class="clear" disabled>Reopen</button><span class="muted">${esc(PAY_LINES.notClosed)}</span>`);
    // Refund in full by order (support's email path): another account's order refused.
    const other = await signedIn(w.sql, "ed@example.com", now);
    const theirs = await buy(w.sql, other, 200, "cs_test_ed_1", now);
    const refused = (await w.post(di.id, { action: "refund-order", order: theirs }, w.ericCookie))!;
    expect(new URL(refused.headers.get("location")!).searchParams.get("note")).toBe(PAY_LINES.notThis);
    expect(await statusOf(w.sql, "cs_test_ed_1")).toBe("paid");
    const one = (await w.post(di.id, { action: "refund-order", order: o2 }, w.ericCookie))!;
    expect(new URL(one.headers.get("location")!).searchParams.get("note")).toBe(`Refunded order ${o2} in full: 200 coins taken back and $1.99 before tax (sent).`);
    // Refund everything: the rest; pressed twice, nothing more.
    const all = (await w.post(di.id, { action: "refund-all" }, w.ericCookie))!;
    expect(all.status).toBe(303);
    expect(new URL(all.headers.get("location")!).searchParams.get("note")).toBe("Refunded 1 purchase: 520 coins taken back and $4.99 before tax (1 sent, 0 pending). It counts as one refund toward the hold.");
    const again = (await w.post(di.id, { action: "refund-all" }, w.ericCookie))!;
    expect(new URL(again.headers.get("location")!).searchParams.get("note")).toBe(PAY_LINES.nothing);
    expect(w.m.calls.map((c) => c.session)).toEqual(["cs_test_di_2", "cs_test_di_1"]);
    expect((await countsOf(w.sql, di.id))?.refund_count).toBe(2);
    expect((await logOf(w.sql, di.id)).map((l) => [l.by, l.action])).toEqual([
      [ERIC, "refund in full"],
      [ERIC, "refund everything"],
    ]);
    const after = await page();
    expect(after).toContain(`<button class="ban" disabled>Refund everything</button><span class="muted">${PAY_LINES.nothing}</span>`);
    expect(after).toContain("<button disabled>Refund in full</button> <span class=\"muted\">Refunded in full.</span>");
    // An unknown action changes nothing.
    expect(new URL((await w.post(di.id, { action: "smite" }, w.ericCookie))!.headers.get("location")!).searchParams.get("note")).toBe(PAY_LINES.unknown);
  });

  it("a trade's page (Dec 17): admins only; each copy and what Reverse does; each side's count; Reverse from the page with why, once; then greyed with why; the account page lists it, reversed; why is shown to admins and in no download", async () => {
    const w = await site();
    const now = Date.now();
    const ann = await signedIn(w.sql, "ann@example.com", now - 30 * DAY);
    const bo = await signedIn(w.sql, "bo@example.com", now - 30 * DAY);
    await w.sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, 1), (?, ?, 1)", ann.id, bo.id, bo.id, ann.id);
    // Ann's hat, from a crate, given to Bo in a trade both confirmed (both admins, so it goes through with TRADES.enabled on or off).
    const ctx: TradeCtx = { now, sessionAt: now - 7 * DAY, isAdmin: () => true };
    /** A copy in `user`'s locker, from a crate. */
    const copyFor = async (user: string, def: string) => {
      const item = newId(9);
      await applyOp(w.sql, (await ledgerAccount(w.sql, user))!, { id: `test-item:${item}`, reason: "test", now: now - 20 * DAY, legs: [leg.item(user, { id: item, def, color: "sage", blemish: 10, seed: 3, fischer: false }, "winter-1", now - 20 * DAY)] });
      return item;
    };
    /** A trade from Ann to Bo that both confirmed. Answers its id. */
    const traded = async (give: string[], get: string[]) => {
      const open = await openTrade(w.sql, ann.id, bo.id, ctx);
      if (!open.ok) throw new Error(open.message);
      const offer = await setOffer(w.sql, ann.id, open.trade.id, { version: open.trade.version, give, get }, ctx);
      if (!offer.ok) throw new Error(offer.message);
      const v = offer.trade.version;
      await setReady(w.sql, ann.id, open.trade.id, { version: v, ready: true }, ctx);
      await setReady(w.sql, bo.id, open.trade.id, { version: v, ready: true }, ctx);
      await confirmTrade(w.sql, ann.id, open.trade.id, { version: v }, ctx);
      expect(await confirmTrade(w.sql, bo.id, open.trade.id, { version: v }, ctx)).toMatchObject({ ok: true, done: true });
      return open.trade.id;
    };
    const hat = await copyFor(ann.id, "santa-hat");
    const id = await traded([hat], []);
    const ownerOf = async () => (await w.sql.first<{ user_id: string }>("SELECT user_id FROM items WHERE id = ?", hat))?.user_id;
    const postTrade = (fields: Record<string, string>, c: string) =>
      w.call(`/admin/payments/trade/${id}`, { method: "POST", body: new URLSearchParams(fields), cookie: c, headers: { origin: "https://hunchess.test", "content-type": "application/x-www-form-urlencoded" } });
    const get = async (trade = id) => (await w.call(`/admin/payments/trade/${trade}`, { cookie: w.ericCookie }))!;
    const page = async (trade = id) => (await get(trade)).text();
    const noteOf = (r: Response) => new URL(r.headers.get("location")!).searchParams.get("note");

    // Not found for anyone but an admin; a player's Reverse moves nothing.
    const boCookie = await w.cookie(bo);
    expect((await w.call(`/admin/payments/trade/${id}`))!.status).toBe(404);
    expect((await w.call(`/admin/payments/trade/${id}`, { cookie: boCookie }))!.status).toBe(404);
    expect((await postTrade({ action: "reverse", request: "req-player-1", reason: "mine now" }, boCookie))!.status).toBe(404);
    expect((await w.call("/admin/payments/trade/no-such-trade", { cookie: w.ericCookie }))!.status).toBe(404);
    expect(await ownerOf()).toBe(bo.id);

    // The preview: both sides with their Fair play case (Ban is there), the copy and what Reverse does, asked first.
    const before = await page();
    expect(before).toContain(`<a href="/admin/fairplay/case/${ann.id}">Fair play</a>`);
    expect(before).toContain(`<a href="/admin/fairplay/case/${bo.id}">Fair play</a>`);
    expect(before).toContain("<td>Santa Hat (Sage)</td>");
    expect(before).toContain("<b>Goes back to ann</b>");
    // Each side's count, on the page and in what the confirm asks; the reason box says who reads it.
    expect(before).toContain("<p>ann gets back 1 of 1. bo gave nothing.</p>");
    expect(before).toContain(`data-confirm="Reverse this trade? ann gets back 1 of 1. bo gave nothing. This can&#39;t be undone here."`);
    expect(before).not.toContain("Check before you reverse");
    expect(before).toContain(`aria-label="Why you're reversing it (only admins see this)"`);
    expect(before).toContain("Only admins see the reason.");
    expect(before).toContain('<button class="ban">Reverse trade</button>');
    // Never kept by the browser: a page gone back to is read again, with a new request id (the outside review, Dec 17).
    expect((await get()).headers.get("cache-control")).toBe("no-store");
    const request = /name="request" value="([0-9a-f]{24})"/.exec(before)![1]!;
    // No reason: nothing moves. With one: the hat goes back, and the same form again moves nothing.
    expect(noteOf((await postTrade({ action: "reverse", request, reason: "" }, w.ericCookie))!)).toBe(REVERSAL_LINES.why);
    const done = (await postTrade({ action: "reverse", request, reason: "Ann's account was stolen" }, w.ericCookie))!;
    expect(done.status).toBe(303);
    expect(noteOf(done)).toBe(REVERSAL_LINES.done(1, 0));
    expect(await ownerOf()).toBe(ann.id);
    expect(noteOf((await postTrade({ action: "reverse", request, reason: "Ann's account was stolen" }, w.ericCookie))!)).toBe(REVERSAL_LINES.already);
    expect(await ledgerMismatches(w.sql, ann.id)).toEqual([]);
    expect(await ledgerMismatches(w.sql, bo.id)).toEqual([]);
    // After: greyed, with why; the reversal listed with the admin.
    const after = await page();
    expect(after).toContain('<button class="ban" disabled>Reverse trade</button>');
    expect(after).toContain(`<p class="muted">${esc(REVERSAL_LINES.nothing)}</p>`);
    expect(after).toContain(`<td>${ERIC}</td>`);
    expect(after).toContain(`<td class="wrap">trade ${id}: 1 back (Santa Hat (Sage))</td><td class="wrap">Ann&#39;s account was stolen</td>`);
    // Each account's page lists the trade, reversed, with its page; the log has the action, and why for the admins. The account's
    // own data download has what moved and never why.
    for (const u of [ann, bo]) {
      const acct = await (await w.call(`/admin/payments/account/${u.id}`, { cookie: w.ericCookie }))!.text();
      const row = acct.split("<tr>").find((r) => r.includes(`/admin/payments/trade/${id}`))!;
      expect(row).toContain('done · <b class="review">reversed</b>');
      expect(acct).toContain(`<td>reverse trade</td><td>${ERIC}</td><td class="wrap">trade ${id}: 1 back (Santa Hat (Sage)) <span class="muted">Why: Ann&#39;s account was stolen</span></td>`);
      const d = JSON.stringify(await accountDownload(w.sql, u, now + 1));
      expect(d).toContain(`trade ${id}: 1 back (Santa Hat (Sage))`);
      expect(d).not.toContain("stolen");
    }
    // The Payments tab's own list of recent actions shows why too.
    expect(await (await w.call("/admin/payments", { cookie: w.ericCookie }))!.text()).toContain('<span class="muted">Why: Ann&#39;s account was stolen</span>');
    // "Reversed" is read from the account's reversal rows themselves, however many newer rows its Log table (the newest 200) holds.
    await w.sql.run(
      "INSERT INTO payments_log (at, by, user_id, action, detail) SELECT ?, ?, ?, 'lift hold', 'filler' FROM json_each(?)",
      now + DAY,
      ERIC,
      ann.id,
      JSON.stringify(Array.from({ length: 201 }, (_, i) => i)),
    );
    const busy = await (await w.call(`/admin/payments/account/${ann.id}`, { cookie: w.ericCookie }))!.text();
    expect(busy).not.toContain("<td>reverse trade</td>");
    expect(busy.split("<tr>").find((r) => r.includes(`/admin/payments/trade/${id}`))!).toContain('done · <b class="review">reversed</b>');

    // A one-sided reversal (the outside review, Dec 17): Ann's cane went to Bo for his tube, and Bo deleted the cane. The page counts each
    // side and warns, on the page and in the confirm, that Ann gets nothing back while Bo still gets his tube.
    const cane = await copyFor(ann.id, "candy-cane");
    const tube = await copyFor(bo.id, "gift-tube");
    const lop = await traded([cane], [tube]);
    await deleteItems(w.sql, (await ledgerAccount(w.sql, bo.id))!, [cane], now);
    const warned = await page(lop);
    const warning = REVERSAL_LINES.oneSided("ann", 1, "bo", 1);
    expect(warned).toContain("<p>ann gets back 0 of 1; 1 can&#39;t come back now. bo gets back 1 of 1.</p>");
    expect(warned).toContain(`<div class="card"><b class="banned">${esc(warning)}</b></div>`);
    expect(warned).toContain(`data-confirm="${esc(`Reverse this trade? ann gets back 0 of 1; 1 can't come back now. bo gets back 1 of 1. ${warning} This can't be undone here.`)}"`);
    expect(warned).toContain('<button class="ban">Reverse trade</button>');
  });

  it("support's JSON route logs its refund with the admin too", async () => {
    const w = await site();
    const now = Date.now();
    const fa = await signedIn(w.sql, "fa@example.com", now);
    const order = await buy(w.sql, fa, 200, "fake_fa_1", now);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      const r = (await handleOpsAdmin(
        new Request("https://hunchess.test/api/admin/payments/refund", {
          method: "POST",
          headers: { cookie: w.ericCookie, origin: "https://hunchess.test", "content-type": "application/json" },
          body: JSON.stringify({ order }),
        }),
        w.env as never,
      ))!;
      expect([r.status, await r.json()]).toEqual([200, { coins: 200, cents: 199, sent: true }]);
    } finally {
      log.mockRestore();
    }
    expect((await logOf(w.sql, fa.id)).map((l) => [l.by, l.action, l.detail])).toEqual([[ERIC, "refund in full", `order ${order}: 200 coins taken back, $1.99 before tax, sent`]]);
  });
});

describe("the log and the account's data", () => {
  it("the download has the actions on the account (what and when, never who); deleting keeps them as the deleted account's, with only the day (details too)", async () => {
    const { sql } = await world();
    const gil = await signedIn(sql, "gil@example.com");
    const o1 = await buy(sql, gil, 200, "cs_test_gil_1");
    for (let i = 2; i <= 4; i++) await buy(sql, gil, 200, `cs_test_gil_${i}`, T0 + i);
    // Held (a refund and two chargebacks: 3 counted) and closed (the 2nd chargeback); then Lift hold, Reopen and Refund everything.
    expect(await refundCoins(sql, gil.id, o1, T0 + 10, money().send)).toMatchObject({ ok: true });
    await chargeback(sql, { session: "cs_test_gil_2" }, T0 + 11, null, T0 + 11);
    expect(await chargeback(sql, { session: "cs_test_gil_3" }, T0 + 12, null, T0 + 12)).toMatchObject({ closed: true });
    const until = (await countsOf(sql, gil.id))!.hold_until!;
    expect(await liftHold(sql, ERIC, gil.id, T0 + 3_600_000)).toMatch(/^Hold lifted/);
    expect(await reopen(sql, ERIC, gil.id, T0 + 3_600_001)).toMatch(/^Reopened/);
    expect(await refundAll(sql, ERIC, gil.id, T0 + 3_600_002, money().send)).toMatch(/^Refunded 1 purchase/);
    const details = [
      ["lift hold", `held until ${dayOf(until)}; 3 refunds and chargebacks counted; 0 Buy taps while held`],
      ["reopen", `closed ${dayOf(T0 + 12)} (chargebacks)`],
      ["refund everything", "1 purchase: 200 coins taken back and $1.99 before tax (1 sent, 0 pending)."],
    ];
    const d = (await accountDownload(sql, gil, T0 + 3_600_003)) as { purchases: { adminActions: { at: string; action: string; detail: string }[] } };
    expect(d.purchases.adminActions.map((a) => [a.action, a.detail])).toEqual(details);
    expect(d.purchases.adminActions[0]!.at).toBe(new Date(T0 + 3_600_000).toISOString());
    expect(JSON.stringify(d)).not.toContain("eric@example.com");
    await deleteAccount(sql, gil, T0 + 2 * DAY);
    expect(await logOf(sql, gil.id)).toEqual([]);
    // Kept as the deleted account's: only the day, in the time and in the details (no time of day), and no op_id (Refund everything's
    // held a ledger ref).
    const kept = await logOf(sql, "deleted");
    expect(kept.map((l) => [l.at, l.by, l.action, l.detail])).toEqual(details.map(([a, t]) => [T0 - (T0 % DAY), ERIC, a, t]));
    for (const l of kept) expect(l.detail).not.toMatch(/\d\d:\d\d/);
    expect(await sql.all("SELECT op_id FROM payments_log WHERE op_id IS NOT NULL")).toEqual([]);
  });
});
