// A solo raid's entrance, phone at 4x CPU: the longest gap between drawn frames and the long tasks from the boss's pick to 4 s into play.
import { test } from "/home/user/chessroyale/e2e/helpers.ts";
import { appendFileSync } from "node:fs";
const OUT = process.env.TRACE_OUT ?? "/tmp/claude-0/s/437297285160/scratchpad/trace/out/entrance";
for (const boss of (process.env.BOSSES ?? "Ginger,Folio").split(",")) {
  test(`entrance ${boss}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.addInitScript(() => {
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      const w = window as any;
      w.__gaps = [];
      w.__long = [];
      let last = 0;
      const tick = (t: number) => {
        if (w.__on && last) w.__gaps.push([t - last, w.match?.phase?.kind === "play" ? 1 : 0]);
        last = t;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      new PerformanceObserver((l) => l.getEntries().forEach((e) => w.__on && w.__long.push([Math.round(e.duration), w.match?.phase?.kind === "play" ? 1 : 0]))).observe({ type: "longtask", buffered: false });
    });
    // (Warm the server and cache first, as a returning player's.)
    await page.goto("/bosses?debug&clock=30&nolanding");
    await page.getByRole("dialog", { name: "Choose your boss" }).waitFor({ timeout: 60_000 });
    await page.goto("/bosses?debug&clock=30&nolanding");
    const pick = page.getByRole("dialog", { name: "Choose your boss" }).getByRole("button", { name: new RegExp(boss) });
    await pick.waitFor({ timeout: 60_000 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.CPU ?? 4) });
    await page.evaluate(() => ((window as any).__on = true));
    await pick.click();
    await page.waitForFunction(() => (window as any).match?.phase?.kind === "play", null, { timeout: 120_000, polling: 250 });
    await page.waitForTimeout(4000);
    const r = await page.evaluate(() => {
      const w = window as any;
      const part = (xs: [number, number][], on: number) => xs.filter((x) => x[1] === on).map((x) => x[0]).sort((a, b) => b - a);
      const pre = part(w.__gaps, 0), inPlay = part(w.__gaps, 1);
      return { pre: pre.slice(0, 4).map(Math.round), play: inPlay.slice(0, 4).map(Math.round), playN: inPlay.length, over50: inPlay.filter((x) => x > 50).length, longPre: part(w.__long, 0).slice(0, 3), longPlay: part(w.__long, 1).slice(0, 4) };
    });
    appendFileSync(`${OUT}.txt`, `${process.env.TAG ?? ""} ${boss}: loading: gaps ${r.pre.join(" ")}, tasks ${r.longPre.join(" ")} | in play (4 s, ${r.playN} frames): gaps ${r.play.join(" ")}, over 50 ms ${r.over50}, tasks ${r.longPlay.join(" ")} ms\n`);
  });
}
