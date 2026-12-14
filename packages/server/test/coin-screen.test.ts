import { afterEach, describe, expect, it, vi } from "vitest";
import { BUY_LINES, PAYMENTS } from "@chessroyale/core";
import { DELETED_ID, createGuest, createSession, ensureSchema, signInWithIdentity, type User } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { cleanOrder, findOrder, orderNumber } from "../src/purchases.ts";
import { memoryDb } from "./memory-db.ts";

// (Coin packs are on sale in these tests unless one turns them off: PAYMENTS.live is the server's switch, off until the design's PR 12;
// purchases.ts salesOpen.)
const sale = vi.hoisted(() => ({ live: true }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return {
    ...real,
    PAYMENTS: {
      ...real.PAYMENTS,
      get live() {
        return sale.live;
      },
    },
  };
});
afterEach(() => {
  sale.live = true;
});

/**
 * The coin screen's server pieces (payments PR 7, Dec 2; docs/decisions/2026-12-02-coin-screen.md): the heads-up's flag on the account,
 * the Purchases page's list and the profile's refundable count, and the stand-in checkout (only where TEST_SWITCHES is on), which goes
 * through the real rule (recordCheckout) and credit (creditPurchase).
 */

const origin = "https://hunchess.com";
const DAY = 86_400_000;

async function setup() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const call = async (env: object, path: string, init: RequestInit & { cookie?: string; country?: string } = {}) => {
    const headers = new Headers(init.headers);
    if (init.cookie) headers.set("cookie", init.cookie);
    const request = new Request(origin + path, { ...init, headers });
    if (init.country) Object.defineProperty(request, "cf", { value: { country: init.country } });
    return (await handleAccountApi(request, env as never))!;
  };
  const signedIn = async (email: string) => {
    const g = await createGuest(sql, Date.now(), "Player");
    const user = await signInWithIdentity(sql, g.user, "email", email, {}, Date.now());
    // (Its own session, as the API's sign-in gives one: signing a guest up in place ends the guest's, the review of #1193's S1.)
    return { id: user.id, cookie: `hc_session=${await createSession(sql, user.id, Date.now())}` };
  };
  return { sql, d1, call, signedIn };
}

const asJson = { origin, "content-type": "application/json" };

describe("the heads-up: shown until its box is ticked", () => {
  it("GET /api/buy says headsUp until POST /api/buy/heads-up (from this site); then never again; a guest's too, only where sign-in isn't set up", async () => {
    const { d1, call, signedIn, sql } = await setup();
    const env = { DB: d1 };
    const ann = await signedIn("ann@example.com");
    const headsUp = async (cookie: string) => ((await (await call(env, "/api/buy", { cookie, country: "US" })).json()) as { headsUp: boolean }).headsUp;
    expect(await headsUp(ann.cookie)).toBe(true);
    expect(await headsUp(ann.cookie)).toBe(true);
    // (A change from another site is refused before any route, by index.ts's one Origin check: accounts-audit.test.ts, Dec 3.)
    expect(await headsUp(ann.cookie)).toBe(true);
    expect((await call(env, "/api/buy/heads-up", { method: "POST", cookie: ann.cookie, headers: { origin } })).status).toBe(200);
    expect(await headsUp(ann.cookie)).toBe(false);
    // (BuyStatus is all still there beside it.)
    expect(await (await call(env, "/api/buy", { cookie: ann.cookie, country: "US" })).json()).toMatchObject({ line: null, askBand: true, headsUp: false });
    // A guest where sign-in isn't set up (local, a test site without it): shown, and ticked on its guest account.
    const g = await createGuest(sql, Date.now(), "Gus");
    const gc = `hc_session=${g.token}`;
    expect(await headsUp(gc)).toBe(true);
    await call(env, "/api/buy/heads-up", { method: "POST", cookie: gc, headers: { origin } });
    expect(await headsUp(gc)).toBe(false);
    // Where sign-in is set up, a guest can't tick it (sign up first: since Dec 14 the guest gate refuses it before the route, guest-gate.ts),
    // and nothing is stored.
    const live = { DB: d1, RESEND_API_KEY: "re_test" };
    const g2 = await createGuest(sql, Date.now(), "Gia");
    const g2c = `hc_session=${g2.token}`;
    const { guestGate } = await import("../src/guest-gate.ts");
    const asked = new Request(`${origin}/api/buy/heads-up`, { method: "POST", headers: { origin, cookie: g2c } });
    const refused = (await guestGate(sql, live as never, asked, new URL(asked.url), Date.now()))!;
    expect([refused.status, ((await refused.json()) as { signUp?: boolean }).signUp]).toEqual([403, true]);
    expect(await sql.first("SELECT buy_notice_off AS off FROM users WHERE id = ?", g2.user.id)).toEqual({ off: null });
  });
});

