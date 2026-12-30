import { test } from "../../e2e/helpers.ts";
import { open, KEY } from "./open.ts";
import { appendFileSync } from "node:fs";
const sizes = (process.env.SIZES ?? "2560x1300,1280x720,1100x900").split(",");
const screens = (process.env.SCREENS ?? "home,boss,duel,town,shop").split(",");
const theme = (process.env.THEME ?? "light") as "light" | "dark";
const modes = (process.env.MODES ?? "today,fitted").split(",");
for (const size of sizes) for (const s of screens) for (const mode of modes)
  test(`shot ${s} ${size} ${mode}`, async ({ browser }, info) => {
    const [width, height] = size.split("x").map(Number) as [number, number];
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, deviceScaleFactor: Number(process.env.DPR ?? 1) });
    if (mode === "fitted") await ctx.addInitScript((k) => localStorage.setItem(k, "1"), KEY);
    const page = await ctx.newPage();
    const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    const g = await open(page, s, theme);
    await page.screenshot({ path: `${process.env.OUT ?? "shots"}/${info.project.name}/${s}-${size}-${mode}${theme === "dark" ? "-dark" : ""}.png` });
    const t = await g.evaluate(() => {
      const f = window.frameElement as HTMLElement | null; const k = f ? f.getBoundingClientRect().width / innerWidth : 1;
      const m = new Map<string, number>(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const x = w.currentNode.textContent!.trim(); const el = w.currentNode.parentElement!; if (!x || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const r = el.getBoundingClientRect(); if (!r.width || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
        const svg = el instanceof SVGElement && !(el instanceof SVGSVGElement) ? (el as any).getScreenCTM?.()?.a ?? 1 : (el as any).currentCSSZoom ?? 1;
        const px = parseFloat(getComputedStyle(el).fontSize) * svg; const key = x.slice(0, 28); if (!m.has(key) || m.get(key)! > px) m.set(key, px); }
      const sorted = [...m].sort((a, b) => a[1] - b[1]).slice(0, 6).map(([x, p]) => `${p.toFixed(1)}→${(p * k).toFixed(1)} "${x}"`);
      return { inner: `${innerWidth}x${innerHeight}`, dpr: devicePixelRatio, k: +k.toFixed(4), box: f && JSON.stringify(f.getBoundingClientRect()), sorted };
    });
    appendFileSync(`${process.env.OUT ?? "shots"}/notes.txt`, `${info.project.name} ${s} ${size} ${mode}: ${JSON.stringify(t)} errors ${JSON.stringify(errors)}\n`);
    await ctx.close();
  });
