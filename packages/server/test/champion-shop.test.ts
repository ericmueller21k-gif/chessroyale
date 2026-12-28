import { describe, expect, it, vi } from "vitest";
import { CHAMPION_LINES, CHROMAS, SHOP, SHOP_FREE, championAsset, championPrice, keyPrice, mulberry32, offerPrice, priceMoved, shopPrices, PAGE_TOO_OLD, SNOWMAN_PRIZE } from "@chessroyale/core";
import { SPEND_RETRY, createGuest, ensureSchema, grantReward, shopState, type Sql } from "../src/accounts.ts";
import { deleteAccount, accountDownload } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { buyChampion, wearChampion } from "../src/champions.ts";
import { applyOp, leg, ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
import { returnItem } from "../src/purchases.ts";
import { memoryDb } from "./memory-db.ts";

// (The shop free here, whatever the setting says: a champion costs its coins all the same.)
vi.mock("@chessroyale/core", async (real) => ({ ...(await real<typeof import("@chessroyale/core")>()), SHOP_FREE: true }));

/**
 * A random champion in a random color for coins (Dec 21; champions.ts): one ledger op per request id with its roll stored in it, never one
 * you have, never charged twice; and the one you wear, on the account. The roll's odds are core's champions.test.ts.
 */
const T0 = Date.UTC(2026, 11, 21, 12, 0);
const ROLL = ["ninja", "storm-wizard"];
const price = championPrice();
/** The color a draw at the very end gives. */
const LAST = CHROMAS.at(-1)!.id;
type Db = ReturnType<typeof memoryDb>["db"];

async function player(coins: number) {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  const { user, token } = await createGuest(sql, T0, "Buyer");
  if (coins) await grantReward(sql, user.id, coins, 0, undefined, T0);
  return { sql, db, d1, id: user.id, user, token };
}
const rowsOf = (db: Db, id: string) => (db.prepare("SELECT champion, chroma FROM champions WHERE user_id = ? ORDER BY got_at, champion, chroma").all(id) as { champion: string; chroma: string }[]).map((r) => `${r.champion}:${r.chroma}`);
const opsOf = (db: Db) => db.prepare("SELECT op_id, asset_kind, asset_id, delta FROM ledger WHERE reason = 'champion' ORDER BY op_id, leg").all() as { op_id: string; asset_kind: string; asset_id: string; delta: number }[];
const tap = (n: number) => `tap-${String(n).padStart(8, "0")}`;
/** Buys until every pair but `left` is owned. */
async function collect(sql: Sql, id: string, left: number) {
  const rng = mulberry32(5);
  for (let i = 0; i < ROLL.length * CHROMAS.length - left; i++) expect((await buyChampion(sql, id, `collect-${String(i).padStart(4, "0")}`, T0 + i, { rng, roll: ROLL })).ok).toBe(true);
}

describe("buying a random champion", () => {
  it("its price off and the champion in, in one op keyed by the tap; SHOP_FREE doesn't make it free", async () => {
    expect(SHOP_FREE).toBe(true);
    const { sql, db, id } = await player(price + 10);
    const got = await buyChampion(sql, id, tap(1), T0, { rng: () => 0, roll: ROLL });
    expect(got).toMatchObject({ ok: true, bought: { champion: "ninja", chroma: "red" }, shop: { coins: 10, champions: { owned: [{ champion: "ninja", chroma: "red" }], on: null } } });
    const legs = opsOf(db);
    expect(legs.map((l) => [l.asset_kind, l.asset_id, l.delta])).toEqual([
      ["champion", "ninja:red", 1],
      ["coins", "", -price],
    ]);
    expect(legs[0]!.op_id).toMatch(/^champion:[0-9a-f]+:tap-00000001$/);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("sells SHOP.champions.roll, and nothing while that's empty", async () => {
    const { sql, db, id } = await player(price);
    expect(await buyChampion(sql, id, tap(2), T0, { roll: [] })).toEqual({ ok: false, message: CHAMPION_LINES.soon });
    expect(opsOf(db)).toEqual([]);
    const got = await buyChampion(sql, id, tap(3), T0);
    expect(SHOP.champions.roll).toContain(got.ok && got.bought.champion);
    expect((await shopState(sql, id)).coins).toBe(0);
  });

  it("every champion on sale in every color, bought one after another: a new one each time and one charge each, then refused", async () => {
    const all = SHOP.champions.roll.length * CHROMAS.length;
    const { sql, db, id } = await player(price * (all + 1));
    const rng = mulberry32(22);
    for (let i = 1; i <= all; i++) {
      expect((await buyChampion(sql, id, tap(i), T0 + i, { rng })).ok).toBe(true);
      expect(new Set(rowsOf(db, id)).size).toBe(i);
    }
    expect(await buyChampion(sql, id, tap(all + 1), T0 + 999, { rng })).toEqual({ ok: false, message: CHAMPION_LINES.all });
    expect(rowsOf(db, id).sort()).toEqual(SHOP.champions.roll.flatMap((c) => CHROMAS.map((x) => `${c}:${x.id}`)).sort());
    expect((await shopState(sql, id)).coins).toBe(price);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("a retry answers the first buy, with another roll ready and no coins left; two attempts of one tap at once charge once", async () => {
    const { sql, db, id } = await player(price * 2);
    expect((await buyChampion(sql, id, tap(1), T0, { rng: () => 0, roll: ROLL })).ok).toBe(true);
    const both = await Promise.all([buyChampion(sql, id, tap(2), T0, { rng: () => 0.3, roll: ROLL }), buyChampion(sql, id, tap(2), T0, { rng: () => 0.9, roll: ROLL })]);
    expect(both.every((r) => r.ok)).toBe(true);
    expect(both[0]!.ok && both[0]!.bought).toEqual(both[1]!.ok && both[1]!.bought);
    expect((await shopState(sql, id)).coins).toBe(0);
    expect(await buyChampion(sql, id, tap(1), T0 + 9, { rng: () => 0.9, roll: ROLL })).toMatchObject({ ok: true, bought: { champion: "ninja", chroma: "red" } });
    expect(rowsOf(db, id)).toHaveLength(2);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("two buys at once that roll the same: one lands it and the other rolls again, each charged once", async () => {
    const { sql, db, id } = await player(price * 2);
    let other = false;
    const racing: Sql = {
      ...sql,
      async batch(statements) {
        if (!other) {
          other = true;
          expect(await buyChampion(sql, id, tap(1), T0, { rng: () => 0, roll: ROLL })).toMatchObject({ ok: true, bought: { champion: "ninja", chroma: "red" } });
        }
        return sql.batch(statements);
      },
    };
    const got = await buyChampion(racing, id, tap(2), T0, { rng: () => 0, roll: ROLL });
    expect(got.ok && championAsset(got.bought)).toBe("ninja:yellow");
    expect(rowsOf(db, id).sort()).toEqual(["ninja:red", "ninja:yellow"]);
    expect((await shopState(sql, id)).coins).toBe(0);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("two buys at once with coins for one: one goes through, and the coins never go below zero", async () => {
    const { sql, db, id } = await player(price);
    const both = await Promise.all([buyChampion(sql, id, tap(1), T0, { rng: () => 0.1, roll: ROLL }), buyChampion(sql, id, tap(2), T0, { rng: () => 0.8, roll: ROLL })]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(both.find((r) => !r.ok)).toEqual({ ok: false, short: true, message: `You need ${price} coins. You have 0.` });
    expect(rowsOf(db, id)).toHaveLength(1);
    expect((await shopState(sql, id)).coins).toBe(0);
  });

  it("every champion in every color, each once; the last one left; then refused, uncharged", async () => {
    const all = ROLL.length * CHROMAS.length;
    const { sql, db, id } = await player(price * (all + 2));
    await collect(sql, id, 1);
    // Two taps at once for the last one: one gets it, the other hears there's none left.
    const both = await Promise.all([buyChampion(sql, id, tap(1), T0 + 99, { roll: ROLL }), buyChampion(sql, id, tap(2), T0 + 99, { roll: ROLL })]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(both.find((r) => !r.ok)).toEqual({ ok: false, message: CHAMPION_LINES.all });
    expect(new Set(rowsOf(db, id)).size).toBe(all);
    expect(await buyChampion(sql, id, tap(3), T0 + 100, { roll: ROLL })).toEqual({ ok: false, message: CHAMPION_LINES.all });
    expect((await shopState(sql, id)).coins).toBe(price * 2);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("the last one, bought by this tap's other try after this one's first look: answered as that buy, never \"all yours\"", async () => {
    const { sql, db, id } = await player(price * (ROLL.length * CHROMAS.length));
    await collect(sql, id, 1);
    let other = false;
    const late: Sql = {
      ...sql,
      // (Runs as this try reads what you own: after its look for a buy made already, before its roll.)
      async all<T>(q: string, ...params: unknown[]): Promise<T[]> {
        if (!other && q.includes("FROM champion_on")) {
          other = true;
          expect((await buyChampion(sql, id, tap(1), T0 + 99, { roll: ROLL })).ok).toBe(true);
        }
        return sql.all<T>(q, ...params);
      },
    };
    const got = await buyChampion(late, id, tap(1), T0 + 99, { roll: ROLL });
    expect(other).toBe(true);
    expect(got).toMatchObject({ ok: true, shop: { coins: 0 } });
    expect(rowsOf(db, id)).toContain(got.ok && championAsset(got.bought));
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("short of coins, no request id, or a write that fails: nothing charged and nothing given", async () => {
    const { sql, db, id } = await player(price - 1);
    expect(await buyChampion(sql, id, tap(1), T0, { roll: ROLL })).toEqual({ ok: false, short: true, message: `You need ${price} coins. You have ${price - 1}.` });
    await grantReward(sql, id, 1, 0, undefined, T0);
    expect(await buyChampion(sql, id, null, T0, { roll: ROLL })).toEqual({ ok: false, message: SPEND_RETRY });
    await expect(buyChampion({ ...sql, batch: async () => Promise.reject(new Error("D1 is down")) }, id, tap(1), T0, { roll: ROLL })).rejects.toThrow("D1 is down");
    expect(rowsOf(db, id)).toEqual([]);
    expect((await shopState(sql, id)).coins).toBe(price);
  });

  it("can't be returned for its coins", async () => {
    const { sql, db, id } = await player(price);
    await buyChampion(sql, id, tap(1), T0, { rng: () => 0, roll: ROLL });
    for (const name of ["ninja:red", "ninja", "champion"]) expect(await returnItem(sql, id, name, T0 + 1)).toMatchObject({ ok: false });
    expect(rowsOf(db, id)).toEqual(["ninja:red"]);
    expect((await shopState(sql, id)).coins).toBe(0);
  });
});

describe("wearing a champion", () => {
  it("one you own, in a color you own or his own look, primary or secondary; back to the God King", async () => {
    const { sql, id } = await player(price);
    await buyChampion(sql, id, tap(1), T0, { rng: () => 0, roll: ROLL });
    const wear = async (champion: unknown, chroma?: unknown, colors?: unknown) => {
      const r = await wearChampion(sql, id, { champion, chroma, colors });
      return r.ok ? r.shop.champions!.on : r.message;
    };
    expect(await wear("ninja", "red")).toEqual({ champion: "ninja", chroma: "red", colors: "primary" });
    expect(await wear("ninja", "red", "secondary")).toEqual({ champion: "ninja", chroma: "red", colors: "secondary" });
    expect(await wear("ninja", null)).toEqual({ champion: "ninja", chroma: null, colors: "primary" });
    for (const [champion, chroma] of [["ninja", "opal"], ["storm-wizard", "red"], ["storm-wizard", null], ["ninja", "gold"], ["god-king", null], [7, null], [undefined, null], ["ninja", 3]] as const)
      expect(await wear(champion, chroma)).toBe(CHAMPION_LINES.notYours);
    // (Refused: what was on stays on.)
    expect((await shopState(sql, id)).champions!.on).toEqual({ champion: "ninja", chroma: null, colors: "primary" });
    expect(await wear(null)).toBeNull();
  });

  it("a wear that lands after its account is deleted writes nothing; two at once leave one whole choice", async () => {
    const { sql, db, id, user } = await player(price * 2);
    await buyChampion(sql, id, tap(1), T0, { rng: () => 0, roll: ROLL });
    await buyChampion(sql, id, tap(2), T0, { rng: () => 0.9999, roll: ROLL });
    expect(rowsOf(db, id)).toEqual(["ninja:red", `storm-wizard:${LAST}`]);
    await Promise.all([wearChampion(sql, id, { champion: "ninja", chroma: "red", colors: "secondary" }), wearChampion(sql, id, { champion: "storm-wizard", chroma: LAST })]);
    expect([
      { champion: "ninja", chroma: "red", colors: "secondary" },
      { champion: "storm-wizard", chroma: LAST, colors: "primary" },
    ]).toContainEqual((await shopState(sql, id)).champions!.on);
    const me = (await ledgerAccount(sql, id))!;
    await deleteAccount(sql, user, T0 + 5);
    expect(await wearChampion(sql, id, { champion: "ninja", chroma: "red" })).toEqual({ ok: false, message: CHAMPION_LINES.notYours });
    for (const t of ["champions", "champion_on"]) expect(db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()).toEqual({ n: 0 });
    // Closed in the ledger, each to zero.
    expect(db.prepare("SELECT asset_id, SUM(delta) AS n FROM ledger WHERE account = ? AND asset_kind = 'champion' GROUP BY asset_id ORDER BY asset_id").all(me.account)).toEqual([
      { asset_id: "ninja:red", n: 0 },
      { asset_id: `storm-wizard:${LAST}`, n: 0 },
    ]);
  });

  it("the download has the champions and the one worn", async () => {
    const { sql, id, user } = await player(price);
    await buyChampion(sql, id, tap(1), T0, { rng: () => 0, roll: ROLL });
    await wearChampion(sql, id, { champion: "ninja", chroma: "red", colors: "secondary" });
    expect((await accountDownload(sql, user, T0)) as unknown as Record<string, unknown>).toMatchObject({ champions: { champions: [{ champion: "ninja", chroma: "red" }], wearing: { champion: "ninja", chroma: "red", colors: "secondary" } } });
  });

  it("a copy never tradeable says so in the shop's state and the download, and is worn like any; a bought one isn't marked", async () => {
    const { sql, id, user } = await player(price);
    await buyChampion(sql, id, tap(1), T0, { rng: () => 0, roll: ROLL });
    const me = (await ledgerAccount(sql, id))!;
    await applyOp(sql, me, { id: "test:free-champion", reason: "champion", now: T0 + 1, legs: [leg.champion(id, { champion: "storm-wizard", chroma: "opal", noTrade: true }, T0 + 1)] });
    expect((await shopState(sql, id)).champions!.owned).toEqual([
      { champion: "ninja", chroma: "red" },
      { champion: "storm-wizard", chroma: "opal", noTrade: true },
    ]);
    expect(await wearChampion(sql, id, { champion: "storm-wizard", chroma: "opal" })).toMatchObject({ ok: true });
    expect(((await accountDownload(sql, user, T0)) as unknown as { champions: { champions: { no_trade: number }[] } }).champions.champions.map((c) => c.no_trade)).toEqual([0, 1]);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });
});

describe("the routes", () => {
  it("a champion, a crate and a key: a buy that says another price than the server's is refused with the price now, nothing charged; at that price it's bought; a retry is answered whatever price it says", async () => {
    for (const [path, body, now] of [
      ["/api/shop/champion", { champions: SHOP.champions.roll }, price],
      ["/api/shop/crate", { offer: "gift" }, offerPrice("gift")],
      ["/api/shop/crate", { offer: "bundle" }, offerPrice("bundle")],
      ["/api/shop/key", {}, keyPrice()],
    ] as const) {
      const { sql, db, d1, id, token } = await player(now * 3);
      const origin = "http://localhost";
      const call = async (n: number, shown?: unknown) => {
        const req = new Request(origin + path, { method: "POST", headers: { origin, "content-type": "application/json", cookie: `hc_session=${token}` }, body: JSON.stringify({ ...body, request: tap(n), price: shown }) });
        const res = (await handleAccountApi(req, { DB: d1 } as never, (async () => new Response("{}")) as unknown as typeof fetch))!;
        return { status: res.status, body: (await res.json()) as Record<string, unknown> };
      };
      const coins = async () => (await shopState(sql, id)).coins;
      const ops = () => (db.prepare("SELECT COUNT(DISTINCT op_id) AS n FROM ledger WHERE op_id LIKE '%:tap-%'").get() as { n: number }).n;
      // (Higher, lower or not a price: never charged, whichever way it changed.)
      for (const shown of [now - 1, now + 1, 0, String(now), null]) expect(await call(1, shown), `${path} ${shown}`).toEqual({ status: 409, body: { message: priceMoved(now), price: now, prices: shopPrices() } });
      expect([await coins(), ops()]).toEqual([now * 3, 0]);
      expect((await call(1, now)).status, path).toBe(200);
      expect((await call(1, now - 1)).status, path).toBe(200);
      expect([await coins(), ops()]).toEqual([now * 2, 1]);
      // (A page from before prices were sent: asked to reload. Every route: shop-buy.test.ts.)
      expect(await call(2), path).toEqual({ status: 409, body: { message: PAGE_TOO_OLD, price: now, prices: shopPrices() } });
      expect(await coins()).toBe(now * 2);
      expect(await ledgerMismatches(sql, id)).toEqual([]);
    }
  });

  it("a champion's buy says which champions its odds were worked out from: others, none or nonsense is refused with the line to reload, nothing charged; the same ones in any order buy; a retry is answered whatever list it says", async () => {
    const { sql, db, d1, id, token } = await player(price * 2);
    const origin = "http://localhost";
    const on = SHOP.champions.roll;
    const call = async (champions?: unknown, shown = price) => {
      const req = new Request(`${origin}/api/shop/champion`, { method: "POST", headers: { origin, "content-type": "application/json", cookie: `hc_session=${token}` }, body: JSON.stringify({ request: tap(1), price: shown, champions }) });
      const res = (await handleAccountApi(req, { DB: d1 } as never, (async () => new Response("{}")) as unknown as typeof fetch))!;
      return { status: res.status, body: (await res.json()) as Record<string, unknown> };
    };
    const refused = { status: 409, body: { message: PAGE_TOO_OLD, price, prices: shopPrices() } };
    // (The page from before a champion went on sale, and one from before a champion left.)
    for (const list of [on.slice(0, -1), [...on, "someone-gone"], [...on.slice(0, -1), "someone-gone"], [...on.slice(0, -1), on[0]]]) expect(await call(list), String(list)).toEqual(refused);
    // (Both changed: the list's line, as only a reload shows the new odds.)
    expect(await call(on.slice(0, -1), price - 1)).toEqual(refused);
    for (const bad of [undefined, null, [], {}, "ninja", on.join(","), 8, true, [...on.slice(0, -1), null], on.map((c) => [c]), { ...on, length: on.length }]) expect(await call(bad), JSON.stringify(bad)).toEqual(refused);
    expect([(await shopState(sql, id)).coins, rowsOf(db, id), opsOf(db)]).toEqual([price * 2, [], []]);
    const got = await call([...on].reverse());
    expect(got).toMatchObject({ status: 200, body: { shop: { coins: price } } });
    for (const old of [on.slice(0, -1), undefined, "nonsense"]) expect(await call(old)).toMatchObject({ status: 200, body: { bought: got.body.bought, shop: { coins: price } } });
    expect(rowsOf(db, id)).toHaveLength(1);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("buy and wear; short is a 402; refused in Belgium; the shop resting", async () => {
    const { d1, token } = await player(price);
    const origin = "http://localhost";
    const call = async (path: string, body: object, env: object = {}, country?: string) => {
      const req = new Request(origin + path, { method: "POST", headers: { origin, "content-type": "application/json", cookie: `hc_session=${token}` }, body: JSON.stringify(body) });
      if (country) Object.assign(req, { cf: { country } });
      const res = (await handleAccountApi(req, { DB: d1, ...env } as never, (async () => new Response("{}")) as unknown as typeof fetch))!;
      return { status: res.status, body: (await res.json()) as Record<string, unknown> };
    };
    const buy = { request: tap(1), roll: ["ninja"], champions: ["ninja"], price };
    expect(await call("/api/shop/champion", buy, { TEST_SWITCHES: "1" }, "BE")).toEqual({ status: 403, body: { message: CHAMPION_LINES.noBuying } });
    expect((await call("/api/shop/champion", buy, { TEST_SWITCHES: "1", PAUSE_SHOP: "1" })).status).toBe(503);
    const got = await call("/api/shop/champion", buy, { TEST_SWITCHES: "1" });
    expect(got).toMatchObject({ status: 200, body: { bought: { champion: "ninja" }, shop: { coins: 0 } } });
    const { chroma } = got.body.bought as { chroma: string };
    expect(await call("/api/shop/champion", { ...buy, request: tap(2) }, { TEST_SWITCHES: "1" })).toEqual({ status: 402, body: { message: `You need ${price} coins. You have 0.` } });
    // (Wearing still works while the shop rests.)
    expect(await call("/api/shop/champion-on", { champion: "ninja", chroma, colors: "secondary" }, { PAUSE_SHOP: "1" })).toMatchObject({ status: 200, body: { champions: { on: { champion: "ninja", chroma, colors: "secondary" } } } });
    expect(await call("/api/shop/champion-on", { champion: "storm-wizard", chroma })).toEqual({ status: 400, body: { message: CHAMPION_LINES.notYours } });
  });

  it("outside a test server the app's own roll is ignored, the Abominable Snowman asked for by name too: the buy draws from the champions on sale", async () => {
    const { d1, token } = await player(price);
    const origin = "http://localhost";
    const req = new Request(`${origin}/api/shop/champion`, { method: "POST", headers: { origin, "content-type": "application/json", cookie: `hc_session=${token}` }, body: JSON.stringify({ request: tap(1), price, champions: SHOP.champions.roll, roll: [SNOWMAN_PRIZE.champion] }) });
    const res = (await handleAccountApi(req, { DB: d1 } as never, (async () => new Response("{}")) as unknown as typeof fetch))!;
    expect(res.status).toBe(200);
    expect(SHOP.champions.roll).toContain(((await res.json()) as { bought: { champion: string } }).bought.champion);
  });
});
