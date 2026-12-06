// The town's render pass (Dec 6): stills of the same spots, build against build, pixel by pixel. The page's clock is Playwright's
// fake one (`page.clock`), stepped a frame at a time, so a seeded town (world.ts `createTown`) walks the same way in either build and
// a still at frame N is the same scene. Spots: day and night on the promenade, the park with a crowd, snow, a turn east at night.
// Per size: a phone (Playwright's iPhone 13) and a computer's window (1360 x 948). Writes `<out>/<size>-<spot>.png`. Dec 6 (the town
// engine): dusk and three spots with the camera part way round (`turn-*`), where the walls are drawn in strips at a slant.
//
//   node scripts/town-render-stills.mjs out=stills/base [base=http://localhost:8790] [only=day,night] [extra=&msaa=0]
//   node scripts/town-render-stills.mjs out=stills/same scene=1   (one build: each spot's held frame by the scene and by the CPU)
//   node scripts/town-render-stills.mjs compare=stills/base,stills/after[,stills/base2]   (base2: a second run of base's build, to
//     leave out what moves on its own from run to run)
import { chromium, devices } from "playwright";
import { mkdirSync, readdirSync } from "node:fs";
import sharp from "sharp";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const BASE = arg("base", "http://localhost:8790");
const OUT = arg("out", "stills/shots");
const EXTRA = arg("extra", "");
const ONLY = arg("only", "");
// (`scene=1`, Dec 6, the town engine: each spot's held frame drawn by the scene and by the CPU's strips, `<out>/scene/` and `<out>/cpu/`,
// then compared: the same frame, so only how the walls were drawn differs.)
const SAME = arg("scene", "") === "1";
const SIZES = [
  { name: "phone", ctx: { ...devices["iPhone 13"] } },
  { name: "computer", ctx: { viewport: { width: 1360, height: 948 }, deviceScaleFactor: 1 } },
];
// (`at`: the square you start on, `?townat`; `heading`: the camera's way, 0 north, 90 east; `secs`: the town's seconds before the still.)
const SPOTS = [
  { id: "day", q: "sky=day&snow=0", at: "22,17", heading: 0, secs: 4 },
  { id: "night", q: "sky=night&snow=0", at: "22,17", heading: 0, secs: 4 },
  { id: "park", q: "sky=day&snow=0&crowd=12", at: "28,26", heading: 0, secs: 6 },
  { id: "snow", q: "sky=dusk&snow=1", at: "40,14", heading: 90, secs: 5 },
  { id: "east-night", q: "sky=night&snow=0&crowd=6", at: "50,14", heading: 90, secs: 5 },
  // (Dec 6, the town engine: dusk, and the camera part way round, where most walls are drawn in strips at a slant.)
  { id: "dusk", q: "sky=dusk&snow=0", at: "22,17", heading: 0, secs: 4 },
  { id: "turn-day", q: "sky=day&snow=0", at: "22,17", heading: 35, secs: 4 },
  { id: "turn-night", q: "sky=night&snow=0", at: "40,14", heading: 62, secs: 4 },
  { id: "turn-snow", q: "sky=dusk&snow=1", at: "30,22", heading: 215, secs: 4 },
];

const raw = async (f) => {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

/**
 * Each still of `b` against `a`'s. With `a2` (a second run of `a`'s build): only where `a` and `a2` agree (what moves on its own from run
 * to run, the walkers, the bosses, the fountain, the snow, left out), and how much of the still that leaves.
 */
async function compare(a, b, a2) {
  let worst = 0;
  const inB = new Set(readdirSync(b));
  for (const f of readdirSync(a).filter((x) => x.endsWith(".png") && !x.includes("diff") && inB.has(x))) {
    const [A, B] = [await raw(`${a}/${f}`), await raw(`${b}/${f}`)];
    const A2 = a2 ? await raw(`${a2}/${f}`) : null;
    let still = 0;
    if (A2) for (let i = 0; i < A.data.length; i += 4) if (A.data[i] !== A2.data[i] || A.data[i + 1] !== A2.data[i + 1] || A.data[i + 2] !== A2.data[i + 2]) A.data[i + 3] = 0;
      else still++;
    if (A.width !== B.width || A.height !== B.height) {
      console.log(`${f}: sizes differ`);
      continue;
    }
    let n = 0;
    let max = 0;
    const diff = Buffer.alloc(A.data.length);
    for (let i = 0; i < A.data.length; i += 4) {
      let d = 0;
      if (A2 && A.data[i + 3] === 0) {
        diff[i + 3] = 255;
        diff[i] = diff[i + 1] = diff[i + 2] = 60;
        continue;
      }
      for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(A.data[i + c] - B.data[i + c]));
      if (d) n++;
      max = Math.max(max, d);
      diff[i] = diff[i + 1] = diff[i + 2] = d ? 255 : 0;
      diff[i + 3] = 255;
      if (d) diff[i + 1] = diff[i + 2] = 0;
    }
    worst = Math.max(worst, max);
    console.log(`${f}: ${n} of ${A.data.length / 4} pixels differ (${((100 * n) / (A.data.length / 4)).toFixed(3)}%), most by ${max}${A2 ? `; compared where two runs of the first build agree: ${((100 * still) / (A.data.length / 4)).toFixed(1)}% of the still` : ""}`);
    if (n) await sharp(diff, { raw: { width: A.width, height: A.height, channels: 4 } }).png().toFile(`${b}/${f.replace(".png", "-diff.png")}`);
  }
  return worst;
}

