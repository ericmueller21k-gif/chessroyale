import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, shooter } from "./shots.ts";
/** The Battle Tower's shop across from the clerk: as it opens, each item picked, one of the shopkeeper's answers. STILLS_OUT. */
mkdirSync(process.env.STILLS_OUT!, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of SIX) if (only([v]).length)
  test(`tower shop on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(150_000); const page = await account(browser, v), { shoot } = shooter(page, v, "towershop");
    await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true })); await card.getByRole("button", { name: "Go in" }).click();
    const room = page.locator("canvas.town-shop-canvas"), shop = page.getByTestId("tower-shop"); await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
    await expect(async () => { if (await shop.isVisible()) return; const xy = await page.evaluate(() => (window as any).__shopAt?.("aside") ?? null), cv = xy && (await room.boundingBox()); expect(cv).toBeTruthy(); await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y); await expect(shop).toBeVisible({ timeout: 6000 }); }).toPass({ timeout: 40_000 });
    await page.waitForTimeout(1200); await shoot("ts-open"); const slots = shop.locator(".tws-slot"); for (let i = 0; i < Math.min(4, await slots.count()); i++) { await slots.nth(i).click({ timeout: 4000 }).catch(() => undefined); await page.waitForTimeout(350); await shoot(`ts-item-${i}`); }
    /* (By the mouse: a locator's click scrolls his frame sideways first, which no real tap does.) */ const b = (await shop.locator(".tws-seal").boundingBox())!; await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(2500); await shoot("ts-talk");
  });
