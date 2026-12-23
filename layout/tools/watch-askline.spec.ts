import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { play, yourMove } from "../../e2e/boss-battle.ts";
import { asAdmin, bossAloneFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
/** Hollow alone, Lights Out by the admins' trigger, nobody answering: which of the page's words each of his lines covers, by how much and for how long, a picture of each round, and the gap between the meter's "100%" and "needs 70%". The pieces he asks for differ each time, so run it with --repeat-each 2 or more. askline--<size>--<n>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX))
  test(`Hollow's asking lines on ${v.label} (${THEME})`, async ({ browser }, info) => {
    test.setTimeout(5 * 60_000); const n = info.repeatEachIndex, page = await account(browser, v); await asAdmin(page);
    await page.goto("/?debug&clock=60&boss=hollow&laststand=0&nolanding"); await bossAloneFromHome(page); await yourMove(page, { timeout: 90_000 });
    await page.evaluate(() => {
      const w = window as any, got: Record<string, any> = (w.__ask = {}); let was = performance.now();
      const look = () => {
        const now = performance.now(), dt = now - was; was = now;
        for (const b of document.querySelectorAll<HTMLElement>(".bc-bubble, .pm-line")) {
          if (!b.getClientRects().length || !b.checkVisibility({ visibilityProperty: true }) || Number(getComputedStyle(b).opacity) < 0.5) continue; const q = b.getBoundingClientRect();
          const k = (b.getAttribute("aria-label") ?? b.innerText).replace(/\s+/g, " "), g = (got[k] ??= { ms: 0, lit: !!w.match?.phase?.lights, box: "", over: {} }); g.ms = Math.round(g.ms + dt); g.box = [q.left, q.top, q.right, q.bottom].map(Math.round).join();
          const walk = document.createTreeWalker(document.querySelector(".screen.game") ?? document.body, NodeFilter.SHOW_TEXT);
          for (let t = walk.nextNode(); t; t = walk.nextNode()) { const e = t.parentElement!, s = t.textContent?.trim(); if (!s || e.closest(".bc-bubble, .pm-line, .sr-only, .board-wrap") || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const r = document.createRange(); r.selectNodeContents(t); const a = r.getBoundingClientRect(); if (a.width < 3 || a.height < 3) continue; const x = Math.min(a.right, q.right) - Math.max(a.left, q.left), y = Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top); if (x > 2 && y > 2) { const o = (g.over[s.slice(0, 30)] ??= { ms: 0, share: 0 }); o.ms = Math.round(o.ms + dt); o.share = Math.max(o.share, Math.round((100 * x * y) / (a.width * a.height))); } }
        }
        requestAnimationFrame(look);
      };
      look();
    });
    await page.locator(".ult-test").click(); await page.waitForTimeout(500); await play(page, "e2e4", { timeout: 60_000 }); await expect.poll(() => page.evaluate(() => !!(window as any).match?.phase?.lights), { timeout: 60_000 }).toBe(true);
    for (const r of [0, 1, 2]) { await expect(page.locator(`.lo-marks[data-round="${r}"][data-open="1"]`)).toHaveCount(1, { timeout: 40_000 }); await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/ask-${n}-round${r + 1}--${v.id}.png`, scale: "css" }); }
    // (The meter's two numbers with the longest value in it: how far apart.)
    const gap = await page.evaluate(() => { const a = document.querySelector<HTMLElement>(".lo-meter-pct"), b = document.querySelector<HTMLElement>(".lo-meter-of"); if (!a || !b) return null; const was = a.textContent; a.textContent = "100%"; const at = (e: HTMLElement) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, g = Math.round((at(b).left - at(a).right) * 10) / 10; a.textContent = was; return g; });
    await page.waitForTimeout(3000); writeFileSync(`${OUT}/askline--${v.id}--${n}.json`, JSON.stringify({ ...(await page.evaluate(() => (window as any).__ask)), "(meter)": { ms: 0, lit: false, box: "", over: {}, gap } }, null, 1)); await page.context().close();
  });
