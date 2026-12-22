import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * The shop's four tabs, signed in with friends and chat showing: each from the top to its end, screen by screen, a crate's page and the trade page beside them, and the shop opened from the town's side menu
 * or card. Every word's box and color, for its contrast against the picture (shoptabs-report.py). tabs--<tab>--<size>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME; TABS_MAX=6 screens a tab.
 */
const OUT = process.env.STILLS_OUT!, MAX = Number(process.env.TABS_MAX ?? 5);
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const words = (page: Page) => page.evaluate(() => {
  const o: object[] = [];
  for (const e of document.querySelectorAll<HTMLElement>("body *")) {
    if (e.closest("svg, canvas, .sr-only, .fd-side, .fd-right") || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
    if (!(e as any).checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
    const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); if (b.width < 4 || b.height < 5 || b.bottom < 0 || b.top > innerHeight) continue;
    const hit = document.elementFromPoint(b.left + b.width / 2, Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2))); if (!hit || !(e.contains(hit) || hit.contains(e))) continue;
    let op = 1; for (let x: HTMLElement | null = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
    const s = getComputedStyle(e); o.push({ t: e.innerText.trim().replace(/\s+/g, " ").slice(0, 40), c: String(e.className).slice(0, 40), color: s.color, size: parseFloat(s.fontSize), bold: Number(s.fontWeight) >= 700, op, dis: !!e.closest(":disabled, [aria-disabled=true]"), box: [b.left, b.top, b.right, b.bottom].map(Math.round) });
  }
  return o;
});
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`the shop's tabs on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await account(browser, v);
    const take = async (n: string) => {
      const w = await watchMeasure(page); await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
      writeFileSync(`${OUT}/tabs--${n}--${v.id}.json`, JSON.stringify({ words: await words(page), watch: w, bg: await page.evaluate(() => { const l = document.querySelector(".crates-tab, .crates-backdrop"); return l ? [l.className, getComputedStyle(l, "::before").backgroundColor, getComputedStyle(l, "::before").backgroundImage.slice(0, 40), ["left", "top", "right", "bottom"].map((k) => getComputedStyle(l, "::before")[k as "left"])] : null; }) }));
    };
    await page.goto("/shop");
    for (const tab of ["Shop", "Crates", "Champions", "Locker"]) {
      await page.getByRole("tab", { name: tab, exact: true }).click(); if (tab === "Champions") await page.locator(".ct-champion").first().waitFor(); await page.waitForTimeout(1500);
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
      for (let i = 0; i < MAX; i++) {
        await take(`${tab.toLowerCase()}-${i}`);
        const more = await page.evaluate(() => { const a = scrollY; scrollBy(0, innerHeight * 0.8); return scrollY > a + 8; }); if (!more) break; await page.waitForTimeout(500);
      }
      await page.evaluate(() => scrollTo(0, 0));
    }
    // (Over the town: on a computer from the side menu, on a phone from the town's own address back to the shop's.)
    await page.goto("/town?sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 }); await page.waitForTimeout(800);
    const menu = page.locator(".fd-side").getByRole("button", { name: /^(Shop|Shop & Locker|Shop and Locker)/ }).or(page.locator(".fd-side").getByRole("link", { name: /^Shop/ })).first();
    if (await menu.isVisible().catch(() => false)) {
      await menu.click(); await page.waitForTimeout(2000); await take("town-shop");
      for (const tab of ["Crates", "Champions", "Locker"]) { await page.getByRole("tab", { name: tab, exact: true }).click(); if (tab === "Champions") await page.locator(".ct-champion").first().waitFor(); await page.waitForTimeout(1200); await take(`town-${tab.toLowerCase()}`); }
    }
    await page.context().close();
  });
