// Which code asks for an animation frame, per second, on a screen at rest. node raf.cjs boss|crowd|home
const { chromium } = require("/home/user/chessroyale/node_modules/playwright");
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  await c.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {}
    const raf = window.requestAnimationFrame.bind(window); window.__rafBy = new Map();
    window.requestAnimationFrame = (cb) => { if (window.__rafOn) { const st = new Error().stack.split("\n").slice(2, 4).map(l => l.trim().replace(/^at /, "").replace(/https?:\/\/[^/]+\/assets\//, "").replace(/\)$/, "")).join(" < "); window.__rafBy.set(st, (window.__rafBy.get(st) ?? 0) + 1); } return raf(cb); }; });
  const p = await c.newPage();
  await p.goto("http://localhost:8791/?debug&nolanding");
  await p.locator(".fd-home").waitFor();
  const where = process.argv[2] || "boss";
  const report = async (label) => {
    await p.evaluate(() => { window.__rafBy.clear(); window.__rafOn = true; });
    await p.waitForTimeout(2000);
    const r = await p.evaluate(() => (window.__rafOn = false, [...window.__rafBy].sort((a, b) => b[1] - a[1]).slice(0, 10)));
    console.log("--", label); for (const [k, n] of r) console.log(String(Math.round(n / 2)).padStart(4) + "/s", k);
  };
  if (where === "boss") {
    await p.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
    await p.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 120000 });
    await p.getByRole("main").getByRole("button", { name: "START" }).click();
    await p.waitForFunction(() => window.match?.phase?.kind === "play", null, { timeout: 120000 });
    await p.waitForTimeout(8000);
  } else if (where === "crowd") {
    await p.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio", { name: /^50 v 50/ }).click();
    await p.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
    await p.getByRole("button", { name: "PLAY", exact: true }).click();
    const box = p.getByRole("dialog", { name: "Bot level" }); await box.waitFor();
    const ok = box.getByRole("button", { name: "OK", exact: true });
    if (await ok.isDisabled()) await box.getByRole("radio", { name: /^Medium/ }).click();
    await p.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 120000 });
    await ok.click();
    await p.waitForTimeout(1500); await report("queue");
    await p.locator(".vote-pawn").first().waitFor({ timeout: 60000 }); await p.waitForTimeout(1000); await report("vote");
    await p.waitForFunction(() => window.match?.phase?.kind === "play", null, { timeout: 120000 });
    await p.waitForTimeout(3000);
  } else await p.waitForTimeout(4000);
  await report(where);
  process.exit(0);
})();
