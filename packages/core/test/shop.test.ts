import { describe, expect, it } from "vitest";
import {
  BOSS_ADMIN_FIRST,
  BOSS_CRATES,
  MYTHIC_CRATE,
  SHOP,
  SHOP_FREE,
  SHOP_ITEMS,
  shopPrices,
  bundleCrates,
  cardCrate,
  crateDef,
  crateName,
  discountLabel,
  isCrateOffer,
  keyPrice,
  mulberry32,
  offerLine,
  offerOnSale,
  offerPrice,
  rollBundle,
  rollShopBoss,
  shopBossCrates,
  shopPrice,
  shortOfCoins,
} from "../src/index.ts";

describe("the shop's beta discount (SHOP.discount)", () => {
  it("halves every price at 50% off: 100, 50, 75, 75, 200, 400 become 50, 25, 38, 38, 100, 200", () => {
    const p = SHOP.prices;
    expect([p.key, p.hunchess, p.gift, p.beta, p.boss, p.bundle].map((x) => shopPrice(x, 0.5))).toEqual([50, 25, 38, 38, 100, 200]);
  });
  it("rounds to whole coins, half up", () => {
    expect(shopPrice(75, 0.5)).toBe(38);
    expect(shopPrice(99, 0.25)).toBe(74);
    expect(shopPrice(101, 0.3)).toBe(71);
  });
  it("no discount leaves the price; 100% or more is free, never negative; a negative discount is none", () => {
    expect(shopPrice(250, 0)).toBe(250);
    expect(shopPrice(250, 1)).toBe(0);
    expect(shopPrice(250, 1.5)).toBe(0);
    expect(shopPrice(250, -0.2)).toBe(250);
  });
  it("the ribbon's words come from the setting, and there's none at 0", () => {
    expect(discountLabel(0.5)).toBe("50% OFF");
    expect(discountLabel(0.25)).toBe("25% OFF");
    expect(discountLabel(0)).toBeNull();
  });
});

describe("the crate key's price (Dec 3: the Shop's Crate Key card sells for coins)", () => {
  it("no beta discount and no clocks: the key costs its full 100 coins, SHOP_FREE or not", () => {
    expect(SHOP.discount).toBe(0);
    expect(discountLabel()).toBeNull();
    expect(SHOP.limited).toEqual([]);
    // (The free shop is the catalog items' alone.)
    for (const i of SHOP_ITEMS.filter((x) => x.slot !== "board")) expect(shopPrices()[`item:${i.id}`], i.id).toBe(SHOP_FREE ? 0 : i.price);
    expect(shopPrices().key).toBe(keyPrice());
    expect(keyPrice()).toBe(SHOP.prices.key);
    expect(keyPrice()).toBe(100);
  });
  it("short of coins says what it costs and what you have", () => {
    expect(shortOfCoins(100, 40)).toBe("You need 100 coins. You have 40.");
    expect(shortOfCoins(1200, 1050)).toBe("You need 1,200 coins. You have 1,050.");
  });
});

