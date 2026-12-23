import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, shooter } from "./shots.ts";
/**
 * The "SQUAD FINAL" card before the final's first move, its eight names as they are and then with long ones put in: how much of each is cut
 * (in parts of a pixel), and whether the card is past the window or on a button. STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const LONG = ["Maximilian Wolfe", "Greek Gift Greta", "Discovery Dee", "Caro-Kann Kim", "Pawn Storm Pete", "Opposition Opal", "WWMWWMWWMWWMWWMW", "Bad Bishop Bill"];
for (const v of SIX)
  test(`squad final card on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000);
    const page = await account(browser, v), { step, errors } = shooter(page, v, "sqfinal"), out: Record<string, unknown> = {};
    await asAdmin(page);
    await page.goto(`/squads/test/final?${new URLSearchParams({ nolanding: "", debug: "", mode: "classic", seat: "white" })}`);
    const read = () => page.evaluate(() => {
      const box = (e: Element) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((n) => Math.round(n)); };
      const team = document.querySelector(".sq-banner-teams")!, card = team.parentElement!.closest("[class*=banner]:not(.sq-banner-teams)") ?? team.parentElement!;
      const texts: { text: string; cut: number; font: string }[] = [], w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.textContent?.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); const t = r.getBoundingClientRect();
        let cut = 0; for (let e = n.parentElement; e && e !== card.parentElement; e = e.parentElement) if (getComputedStyle(e).overflowX !== "visible") cut = Math.max(cut, t.right - e.getBoundingClientRect().right);
        texts.push({ text: n.textContent.trim().slice(0, 40), cut: Math.round(cut * 10) / 10, font: getComputedStyle(n.parentElement!).fontSize });
      }
      return { window: [innerWidth, innerHeight], cls: String(card.className), card: box(card), team: box(team), board: box(document.querySelector(".board-area .board-wrap") ?? document.body), texts };
    });
    await step("card", async () => {
      await expect(page.locator(".sq-banner-teams")).toBeVisible({ timeout: 90_000 }); await page.waitForTimeout(500);
      out.real = await read(); await page.screenshot({ path: `${OUT}/sqfinal-real--${v.id}.png`, scale: "css" });
      await page.evaluate((names) => { let i = 0; const w = document.createTreeWalker(document.querySelector(".sq-banner-teams")!, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (/[A-Za-z]{2}/.test(n.textContent ?? "")) n.textContent = names[i++ % names.length]!; }, LONG);
      await page.waitForTimeout(200); out.long = await read(); await page.screenshot({ path: `${OUT}/sqfinal-long--${v.id}.png`, scale: "css" });
    });
    writeFileSync(`${OUT}/sqfinal--${v.id}.json`, JSON.stringify({ ...out, errors }, null, 1)); await page.context().close();
  });