describe("the stand-in checkout and the Purchases page", () => {
  it("is there only with TEST_SWITCHES; pays through the rule and the credit; lists paid purchases newest first with the refundable", async () => {
    const { d1, call, signedIn, sql } = await setup();
    const ann = await signedIn("ann@example.com");
    const fake = (env: object, pack: string, country = "US") => call(env, "/api/buy/fake", { method: "POST", cookie: ann.cookie, country, headers: asJson, body: JSON.stringify({ pack }) });
    const [p200, p520, p6000] = [PAYMENTS.packs[0]!, PAYMENTS.packs[1]!, PAYMENTS.packs[4]!];
    // Not on production (no TEST_SWITCHES): not there, nothing written.
    expect((await fake({ DB: d1 }, p200.id)).status).toBe(404);
    const env = { DB: d1, TEST_SWITCHES: "1" };
    // From this site's own page only.
    // The rule first: the band question unanswered, the country, a hold.
    const r0 = await fake(env, p200.id);
    expect([r0.status, await r0.json()]).toEqual([409, { message: BUY_LINES.band }]);
    await call(env, "/api/buy/band", { method: "POST", cookie: ann.cookie, country: "US", headers: asJson, body: JSON.stringify({ band: "16-17" }) });
    const abroad = await fake(env, p200.id, "FR");
    expect([abroad.status, await abroad.json()]).toEqual([409, { message: BUY_LINES.country }]);
    // While packs aren't on sale (PAYMENTS.live off, the server's switch since Dec 3): refused with its line, TEST_SWITCHES or not.
    sale.live = false;
    const closed = await fake(env, p200.id);
    expect([closed.status, await closed.json()]).toEqual([409, { message: BUY_LINES.notOnSale }]);
    expect(await sql.all("SELECT * FROM purchases")).toEqual([]);
    sale.live = true;

    const first = await fake(env, p200.id);
    expect([first.status, await first.json()]).toEqual([200, { coins: 200, first: true }]);
    const second = await fake(env, p520.id);
    expect(await second.json()).toEqual({ coins: 520, first: false });
    // 16-17: $50 a month; $6.98 spent, so the $49.99 pack is past the cap.
    const capped = await fake(env, p6000.id);
    expect(capped.status).toBe(409);
    expect(((await capped.json()) as { message: string }).message).toMatch(/^Monthly limit/);

    const list = (await (await call(env, "/api/buy/purchases", { cookie: ann.cookie })).json()) as {
      coins: number;
      refundable: number;
      purchases: { order: string; pack: string; coins: number; cents: number; status: string; paidAt: number }[];
    };
    expect(list.coins).toBeGreaterThanOrEqual(720);
    expect(list.refundable).toBe(720);
    expect(list.purchases.map((p) => [p.pack, p.coins, p.cents, p.status])).toEqual([
      [p520.id, 520, 499, "paid"],
      [p200.id, 200, 199, "paid"],
    ]);
    // The order number comes from the checkout's session (the first 12 bytes of its SHA-256, in fours), never the ledger `ref`
    // (review M1: deleting the account drops the `ref` so nothing naming the buyer leads to its ledger rows).
    const rows = await sql.all<{ session_id: string; ref: string }>("SELECT session_id, ref FROM purchases WHERE user_id = ? ORDER BY paid_at DESC", ann.id);
    expect(list.purchases.map((p) => p.order)).toEqual(await Promise.all(rows.map((r) => orderNumber(r.session_id))));
    for (const p of list.purchases) expect(p.order).toMatch(/^[0-9A-F]{4}(-[0-9A-F]{4}){5}$/);
    const body = JSON.stringify(list).toLowerCase();
    for (const r of rows) expect(body).not.toContain(r.ref.toLowerCase());

    // Another account's purchases never show in Ann's list, nor hers in theirs (review M3).
    const bob = await signedIn("bob@example.com");
    await call(env, "/api/buy/band", { method: "POST", cookie: bob.cookie, country: "US", headers: asJson, body: JSON.stringify({ band: "18+" }) });
    const bobPaid = await call(env, "/api/buy/fake", { method: "POST", cookie: bob.cookie, country: "US", headers: asJson, body: JSON.stringify({ pack: p200.id }) });
    expect(await bobPaid.json()).toEqual({ coins: 200, first: true });
    const orders = async (cookie: string) => ((await (await call(env, "/api/buy/purchases", { cookie })).json()) as { purchases: { order: string }[] }).purchases.map((p) => p.order);
    const bobRow = await sql.first<{ session_id: string }>("SELECT session_id FROM purchases WHERE user_id = ?", bob.id);
    expect(await orders(ann.cookie)).toEqual(list.purchases.map((p) => p.order));
    expect(await orders(bob.cookie)).toEqual([await orderNumber(bobRow!.session_id)]);

    // Refundable for 14 days only; a checkout never paid isn't listed.
    await sql.run("UPDATE purchases SET paid_at = paid_at - ? WHERE pack = ?", 15 * DAY, p200.id);
    await sql.run("INSERT INTO purchases (session_id, ref, user_id, pack, coins, cents, created_at) VALUES ('cs_open_one', 'r0', ?, ?, 200, 199, ?)", ann.id, p200.id, Date.now());
    const later = (await (await call(env, "/api/buy/purchases", { cookie: ann.cookie })).json()) as { refundable: number; purchases: unknown[] };
    expect(later.refundable).toBe(520);
    expect(later.purchases).toHaveLength(2);
  });

  it("support finds a purchase by its order number, typed any way, and after the account is deleted (by its session; the ref is gone)", async () => {
    const { d1, call, signedIn, sql } = await setup();
    const env = { DB: d1, TEST_SWITCHES: "1" };
    const ann = await signedIn("ann@example.com");
    await call(env, "/api/buy/band", { method: "POST", cookie: ann.cookie, country: "US", headers: asJson, body: JSON.stringify({ band: "18+" }) });
    await call(env, "/api/buy/fake", { method: "POST", cookie: ann.cookie, country: "US", headers: asJson, body: JSON.stringify({ pack: PAYMENTS.packs[1]!.id }) });
    const [order] = ((await (await call(env, "/api/buy/purchases", { cookie: ann.cookie })).json()) as { purchases: { order: string }[] }).purchases.map((p) => p.order);
    const row = await sql.first<{ session_id: string; ref: string }>("SELECT session_id, ref FROM purchases WHERE user_id = ?", ann.id);
    expect(await findOrder(sql, order!)).toMatchObject({ sessionId: row!.session_id, userId: ann.id, pack: PAYMENTS.packs[1]!.id, cents: PAYMENTS.packs[1]!.cents, status: "paid" });
    expect(await findOrder(sql, ` ${order!.toLowerCase().replace(/-/g, " ")} `)).toMatchObject({ sessionId: row!.session_id });
    expect(Object.keys((await findOrder(sql, order!))!)).not.toContain("ref");
    // Not an order number, or none that matches: nothing.
    expect(cleanOrder("not an order")).toBeNull();
    expect(await findOrder(sql, "0000-0000-0000-0000-0000-0000")).toBeNull();
    // The ledger ref, typed as an order number, finds nothing.
    expect(await findOrder(sql, row!.ref)).toBeNull();
    // Ann deletes her account: the kept sale (no ref) is still found by her order number, as the deleted account's.
    const user = (await sql.first<User>("SELECT * FROM users WHERE id = ?", ann.id))!;
    await deleteAccount(sql, user, Date.now());
    expect(await sql.first("SELECT ref FROM purchases WHERE session_id = ?", row!.session_id)).toEqual({ ref: null });
    expect(await findOrder(sql, order!)).toMatchObject({ sessionId: row!.session_id, userId: DELETED_ID });
  });

  it("a guest: no checkout, an empty list", async () => {
    const { d1, call, sql } = await setup();
    const env = { DB: d1, TEST_SWITCHES: "1" };
    const g = await createGuest(sql, Date.now(), "Gus");
    const cookie = `hc_session=${g.token}`;
    const r = await call(env, "/api/buy/fake", { method: "POST", cookie, country: "US", headers: asJson, body: JSON.stringify({ pack: PAYMENTS.packs[0]!.id }) });
    expect([r.status, await r.json()]).toEqual([409, { message: BUY_LINES.guest }]);
    // (PR 9: with the item returns, none to make: a guest can't return anything, the route refusing it.)
    expect(await (await call(env, "/api/buy/purchases", { cookie })).json()).toEqual({ coins: expect.any(Number), refundable: 0, purchases: [], returns: { left: PAYMENTS.itemReturns, items: [] } });
  });
});
