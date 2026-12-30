import { test } from "../../e2e/helpers.ts";
import type { Page } from "@playwright/test";
test("sheets", async ({}, info) => {
  test.setTimeout(300_000); const { sizesSheet, KEY_SIZES } = (await import("../../scripts/key-sizes.mjs" as string)) as any; const base = info.project.use.baseURL!; const O = process.env.OUT;
  const guest = (b: string) => b;
  for (const theme of ["light", "dark"]) {
    await sizesSheet(`${O}/menus-settings-${theme}.png`, async (page: Page) => { await page.goto(guest(base) + "/settings?nolanding"); await page.waitForTimeout(1500); if (!(await page.locator(".fd-country select").count())) { await page.goto(base + "/?nolanding"); await page.waitForTimeout(800); await page.getByRole("button", { name: "Settings" }).first().click(); await page.waitForTimeout(900); } console.log("SELECT", JSON.stringify(await page.locator("select").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height, (e as any).scrollWidth, getComputedStyle(e).appearance]; })))); }, KEY_SIZES, { theme, seen: true });
    await sizesSheet(`${O}/menus-birthday-${theme}.png`, async (page: Page) => {
      await page.route("**/api/buy/purchases", (r) => r.fulfill({ json: { coins: 1234, refundable: 0, purchases: [], returns: { left: 2, items: [] } } }));
      await page.route("**/api/buy", async (route) => { const res = await route.fetch(); const buy = (await res.json()) as any; await route.fulfill({ response: res, json: { ...buy, line: null, askBand: true, headsUp: true, packs: buy.packs.map((p: any) => ({ ...p, line: null })) } }); });
      await page.goto(base + "/shop?nolanding"); await page.locator(".shop-coins-buy").click(); await page.locator(".coin-heads-up .primary").click(); await page.locator(".coins-pack:not(.greyed)").first().waitFor(); await page.locator(".coins-buy").first().click(); await page.locator(".coin-band").waitFor(); await page.waitForTimeout(500);
    }, KEY_SIZES, { theme, seen: true });
  }
});
