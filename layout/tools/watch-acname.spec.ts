import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { named, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** Your name in Auto Chess, with names from two letters to 16 wide ones, at every size: its rows and size, whether it's cut, what it lies on, and whether your pawn, bars, bench and the buying box stay where a short name has them. names--<size>.json, a picture of each name's row. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const NAMES = ["Bo", "Maximilian Wolfe", "WWWWWWWWWWWWWWWW", "Christopher Webb", "MMMMMMMM WWWWWWW", "gypqj gypqj gypq"];
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`Auto Chess names on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000); const out: any = {};
    for (const [i, name] of NAMES.entries()) {
      const page = await (await viewportContext(browser, v)).newPage(); await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME); await named(page, name);
      await page.goto("/autochess?seed=3&intro=0"); await expect(page.locator(".ac-me .ac-name")).toHaveText(name, { timeout: 40_000 }); await expect(page.locator(".ac-root")).toHaveAttribute("data-phase", /^buy$/, { timeout: 60_000 }); await page.waitForTimeout(1200);
      out[name] = await page.evaluate(() => {
        const q = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map((n) => Math.round(n * 10) / 10); };
        const e = document.querySelector<HTMLElement>(".ac-me .ac-name")!, g = document.createRange(); g.selectNodeContents(e); const rs = [...g.getClientRects()], w = g.getBoundingClientRect(), hit: string[] = [];
        const t = document.createTreeWalker(document.querySelector(".ac-root")!, NodeFilter.SHOW_TEXT); for (let n = t.nextNode(); n; n = t.nextNode()) { const p = n.parentElement!; if (p === e || !n.textContent!.trim() || !p.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(), W = Math.min(b.right, w.right) - Math.max(b.left, w.left), H = Math.min(b.bottom, w.bottom) - Math.max(b.top, w.top); if (W > 1 && H > 3) hit.push(`${n.textContent!.trim().slice(0, 20)} ${Math.round(W)}x${Math.round(H)}`); }
        return { px: parseFloat(getComputedStyle(e).fontSize), rows: new Set(rs.map((r) => Math.round(r.top))).size, cut: [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight], words: [w.left, w.top, w.right, w.bottom].map((n) => Math.round(n)), hit, still: { pawn: q(".ac-me .ac-stage"), bench: q(".ac-bench.you"), dock: q(".ac-dock") }, bars: q(".ac-me .ac-bar"), block: q(".ac-me") };
      });
      const b = (await page.locator(".ac-me").boundingBox())!; await page.screenshot({ path: `${OUT}/name${i}--${v.id}.png`, clip: { x: Math.max(0, b.x - 20), y: Math.max(0, b.y - 24), width: Math.min(v.width - Math.max(0, b.x - 20), 380), height: b.height + 60 } });
      writeFileSync(`${OUT}/names--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
    }
  });
