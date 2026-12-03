// What a session costs a phone: at home, in a solo boss battle, back home, in Chess Town, back home, and again. Per step: the page's
// JS heap after a forced collection, DOM nodes, listeners, live workers (each Stockfish is a worker with its own WebAssembly memory,
// not in the page's heap), and the CPU the main thread used over 10 idle seconds. Needs the local server (ORIGIN).
//   node session.cjs [rounds=2]
const { chromium } = require("playwright");
const ORIGIN = process.env.ORIGIN || "http://localhost:8791";
const rounds = Number(process.argv[2] || 2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await context.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {} });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const step = async (label) => {
    await sleep(3000);
    await cdp.send("HeapProfiler.collectGarbage");
    const a = await metrics();
    await sleep(10_000);
    const b = await metrics();
    const workers = page.workers().map((w) => w.url().split("/").pop().split("#")[0].replace(/-[A-Za-z0-9_-]{8}\.js$/, ".js"));
    const tally = Object.entries(workers.reduce((t, w) => ((t[w] = (t[w] ?? 0) + 1), t), {})).map(([w, n]) => `${n} x ${w}`).join(", ") || "none";
    console.log(`${label.padEnd(34)} heap ${(a.JSHeapUsedSize / 1e6).toFixed(0).padStart(4)} MB, nodes ${String(a.Nodes).padStart(5)}, listeners ${String(a.JSEventListeners).padStart(5)}, idle main thread ${(((b.TaskDuration - a.TaskDuration) / 10) * 100).toFixed(0).padStart(3)}% (script ${(((b.ScriptDuration - a.ScriptDuration) / 10) * 100).toFixed(0)}%, ${Math.round((b.LayoutCount - a.LayoutCount) / 10)} layouts/s, ${Math.round((b.RecalcStyleCount - a.RecalcStyleCount) / 10)} style recalcs/s); workers: ${tally}`);
  };
  const home = async () => { await page.goto(ORIGIN + "/?debug"); await page.locator(".fd-home").waitFor({ timeout: 30_000 }); };
  await home();
  await step("home, first load");
  for (let r = 1; r <= rounds; r++) {
    await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
    await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60_000 });
    await page.getByRole("main").getByRole("button", { name: "START" }).click();
    await page.waitForFunction(() => window.match?.phase?.kind === "play", null, { timeout: 120_000 }).catch(() => console.log("  (no move of yours in 120 s)"));
    await step(`round ${r}: in a solo boss battle`);
    // Out by the app's own way: the gear, Resign (or Leave), then whatever leads home.
    await page.evaluate(() => history.length);
    await page.goto(ORIGIN + "/?debug").catch(() => {});
    await page.locator(".fd-home").waitFor({ timeout: 30_000 }).catch(() => console.log("  (home not back)"));
    const card = page.getByRole("button", { name: /^Forfeit/ });
    if (await card.count()) { await card.first().click().catch(() => {}); await page.getByRole("button", { name: /^(Forfeit|Yes)/ }).last().click({ timeout: 3000 }).catch(() => {}); }
    await step(`round ${r}: home again (a reload)`);
    await page.goto(ORIGIN + "/town?debug");
    await page.locator('canvas.town-canvas[data-ready="1"]').waitFor({ timeout: 90_000 }).catch(() => console.log("  (the town not ready in 90 s)"));
    await step(`round ${r}: Chess Town, standing still`);
    await page.evaluate(() => { history.pushState(null, "", "/"); dispatchEvent(new PopStateEvent("popstate")); });
    await sleep(1500);
    const leave = page.getByRole("button", { name: "Leave", exact: true });
    if (await leave.count()) await leave.click().catch(() => {});
    await page.locator(".fd-home").waitFor({ timeout: 20_000 }).catch(() => console.log("  (home not back from the town without a reload)"));
    await step(`round ${r}: home after the town`);
  }
  process.exit(0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
