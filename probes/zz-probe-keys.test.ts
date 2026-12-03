import { describe, expect, it, vi } from "vitest";
import { GUEST_LINES, PAYMENTS, XP, keyPrice, pausedLine } from "@chessroyale/core";
import { SPEND_RETRY, buyKey, createGuest, createSession, ensureSchema, grantReward, markAgeOk, shopState, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { lockerState } from "../src/locker.ts";
import { answerBand, coinSplit, creditPurchase, recordCheckout } from "../src/purchases.ts";
import { setCase } from "../src/fairplay.ts";
import { grantXp, type XpGame } from "../src/xp.ts";
import { memoryDb } from "./memory-db.ts";

// Review probes for PR #1218 (keys for coins). Not part of the PR.
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return { ...real, PAYMENTS: { ...real.PAYMENTS, live: true } };
});
const { default: worker } = await import("../src/index.ts");
const ctx = { waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined), passThroughOnException() {} } as unknown as ExecutionContext;

const T0 = Date.UTC(2026, 11, 3, 12, 0);
const MIN = 60_000;
const price = keyPrice();

async function world() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  return { sql, db, d1 };
}
async function account(sql: Sql, email: string): Promise<{ user: User; token: string }> {
  const user = await signInWithIdentity(sql, (await createGuest(sql, T0, "Player")).user, "email", email, {}, T0);
  await markAgeOk(sql, user.id, T0);
  const token = await createSession(sql, user.id, T0);
  return { user, token };
}
const api = async (env: object, token: string | null, path: string, body: unknown) => {
  const headers: Record<string, string> = { "content-type": "application/json", origin: "https://hunchess.test" };
  if (token) headers.cookie = `hc_session=${token}`;
  const res = (await handleAccountApi(new Request(`https://hunchess.test${path}`, { method: "POST", headers, body: JSON.stringify(body) }), env as never))!;
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
const keys = async (sql: Sql, id: string) => (await lockerState(sql, id)).keys;

describe("P1: POST /api/shop/key through the API", () => {
  it("a limited guest is refused; PAUSE_SHOP refuses; short is a 402 with the line; no request id is a 400; a buy and its retry charge once", async () => {
    const { sql, d1 } = await world();
    const env = { DB: d1, RESEND_API_KEY: "re_test" };
    // A guest where sign-in is set up.
    const g = await createGuest(sql, T0, "Player");
    await grantReward(sql, g.user.id, 500, 0);
    expect(await api(env, g.token, "/api/shop/key", { request: "tap-guest-0001" })).toEqual({ status: 403, body: { message: GUEST_LINES.shop, signUp: true } });
    expect((await shopState(sql, g.user.id)).coins).toBe(500);
    const ann = await account(sql, "ann@example.com");
    await grantReward(sql, ann.user.id, price - 60, 0);
    expect(await api({ ...env, PAUSE_SHOP: "1" }, ann.token, "/api/shop/key", { request: "tap-ann-00001" })).toEqual({ status: 503, body: { message: pausedLine("shop"), paused: "shop" } });
    expect(await api(env, ann.token, "/api/shop/key", { request: "tap-ann-00001" })).toEqual({ status: 402, body: { message: `You need ${price} coins. You have ${price - 60}.` } });
    expect(await api(env, ann.token, "/api/shop/key", {})).toEqual({ status: 400, body: { message: SPEND_RETRY } });
    await grantReward(sql, ann.user.id, 110, 0);
    const first = await api(env, ann.token, "/api/shop/key", { request: "tap-ann-00002" });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ shop: { coins: 50 }, locker: { keys: 1 } });
    const retry = await api(env, ann.token, "/api/shop/key", { request: "tap-ann-00002" });
    expect(retry.body).toMatchObject({ shop: { coins: 50 }, locker: { keys: 1 } });
    expect(await ledgerMismatches(sql, ann.user.id)).toEqual([]);
  });

  it("a banned account: the Worker's ban gate answers, nothing is charged", async () => {
    const { sql, d1 } = await world();
    const env = { DB: d1, RESEND_API_KEY: "re_test", LOAD_TEST: "1" };
    const bo = await account(sql, "bo@example.com");
    await grantReward(sql, bo.user.id, 500, 0);
    await setCase(sql, bo.user.id, "banned", "admin", "probe", T0);
    const res = await worker.fetch(
      new Request("https://hunchess.test/api/shop/key", { method: "POST", headers: { cookie: `hc_session=${bo.token}`, "content-type": "application/json", origin: "https://hunchess.test" }, body: JSON.stringify({ request: "tap-bo-000001" }) }),
      env as never,
      ctx,
    );
    expect(res.status).toBe(403);
    expect(res.headers.get("x-hc-banned")).toBe("1");
    expect((await shopState(sql, bo.user.id)).coins).toBe(500);
    expect(await keys(sql, bo.user.id)).toBe(0);
  });
});

