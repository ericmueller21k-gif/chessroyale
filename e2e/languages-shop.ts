import type { Page } from "@playwright/test";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import { giveCrates, giveItems, setCoins } from "./helpers.ts";
import type { Screen } from "./languages-match.ts";

/** The shop's screens (Dec 23). Each is its own test, so CI's shards share them. */
const shop = (name: string, areas: readonly Area[], open?: Screen["open"]): Screen => ({ path: "/shop", ready: ".shop-cards", name, areas, open });
const tab = (page: Page, name: "crates" | "champions" | "locker") => page.locator(".area-tabs button").nth({ crates: 1, champions: 2, locker: 3 }[name]).click();
/** A screen behind a game or another player, straight from its scene (packages/app/src/scenes.ts). */
const scene = (id: string, name: string, ready: string, areas: readonly Area[]): Screen => ({ path: `/?scene=${id}`, ready, name, areas });
/** The Crates page with crates of yours on it. */
const crates = async (page: Page) => {
  await giveCrates(page, "beta-001", 2, 1);
  await page.reload();
  await tab(page, "crates");
  await page.locator('.crate-row[data-crate="beta-001"]').waitFor();
};
/** The Locker with items of yours in it. */
const locker = async (page: Page) => {
  await giveItems(page, [{ def: "beanie", color: "red", blemish: 2 }, { def: "beanie", color: "red", blemish: 30 }, { def: "balloon-pup", color: "galaxy", blemish: 15 }, { def: "balloon-pup-hunchess", color: "yellow" }]);
  await page.reload();
  await tab(page, "locker");
  await page.locator(".locker-item").first().waitFor();
};
/** The coins' heads-up as an account that can buy sees it (the page's own is a guest's, who gets none). */
const headsUp = async (page: Page) => {
  await page.route("**/api/buy", async (route) => {
    const res = await route.fetch();
    const buy = (await res.json()) as { packs: object[] };
    await route.fulfill({ response: res, json: { ...buy, line: null, askBand: true, headsUp: true, packs: buy.packs.map((p) => ({ ...p, line: null })) } });
  });
  await page.locator(".shop-coins-buy").click();
  await page.locator(".coin-heads-up").waitFor();
};
/** The coin pop-up after it, with a purchase and an item bought with coins. */
const coins = async (page: Page) => {
  await page.route("**/api/buy/purchases", (route) =>
    route.fulfill({
      json: {
        coins: 1234,
        refundable: 200,
        purchases: [{ order: "0000-0000-0000-0000-0000-0000", pack: "coins-200", coins: 200, cents: 199, status: "paid", paidAt: Date.UTC(2026, 11, 23), refund: { coins: 200, cents: 199 }, refundLine: null }],
        returns: { left: 2, items: [{ item: "king-holy", coins: 50, boughtAt: Date.UTC(2026, 11, 23) }] },
      },
    }),
  );
  await headsUp(page);
  await page.locator(".coin-heads-up .primary").click();
  await page.locator(".coins-pack:not(.greyed)").first().waitFor();
};
const buy = (page: Page, offer: string) => page.locator(`.shop-card[data-offer="${offer}"] .shop-price`).click();
/** The page again with coins enough for anything. */
const rich = async (page: Page) => {
  await setCoins(page, 5000);
  await page.reload();
};
/** The sheet before Stripe's page (what the coins are, the license line, Pay), as an account past the heads-up and the birthday sees it. */
const checkout = async (page: Page) => {
  await page.route("**/api/buy", async (route) => {
    const res = await route.fetch();
    const buy = (await res.json()) as { packs: object[] };
    await route.fulfill({ response: res, json: { ...buy, line: null, askBand: false, headsUp: false, checkout: "stripe", testMode: false, packs: buy.packs.map((p) => ({ ...p, line: null })) } });
  });
  await page.route("**/api/buy/purchases", (route) => route.fulfill({ json: { coins: 1234, refundable: 0, purchases: [], returns: { left: 2, items: [] } } }));
  await page.locator(".shop-coins-buy").click();
  await page.locator(".coins-buy").first().click();
  await page.locator(".refund-card").waitFor();
};

