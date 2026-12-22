import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/** The Champions tab's preview, odds and buy windows resized while open against a fresh open at each size (`differs` in resize.json), a tablet turned, and the Locker's row of tabs at each size (words cut or touching, tabs past the column). */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const box = (page: any, s: string) => page.evaluate((s: string) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length).map((e) => { const b = e.getBoundingClientRect(); return [(e.getAttribute("aria-label") || e.innerText || String(e.className)).replace(/\s+/g, " ").slice(0, 24), Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom), e.scrollWidth > e.clientWidth + 1 ? "cut" : ""]; }), s);
const WINS = { champion: ".ct-champion >> nth=2", odds: "text=Show odds", random: ".ct-buy .shop-price" } as const;
for (const [touch, sizes] of [[false, [[1366, 768], [900, 700], [360, 640], [1100, 700], [1920, 1080], [1366, 768]]], [true, [[768, 1024], [1024, 768], [768, 1024]]]] as const)
  test(`champion windows resized (${touch ? "tablet turned" : "window"}, ${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const v = { ...SIX.find((s) => s.id === (touch ? "tablet-768x1024" : "laptop-1366x768"))! }, page = await account(browser, v), out: Record<string, unknown> = {};
    const S = ".locker-dialog-back [role=dialog], .locker-dialog-back button";
    const open = async (sel: string) => { await page.goto("/shop?championRoll=ninja,reina"); await page.locator(".area-tabs").getByRole("tab", { name: "Champions", exact: true }).click(); await page.waitForTimeout(700); await page.locator(sel).first().click(); await page.locator(".locker-dialog-back [role=dialog]").waitFor(); await page.waitForTimeout(500); };
    for (const [n, sel] of Object.entries(WINS)) {
      const live: unknown[] = [];
      await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] });
      await open(sel);
      for (const [i, [w, h]] of sizes.entries()) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(600); live.push(await box(page, S)); await page.screenshot({ path: `${OUT}/${n}-live-${i}-${w}.png`, scale: "css" }); }
      for (const [i, [w, h]] of sizes.entries()) { await page.setViewportSize({ width: w, height: h }); await open(sel); const f = await box(page, S); out[`${n} ${i} ${w}x${h}`] = JSON.stringify(f) === JSON.stringify(live[i]) ? "same" : { live: live[i], fresh: f }; }
    }
    writeFileSync(`${OUT}/resize-${touch ? "tablet" : "window"}.json`, JSON.stringify(out, null, 1));
    console.log(Object.entries(out).map(([k, o]) => `${k}: ${o === "same" ? "same" : `DIFFERS ${JSON.stringify(o).slice(0, 300)}`}`).join("\n"));
  });
for (const v of SIX)
  test(`locker tabs on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(100_000);
    const page = await account(browser, v, { outfit: true });
    await page.goto("/shop");
    await page.locator(".area-tabs").getByRole("tab", { name: "Locker", exact: true }).click();
    await page.locator(".locker-item").first().waitFor();
    const tabs = await box(page, ".locker-tabs [role=tab]");
    await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/locker--${v.id}.png`, scale: "css" });
    console.log(v.id, JSON.stringify(tabs), "scroll", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    expect(tabs.length).toBe(9);
  });
