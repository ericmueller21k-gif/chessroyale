const { chromium } = require("/home/user/chessroyale/node_modules/playwright");
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  await c.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {}
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => window.__noRaf ? 0 : raf(cb); });
  const p = await c.newPage();
  const cdp = await c.newCDPSession(p);
  await cdp.send("Performance.enable");
  const m = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  const win = async (label, ms = 2500) => { const a = await m(); await p.waitForTimeout(ms); const z = await m(); const s = ms / 1000; console.log(label.padEnd(36), "busy%", ((z.TaskDuration - a.TaskDuration) / s * 100).toFixed(0).padStart(3), "script", ((z.ScriptDuration - a.ScriptDuration) * 1000 / s).toFixed(0).padStart(4), "layouts/s", ((z.LayoutCount - a.LayoutCount) / s).toFixed(0).padStart(3), "layout ms/s", ((z.LayoutDuration - a.LayoutDuration) * 1000 / s).toFixed(0).padStart(4), "styles/s", ((z.RecalcStyleCount - a.RecalcStyleCount) / s).toFixed(0).padStart(3), "style ms/s", ((z.RecalcStyleDuration - a.RecalcStyleDuration) * 1000 / s).toFixed(0).padStart(4), "nodes", z.Nodes); };
  await p.goto("http://localhost:8791/?debug&nolanding");
  await p.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio", { name: /^50 v 50/ }).click();
  await p.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await p.getByRole("button", { name: "PLAY", exact: true }).click();
  const box = p.getByRole("dialog", { name: "Bot level" }); await box.waitFor();
  const ok = box.getByRole("button", { name: "OK", exact: true });
  if (await ok.isDisabled()) await box.getByRole("radio", { name: /^Medium/ }).click();
  await p.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 120000 });
  await ok.click();
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await p.waitForTimeout(1500);
  await win("queue (waiting)", 2000);
  await p.locator(".vote-pawn").first().waitFor({ timeout: 60000 });
  await p.waitForTimeout(300);
  for (let k = 0; k < 4; k++) await win((process.argv[2] || "") + " vote " + k, 3000);
  process.exit(0);
})();
