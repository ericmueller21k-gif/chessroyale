// During the pre-game votes (50 v 50, bots): each frame, does a forced render change the vote screen? (A change means the screen was stale.)
const { chromium } = require("/home/user/chessroyale/node_modules/playwright");
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await c.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {} });
  const p = await c.newPage();
  await p.goto("http://localhost:8791/?debug&nolanding");
  await p.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio", { name: /^50 v 50/ }).click();
  await p.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await p.getByRole("button", { name: "PLAY", exact: true }).click();
  const box = p.getByRole("dialog", { name: "Bot level" }); await box.waitFor();
  const ok = box.getByRole("button", { name: "OK", exact: true });
  if (await ok.isDisabled()) await box.getByRole("radio", { name: /^Medium/ }).click();
  await p.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 120000 });
  await ok.click();
  await p.locator(".vote-screen").waitFor({ timeout: 60000 });
  const r = await p.evaluate(() => new Promise((res) => {
    const lags = []; const seen = new Set();
    const mo = new MutationObserver(() => {
      const t = Date.now();
      const votes = window.match?.phase?.vote?.votes ?? [];
      for (const el of document.querySelectorAll(".vote-pawn.in[data-id]")) {
        const id = el.dataset.id; const key = (window.match.phase.vote.key) + id;
        if (seen.has(key)) continue; seen.add(key);
        const v = votes.find((x) => x.playerId === id && !x.joined);
        if (v) lags.push(t - v.at);
      }
    });
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    setTimeout(() => { mo.disconnect(); lags.sort((a, b) => a - b); const q = (x) => lags[Math.floor(lags.length * x)]; res({ n: lags.length, min: lags[0], p50: q(0.5), p90: q(0.9), p99: q(0.99), max: lags.at(-1) }); }, 30000);
  }));
  console.log(process.argv[2] || "", JSON.stringify(r));
  process.exit(0);
})();