describe("P2: a crash after the batch committed (the answer lost): the app's retry with the same id charges once", () => {
  it("the first try throws after its write; the second answers the key, coins taken once", async () => {
    const { sql } = await world();
    const ann = await account(sql, "ann@example.com");
    await grantReward(sql, ann.user.id, 2 * price, 0);
    const lost: Sql = { ...sql, batch: async (s) => (await sql.batch(s), Promise.reject(new Error("connection lost after commit"))) };
    await expect(buyKey(lost, ann.user.id, "tap-crash-001", T0)).rejects.toThrow("connection lost");
    const again = await buyKey(sql, ann.user.id, "tap-crash-001", T0 + 800);
    expect(again.ok && [again.shop.coins, again.locker.keys]).toEqual([price, 1]);
    expect(await ledgerMismatches(sql, ann.user.id)).toEqual([]);
  });
});

describe("P3: bought coins pay for a key once earned ones run out (applySpend), not earned coins only", () => {
  it("30 earned + a 200-coin pack: the key takes the 30 earned and 70 bought", async () => {
    const { sql } = await world();
    const ann = await account(sql, "ann@example.com");
    expect(await answerBand(sql, ann.user.id, "18+", "US", T0)).toMatchObject({ ok: true });
    await grantReward(sql, ann.user.id, 30, 0);
    const pack = PAYMENTS.packs.find((p) => p.coins === 200)!;
    expect(await recordCheckout(sql, ann.user, pack.id, "cs_probe_1", T0 - MIN, "US")).toMatchObject({ ok: true });
    const row = await sql.first<{ cents: number }>("SELECT cents FROM purchases WHERE session_id = ?", "cs_probe_1");
    expect(await creditPurchase(sql, { id: "cs_probe_1", paid: true, subtotalCents: row!.cents, taxCents: 0, currency: "usd", paymentIntent: null, cardCountry: "US" }, T0)).toMatchObject({ ok: true });
    expect(await coinSplit(sql, ann.user.id)).toEqual({ coins: 230, bought: 200, earned: 30 });
    const r = await buyKey(sql, ann.user.id, "tap-bought-01", T0 + MIN);
    expect(r.ok).toBe(true);
    expect(await coinSplit(sql, ann.user.id)).toEqual({ coins: 130, bought: 130, earned: 0 });
    expect(await ledgerMismatches(sql, ann.user.id)).toEqual([]);
  });
});

describe("P4: the first daily key per account: delete and sign up again", () => {
  const game = (key: string, now = T0): XpGame => ({ key, facts: { ms: 12 * MIN + 30_000, moves: 20, won: false }, signedInOnly: true, now });
  it("the new account (same email) gets its own first daily key; the deleted one's went with it, so nothing piles up", async () => {
    const { sql } = await world();
    const a1 = await account(sql, "ann@example.com");
    expect((await grantXp(sql, a1.user.id, game("lobby:AAAAA:1")))?.rewards?.dailyKeys).toBe(XP.firstDailyKeys);
    expect(await keys(sql, a1.user.id)).toBe(XP.firstDailyKeys);
    await deleteAccount(sql, a1.user, T0 + MIN);
    const a2 = await account(sql, "ann@example.com");
    expect(a2.user.id).not.toBe(a1.user.id);
    expect((await grantXp(sql, a2.user.id, game("lobby:BBBBB:1", T0 + 2 * MIN)))?.rewards?.dailyKeys).toBe(XP.firstDailyKeys);
    expect(await keys(sql, a2.user.id)).toBe(XP.firstDailyKeys);
    // (Same XP day as the first account's daily: the new account's daily is its own, keyed by its new ledger id.)
    const total = await sql.first<{ n: number }>("SELECT COALESCE(SUM(crate_keys), 0) AS n FROM wallets");
    expect(total?.n).toBe(XP.firstDailyKeys);
  });
});

describe("P5: a key bought with coins isn't an item return", () => {
  it("Item returns lists nothing after a key buy, with both returns left", async () => {
    const { itemReturns } = await import("../src/purchases.ts");
    const { sql } = await world();
    const ann = await account(sql, "ann@example.com");
    await grantReward(sql, ann.user.id, price, 0);
    expect((await buyKey(sql, ann.user.id, "tap-return-01", T0)).ok).toBe(true);
    expect(await itemReturns(sql, ann.user.id)).toEqual({ left: PAYMENTS.itemReturns, items: [] });
  });
});
