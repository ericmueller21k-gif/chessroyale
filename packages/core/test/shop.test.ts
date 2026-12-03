import { describe, expect, it } from "vitest";
import { SHOP, SHOP_FREE, discountLabel, keyPrice, shopPrice, shortOfCoins } from "../src/index.ts";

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
    expect(SHOP_FREE).toBe(true);
    expect(keyPrice()).toBe(SHOP.prices.key);
    expect(keyPrice()).toBe(100);
  });
  it("short of coins says what it costs and what you have", () => {
    expect(shortOfCoins(100, 40)).toBe("You need 100 coins. You have 40.");
    expect(shortOfCoins(1200, 1050)).toBe("You need 1,200 coins. You have 1,050.");
  });
});