async function still(browser, size, spot) {
  const ctx = await browser.newContext(size.ctx);
  await ctx.addInitScript(() => {
    // (Math.random seeded, so what it scatters (the snowflakes) falls the same way in either build.)
    let seed = 20261206;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    try {
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      localStorage.setItem("hunchess.quests.seenDay", "9999999999999");
      localStorage.setItem("hunchess.quests.noPop", "1");
      localStorage.setItem("hunchess.events.quiet", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  try {
    await page.clock.install({ time: new Date("2026-12-06T18:00:00Z") });
    // (Opened at /town itself, so `?sky` holds; none of the page's time passes while the town loads, so its first frame is at the same
    // time in every run: the load waits on files, decoding and the GPU, not on timers.)
    await page.goto(`${BASE}/town?${spot.q}&townat=${spot.at}${EXTRA}`);
    const step = async (ms) => {
      await page.clock.runFor(ms);
      await page.waitForTimeout(15);
    };
    const t0 = Date.now();
    let frozen = true;
    for (let i = 0; ; i++) {
      if (await page.evaluate(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1")) break;
      if (Date.now() - t0 < 60_000) await page.waitForTimeout(100);
      else {
        frozen = false;
        await step(20);
      }
    }
    if (!frozen) console.error(`${size.name}-${spot.id}: the load needed the page's time to run`);
    await page.evaluate(() => {
      window.__townHush(true);
    });
    await page.evaluate((d) => window.__townHeading(d), spot.heading);
    // (The town's own time, a frame at a time.)
    for (let t = 0; t < spot.secs * 1000; t += 16) await page.clock.runFor(16);
    await page.waitForTimeout(200);
    await page.evaluate(() => window.__townHold(true));
    await page.waitForTimeout(100);
    const box = page.locator("canvas.town-canvas");
    if (SAME) {
      // (The held frame drawn again by the scene, then again with the walls' strips worked out on the CPU: nothing else changes.)
      await page.evaluate(() => window.__townBench(1));
      await page.waitForTimeout(100);
      await box.screenshot({ path: `${OUT}/scene/${size.name}-${spot.id}.png` });
      await page.evaluate(() => {
        window.__townScene(true);
        window.__townBench(1);
      });
      await page.waitForTimeout(100);
      await box.screenshot({ path: `${OUT}/cpu/${size.name}-${spot.id}.png` });
      return;
    }
    await box.screenshot({ path: `${OUT}/${size.name}-${spot.id}.png` });
  } finally {
    await ctx.close();
  }
}

const cmp = arg("compare", "");
if (cmp) {
  const [a, b, a2] = cmp.split(",");
  const worst = await compare(a, b, a2);
  console.log(`worst difference: ${worst}`);
} else {
  mkdirSync(OUT, { recursive: true });
  if (SAME) for (const d of ["scene", "cpu"]) mkdirSync(`${OUT}/${d}`, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const size of SIZES) for (const spot of SPOTS) if (!ONLY || ONLY.split(",").includes(spot.id)) await still(browser, size, spot);
  } finally {
    await browser.close();
  }
  if (SAME) console.log(`worst difference: ${await compare(`${OUT}/cpu`, `${OUT}/scene`)}`);
}
