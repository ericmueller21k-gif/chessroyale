import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { ITEM_DEFS, itemName, tradeable } from "@chessroyale/core";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** A held item's card in a trade's locker (finding 69), with every name a copy can have, two colors, and each reason: what's cut, covered or over something, letters' size, their contrast on what's behind. held--<size>.json, held-<n>--<size>.png (the locker). */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const NAMES = [...new Set(ITEM_DEFS.filter((d) => tradeable(d.id)).flatMap((d) => Array.from({ length: 40 }, (_, seed) => itemName({ def: d.id, seed }))))].sort((a, b) => b.length - a.length);
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`a held item on ${v.label} (${THEME})`, async ({ browser }) => {
    const page = await (await viewportContext(browser, v)).newPage(); await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    await page.goto("/?scene=trade"); await expect(page.locator(".trade-held .item-art").first()).toBeVisible(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
    const out: any = { names: NAMES.length, bad: [], shots: [] };
    out.bad = await page.evaluate((names) => {
      const cell = document.querySelector<HTMLElement>(".trade-held")!, [n, c, w] = [cell.querySelector<HTMLElement>("strong")!, cell.querySelector<HTMLElement>(".small")!, cell.querySelector<HTMLElement>(".trade-held-line")!], bad: string[] = [], h0 = cell.getBoundingClientRect().height;
      const rects = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter((q) => q.width > 1); };
      for (const why of [w.textContent!, "Tradeable Dec 30", "Can't be traded"]) for (const name of names) { w.textContent = why; n.textContent = name; c.textContent = "Midnight & Emerald"; const b = cell.getBoundingClientRect(), l = w.getBoundingClientRect(), a = rects(n), k = rects(c);
        if (Math.abs(b.height - h0) > 0.5) bad.push(`${name}: card ${h0} to ${b.height}`);
        if (rects(w).some((q) => q.left < b.left + 1 || q.right > b.right - 1 || q.bottom > l.bottom + 1.5 || q.top < l.top - 1.5)) bad.push(`${name}: reason "${why}" not whole`);
        for (const [what, qs] of [["name", a], ["colors", k]] as const) { if (qs.some((q) => q.top < l.bottom - 1.5)) bad.push(`${name}: ${what} under the reason by ${(l.bottom - Math.min(...qs.map((q) => q.top))).toFixed(1)}`); if (qs.some((q) => q.bottom > b.bottom - 1 || q.left < b.left + 1 || q.right > b.right - 1)) bad.push(`${name}: ${what} past the card`); }
        if (Math.max(...a.map((q) => q.bottom)) > Math.min(...k.map((q) => q.top)) + 2.5) bad.push(`${name}: name over its colors`); }
      return [...new Set(bad)];
    }, NAMES);
    for (const [i, [name, colors]] of ([[NAMES[0], "Midnight & Emerald"], ["Puddles' Watering Hose", "Midnight & Emerald"], ["Beanie", "Oceanic"]] as const).entries()) {
      out.shots.push(await page.evaluate(([name, colors]) => { const cell = document.querySelector<HTMLElement>(".trade-held")!; cell.scrollIntoView({ block: "center" }); cell.querySelector("strong")!.textContent = name!; cell.querySelector(".small")!.textContent = colors!; cell.querySelector(".trade-held-line")!.textContent = "Tradeable Dec 30";
        const f = (s: string) => { const e = cell.querySelector<HTMLElement>(s)!, g = getComputedStyle(e); return [g.fontSize, g.color, g.opacity, g.backgroundColor]; }, b = cell.getBoundingClientRect(); return { name, card: [b.width, b.height].map(Math.round), cardColor: getComputedStyle(cell).backgroundColor, n: f("strong"), c: f(".small"), w: f(".trade-held-line"), art: Math.round(cell.querySelector(".locker-art, .item-art")!.getBoundingClientRect().height) }; }, [name, colors] as const));
      const b = (await page.locator(".trade-held").first().boundingBox())!; const vp = page.viewportSize()!, x = Math.max(0, Math.min(b.x - 60, vp.width - 340)); await page.screenshot({ path: `${OUT}/held-${i}--${v.id}.png`, clip: { x, y: Math.max(0, b.y - 20), width: Math.min(340, vp.width), height: b.height + 40 } });
    }
    writeFileSync(`${OUT}/held--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
  });
