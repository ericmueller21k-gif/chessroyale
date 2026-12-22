import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { ITEM_DEFS, itemName, tradeable } from "@chessroyale/core";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * The trade page (scenes trade, trade-final, trade-gift): as it is, and with the longest item names and colors in every card, yours and theirs and the locker's. trade--<size>.json: names or colors cut,
 * outside the card or over each other, the smallest picture, letters' size, whether a card grew, the page's boxes. STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const NAMES = [...new Set(ITEM_DEFS.filter((d) => tradeable(d.id)).flatMap((d) => Array.from({ length: 40 }, (_, seed) => itemName({ def: d.id, seed }))))].sort((a, b) => b.length - a.length);
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`a trade on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const page = await (await viewportContext(browser, v)).newPage(), out: Record<string, unknown> = { longest: NAMES.slice(0, 8) };
    page.setDefaultTimeout(20_000);
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    const boxes = () => page.evaluate(() => Object.fromEntries([".trade-head", ".trade-sides", ".trade-line", ".trade-label", ".trade-locker", ".trade-bar"].map((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return [s, r && [r.left, r.top, r.right, r.bottom].map(Math.round)]; })));
    const cells = () =>
      page.evaluate(() => {
        const bad: string[] = [], art: number[] = [], heights: number[] = [];
        for (const c of document.querySelectorAll<HTMLElement>(".trade-cell .locker-item")) {
          const box = c.getBoundingClientRect(); heights.push(Math.round(box.height)); const a = c.querySelector(".item-art")!.getBoundingClientRect(); art.push(Math.round(a.height));
          const parts = [...c.querySelectorAll<HTMLElement>("strong, .small")].filter((e) => e.textContent!.trim()).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { e, t: e.textContent!, q: r.getBoundingClientRect(), n: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size }; });
          for (const p of parts) {
            if (p.e.scrollWidth > p.e.clientWidth + 1) bad.push(`cut: ${p.t}`);
            if (p.q.left < box.left || p.q.right > box.right || p.q.top < box.top || p.q.bottom > box.bottom) bad.push(`outside the card: ${p.t} by ${[box.left - p.q.left, p.q.right - box.right, box.top - p.q.top, p.q.bottom - box.bottom].map((x) => x.toFixed(1))}`);
            if (parseFloat(getComputedStyle(p.e).fontSize) < 11) bad.push(`small letters: ${p.t} ${getComputedStyle(p.e).fontSize}`);
            if (p.n > 2) bad.push(`${p.n} lines: ${p.t}`);
            if (p.q.top < a.bottom - 1 && p.q.bottom > a.top) bad.push(`over its picture: ${p.t} by ${(a.bottom - p.q.top).toFixed(1)}`);
          }
          for (let i = 1; i < parts.length; i++) if (parts[i]!.q.top < parts[i - 1]!.q.bottom - 2) bad.push(`over each other: ${parts[i - 1]!.t} + ${parts[i]!.t} by ${(parts[i - 1]!.q.bottom - parts[i]!.q.top).toFixed(1)}`);
        }
        return { bad, art: [Math.min(...art), Math.max(...art)], heights: [...new Set(heights)], n: art.length };
      });
    for (const scene of ["trade", "trade-gift", "trade-final"]) {
      await page.goto(`/?scene=${scene}`);
      await expect(page.locator(".trade-side .locker-item .item-art svg, .trade-side .locker-item .item-art canvas, .trade-side .locker-item .item-art img").first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200);
      const w = await watchMeasure(page);
      out[scene] = { cells: await cells(), boxes: await boxes(), over: await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]), watch: "error" in w ? w : { small: w.small, covered: w.covered, spill: w.spill, clash: w.clash } };
      await page.screenshot({ path: `${OUT}/${scene}--${v.id}.png` });
      if (scene !== "trade") continue;
      await page.evaluate((names) => { [...document.querySelectorAll(".trade-cell .locker-item")].forEach((c, i) => { c.querySelector("strong")!.textContent = names[i % names.length]!; c.querySelector(".small")!.textContent = i % 2 ? "Midnight" : "Midnight & Emerald"; }); }, NAMES.slice(0, 14));
      await page.waitForTimeout(300);
      out["trade-long"] = { cells: await cells(), boxes: await boxes() };
      await page.screenshot({ path: `${OUT}/trade-long--${v.id}.png` });
      // (The bottom of the locker, where the page or the list scrolls.)
      await page.evaluate(() => { document.querySelector(".trade-locker")!.scrollTop = 1e5; scrollTo(0, 1e5); }); await page.waitForTimeout(300);
      out["trade-end"] = { boxes: await boxes() }; await page.screenshot({ path: `${OUT}/trade-end--${v.id}.png` });
    }
    writeFileSync(`${OUT}/trade--${v.id}.json`, JSON.stringify(out, null, 1));
    await page.context().close();
  });
