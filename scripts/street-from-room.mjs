// The street's load under its card, opened from a room (Dec 9, for step 6 of notes/rooms-one-path-scope.md; Eric: "loading screens
// are preferred over any time a frame is dropped"): the town opened straight into the Battle Tower (the last spot, the street not
// loaded), then Back out of its door. From the Back tap: when the black is full, when the street's card shows, when it goes (the
// street loaded), when the black has lifted, and each line the card said with its time. A phone (428x746, drawn 3), the CPU at 1x
// and slowed 4x, a new page each run (nothing cached). Measure only: nothing here changes the game.
//
//   npx wrangler dev --port 8790 --var TEST_SWITCHES:1 --enable-containers=false   (after npm run build)
//   PW_CHROMIUM=/opt/pw-browsers/chromium node scripts/street-from-room.mjs [runs=3] [slow=1,4]
//
// Headless Chromium has no GPU (WebGL is software there), so the uploads and first frames are slower than on a phone's GPU and the
// script and paint work is what the 4x stands for. The files come from this machine: no network time in the numbers.
import { chromium } from "playwright";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const BASE = arg("base", "http://localhost:8790");
const RUNS = Number(arg("runs", "3"));
const SLOW = arg("slow", "1,4").split(",").map(Number);
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const roomReady = (page) => page.waitForFunction(() => document.querySelector("canvas.town-shop-canvas")?.dataset.ready === "1", null, { timeout: 120_000 });

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
for (const slow of SLOW) {
  const runs = [];
  for (let run = 0; run < RUNS; run++) {
    const ctx = await browser.newContext({ viewport: { width: 428, height: 746 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    // In by the tower's door (the spot kept), then a reload: the town opens straight into the lobby, the street not loaded.
    await page.goto(`${BASE}/town?sky=day&snow=0`);
    await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1", null, { timeout: 120_000 });
    await page.evaluate(() => window.__townGlide?.("tower"));
    const card = page.getByRole("dialog", { name: "Battle Tower", exact: true });
    for (let i = 0; i < 12 && !(await card.isVisible()); i++) {
      await page.waitForTimeout(i ? 3000 : 1500);
      const at = await page.evaluate(() => window.__townAt?.("home", "tower") ?? null);
      if (!at) continue;
      const box = await page.locator("canvas.town-canvas").boundingBox();
      if (await page.getByRole("dialog").isVisible()) await page.keyboard.press("Escape");
      await page.mouse.click(box.x + at.x, box.y + at.y);
    }
    await card.getByRole("button", { name: "Go in" }).click();
    await roomReady(page);
    await page.waitForTimeout(800);
    await page.reload();
    await roomReady(page);
    if (await page.evaluate(() => window.__town3d?.() ?? null)) throw new Error("the street was loaded behind the room: not opened straight in");
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
    await page.waitForTimeout(1000 * slow);
    // Every frame from the Back tap: the black's opacity, the card up or not, the street ready or not.
    await page.evaluate(() => {
      const w = window;
      w.__out = [];
      const fade = document.querySelector(".town-fade");
      const tick = (t) => {
        const cv = document.querySelector("canvas.town-canvas");
        w.__out.push([t, Number(getComputedStyle(fade).opacity), document.querySelector(".town-loading") ? 1 : 0, cv?.dataset.ready === "1" && !document.querySelector("canvas.town-shop-canvas") ? 1 : 0]);
        if (w.__out.length < 20000) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      w.__tap = performance.now();
    });
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.waitForFunction(() => !document.querySelector(".town-loading") && !document.querySelector("canvas.town-shop-canvas") && (window.__town3d?.()?.triangles ?? 0) > 1000 && Number(getComputedStyle(document.querySelector(".town-fade")).opacity) === 0, null, { timeout: 300_000 });
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const w = window;
      const s = w.__out;
      const tap = w.__tap;
      const first = (ok) => {
        const row = s.find(ok);
        return row ? Math.round(row[0] - tap) : null;
      };
      const cardUp = s.findIndex((x) => x[2] === 1);
      const cardGone = cardUp < 0 ? -1 : s.findIndex((x, i) => i > cardUp && x[2] === 0);
      const black = s.findIndex((x) => x[1] >= 0.99);
      const lifted = s.findIndex((x, i) => i > Math.max(black, cardGone) && x[1] === 0);
      // (The longest gap between two frames while the card is up: the card's own bar and lines are drawn in those frames.)
      let worst = 0;
      for (let i = Math.max(1, cardUp); i < (cardGone < 0 ? s.length : cardGone); i++) worst = Math.max(worst, s[i][0] - s[i - 1][0]);
      const paint = w.__townPaint?.();
      return {
        blackMs: first((x) => x[1] >= 0.99),
        cardUpMs: cardUp < 0 ? null : Math.round(s[cardUp][0] - tap),
        cardGoneMs: cardGone < 0 ? null : Math.round(s[cardGone][0] - tap),
        liftedMs: lifted < 0 ? null : Math.round(s[lifted][0] - tap),
        cardMs: cardUp < 0 || cardGone < 0 ? null : Math.round(s[cardGone][0] - s[cardUp][0]),
        worstFrameMs: Math.round(worst),
        steps: (paint?.loadSteps ?? []).map((x) => [x.line, x.ms]),
        pictures: paint?.pictures ?? null,
      };
    });
    runs.push(r);
    if (arg("dbg", "")) console.log(JSON.stringify(r));
    await ctx.close();
  }
  const of = (k) => med(runs.map((r) => r[k] ?? NaN));
  // (The slowest lines of the median run's card, by its own clock.)
  const mid = [...runs].sort((a, b) => (a.cardMs ?? 0) - (b.cardMs ?? 0))[Math.floor(runs.length / 2)];
  const slowest = [...(mid.steps ?? [])].sort((a, b) => b[1] - a[1]).slice(0, 6);
  console.log(
    JSON.stringify({
      slow,
      runs: RUNS,
      backToBlackMs: of("blackMs"),
      cardUpMs: of("cardUpMs"),
      cardMs: of("cardMs"),
      eachCardMs: runs.map((r) => r.cardMs),
      backToStreetShownMs: of("liftedMs"),
      eachBackToStreetShownMs: runs.map((r) => r.liftedMs),
      worstFrameUnderCardMs: of("worstFrameMs"),
      slowestLines: slowest,
      pictures: mid.pictures,
    }),
  );
}
await browser.close();
