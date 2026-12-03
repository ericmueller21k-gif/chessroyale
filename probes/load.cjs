// How long a phone waits for home: a first visit, a return visit (the service worker in charge), a return visit on a connection that
// has stopped answering, and one with no connection at all. A slowed phone: 390 x 844, CPU 4x, "Slow 4G" (1.6 Mbps down, 750 kbps up,
// 150 ms). Needs the local server behind blip-proxy.mjs (ORIGIN, CONTROL).
//   node load.cjs [cpu=4] [net=slow4g|fast4g|none]
const { chromium } = require("playwright");
const ORIGIN = process.env.ORIGIN || "http://localhost:8792";
const CONTROL = process.env.CONTROL || "http://localhost:8793";
const cpu = Number(process.argv[2] || 4);
const NETS = { slow4g: { latency: 150, downloadThroughput: (1.6e6 / 8), uploadThroughput: (750e3 / 8) }, fast4g: { latency: 40, downloadThroughput: (9e6 / 8), uploadThroughput: (1.5e6 / 8) }, none: null };
const net = NETS[process.argv[3] || "slow4g"];
const mode = (m) => fetch(`${CONTROL}/${m}`).then((r) => r.text());
const WATCH = () => {
  const t = (window.__t = { long: [], shellGone: null, home: null, fcp: null });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) t.long.push(Math.round(e.duration)); }).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") t.fcp = Math.round(e.startTime); }).observe({ type: "paint", buffered: true });
  const look = () => {
    if (t.shellGone === null && document.body && !document.getElementById("shell") && document.getElementById("app")?.firstElementChild) t.shellGone = Math.round(performance.now());
    if (t.home === null && document.querySelector(".fd-home, .landing")) t.home = Math.round(performance.now());
  };
  new MutationObserver(look).observe(document, { childList: true, subtree: true });
};
async function open(context, label, { wait = 60_000 } = {}) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  if (net) await cdp.send("Network.emulateNetworkConditions", { offline: false, ...net });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  let bytes = 0, requests = 0;
  cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; requests++; });
  const started = Date.now();
  let committed = null;
  page.goto(ORIGIN + "/", { waitUntil: "commit", timeout: wait }).then(() => (committed = Date.now() - started), () => {});
  const end = Date.now() + wait;
  let t = null;
  while (Date.now() < end) {
    await new Promise((r) => setTimeout(r, 250));
    t = await page.evaluate(() => window.__t ?? null).catch(() => null);
    if (t?.home != null) break;
  }
  const atHome = { bytes, requests };
  const text = await page.evaluate(() => document.body?.innerText.replace(/\s+/g, " ").slice(0, 120) ?? "").catch(() => "(no page)");
  const long = t?.long ?? [];
  console.log(`${label}: committed ${committed ?? "never"} ms, first paint ${t?.fcp ?? "none"} ms, home ${t?.home ?? `not in ${wait / 1000} s`} ms; ` +
    `${(atHome.bytes / 1024).toFixed(0)} kB in ${atHome.requests} requests; long tasks ${long.length}, total ${long.reduce((a, b) => a + b, 0)} ms, longest ${Math.max(0, ...long)} ms` + (t?.home == null ? `; on screen: "${text}"` : ""));
  return { page, cdp };
}
(async () => {
  await mode("pass");
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36" });
  await context.addInitScript(WATCH);
  // (The first-time walkthrough, the quests and the Weekly Cup's pop-ups kept off home, as the e2e helpers do.)
  await context.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {} });
  console.log(`a phone 390 x 844, CPU ${cpu}x, network ${process.argv[3] || "slow4g"}`);
  const first = await open(context, "1. first visit (nothing kept)");
  // The match's screens (their own chunk, loaded a moment after home): how long until a tap on PLAY has them, still throttled.
  const chunkAt = await first.page.evaluate(() => new Promise((ok) => { const look = () => (document.documentElement.hasAttribute("data-match-chunk") ? ok(Math.round(performance.now())) : setTimeout(look, 100)); look(); setTimeout(() => ok(null), 90000); }));
  console.log(`   the match's screens were in at ${chunkAt ?? "not in 90 s"} ms (the page's own requests throttled; the service worker's precache is not)`);
  // The service worker takes over and finishes keeping its files (unthrottled, to get on with it).
  await first.cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await first.cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await first.page.evaluate(async () => { await navigator.serviceWorker.ready; for (;;) { if (navigator.serviceWorker.controller) return; await new Promise((r) => setTimeout(r, 200)); } });
  const kept = await first.page.evaluate(async () => { let n = 0, b = 0; for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) { n++; b += (await (await c.match(r)).clone().arrayBuffer()).byteLength; } } return { n, mb: +(b / 1e6).toFixed(1) }; });
  console.log(`   the service worker kept ${kept.n} files, ${kept.mb} MB (unpacked) on the device`);
  await first.page.close();
  await (await open(context, "2. return visit (service worker)")).page.close();
  await mode("blackhole");
  await mode("refuse");
  const off = await open(context, "3. return visit, offline", { wait: 30_000 });
  await off.page.screenshot({ path: __dirname + "/offline-home.png" });
  // Offline, a solo boss battle ("solo matches work offline", sw-template.js): Boss Battle, START, and what shows 25 s later.
  try {
    await off.cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await off.page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click({ timeout: 10_000 });
    await off.page.getByRole("main").getByRole("button", { name: "START" }).click({ timeout: 15_000 });
    await off.page.waitForTimeout(25_000);
    const seen = await off.page.evaluate(() => ({ board: !!document.querySelector(".own-board, cg-board, .board-wrap"), text: document.body.innerText.replace(/\s+/g, " ").slice(0, 200) }));
    console.log(`4. offline, Boss Battle then START, 25 s on: a board ${seen.board ? "is" : "is not"} on screen; "${seen.text}"`);
  } catch (e) {
    console.log(`4. offline, a solo boss battle: ${String(e).split("\n")[0]}`);
  }
  await off.page.screenshot({ path: __dirname + "/offline-battle.png" });
  // Last (a page whose navigation never commits doesn't close, and the browser opens no page after it): the connection goes silent.
  await mode("blackhole");
  await open(context, "5. return visit, the connection silent (lie-fi)", { wait: 30_000 });
  await mode("pass");
  process.exit(0);
})();
