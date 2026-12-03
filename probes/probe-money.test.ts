import { describe, expect, it, vi } from "vitest";
import { PAYMENTS, XP, shopItem } from "@chessroyale/core";
import { buyItem, createGuest, createSession, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { lockerState } from "../src/locker.ts";
import { answerBand, buyStatus, chargeback, creditPurchase, orderNumber, recordCheckout, refundCoins, type SendRefund } from "../src/purchases.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Probes for the money review (branch review/fable-money, review.md). Each test states what an outsider would expect and FAILS on
 * main at 97b98d4: the failure is the finding. Nothing under review is changed. To run: copy this file to packages/server/test/ and
 * `npx vitest run packages/server/test/probe-money.test.ts`.
 */

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));
// (The coin shop is free while SHOP_FREE is on; probes 4 and 5 spend coins, so it's off here, as refunds.test.ts and shop-buy.test.ts do.)
vi.mock("@chessroyale/core", async (orig) => ({ ...(await orig<typeof import("@chessroyale/core")>()), SHOP_FREE: false }));

const T0 = Date.UTC(2026, 11, 2, 12, 0);
const MIN = 60_000;
const HOUR = 3_600_000;
/** A God King effect in the coin shop, and its price in coins. */
const STORM = "king-storm";
const PRICE = shopItem(STORM)!.price;
const DAY = 86_400_000;
const pack = (coins: number) => PAYMENTS.packs.find((p) => p.coins === coins)!;

async function world() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  return { sql, d1 };
}
async function signedIn(sql: Sql, email: string, now = T0): Promise<User> {
  return signInWithIdentity(sql, (await createGuest(sql, now, "Player")).user, "email", email, {}, now);
}
async function adult(sql: Sql, email: string, now = T0): Promise<User> {
  const user = await signedIn(sql, email, now);
  expect(await answerBand(sql, user.id, "18+", "US", now)).toMatchObject({ ok: true });
  return user;
}
async function buy(sql: Sql, user: User, coins: number, session: string, now = T0): Promise<string> {
  expect(await recordCheckout(sql, user, pack(coins).id, session, now - MIN, "US")).toMatchObject({ ok: true });
  const p = pack(coins);
  expect(await creditPurchase(sql, { id: session, paid: true, subtotalCents: p.cents, taxCents: 0, currency: "usd", paymentIntent: `pi_${session}`, cardCountry: "US" }, now)).toMatchObject({ ok: true });
  return orderNumber(session);
}
const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
const countsOf = (sql: Sql, id: string) =>
  sql.first<{ refund_count: number; hold_until: number | null; chargebacks: number; closed_at: number | null }>("SELECT refund_count, hold_until, chargebacks, closed_at FROM users WHERE id = ?", id);

describe("probe 1: coins, XP, crates and keys with no chess played", () => {
  it("a script that only calls start, waits, and posts a result earns nothing", async () => {
    const { sql, d1 } = await world();
    const bot = await signedIn(sql, "bot@example.com", Date.now());
    const cookie = `hc_session=${await createSession(sql, bot.id, Date.now())}`;
    const env = { DB: d1 };
    const post = async (path: string, body: unknown) =>
      (await (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie } }), env as never))!.json()) as Record<string, unknown>;
    // Four "games" of 30 minutes: no board, no moves sent, no engine, only a number in the body. (The test moves the server's start
    // time back in place of waiting 30 minutes.)
    for (let i = 0; i < 4; i++) {
      const { game } = (await post("/api/xp/solo/start", {})) as { game: string };
      await sql.run("UPDATE solo_games SET started_at = started_at - ? WHERE user_id = ?", 30 * MIN, bot.id);
      await post("/api/results", { placement: 1, players: 1, mode: "boss", game, moves: 30, won: true, teamWon: true });
    }
    const locker = await lockerState(sql, bot.id);
    const got = { coins: await coinsOf(sql, bot.id), xp: (await sql.first<{ xp: number }>("SELECT xp FROM wallets WHERE user_id = ?", bot.id))?.xp ?? 0, crates: locker.crates, keys: locker.keys };
    console.log("probe 1: four fake solo results paid", got, `(XP.soloMinutesPerDay ${XP.soloMinutesPerDay})`);
    expect(got).toEqual({ coins: 0, xp: 0, crates: 0, keys: 0 });
  });

  it("a boss token needs a boss battle, not five minutes between two requests", async () => {
    const { sql, d1 } = await world();
    const bot = await signedIn(sql, "bot2@example.com", Date.now());
    const cookie = `hc_session=${await createSession(sql, bot.id, Date.now())}`;
    const post = async (path: string, body: unknown) =>
      (await (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie } }), { DB: d1 } as never))!.json()) as Record<string, unknown>;
    const { battle } = (await post("/api/boss/solo/start", {})) as { battle: string };
    await sql.run("UPDATE solo_battles SET started_at = started_at - ? WHERE user_id = ?", 5 * MIN, bot.id);
    const done = (await post("/api/boss/solo/finish", { battle })) as { counted: boolean; token: string | null };
    console.log("probe 1b: start, wait 5 minutes, finish:", done);
    expect(done.token).toBeNull();
  });
});

describe("probe 2: PAYMENTS.live is off, so nothing can be bought", () => {
  it("the server refuses a checkout and greys every pack while coin packs aren't on sale", async () => {
    expect(PAYMENTS.live).toBe(false);
    const { sql } = await world();
    const ann = await adult(sql, "ann@example.com");
    const status = await buyStatus(sql, ann.id, "US", T0);
    const made = await recordCheckout(sql, ann, pack(520).id, "cs_live_probe0001", T0, "US");
    console.log("probe 2: with PAYMENTS.live false, /api/buy says", { line: status.line }, "and recordCheckout says", made);
    expect(status.line).not.toBeNull();
    expect(made.ok).toBe(false);
  });
});

