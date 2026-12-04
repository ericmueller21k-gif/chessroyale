import { afterEach, describe, expect, it, vi } from "vitest";
import { keyPrice, shopItem } from "@chessroyale/core";
import { SPEND_RETRY, buyItem, buyKey, createGuest, ensureSchema, grantReward, setChatPicks, shopState, type Sql } from "../src/accounts.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Buying with coins (docs/decisions/2026-10-16-atomic-shop-purchase.md): the charge and the grant are one transaction,
 * so buys at once (two taps, two devices) never take the coins below zero or charge twice for one item. Everything is
 * free while SHOP_FREE is on, so these turn it off (and back on for the free path).
 */
const shop = vi.hoisted(() => ({ free: false }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return {
    ...real,
    get SHOP_FREE() {
      return shop.free;
    },
  };
});

const price = (id: string) => shopItem(id)!.price;

/** A guest with this many coins (none: no wallet at all). */
async function player(coins: number) {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const { user } = await createGuest(sql, 1000, "Buyer");
  await grantReward(sql, user.id, coins, 0);
  return { sql, db, id: user.id };
}

describe("buying with coins", () => {
  afterEach(() => {
    shop.free = false;
  });

  it("two items at once with coins for one: exactly one is bought, and the coins never go below zero", async () => {
    const [a, b] = ["king-hellfire", "king-void"] as const;
    const coins = Math.max(price(a), price(b));
    expect(price(a) + price(b)).toBeGreaterThan(coins);
    const { sql, id } = await player(coins);
    const results = await Promise.all([buyItem(sql, id, a, 1100), buyItem(sql, id, b, 1100)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, message: "Not enough coins." });
    const after = await shopState(sql, id);
    const got = after.owned.filter((i) => i === a || i === b);
    expect(got).toHaveLength(1);
    expect(after.coins).toBe(coins - price(got[0]!));
    expect(after.coins).toBeGreaterThanOrEqual(0);
  });

  it("the same item twice at once: both succeed, it's charged once", async () => {
    const item = "king-storm";
    const { sql, db, id } = await player(2 * price(item));
    const results = await Promise.all([buyItem(sql, id, item, 1100), buyItem(sql, id, item, 1100)]);
    expect(results.every((r) => r.ok && r.shop.owned.includes(item))).toBe(true);
    expect((await shopState(sql, id)).coins).toBe(price(item));
    expect(db.prepare("SELECT COUNT(*) AS n FROM inventory WHERE user_id = ? AND item_id = ?").get(id, item)).toEqual({ n: 1 });
    // Owned already: a no-op success, nothing charged.
    expect((await buyItem(sql, id, item, 1200)).ok).toBe(true);
    expect((await shopState(sql, id)).coins).toBe(price(item));
  });

  it("owned by the time the write runs (another device got it): the batch rolls back, no charge, a no-op success", async () => {
    const item = "king-storm";
    const { sql, db, id } = await player(price(item));
    const racing: Sql = {
      ...sql,
      async batch(statements) {
        db.prepare("INSERT INTO inventory (user_id, item_id, acquired_at) VALUES (?, ?, 900)").run(id, item);
        return sql.batch(statements);
      },
    };
    const got = await buyItem(racing, id, item, 1100);
    expect(got.ok && got.shop.owned).toContain(item);
    expect((await shopState(sql, id)).coins).toBe(price(item));
    expect(db.prepare("SELECT acquired_at FROM inventory WHERE user_id = ? AND item_id = ?").all(id, item)).toEqual([{ acquired_at: 900 }]);
  });

  it("a write that fails for any other reason: the error, and no charge", async () => {
    const item = "king-storm";
    const { sql, id } = await player(price(item));
    const down: Sql = { ...sql, batch: async () => Promise.reject(new Error("D1 is down")) };
    await expect(buyItem(down, id, item, 1100)).rejects.toThrow("D1 is down");
    expect((await shopState(sql, id)).coins).toBe(price(item));
  });

  it("not enough coins: no charge, no item", async () => {
    const item = "king-storm";
    const { sql, id } = await player(price(item) - 1);
    expect(await buyItem(sql, id, item, 1100)).toEqual({ ok: false, message: "Not enough coins." });
    const after = await shopState(sql, id);
    expect(after.coins).toBe(price(item) - 1);
    expect(after.owned).not.toContain(item);
    // No wallet at all.
    const { sql: sql2, id: id2 } = await player(0);
    expect(await buyItem(sql2, id2, item, 1100)).toEqual({ ok: false, message: "Not enough coins." });
    expect((await shopState(sql2, id2)).owned).not.toContain(item);
  });

  it("a paid chat pack still fills the empty quick chat slots", async () => {
    const { sql, id } = await player(price("chat-godking"));
    await setChatPicks(sql, id, { lines: ["gg"] });
    const got = await buyItem(sql, id, "chat-godking", 1100);
    expect(got.ok && got.shop.chat.lines).toEqual(expect.arrayContaining(["gg", "gk-crown"]));
    expect(got.ok && got.shop.coins).toBe(0);
  });

  it("free (SHOP_FREE): granted without a wallet, and no wallet made", async () => {
    shop.free = true;
    const { sql, db, id } = await player(0);
    const got = await buyItem(sql, id, "king-storm", 1100);
    expect(got.ok && got.shop.owned).toContain("king-storm");
    expect(got.ok && got.shop.coins).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM wallets").get()).toEqual({ n: 0 });
  });
});

/**
 * A crate key for coins (Dec 3, the Shop's Crate Key card; docs/decisions/2026-12-03-keys-for-coins.md): keyPrice coins whatever
 * SHOP_FREE says, one key, one transaction, once per request id.
 */
