import { describe, expect, it } from "vitest";
import { BUY_LINES, PAYMENTS } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { memoryDb } from "./memory-db.ts";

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
    return { id: user.id, cookie: `hc_session=${g.token}` };
  };
  return { sql, d1, call, signedIn };
}

const asJson = { origin, "content-type": "application/json" };

describe("the heads-up: shown until its box is ticked", () => {
  it("GET /api/buy says headsUp until POST /api/buy/heads-up (from this site); then never again, a guest's too", async () => {
    const { d1, call, signedIn, sql } = await setup();
    const env = { DB: d1 };
    const ann = await signedIn("ann@example.com");
    const headsUp = async (cookie: string) => ((await (await call(env, "/api/buy", { cookie, country: "US" })).json()) as { headsUp: boolean }).headsUp;
    expect(await headsUp(ann.cookie)).toBe(true);
    expect(await headsUp(ann.cookie)).toBe(true);
    expect((await call(env, "/api/buy/heads-up", { method: "POST", cookie: ann.cookie, headers: { origin: "https://evil.example" } })).status).toBe(403);
    expect(await headsUp(ann.cookie)).toBe(true);
    expect((await call(env, "/api/buy/heads-up", { method: "POST", cookie: ann.cookie, headers: { origin } })).status).toBe(200);
    expect(await headsUp(ann.cookie)).toBe(false);
    // (BuyStatus is all still there beside it.)
    expect(await (await call(env, "/api/buy", { cookie: ann.cookie, country: "US" })).json()).toMatchObject({ line: null, askBand: true, headsUp: false });
    // A guest: shown, and ticked on its guest account.
    const g = await createGuest(sql, Date.now(), "Gus");
    const gc = `hc_session=${g.token}`;
    expect(await headsUp(gc)).toBe(true);
    await call(env, "/api/buy/heads-up", { method: "POST", cookie: gc, headers: { origin } });
    expect(await headsUp(gc)).toBe(false);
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
    expect((await call(env, "/api/buy/fake", { method: "POST", cookie: ann.cookie, country: "US", headers: { origin: "https://evil.example" }, body: "{}" })).status).toBe(403);
    // The rule first: the band question unanswered, the country, a hold.
    const r0 = await fake(env, p200.id);
    expect([r0.status, await r0.json()]).toEqual([409, { message: BUY_LINES.band }]);
    await call(env, "/api/buy/band", { method: "POST", cookie: ann.cookie, country: "US", headers: asJson, body: JSON.stringify({ band: "16-17" }) });
    const abroad = await fake(env, p200.id, "FR");
    expect([abroad.status, await abroad.json()]).toEqual([409, { message: BUY_LINES.country }]);
    expect(await sql.all("SELECT * FROM purchases")).toEqual([]);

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
    // The order number is the purchase's ledger reference (what support finds it by).
    const refs = await sql.all<{ ref: string }>("SELECT ref FROM purchases ORDER BY created_at DESC");
    expect(list.purchases.map((p) => p.order).sort()).toEqual(refs.map((r) => r.ref).sort());

    // Refundable for 14 days only; a checkout never paid isn't listed.
    await sql.run("UPDATE purchases SET paid_at = paid_at - ? WHERE pack = ?", 15 * DAY, p200.id);
    await sql.run("INSERT INTO purchases (session_id, ref, user_id, pack, coins, cents, created_at) VALUES ('cs_open_one', 'r0', ?, ?, 200, 199, ?)", ann.id, p200.id, Date.now());
    const later = (await (await call(env, "/api/buy/purchases", { cookie: ann.cookie })).json()) as { refundable: number; purchases: unknown[] };
    expect(later.refundable).toBe(520);
    expect(later.purchases).toHaveLength(2);
  });

  it("a guest: no checkout, an empty list", async () => {
    const { d1, call, sql } = await setup();
    const env = { DB: d1, TEST_SWITCHES: "1" };
    const g = await createGuest(sql, Date.now(), "Gus");
    const cookie = `hc_session=${g.token}`;
    const r = await call(env, "/api/buy/fake", { method: "POST", cookie, country: "US", headers: asJson, body: JSON.stringify({ pack: PAYMENTS.packs[0]!.id }) });
    expect([r.status, await r.json()]).toEqual([409, { message: BUY_LINES.guest }]);
    expect(await (await call(env, "/api/buy/purchases", { cookie })).json()).toEqual({ coins: expect.any(Number), refundable: 0, purchases: [] });
  });
});