describe("probe 3: the hold and the chargeback count follow the person", () => {
  it("Delete account, then the same email again, is still held after 3 refunds", async () => {
    const { sql } = await world();
    let ann = await adult(sql, "ann@example.com");
    const send: SendRefund = async () => ({ ok: true, ref: "re_1" });
    for (let i = 0; i < 3; i++) {
      const order = await buy(sql, ann, 200, `cs_test_refund000${i}`, T0 + i * MIN);
      expect(await refundCoins(sql, ann.id, order, T0 + i * MIN + 1, send)).toMatchObject({ ok: true });
    }
    expect((await buyStatus(sql, ann.id, "US", T0 + HOUR)).held).toBe(true);
    await deleteAccount(sql, ann, T0 + HOUR);
    ann = await adult(sql, "ann@example.com", T0 + 2 * HOUR);
    const after = await buyStatus(sql, ann.id, "US", T0 + 2 * HOUR);
    console.log("probe 3a: after Delete account and signing in again with the same email:", { held: after.held, line: after.line, counts: await countsOf(sql, ann.id) });
    expect(after.held).toBe(true);
  });

  it("a chargeback, Delete account, the same email again: the next chargeback is the 2nd and closes", async () => {
    const { sql } = await world();
    let ann = await adult(sql, "ann@example.com");
    await buy(sql, ann, 6000, "cs_test_cb00000001");
    expect(await chargeback(sql, { session: "cs_test_cb00000001" }, T0 + HOUR)).toMatchObject({ ok: true, taken: 6000 });
    expect((await countsOf(sql, ann.id))?.chargebacks).toBe(1);
    await deleteAccount(sql, ann, T0 + 2 * HOUR);
    ann = await adult(sql, "ann@example.com", T0 + 3 * HOUR);
    await buy(sql, ann, 6000, "cs_test_cb00000002", T0 + 3 * HOUR);
    const second = await chargeback(sql, { session: "cs_test_cb00000002" }, T0 + 4 * HOUR);
    console.log("probe 3b: the same email's 2nd chargeback:", second, await countsOf(sql, ann.id));
    expect(second).toMatchObject({ ok: true, closed: true });
  });
});

describe("probe 4: a pack bought while the balance is below zero", () => {
  it("can be refunded for its full price while none of it was spent", async () => {
    const { sql } = await world();
    const ann = await adult(sql, "ann@example.com");
    // A first pack, part of it spent in the coin shop, then charged back: every coin of it comes off, so the balance is below zero.
    await buy(sql, ann, 520, "cs_test_neg0000001");
    expect(await buyItem(sql, ann.id, STORM, T0 + MIN)).toMatchObject({ ok: true });
    expect(await chargeback(sql, { session: "cs_test_neg0000001" }, T0 + HOUR)).toMatchObject({ ok: true, taken: 520 });
    expect(await coinsOf(sql, ann.id)).toBe(-PRICE);
    // Buying isn't refused (one chargeback doesn't hold) and nothing on the pack says what it will really give, so the player pays
    // $4.99 for "520 coins"...
    const status = await buyStatus(sql, ann.id, "US", T0 + 2 * HOUR);
    expect(status.line).toBeNull();
    expect(status.packs.find((p) => p.coins === 520)).toMatchObject({ coins: 520, line: null });
    const order = await buy(sql, ann, 520, "cs_test_neg0000002", T0 + 2 * HOUR);
    const shown = await coinsOf(sql, ann.id);
    // ...and changes their mind a minute later, not one coin of this pack spent:
    const refund = await refundCoins(sql, ann.id, order, T0 + 2 * HOUR + MIN, async () => ({ ok: true, ref: "re_1" }));
    const row = await sql.first<{ status: string; remaining: number; refunded_cents: number }>("SELECT status, remaining, refunded_cents FROM purchases WHERE session_id = ?", "cs_test_neg0000002");
    console.log(`probe 4: balance after paying $4.99 for 520 coins: ${shown}; Refund gives`, refund, "and leaves the purchase", row);
    expect(refund).toMatchObject({ ok: true, coins: 520, cents: pack(520).cents });
  });
});

describe("probe 5: the terms' carve-out, 'didn't refund what we owed you, it doesn't count against you'", () => {
  it("a chargeback after our own refund's money never went doesn't count", async () => {
    const { sql } = await world();
    const ann = await adult(sql, "ann@example.com");
    const order = await buy(sql, ann, 520, "cs_test_owe0000001");
    // Part of it spent in the coin shop, then Refund of the rest: the coins come off, the money fails and stays pending.
    expect(await buyItem(sql, ann.id, STORM, T0 + MIN)).toMatchObject({ ok: true });
    const failed: SendRefund = async () => ({ ok: false });
    expect(await refundCoins(sql, ann.id, order, T0 + HOUR, failed)).toMatchObject({ ok: true, sent: false });
    // Weeks later the money still hasn't come, so the player goes to the bank.
    const cb = await chargeback(sql, { session: "cs_test_owe0000001" }, T0 + 20 * DAY);
    const counts = await countsOf(sql, ann.id);
    console.log("probe 5: chargeback after our refund stayed pending:", cb, counts, "coins", await coinsOf(sql, ann.id));
    expect(counts?.chargebacks).toBe(0);
  });
});
