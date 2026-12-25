import { afterEach, describe, expect, it, vi } from "vitest";
import { BOSS_ADMIN_FIRST, BOSS_CRATES, PAYMENTS, SHOP, crateDef, mulberry32, offerPrice, shopBossCrates } from "@chessroyale/core";
import { NOT_ON_SALE, SPEND_RETRY, buyShopCrates, createGuest, ensureSchema, grantReward, shopState, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { openCrate } from "../src/locker.ts";
import { openBossCrate } from "../src/boss-tokens.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { coinSplit, creditPurchase } from "../src/purchases.ts";
import { answerBand, recordCheckout } from "./buying.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The Shop's crate cards and the Crate + Key Bundle for coins (Dec 13; docs/decisions/2026-12-13-crates-for-coins.md; accounts.ts
 * buyShopCrates): offerPrice coins whatever SHOP_FREE says, earned coins first, one op per request id with its roll stored in it, so a
 * retry (even with another roll ready) answers the first buy and never charges or rolls again. The route's guest refusal and the kill
 * switch are guest-limits.test.ts's and kill-switches.test.ts's.
 */
const shop = vi.hoisted(() => ({ free: true }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return {
    ...real,
    get SHOP_FREE() {
      return shop.free;
    },
    // (Coin packs on sale here, so a test can hold bought coins: PAYMENTS.live is the server's switch.)
    PAYMENTS: { ...real.PAYMENTS, live: true },
  };
});

const T0 = Date.UTC(2026, 11, 13, 12, 0);
type Db = ReturnType<typeof memoryDb>["db"];

/** A guest with this many earned coins (none: no wallet at all). */
async function player(coins: number) {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const { user } = await createGuest(sql, T0, "Buyer");
  if (coins) await grantReward(sql, user.id, coins, 0, undefined, T0);
  return { sql, db, id: user.id };
}
const seriesOf = (db: Db, id: string, crate: string) =>
  (db.prepare("SELECT n FROM series_crates WHERE user_id = ? AND crate = ?").get(id, crate) as { n: number } | undefined)?.n ?? 0;
const keysOf = (db: Db, id: string) => (db.prepare("SELECT crate_keys AS n FROM wallets WHERE user_id = ?").get(id) as { n: number } | undefined)?.n ?? 0;
const bossRows = (db: Db, id: string) => db.prepare("SELECT crate FROM boss_crates WHERE user_id = ?").all(id) as { crate: string }[];
const opsOf = (db: Db) => db.prepare("SELECT op_id, reason, asset_kind, asset_id, delta FROM ledger WHERE reason IN ('crate', 'bundle') ORDER BY op_id, leg").all() as { op_id: string; reason: string; asset_kind: string; asset_id: string; delta: number }[];
/** Draws in order (then 0.5 for ever): a roll a test chooses. */
const draws = (...xs: number[]) => () => xs.shift() ?? 0.5;
/** A roll that would make every bundle crate a Mythic Crate, and every Boss Crate the pool's first. */
const allMythic = () => 0;

