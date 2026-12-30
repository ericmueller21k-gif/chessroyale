import type { Page } from "@playwright/test";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import { measureScreens, type Screen } from "./languages-guard.ts";
import { openCard, till } from "./stripe-form.ts";

/** An end page is measured once its XP, RP and coins are counted (they land together, a moment after the page is drawn, and add no elements, so
 * the guard's three quiet looks could all come before them: Dec 28). */
const counted = (ready: string) => `body:has(.es-track-xp .es-gain.on) ${ready}`;

/** The languages guard (languages-guard.ts) on the coins' pop-ups, trades and the Forge. */
const shop = (name: string, areas: readonly Area[], open?: Screen["open"]): Screen => ({ path: "/shop", ready: ".shop-cards", name, areas, open });
/** A screen behind a game or another player, straight from its scene (packages/app/src/scenes.ts). */
const scene = (id: string, name: string, ready: string, areas: readonly Area[]): Screen => ({ path: `/?scene=${id}`, ready, name, areas });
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

measureScreens([
  shop("the coins' heads-up", ["coins"], headsUp),
  shop("the coin pop-up", ["coins"], coins),
  shop("the birthday question", ["coins"], async (page) => {
    await coins(page);
    await page.locator(".coins-buy").first().click();
    await page.locator(".coin-band").waitFor();
  }),
  shop("the checkout, its license line", ["coins"], checkout),
  shop("Stripe's window", ["coins"], async (page) => {
    await till(page.context());
    await openCard(page, true);
    await page.locator(".coin-checkout .primary").click();
    await page.locator("iframe[name='stripe-form']").waitFor();
  }),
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
  scene("trade-check", "the trade's emailed check", ".trade-check", ["trades", "signin"]),
  scene("trade-check-sent", "the trade's emailed check, code sent", ".trade-check", ["trades", "signin"]),
  scene("trade-check-wrong", "the trade's emailed check, a wrong code", ".trade-check", ["trades", "signin"]),
  scene("trade-check-done", "the trade's emailed check, done", ".trade-page", ["trades", "signin"]),
  scene("forge-window", "the blacksmith's window", ".fg-card", ["scoresheets"]),
  scene("forge-pick", "an etching: pick an item", ".fg-pick-grid", ["scoresheets"]),
  scene("forge-none", "an etching: nothing to etch yet", ".fg-none", ["scoresheets"]),
  scene("forge-anvil", "an etching: the walrus at work", ".fg-work", ["scoresheets"]),
  scene("forge-crate-reveal", "the Forge Crate's item", ".reveal-card", ["crates", "locker"]),
  scene("forge-replace", "an etching: pick one to replace", ".fg-replace", ["scoresheets"]),
  scene("forge-reveal", "an etching: named", ".fg-reveal", ["scoresheets"]),
  scene("scoresheet-end-open", "the end page's scoresheets", counted(".ss-pop"), ["scoresheets"]),
  scene("forger-done", "Item Forger, done", ".fg-first-done", ["scoresheets"]),
]);