describe("buying a crate key", () => {
  const price = keyPrice();
  const keysOf = (db: ReturnType<typeof memoryDb>["db"], id: string) =>
    (db.prepare("SELECT crate_keys AS n FROM wallets WHERE user_id = ?").get(id) as { n: number } | undefined)?.n ?? 0;
  const keyOps = (db: ReturnType<typeof memoryDb>["db"]) => db.prepare("SELECT op_id, asset_kind, delta FROM ledger WHERE reason = 'key' ORDER BY op_id, leg").all() as { op_id: string; asset_kind: string; delta: number }[];
  afterEach(() => {
    shop.free = false;
  });

  it("enough coins: a key in, its coins off, in one op; SHOP_FREE doesn't make it free", async () => {
    shop.free = true;
    expect(price).toBe(100);
    const { sql, db, id } = await player(price + 50);
    const got = await buyKey(sql, id, "tap-00000001", 1100);
    expect(got.ok && got.shop.coins).toBe(50);
    expect(got.ok && got.locker.keys).toBe(1);
    expect(keysOf(db, id)).toBe(1);
    const legs = keyOps(db);
    expect(legs.map((l) => [l.asset_kind, l.delta])).toEqual([
      ["keys", 1],
      ["coins", -price],
    ]);
    expect(legs[0]!.op_id).toMatch(/^key:[0-9a-f]+:tap-00000001$/);
  });

  it("short: refused with the line, nothing charged and no key; no wallet at all says 0", async () => {
    const { sql, db, id } = await player(price - 1);
    expect(await buyKey(sql, id, "tap-00000001", 1100)).toEqual({ ok: false, short: true, message: `You need ${price} coins. You have ${price - 1}.` });
    expect((await shopState(sql, id)).coins).toBe(price - 1);
    expect(keysOf(db, id)).toBe(0);
    expect(keyOps(db)).toEqual([]);
    const { sql: sql2, db: db2, id: id2 } = await player(0);
    expect(await buyKey(sql2, id2, "tap-00000001", 1100)).toEqual({ ok: false, short: true, message: `You need ${price} coins. You have 0.` });
    expect(db2.prepare("SELECT COUNT(*) AS n FROM wallets").get()).toEqual({ n: 0 });
  });

  it("a retry of the same tap buys once, and answers the buy even after its coins left nothing for another", async () => {
    const { sql, db, id } = await player(price);
    expect((await buyKey(sql, id, "tap-00000001", 1100)).ok).toBe(true);
    const again = await buyKey(sql, id, "tap-00000001", 1200);
    expect(again.ok && again.shop.coins).toBe(0);
    expect(again.ok && again.locker.keys).toBe(1);
    expect(keysOf(db, id)).toBe(1);
    expect(keyOps(db)).toHaveLength(2);
    // (A new tap is a new buy: short now.)
    expect(await buyKey(sql, id, "tap-00000002", 1300)).toMatchObject({ ok: false, short: true });
  });

  it("two taps at once: the same tap twice buys one; two taps with coins for one buy one and refuse the other, never below zero", async () => {
    const one = await player(2 * price);
    const same = await Promise.all([buyKey(one.sql, one.id, "tap-00000001", 1100), buyKey(one.sql, one.id, "tap-00000001", 1100)]);
    expect(same.every((r) => r.ok)).toBe(true);
    expect(keysOf(one.db, one.id)).toBe(1);
    expect((await shopState(one.sql, one.id)).coins).toBe(price);

    const two = await player(price + 40);
    const both = await Promise.all([buyKey(two.sql, two.id, "tap-00000001", 1100), buyKey(two.sql, two.id, "tap-00000002", 1100)]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(both.find((r) => !r.ok)).toEqual({ ok: false, short: true, message: `You need ${price} coins. You have 40.` });
    expect(keysOf(two.db, two.id)).toBe(1);
    expect((await shopState(two.sql, two.id)).coins).toBe(40);

    const enough = await player(2 * price);
    const each = await Promise.all([buyKey(enough.sql, enough.id, "tap-00000001", 1100), buyKey(enough.sql, enough.id, "tap-00000002", 1100)]);
    expect(each.every((r) => r.ok)).toBe(true);
    expect(keysOf(enough.db, enough.id)).toBe(2);
    expect((await shopState(enough.sql, enough.id)).coins).toBe(0);
  });

  it("another device's buy lands between the read and the write: this one is refused as short, charging nothing", async () => {
    const { sql, db, id } = await player(price);
    let other = false;
    const racing: Sql = {
      ...sql,
      async batch(statements) {
        if (!other) {
          other = true;
          expect((await buyKey(sql, id, "tap-elsewhere", 1050)).ok).toBe(true);
        }
        return sql.batch(statements);
      },
    };
    expect(await buyKey(racing, id, "tap-00000001", 1100)).toEqual({ ok: false, short: true, message: `You need ${price} coins. You have 0.` });
    expect(keysOf(db, id)).toBe(1);
    expect((await shopState(sql, id)).coins).toBe(0);
    expect(keyOps(db).map((l) => l.op_id).every((op) => op.endsWith(":tap-elsewhere"))).toBe(true);
  });

  it("no request id, or a write that fails: nothing charged", async () => {
    const { sql, db, id } = await player(price);
    expect(await buyKey(sql, id, null, 1100)).toEqual({ ok: false, message: SPEND_RETRY });
    const down: Sql = { ...sql, batch: async () => Promise.reject(new Error("D1 is down")) };
    await expect(buyKey(down, id, "tap-00000001", 1100)).rejects.toThrow("D1 is down");
    expect((await shopState(sql, id)).coins).toBe(price);
    expect(keysOf(db, id)).toBe(0);
  });
});
