import type { Page } from "@playwright/test";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import { giveCrates, giveItems, setCoins } from "./helpers.ts";
import { measureScreens, type Screen } from "./languages-guard.ts";

/** The languages guard (languages-guard.ts) on the shop, its crates, champions and Locker (Dec 23). */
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
const buy = (page: Page, offer: string) => page.locator(`.shop-card[data-offer="${offer}"] .shop-price`).click();
/** The page again with coins enough for anything. */
const rich = async (page: Page) => {
  await setCoins(page, 5000);
  await page.reload();
};
measureScreens([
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
  scene("welcome-chest", "the Welcome Chest", ".crate-page", ["crates", "locker", "tutorials", "champions"]),
  scene("welcome-chest-reveal", "a crate's item revealed", ".reveal-card", ["crates", "locker"]),
  shop("the Locker, empty", ["locker"], async (page) => {
    await tab(page, "locker");
    await page.locator(".locker").first().waitFor();
  }),
  shop("the Locker", ["locker"], locker),
  shop("the Locker's Boards tab, a board for each color", ["locker"], async (page) => {
    await tab(page, "locker");
    await page.locator(".locker-tabs [role=tab]").nth(6).click();
    await page.locator('.bplace[data-place="b"]').click();
    await page.locator('.bcol-opt[data-board-colors="random"]').click();
    await page.locator('.bplace[data-place="b"][data-board="random"]').waitFor();
  }),
  shop("an item's card", ["locker"], async (page) => {
    await locker(page);
    await page.locator(".locker-peek").first().click();
  }),
]);