/** The crate cards and the bundle for coins (Dec 13; docs/decisions/2026-12-13-crates-for-coins.md). */
describe("crates and the bundle for coins", () => {
  it("one price function: each offer's price is its SHOP.prices at no discount, and the key's is keyPrice's", () => {
    expect(SHOP.discount).toBe(0);
    for (const o of ["key", "hunchess", "gift", "beta", "spring", "boss", "bundle"] as const) expect(offerPrice(o)).toBe(SHOP.prices[o]);
    expect([offerPrice("gift"), offerPrice("beta"), offerPrice("spring"), offerPrice("boss"), offerPrice("bundle")]).toEqual([75, 75, 75, 200, 400]);
    expect(offerPrice("key")).toBe(keyPrice());
    expect(isCrateOffer("boss") && isCrateOffer("bundle") && isCrateOffer("gift")).toBe(true);
    expect([isCrateOffer("key"), isCrateOffer("toString"), isCrateOffer("winter-1"), isCrateOffer(7)]).toEqual([false, false, false, false]);
  });

  it("what each card sells: the Winter, Beta and Spring crates, a random boss's crate, the bundle; no HunChess Crate exists, so its card doesn't sell", () => {
    expect([cardCrate("gift"), cardCrate("beta"), cardCrate("spring"), cardCrate("hunchess"), cardCrate("boss")]).toEqual(["winter-1", "beta-001", "spring-1", undefined, undefined]);
    expect(crateDef("hunchess")).toBeUndefined();
    expect(["key", "boss", "gift", "beta", "spring", "bundle", "hunchess"].map((o) => offerOnSale(o as never))).toEqual([true, true, true, true, true, true, false]);
    expect(bundleCrates()).toEqual(["winter-1", "beta-001", "spring-1"]);
    expect(["winter-1", "beta-001", "spring-1", "mythic", "boss-tiger"].map(crateName)).toEqual(["Winter Crate", "Beta Crate", "Spring Crate", "Mythic Crate", "Babur's Boss Crate"]);
  });

  it("the Boss Crate: every boss's crate as likely, but a boss in the game for admins first only for an admin", () => {
    const mine = shopBossCrates().map((c) => c.boss);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.some((b) => BOSS_ADMIN_FIRST.includes(b))).toBe(false);
    expect(shopBossCrates(true)).toEqual(BOSS_CRATES);
    const rng = mulberry32(11);
    const seen = new Map<string, number>();
    const n = 20_000;
    for (let i = 0; i < n; i++) {
      const id = rollShopBoss(rng);
      seen.set(id, (seen.get(id) ?? 0) + 1);
    }
    expect([...seen.keys()].sort()).toEqual(shopBossCrates().map((c) => c.id).sort());
    const each = n / shopBossCrates().length;
    for (const [id, k] of seen) expect([id, Math.abs(k - each) / each < 0.12]).toEqual([id, true]);
    expect(rollShopBoss(() => 0.999999)).toBe(shopBossCrates().at(-1)!.id);
    expect(rollShopBoss(() => 0)).toBe(shopBossCrates()[0]!.id);
  });

  it("the bundle: SHOP.bundle.crates crates, each a Mythic Crate SHOP.bundleMythicChance of the time over many seeds, else Winter, Beta or Spring as likely (Spring since Dec 17)", () => {
    expect(SHOP.bundle).toEqual({ keys: 3, crates: 3 });
    expect(SHOP.bundleMythicChance).toBe(0.05);
    const count = new Map<string, number>();
    let crates = 0;
    for (let seed = 1; seed <= 20_000; seed++) {
      const got = rollBundle(mulberry32(seed));
      expect(got).toHaveLength(SHOP.bundle.crates);
      for (const id of got) count.set(id, (count.get(id) ?? 0) + 1);
      crates += got.length;
    }
    expect([...count.keys()].sort()).toEqual(["beta-001", "mythic", "spring-1", "winter-1"]);
    // 60,000 crates: the Mythic share's standard error is about 0.09 points, so 5% ± 0.5 is over five of them.
    expect(Math.abs(count.get(MYTHIC_CRATE.id)! / crates - SHOP.bundleMythicChance)).toBeLessThan(0.005);
    for (const id of ["winter-1", "beta-001", "spring-1"]) expect(Math.abs(count.get(id)! / crates - 0.95 / 3), id).toBeLessThan(0.01);
    // (A draw under the chance is a Mythic Crate; at or over it, the next draw picks among the rest.)
    const draws = (xs: number[]) => () => xs.shift()!;
    expect(rollBundle(draws([0.049, 0.05, 0, 0.9, 0.99]))).toEqual(["mythic", "winter-1", "spring-1"]);
  });

  it("the pop-ups' and the Handbook's words: what each offer gives and its odds", () => {
    const players = shopBossCrates().length;
    expect(offerLine("boss")).toBe(`It's one of ${players} bosses' crates, each equally likely, and opens without a key.`);
    expect(offerLine("boss", true)).toBe(`It's one of ${BOSS_CRATES.length} bosses' crates, each equally likely, and opens without a key.`);
    expect(offerLine("gift")).toBe("It opens with a crate key.");
    expect(offerLine("bundle")).toBe(
      "You get 3 crate keys and 3 crates. Each crate has a 5% chance of being a Mythic Crate. Otherwise it's a Winter, Beta or Spring Crate, each equally likely.",
    );
  });
});
