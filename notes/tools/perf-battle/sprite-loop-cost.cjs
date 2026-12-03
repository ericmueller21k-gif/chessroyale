// On the served build: a boss battle at rest, CPU 4x: as is, then with only the boss sprite's rAF loop held (its frames drawn every 100 ms instead).
const { chromium } = require("/home/user/chessroyale/node_modules/playwright");
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  await c.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {}
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => { if (window.__holdSprite && /Recluse-/.test(new Error().stack.split("\n")[2] ?? "")) return setTimeout(() => cb(performance.now()), 100); return raf(cb); }; });
  const p = await c.newPage();
  const cdp = await c.newCDPSession(p);
  await cdp.send("Performance.enable");
  const m = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  const win = async (label) => { const a = await m(); await p.waitForTimeout(5000); const z = await m(); console.log(label.padEnd(40), "layouts/s", ((z.LayoutCount - a.LayoutCount) / 5).toFixed(0), "styles/s", ((z.RecalcStyleCount - a.RecalcStyleCount) / 5).toFixed(0), "script ms/s", ((z.ScriptDuration - a.ScriptDuration) * 1000 / 5).toFixed(0), "style ms/s", ((z.RecalcStyleDuration - a.RecalcStyleDuration) * 1000 / 5).toFixed(0), "busy%", ((z.TaskDuration - a.TaskDuration) / 5 * 100).toFixed(0)); };
  await p.goto("http://localhost:8791/?debug&nolanding&boss=" + (process.argv[2] || "gingerbread"));
  await p.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
  await p.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 120000 });
  await p.getByRole("main").getByRole("button", { name: "START" }).click();
  await p.waitForFunction(() => window.match?.phase?.kind === "play", null, { timeout: 120000 });
  await p.waitForTimeout(12000);
  await p.waitForFunction(() => !document.querySelector(".gk-bubble, .bc-bubble, .pm-line"), null, { timeout: 30000 }).catch(() => {});
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  for (let i = 0; i < 2; i++) {
    await p.evaluate(() => (window.__holdSprite = false)); await p.waitForTimeout(300); await win("as is");
    await p.evaluate(() => (window.__holdSprite = true)); await p.waitForTimeout(300); await win("sprite loop every 100 ms");
  }
  process.exit(0);
})();
