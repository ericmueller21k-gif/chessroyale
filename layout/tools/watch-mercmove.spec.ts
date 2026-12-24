import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/** The Mercenary shop while the window changes: how far its middle is from the board's at each width, and the round's card with the shop open, hidden by "Hide" and open again. STILLS_OUT. */
const skip = (p: Page) => p.getByRole("button", { name: "Skip votes" }).click({ timeout: 40_000 });
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
test(`shop on the board's middle (${THEME})`, async ({ browser }) => {
  test.setTimeout(240_000); const page = await account(browser, SIX[0]!), out: any[] = [];
  await page.setViewportSize({ width: 1886, height: 959 }); await page.goto(`/squads/test/pairs?${new URLSearchParams({ nolanding: "", debug: "", clock: "120,0,3,0", mode: "mercenary", blockPoints: "5" })}`); await skip(page); await expect(page.locator(".mc-shop")).toBeVisible({ timeout: 25_000 });
  const look = (w: string) => page.evaluate((w) => { const m = (e: Element | null) => { const r = e?.getBoundingClientRect(); return r && r.width ? Math.round(r.left + r.width / 2) : null; }, b = document.querySelector<HTMLElement>(".sq-banner"), s = document.querySelector(".mc-shop"), r = s?.getBoundingClientRect(); return { w, off: m(s) !== null ? m(s)! - m(document.querySelector(".sq-arena .board-wrap"))! : null, card: b ? getComputedStyle(b).visibility : "none", cardOff: b ? m(b)! - m(document.querySelector(".sq-arena .board-wrap"))! : null, inside: r ? r.left >= 0 && r.right <= innerWidth : null }; }, w);
  for (const [w, h] of [[1886, 959], [1366, 768], [1024, 768], [901, 700], [899, 700], [768, 1024], [440, 786], [390, 844], [900, 600], [1200, 599], [844, 390], [1536, 730], [1886, 959]] as const) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500); out.push(await look(`${w}x${h}`)); if (h < 620) await page.screenshot({ path: `${OUT}/mm-${w}x${h}.png` }); }
  for (const [w, h] of [[1886, 959], [440, 786]] as const) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400); await page.locator(".mc-shop").getByRole("button", { name: "Hide" }).click(); await page.waitForTimeout(500); out.push(await look(`${w} hidden`)); await page.screenshot({ path: `${OUT}/mm-hidden-${w}.png` }); await page.getByRole("button", { name: /Mercenary shop|Open the shop|Shop/ }).filter({ visible: true }).last().click({ timeout: 5000 }); await page.waitForTimeout(500); out.push(await look(`${w} again`)); }
  writeFileSync(`${OUT}/mercmove.json`, JSON.stringify(out)); for (const o of out) console.log("MM", JSON.stringify(o));
});
