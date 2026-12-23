import type { Page } from "@playwright/test";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import { setCoins } from "./helpers.ts";

/** A screen the languages guard measures (languages.spec.ts). */
export interface Screen {
  path: string;
  ready: string;
  settled?: string;
  /** What this entry shows, where the path doesn't say it. */
  name?: string;
  /** The areas its texts are in: a language with no file in any of them isn't measured on it (it would show English against English). */
  areas?: readonly Area[];
  /** From `ready` to what's measured: a tab, a pop-up. */
  open?: (page: Page) => Promise<void>;
}

/** The shop's screens (Dec 23). Each is its own test, so CI's shards share them. */
const shop = (name: string, areas: readonly Area[], open?: Screen["open"]): Screen => ({ path: "/shop", ready: ".shop-cards", name, areas, open });
const tab = (page: Page, name: "crates" | "champions" | "locker") => page.locator(".area-tabs button").nth({ crates: 1, champions: 2, locker: 3 }[name]).click();
const buy = (page: Page, offer: string) => page.locator(`.shop-card[data-offer="${offer}"] .shop-price`).click();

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
  shop("Champions", ["champions", "locker"], async (page) => {
    await tab(page, "champions");
    await page.locator(".ct-champion").first().waitFor();
  }),
  shop("the champions' odds", ["champions", "locker"], async (page) => {
    await tab(page, "champions");
    await page.locator(".ct-buy .ct-odds-open").click();
  }),
];