describe("buying a crate card's crate or the bundle for coins", () => {
  afterEach(() => {
    shop.free = true;
  });

  it("a Winter Crate: its price off, one Winter Crate into the inventory unopened, in one op keyed by the tap; SHOP_FREE doesn't make it free", async () => {
    expect(shop.free).toBe(true);
    const price = offerPrice("gift");
    expect(price).toBe(SHOP.prices.gift);
    const { sql, db, id } = await player(price + 10);
    const got = await buyShopCrates(sql, id, "gift", "tap-00000001", T0);
    expect(got.ok && got.bought).toEqual({ crates: ["winter-1"], keys: 0 });
    expect(got.ok && got.shop.coins).toBe(10);
    expect(got.ok && got.locker.seriesCrates["winter-1"]).toBe(1);
    expect(seriesOf(db, id, "winter-1")).toBe(1);
    const legs = opsOf(db);
    expect(legs.map((l) => [l.reason, l.asset_kind, l.asset_id, l.delta])).toEqual([
      ["crate", "series_crate", "winter-1", 1],
      ["crate", "coins", "", -price],
    ]);
    expect(legs[0]!.op_id).toMatch(/^crate:[0-9a-f]+:tap-00000001$/);
    // The Beta card's crate too.
    const beta = await player(offerPrice("beta"));
    expect(await buyShopCrates(beta.sql, beta.id, "beta", "tap-00000001", T0)).toMatchObject({ ok: true, bought: { crates: ["beta-001"], keys: 0 } });
    expect(seriesOf(beta.db, beta.id, "beta-001")).toBe(1);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("the Boss Crate: a random boss's crate (never one in the game for admins first, but for an admin), a boss_crates row; it opens without a key", async () => {
    const price = offerPrice("boss");
    const { sql, db, id } = await player(price * 3);
    const pool = shopBossCrates();
    const last = await buyShopCrates(sql, id, "boss", "tap-00000001", T0, false, () => 0.999999);
    expect(last.ok && last.bought).toEqual({ crates: [pool.at(-1)!.id], keys: 0 });
    const first = await buyShopCrates(sql, id, "boss", "tap-00000002", T0, false, () => 0);
    expect(first.ok && first.bought.crates).toEqual([pool[0]!.id]);
    expect(bossRows(db, id).map((r) => r.crate).sort()).toEqual([pool[0]!.id, pool.at(-1)!.id].sort());
    expect(pool.some((c) => BOSS_ADMIN_FIRST.includes(c.boss))).toBe(false);
    // (An admin's pool is every boss's crate: its last is the roster's last.)
    const admin = await buyShopCrates(sql, id, "boss", "tap-00000003", T0, true, () => 0.999999);
    expect(admin.ok && admin.bought.crates).toEqual([BOSS_CRATES.at(-1)!.id]);
    expect((await shopState(sql, id)).coins).toBe(0);
    // Opened from the inventory as any bought boss crate: no key needed.
    expect(keysOf(db, id)).toBe(0);
    expect(await openBossCrate(sql, id, pool[0]!.id, T0 + 1000, false, "open-00000001")).toMatchObject({ ok: true });
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("the bundle: 3 keys and 3 crates rolled once and stored; a retry with another roll ready answers the stored crates, charging and rolling nothing", async () => {
    const price = offerPrice("bundle");
    const { sql, db, id } = await player(price * 2);
    // Rolled: Mythic (0.01 < 5%), then Beta (0.5, then 0.5: the second of Winter, Beta and Spring), then Winter (0.3, then 0.1).
    const got = await buyShopCrates(sql, id, "bundle", "tap-00000001", T0, false, draws(0.01, 0.5, 0.5, 0.3, 0.1));
    expect(got.ok && got.bought).toEqual({ crates: ["mythic", "beta-001", "winter-1"], keys: SHOP.bundle.keys });
    expect(got.ok && got.shop.coins).toBe(price);
    expect([keysOf(db, id), seriesOf(db, id, "mythic"), seriesOf(db, id, "beta-001"), seriesOf(db, id, "winter-1")]).toEqual([3, 1, 1, 1]);
    const legs = opsOf(db);
    expect(legs[0]!.op_id).toMatch(/^bundle:[0-9a-f]+:tap-00000001$/);
    expect(legs.map((l) => [l.reason, l.asset_kind, l.asset_id, l.delta])).toEqual([
      ["bundle", "keys", "", 3],
      ["bundle", "series_crate", "mythic", 1],
      ["bundle", "series_crate", "beta-001", 1],
      ["bundle", "series_crate", "winter-1", 1],
      ["bundle", "coins", "", -price],
    ]);
    // The same tap again, with a roll that would give three Mythic Crates: the first buy's crates, nothing more.
    const again = await buyShopCrates(sql, id, "bundle", "tap-00000001", T0 + 1000, false, allMythic);
    expect(again.ok && again.bought).toEqual({ crates: ["mythic", "beta-001", "winter-1"], keys: 3 });
    expect(again.ok && again.shop.coins).toBe(price);
    expect(opsOf(db)).toHaveLength(5);
    expect([keysOf(db, id), seriesOf(db, id, "mythic")]).toEqual([3, 1]);
    // Two of a crate are one leg of 2 (a new tap: a new buy).
    const two = await buyShopCrates(sql, id, "bundle", "tap-00000002", T0, false, draws(0.9, 0.1, 0.9, 0.1, 0.01));
    expect(two.ok && two.bought).toEqual({ crates: ["winter-1", "winter-1", "mythic"], keys: 3 });
    expect([keysOf(db, id), seriesOf(db, id, "winter-1"), seriesOf(db, id, "mythic")]).toEqual([6, 3, 2]);
    // Every crate it gives opens with a key it gives: the Mythic Crate, the Beta and Winter crates.
    for (const [crate, n] of [["mythic", 1], ["beta-001", 2], ["winter-1", 3]] as const)
      expect(await openCrate(sql, id, crate, {}, T0 + 2000, false, `open-0000000${n}`)).toMatchObject({ ok: true });
    expect(keysOf(db, id)).toBe(3);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("the Spring Crate (Dec 17): its card sells it, the bundle can roll it, and it opens with a key to one of its own items", async () => {
    const { sql, db, id } = await player(offerPrice("spring") + offerPrice("bundle"));
    expect(await buyShopCrates(sql, id, "spring", "tap-00000001", T0)).toMatchObject({ ok: true, bought: { crates: ["spring-1"], keys: 0 } });
    // Rolled: Spring three times (0.9 is no Mythic Crate, then 0.9 is the third of Winter, Beta and Spring).
    const got = await buyShopCrates(sql, id, "bundle", "tap-00000002", T0, false, draws(0.9, 0.9, 0.9, 0.9, 0.9, 0.9));
    expect(got.ok && got.bought).toEqual({ crates: ["spring-1", "spring-1", "spring-1"], keys: 3 });
    expect([keysOf(db, id), seriesOf(db, id, "spring-1")]).toEqual([3, 4]);
    const opened = await openCrate(sql, id, "spring-1", {}, T0 + 2000, false, "open-00000001");
    expect(opened.ok && crateDef("spring-1")!.items.includes(opened.item.def)).toBe(true);
    expect([keysOf(db, id), seriesOf(db, id, "spring-1")]).toEqual([2, 3]);
    expect(await ledgerMismatches(sql, id)).toEqual([]);
  });

  it("two attempts of one tap at once, each with its own roll ready: one buy, and both answer the one stored roll", async () => {
    const { sql, db, id } = await player(offerPrice("bundle") * 2);
    const both = await Promise.all([
      buyShopCrates(sql, id, "bundle", "tap-00000001", T0, false, allMythic),
      buyShopCrates(sql, id, "bundle", "tap-00000001", T0, false, draws(0.9, 0.1, 0.9, 0.1, 0.9, 0.1)),
    ]);
    expect(both.every((r) => r.ok)).toBe(true);
    const [a, b] = both.map((r) => (r.ok ? r.bought : null));
    expect(a).toEqual(b);
    expect(keysOf(db, id)).toBe(3);
    expect((await shopState(sql, id)).coins).toBe(offerPrice("bundle"));
    expect(new Set(opsOf(db).map((l) => l.op_id)).size).toBe(1);
  });

  it("two taps at once with coins for one: one bought, the other refused as short; coins never below zero", async () => {
    const price = offerPrice("boss");
    const { sql, db, id } = await player(price + 40);
    const both = await Promise.all([buyShopCrates(sql, id, "boss", "tap-00000001", T0), buyShopCrates(sql, id, "boss", "tap-00000002", T0)]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(both.find((r) => !r.ok)).toEqual({ ok: false, short: true, message: `You need ${price} coins. You have 40.` });
    expect(bossRows(db, id)).toHaveLength(1);
    expect((await shopState(sql, id)).coins).toBe(40);
  });

  it("short of coins: refused with the line, nothing charged or given; no wallet at all says 0", async () => {
    const price = offerPrice("bundle");
    const { sql, db, id } = await player(price - 1);
    expect(await buyShopCrates(sql, id, "bundle", "tap-00000001", T0)).toEqual({ ok: false, short: true, message: `You need ${price} coins. You have ${price - 1}.` });
    expect([keysOf(db, id), seriesOf(db, id, "mythic"), seriesOf(db, id, "winter-1"), seriesOf(db, id, "beta-001")]).toEqual([0, 0, 0, 0]);
    expect(opsOf(db)).toEqual([]);
    expect((await shopState(sql, id)).coins).toBe(price - 1);
    const none = await player(0);
    expect(await buyShopCrates(none.sql, none.id, "gift", "tap-00000001", T0)).toEqual({ ok: false, short: true, message: `You need ${offerPrice("gift")} coins. You have 0.` });
    expect(none.db.prepare("SELECT COUNT(*) AS n FROM wallets").get()).toEqual({ n: 0 });
  });

  it("what isn't sold (the HunChess card, the key, anything else), no request id, or a write that fails: nothing charged", async () => {
    const { sql, db, id } = await player(1000);
    for (const offer of ["hunchess", "key", "winter-1", "toString", undefined, 3])
      expect(await buyShopCrates(sql, id, offer, "tap-00000001", T0)).toEqual({ ok: false, message: NOT_ON_SALE });
    expect(await buyShopCrates(sql, id, "gift", null, T0)).toEqual({ ok: false, message: SPEND_RETRY });
    const down: Sql = { ...sql, batch: async () => Promise.reject(new Error("D1 is down")) };
    await expect(buyShopCrates(down, id, "gift", "tap-00000001", T0)).rejects.toThrow("D1 is down");
    expect((await shopState(sql, id)).coins).toBe(1000);
    expect(opsOf(db)).toEqual([]);
  });

  it("earned coins go first, then bought ones (the oldest purchase's)", async () => {
    const { sql, db } = memoryDb();
    await ensureSchema(sql);
    const ann: User = await signInWithIdentity(sql, (await createGuest(sql, T0, "Player")).user, "email", "ann@example.com", {}, T0);
    expect(await answerBand(sql, ann.id, "18+", "US", T0)).toMatchObject({ ok: true });
    await grantReward(sql, ann.id, 50, 0, undefined, T0);
    const pack = PAYMENTS.packs.find((p) => p.coins === 520)!;
    expect(await recordCheckout(sql, ann, pack.id, "cs_test_A", T0, "US", false)).toMatchObject({ ok: true });
    const paid = { id: "cs_test_A", paid: true, subtotalCents: pack.cents, taxCents: 0, currency: "usd", paymentIntent: "pi_A", cardCountry: "US" };
    expect(await creditPurchase(sql, paid, T0 + 1000)).toMatchObject({ ok: true, credited: "now" });
    expect(await coinSplit(sql, ann.id)).toEqual({ coins: 570, bought: 520, earned: 50 });
    // The bundle's 400: the 50 earned first, then 350 of the purchase's.
    expect(await buyShopCrates(sql, ann.id, "bundle", "tap-00000001", T0 + 2000, false, mulberry32(3))).toMatchObject({ ok: true });
    expect(await coinSplit(sql, ann.id)).toEqual({ coins: 170, bought: 170, earned: 0 });
    expect(db.prepare("SELECT asset_kind, delta FROM ledger WHERE reason = 'bundle' AND asset_kind IN ('coins', 'purchase') ORDER BY leg").all()).toEqual([
      { asset_kind: "coins", delta: -400 },
      { asset_kind: "purchase", delta: -350 },
    ]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});
