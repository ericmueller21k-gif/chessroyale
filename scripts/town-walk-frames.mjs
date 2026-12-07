// The town walked frame by frame on the page's fake clock (Dec 6, the see-through buildings): a still every `every` ms of the town's
// time along a route, laid out as contact sheets (`<out>/sheet-<n>.png`, 4 x 3 frames each, numbered), for looking at what a walk shows.
//
//   node scripts/town-walk-frames.mjs out=frames/walk [base=http://localhost:8790] [route=22,14;50,14;53,14;53,29] [every=150]
//     [w=1360 h=948 dpr=1] [secs=40] [q=sky=day&snow=0] [stops=1] [heading=D]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const BASE = arg("base", "http://localhost:8790");
const OUT = arg("out", "frames/walk");
const ROUTE = arg("route", "22,14;50,14;53,14;53,29").split(";").map((s) => s.split(",").map(Number));
const EVERY = Number(arg("every", "150"));
const SECS = Number(arg("secs", "40"));
const Q = arg("q", "sky=day&snow=0");
// (`stops=1`: a still only where each leg of the route ends, you standing there: the same places in any build.)
const STOPS = arg("stops", "") === "1";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const ctx = await browser.newContext({ viewport: { width: Number(arg("w", "1360")), height: Number(arg("h", "948")) }, deviceScaleFactor: Number(arg("dpr", "1")) });
await ctx.addInitScript(() => {
  let seed = 20261206;
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    localStorage.setItem("hunchess.tutorial.dismissed", "1");
    localStorage.setItem("hunchess.events.quiet", "1");
    localStorage.setItem("hunchess.quests.noPop", "1");
  } catch {}
});
const page = await ctx.newPage();
await page.clock.install({ time: new Date("2026-12-06T18:00:00Z") });
await page.goto(`${BASE}/town?${Q}`);
for (let i = 0; i < 3000; i++) {
  if (await page.evaluate(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1")) break;
  await page.waitForTimeout(100);
}
await page.evaluate(() => window.__townHush(true));
// (`heading=D`: the camera held facing D degrees from north the whole walk, `__townHeading`.)
if (arg("heading", "") !== "") await page.evaluate((d) => window.__townHeading(d), Number(arg("heading", "0")));
for (let t = 0; t < 1500; t += 16) await page.clock.runFor(16);
const shots = [];
let leg = 0;
let legAt = 0;
await page.evaluate((s) => window.__townWalk(s), ROUTE[leg]);
for (let t = 0, n = 0; t < SECS * 1000; t += 16) {
  await page.clock.runFor(16);
  if (!STOPS && t % EVERY < 16) {
    const f = `${OUT}/f${String(n++).padStart(3, "0")}.png`;
    await page.locator("canvas.town-canvas").screenshot({ path: f });
    const cam = await page.evaluate(() => { const c = window.__townCam(); return `${c.focus.map((x) => x.toFixed(1)).join(",")} h${Math.round(c.heading ?? 0)}`; }).catch(() => "");
    shots.push([f, cam]);
  }
  if (t - legAt > 400 && !(await page.evaluate(() => window.__townYou()?.moving))) {
    if (STOPS) {
      for (let k = 0; k < 40; k++) await page.clock.runFor(16);
      const f = `${OUT}/f${String(shots.length).padStart(3, "0")}.png`;
      await page.locator("canvas.town-canvas").screenshot({ path: f });
      shots.push([f, ROUTE[leg].join(",")]);
    }
    if (++leg >= ROUTE.length) break;
    legAt = t;
    await page.evaluate((s) => window.__townWalk(s), ROUTE[leg]);
  }
}
await browser.close();
// Contact sheets: 4 x 3, each frame at a third of its size, its number and the camera under it.
const meta = await sharp(shots[0][0]).metadata();
const W = Math.round(meta.width / 3), H = Math.round(meta.height / 3);
for (let s = 0; s * 12 < shots.length; s++) {
  const tiles = [];
  for (let k = 0; k < 12 && s * 12 + k < shots.length; k++) {
    const [f, cam] = shots[s * 12 + k];
    const img = await sharp(f).resize({ width: W, height: H }).png().toBuffer();
    const label = Buffer.from(`<svg width="${W}" height="18"><rect width="100%" height="100%" fill="black"/><text x="4" y="13" font-size="12" fill="white" font-family="monospace">${s * 12 + k} ${cam}</text></svg>`);
    tiles.push({ input: img, left: (k % 4) * W, top: Math.floor(k / 4) * (H + 18) }, { input: label, left: (k % 4) * W, top: Math.floor(k / 4) * (H + 18) + H });
  }
  await sharp({ create: { width: 4 * W, height: 3 * (H + 18), channels: 3, background: "#000" } }).composite(tiles).png().toFile(`${OUT}/sheet-${s}.png`);
}
console.log(`${shots.length} frames, ${Math.ceil(shots.length / 12)} sheets in ${OUT}`);