export const SHOP_SCREENS: readonly Screen[] = [
  shop("the shop", ["shop"]),
  shop("a buy you can't afford yet", ["shop"], (page) => buy(page, "gift")),
  shop("a crate bought", ["shop"], async (page) => {
    await setCoins(page, 5000);
    await page.reload();
    await buy(page, "gift");
    await page.locator(".shop-pop .ff-button").first().click();
    await page.locator(".shop-pop-say strong").waitFor();
  }),
  shop("the bundle's pop-up, its odds and cost", ["shop", "crates"], async (page) => {
    await rich(page);
    await page.locator('.shop-offer[data-offer="bundle"] .shop-price').click();
    await page.locator(".shop-pop").waitFor();
  }),
  shop("a key's pop-up", ["shop", "crates"], async (page) => {
    await rich(page);
    await buy(page, "key");
    await page.locator(".shop-pop").waitFor();
  }),
  shop("a champion's pop-up", ["champions", "shop", "crates"], async (page) => {
    await rich(page);
    await tab(page, "champions");
    await page.locator(".ct-buy .shop-price").click();
    await page.locator(".shop-pop").waitFor();
  }),
  shop("Champions", ["champions", "locker"], async (page) => {
    await tab(page, "champions");
    await page.locator(".ct-champion").first().waitFor();
  }),
  shop("the champions' odds", ["champions", "locker"], async (page) => {
    await tab(page, "champions");
    await page.locator(".ct-buy .ct-odds-open").click();
  }),
  shop("Crates, with the ones you don't have", ["crates", "locker"], async (page) => {
    await crates(page);
    await page.locator(".show-unowned input").check();
  }),
  shop("a crate's page, its odds open", ["crates", "locker"], async (page) => {
    await crates(page);
    await page.locator('.crate-row[data-crate="beta-001"]').click();
    await page.locator(".tier-row").first().click();
    await page.locator(".odds-bonus summary").click();
  }),
  shop("the Welcome Crate's page", ["crates", "locker"], async (page) => {
    await crates(page);
    await page.locator(".show-unowned input").check();
    await page.locator(".welcome-crate-row").first().click();
  }),
  scene("welcome-chest", "the Welcome Chest", ".crate-page", ["crates", "locker", "tutorials"]),
  scene("welcome-chest-reveal", "a crate's item revealed", ".reveal-card", ["crates", "locker"]),
  shop("the Locker, empty", ["locker"], async (page) => {
    await tab(page, "locker");
    await page.locator(".locker").first().waitFor();
  }),
  shop("the Locker", ["locker"], locker),
  shop("an item's card", ["locker"], async (page) => {
    await locker(page);
    await page.locator(".locker-peek").first().click();
  }),
  shop("the coins' heads-up", ["coins"], headsUp),
  shop("the coin pop-up", ["coins"], coins),
  shop("the birthday question", ["coins"], async (page) => {
    await coins(page);
    await page.locator(".coins-buy").first().click();
    await page.locator(".coin-band").waitFor();
  }),
  shop("the checkout, its license line", ["coins"], checkout),
  shop("Purchases", ["coins"], async (page) => {
    await coins(page);
    await page.locator(".coins-purchases-link").click();
    await page.locator(".return-row").waitFor();
  }),
  shop("a refund to confirm", ["coins"], async (page) => {
    await coins(page);
    await page.locator(".coins-purchases-link").click();
    await page.locator(".purchase-refund").click();
    await page.locator(".purchase-refund-ask").waitFor();
  }),
  scene("trade", "a trade", ".trade-page", ["trades", "locker"]),
  scene("trade-final", "Check your trade", ".trade-final", ["trades", "locker"]),
  scene("forge-window", "the Forge's window", ".fg-card", ["scoresheets"]),
  scene("forge-pick", "the Forge: pick an item", ".fg-pick-grid", ["scoresheets"]),
  scene("forge-replace", "the Forge: pick one to replace", ".fg-replace", ["scoresheets"]),
  scene("forge-reveal", "the Forge: the etching named", ".fg-reveal", ["scoresheets"]),
  scene("scoresheet-end-open", "the end page's scoresheets", ".ss-pop", ["scoresheets"]),
  scene("forger-done", "Item Forger, done", ".fg-first-done", ["scoresheets"]),
];
