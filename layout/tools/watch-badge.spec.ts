import { writeFileSync } from "node:fs";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { only, OUT } from "./shots.ts";
/** The 1 v 1's search and the found opponent as scenes: each rank badge against its pawn's own drawing, "VS" and the names. BG_SCENES. badge--<size>--<theme>.json, pictures bg-<scene>--<size>.png. STILLS_SHORT=1 adds two short phones. */
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX)) test(`badge ${v.label} (${THEME})`, async ({ browser }) => {
  const page = await (await viewportContext(browser, v)).newPage(), got: Record<string, unknown> = {}; await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
  for (const s of (process.env.BG_SCENES ?? "duel-search,duel-vote,duel-countdown").split(",")) {
    await page.goto(`/?scene=${s}&theme=${THEME}`).catch(() => null); await page.waitForTimeout(2500);
    got[s] = await page.evaluate(() => {
      const R = (e: Element | null) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; };
      const ems = [...document.querySelectorAll(".dv-st-emblem")]; return { url: location.pathname, spots: ems.map((e) => { const spot = e.closest(".dv-st-spot") ?? e.parentElement!; const b = e.getBoundingClientRect(); const paths = [...spot.querySelectorAll<SVGGeometryElement>("svg path, svg circle, svg ellipse")].filter((p) => !e.contains(p)).filter((p) => { const q = p.getBoundingClientRect(); return q.width > 3 && Math.min(q.right, b.right) - Math.max(q.left, b.left) > 1 && Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top) > 1; }); let hit = 0; for (let x = b.left + 2; x < b.right; x += 4) for (let y = b.top + 2; y < b.bottom; y += 4) if (paths.some((p) => { const m = p.getScreenCTM(); if (!m) return false; const pt = new DOMPoint(x, y).matrixTransform(m.inverse()); try { return p.isPointInFill(pt); } catch { return false; } })) hit++; return { badge: R(e), spot: R(spot), pawn: R(spot.querySelector("svg")), hit }; }), vs: [...document.querySelectorAll(".dv-st-vs, .dv-vs")].map(R), ids: [...document.querySelectorAll(".dv-st-id")].map(R) };
    });
    await page.screenshot({ path: `${OUT}/bg-${s}--${v.id}.png`, scale: "css" });
  }
  writeFileSync(`${OUT}/badge--${v.id}--${THEME}.json`, JSON.stringify(got)); await page.context().close();
});
