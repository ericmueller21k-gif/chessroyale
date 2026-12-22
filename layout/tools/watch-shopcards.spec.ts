import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/** The shop's cards signed in, one page resized through the windows: how far each price button is from its card's two sides, words wider than their card, and what the coin bar's row holds. WATCH_WINDOWS picks windows. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const WINDOWS = (process.env.WATCH_WINDOWS ?? "900x700,1024x768,1100x768,1200x768,1280x720,1300x768,1366x768,1440x800,1536x730,1920x1080").split(",").map((s) => s.split("x").map(Number) as [number, number]);
test(`shop cards (${THEME})`, async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await account(browser, SIX.find((s) => s.id.startsWith("desktop"))!);
  const out: Record<string, unknown> = {};
  for (const [width, height] of WINDOWS) {
    await page.setViewportSize({ width, height });
    await page.goto("/shop");
    await page.locator(".shop-coins").waitFor();
    await page.waitForTimeout(1500);
    out[`${width}x${height}`] = await page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect();
      const row = document.querySelector(".shop-coins")!.parentElement!;
      const prices = [...document.querySelectorAll<HTMLElement>("main button, .screen button")].filter((e) => /^\D*\d+$/.test(e.innerText.trim()) && !e.matches(".shop-coins"));
      return {
        row: [getComputedStyle(row).display, getComputedStyle(row).gridTemplateColumns, getComputedStyle(row).gap, row.className, [...row.children].map((c) => `${c.tagName}.${c.className} ${Math.round(box(c).width)}`)],
        cards: prices.map((e) => { let c = e.parentElement!; while (c.parentElement && getComputedStyle(c).backgroundColor === "rgba(0, 0, 0, 0)" && getComputedStyle(c).borderTopWidth === "0px") c = c.parentElement; const p = box(e), q = box(c); return `${c.className.toString().split(" ")[0]} w${Math.round(q.width)}: ${Math.round(p.left - q.left)} / ${Math.round(q.right - p.right)}`; }),
      };
    });
    await page.screenshot({ path: `${OUT}/cards--${width}x${height}.png` });
  }
  writeFileSync(`${OUT}/cards.json`, JSON.stringify(out, null, 1));
});
