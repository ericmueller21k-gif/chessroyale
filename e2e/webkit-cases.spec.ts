import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, devices, expect, test, webkit, type Page } from "@playwright/test";
import { engineTop, soloFromHome } from "./helpers.ts";
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none");
/** Single questions put to WebKit and Chromium side by side. By hand only. */
const OUT = process.env.SHOTS || "webkit-shots"; mkdirSync(OUT, { recursive: true });
const path = process.env.E2E_CHROMIUM;
const both = [["chromium", () => chromium.launch(path ? { executablePath: path } : {})], ["webkit", () => (path ? chromium.launch({ executablePath: path }) : webkit.launch())]] as const;
test.describe.configure({ mode: "parallel" });
for (const [name, launch] of both) {
  test(`cut words: how wide a range says they are ${name} @cut`, async () => {
    const b = await launch(); const p = await b.newPage();
    await p.setContent(["overflow:hidden;text-overflow:ellipsis", "overflow:hidden", "overflow:clip;text-overflow:ellipsis", "overflow:visible", "overflow:hidden;text-overflow:ellipsis;display:flex"].map((s, i) => `<div id=d${i} style="width:60px;white-space:nowrap;font:16px sans-serif;${s}"><!---->Maximilian Wolfe the first</div>`).join("") + `<div id=d5 style="width:60px;white-space:nowrap;font:16px sans-serif;overflow:hidden;text-overflow:ellipsis"><span>Maximilian Wolfe the first</span></div>`);
    console.log(name, JSON.stringify(await p.evaluate(() => [0, 1, 2, 3, 4, 5].map((i) => { const e = document.getElementById("d" + i)!; const r = document.createRange(); r.selectNodeContents(e); const c = e.firstElementChild?.getBoundingClientRect().width; return { range: r.getBoundingClientRect().width, rects: [...r.getClientRects()].map((q) => q.width), scroll: e.scrollWidth, client: e.clientWidth, child: c }; }))));
    await b.close();
  });
  test(`the 50 v 50's rows by phase ${name} @rows`, async ({ baseURL }) => {
    test.setTimeout(170_000);
    const b = await launch(); const ctx = await b.newContext({ ...devices["iPhone 13"], viewport: { width: 360, height: 740 }, baseURL, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    const page: Page = await ctx.newPage();
    await page.goto("/?debug&pace=quick&mode=crowd&augments=0"); await soloFromHome(page);
    await expect.poll(() => phase(page), { timeout: 60_000 }).toMatch(/play|watching/);
    const seen: Record<string, string> = {};
    for (let n = 0; n < 700; n++) {
      const s = await page.evaluate(() => {
        const g = document.querySelector(".screen.game"); if (!g) return null;
        const rows = [...g.children].map((e) => { const r = e.getBoundingClientRect(); return `${e.className.toString().slice(0, 40)} ${r.top.toFixed(1)}+${r.height.toFixed(1)}`; });
        const nav = g.querySelector(".history-nav")?.getBoundingClientRect().top.toFixed(1);
        return { k: `${(window as any).match?.phase.kind} nav ${nav}`, rows, banner: g.querySelector(".play-slot")?.textContent };
      });
      if (s && !seen[s.k]) { seen[s.k] = `${s.banner}\n    ${s.rows.join("\n    ")}`; await page.screenshot({ path: `${OUT}/rows-${name}-${Object.keys(seen).length}.png` }); }
      if (n % 40 === 39 && (await phase(page)) === "play") {
        const best = await engineTop(page, "judged", 12_000).catch(() => null);
        if (best?.top[0]) await page.evaluate((mv) => { try { (window as any).match.submit(mv); } catch {} }, best.top[0].move);
      }
      await page.waitForTimeout(100);
    }
    writeFileSync(`${OUT}/rows-${name}.txt`, Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join("\n"));
    console.log(name, Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join("\n"));
    await b.close();
  });
  test(`the 50 v 50's rows after a resize ${name} @resized`, async ({ baseURL }) => {
    test.setTimeout(120_000);
    const b = await launch(); const ctx = await b.newContext({ ...devices["iPhone 13"], viewport: { width: 390, height: 844 }, baseURL, serviceWorkers: "block" });
    await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    const page: Page = await ctx.newPage(); const log: string[] = [];
    const rows = () => page.evaluate(() => { const g = document.querySelector(".screen.game")!; return `${innerWidth}x${innerHeight} ${(window as any).match?.phase.kind} nav ${g.querySelector(".history-nav")?.getBoundingClientRect().top} | ` + [...g.children].map((e) => { const r = e.getBoundingClientRect(); return `${e.className.toString().slice(0, 24)} ${r.top.toFixed(1)}+${r.height.toFixed(1)}`; }).join(" | "); });
    await page.goto("/?debug&pace=quick&mode=crowd&augments=0"); await soloFromHome(page);
    await expect.poll(() => phase(page), { timeout: 60_000 }).toMatch(/play|watching/);
    for (const [w, h] of [[390, 844], [360, 740], [390, 664], [390, 750], [844, 390], [390, 844], [360, 740]] as const) {
      await page.setViewportSize({ width: w, height: h });
      for (const ms of [50, 400, 1500]) { await page.waitForTimeout(ms); log.push(`${ms}: ${await rows()}`); }
    }
    console.log(`${name}\n${log.join("\n")}`);
    await b.close();
  });
}
