import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";

/** MOCK-UP: what a moving border costs while pieces move (4x slowed phone, a move every 700 ms for 8 s): the free board, Santa's lights and every Mythic border, one at a time. */
for (const [i, id] of ["classic", "christmas", "fire-and-ice", "fire-in-ice", "starlight", "firefly-garden", "colosseum", "crown-jewels", "classic"].entries())
  test(`cost ${i} ${id}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await page.goto(`/?scene=mythic-board&board=${id}&theme=dark&play&ply=20`);
    await expect(page.locator(".board-area .hb-board piece").first()).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(1500);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Performance.enable");
    const read = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    const a = await read();
    const frames = await page.evaluate(() => new Promise<number[]>((done) => {
      const out: number[] = [];
      let last = performance.now();
      const end = last + 8_000;
      const tick = (t: number) => { out.push(t - last); last = t; if (t < end) requestAnimationFrame(tick); else done(out.slice(1)); };
      requestAnimationFrame(tick);
    }));
    const z = await read();
    const s = [...frames].sort((p, q) => p - q);
    const d = (k: string) => (z[k]! - a[k]!);
    console.log(`COST ${id.padEnd(13)} fps ${(1000 * frames.length / frames.reduce((p, q) => p + q, 0)).toFixed(1)} p95 ${s[Math.floor(s.length * 0.95)]!.toFixed(1)} ms over25ms ${frames.filter((f) => f > 25).length} style ${d("RecalcStyleCount")} (${(d("RecalcStyleDuration") * 1000).toFixed(0)} ms) layouts ${d("LayoutCount")} script ${(d("ScriptDuration") * 1000).toFixed(0)} ms task ${(d("TaskDuration") * 1000).toFixed(0)} ms`);
    await ctx.close();
  });
