import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/** Daily Quests: the room between each reward's words and the divider on their left and the card's edge on their right, at every window width. */
test(`quest rewards (${THEME})`, async ({ browser }) => {
  test.setTimeout(180_000); const page = await account(browser, SIX[0]!); await page.goto("/?nolanding"); await page.getByRole("button", { name: /Quests/ }).filter({ visible: true }).first().click(); await expect(page.locator(".qo-row.weekly")).toBeVisible(); await page.waitForTimeout(900);
  for (const [w, h] of [[320, 568], [340, 640], [360, 640], [375, 667], [390, 664], [390, 844], [430, 932], [440, 786], [768, 1024], [900, 700], [1024, 768], [1366, 768], [1536, 730], [1886, 959], [1920, 1080]] as const) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400);
    console.log("QX", w, h, await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".qo-row")].map((row) => { const x = row.querySelector<HTMLElement>(".qo-xp")!, g = document.createRange(); g.selectNodeContents(x); const t = g.getBoundingClientRect(), r = row.getBoundingClientRect(); let box: HTMLElement = x; while (box !== row && !parseFloat(getComputedStyle(box).borderLeftWidth)) box = box.parentElement!; const b = box.getBoundingClientRect(); return `${x.innerText} ${getComputedStyle(x).fontSize}: ${(t.left - b.left).toFixed(1)} from the ${box === row ? "card" : "divider"}, ${(r.right - t.right).toFixed(1)} to the edge`; }).join(" | ")));
  }
});
