// Which running animations failed to composite, and why (the trace's Animation events).
const { chromium } = require("/home/user/chessroyale/node_modules/playwright");
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  await c.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {} });
  const p = await c.newPage();
  await p.goto("http://localhost:8791/?debug&nolanding");
  await p.locator(".fd-home").waitFor();
  const where = process.argv[2] || "boss";
  await b.startTracing(p, { categories: ["devtools.timeline", "blink.animations", "disabled-by-default-devtools.timeline"] });
  if (where === "boss") {
    await p.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
    await p.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 120000 });
    await p.getByRole("main").getByRole("button", { name: "START" }).click();
    await p.waitForFunction(() => window.match?.phase?.kind === "play", null, { timeout: 120000 });
  } else {
    await p.reload(); await p.locator(".fd-home").waitFor();
  }
  await p.waitForTimeout(3000);
  const t = JSON.parse((await b.stopTracing()).toString()).traceEvents;
  const seen = new Map();
  for (const e of t) if (e.name === "Animation" && e.args?.data) { const d = e.args.data; const k = `${d.name ?? d.displayName ?? ""} id=${e.id2?.local ?? e.id}`; const prev = seen.get(k) ?? {}; seen.set(k, { ...prev, ...d }); }
  for (const e of t) if (e.name === "Animation" && JSON.stringify(e.args).includes(process.argv[3] || "you-bob")) console.log(e.ph, e.id2?.local ?? e.id, JSON.stringify(e.args).slice(0, 300)); for (const e of t) if (e.name === "Animation" && e.args?.data?.compositeFailed && e.ph === "n") console.log("FAILED", e.id2?.local ?? e.id, JSON.stringify(e.args.data));
  process.exit(0);
})();
