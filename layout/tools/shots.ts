// A picture and its measurements in one go, for the watch's newer tools: `shooter(page, v, "squads")` gives shoot(name), saved as <name>--<size>.png and all of a page's measurements in shots-<tool>--<size>.json (shots-report.py reads them).
import { mkdirSync, writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";
export const OUT = process.env.STILLS_OUT!;
export const only = <T extends { id: string }>(all: readonly T[]) => all.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id));
export function shooter(page: Page, v: Viewport, tool: string) {
  mkdirSync(OUT, { recursive: true });
  const all: Record<string, unknown> = {}, errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  const save = () => writeFileSync(`${OUT}/shots-${tool}--${v.id}.json`, JSON.stringify({ errors, shots: all }));
  const shoot = async (n: string) => {
    await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
    const { parts: _, ...w } = (await watchMeasure(page)) as any;
    all[n] = { ...w, ...(await page.evaluate(() => {
      const past = [...document.querySelectorAll<HTMLElement>("button, h1, h2, p, strong, input, [role=dialog], [role=alertdialog], .board-wrap")].filter((e) => { if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; const b = e.getBoundingClientRect(); if (b.width < 2 || (b.left >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1 && b.top >= -1)) return false; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(s.overflowY + s.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return false; } return true; });
      return { past: past.slice(0, 10).map((e) => { const b = e.getBoundingClientRect(); return `${(e.getAttribute("aria-label") || e.innerText || e.className).trim().slice(0, 36)} ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`; }), scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight] };
    })) };
    save();
  };
  const step = async (n: string, run: () => Promise<unknown>) => { try { await run(); } catch (e) { errors.push(`${n}: ${String(e).replace(/\s+/g, " ").slice(0, 240)}`); await page.screenshot({ path: `${OUT}/${n}-failed--${v.id}.png`, scale: "css" }).catch(() => null); save(); } };
  return { shoot, step, errors, save };
}
