// The town's edge chips and minimap, before and after round 3 (Dec 6, the town's stutter): stills at the same spots, the world's own
// canvas (and the chat's changing lines) hidden so only what's drawn over it shows, to compare build against build pixel by pixel.
// Per size (phone 390 x 844 at 3x, computer 1366 x 768): the chips at a few spots (`chips-<spot>`), the map opened large (`big`), and
// inside Babur's Circus (`inside`, the map's button greyed). Also writes each spot's chips as the page has them (`chips.json`).
//
//   node scripts/town-overlay-stills.mjs out=stills-out/r2 [base=http://localhost:8790]
//   node scripts/town-overlay-stills.mjs compare=stills-out/r2,stills-out/r3
import { chromium } from "playwright";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

/** A PNG's pixels (RGBA) and size. */
const raw = async (f) => {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const BASE = arg("base", "http://localhost:8790");
const OUT = arg("out", "stills-out/shots");
const SIZES = [
  { name: "phone", width: 390, height: 844, dpr: 3, mobile: true },
  { name: "computer", width: 1366, height: 768, dpr: 1, mobile: false },
];
// Squares to stand on, the camera's heading (0 north, 90 east).
const SPOTS = [
  { id: "west", sq: [2, 28], heading: 0 },
  { id: "east", sq: [40, 16], heading: 90 },
  { id: "south", sq: [20, 6], heading: 180 },
];
const HIDE = ".town-canvas, .town-shop-canvas, .town-chat, .town-chat *, .town-fps { visibility: hidden !important; }";

if (arg("compare", "")) {
  const [a, b] = arg("compare", "").split(",");
  for (const f of readdirSync(a).filter((x) => x.endsWith(".png"))) {
    const A = await raw(`${a}/${f}`);
    const B = await raw(`${b}/${f}`);
    if (A.width !== B.width || A.height !== B.height) {
      console.log(`${f}: sizes differ`);
      continue;
    }
    let n = 0;
    let big = 0;
    let worst = 0;
    for (let i = 0; i < A.data.length; i += 4) {
      const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
      if (d > 0) n++;
      if (d > 64) big++;
      worst = Math.max(worst, d);
    }
    console.log(`${f}: ${n} of ${A.width * A.height} pixels differ (${big} by more than 64 of 255), the most ${worst}`);
  }
  process.exit(0);
}

// `replica=1` (round 3's build): in one held frame, the drawn chips and dot (`*-new.png`), then the same ones as the old elements with
// their old CSS (town.css before Dec 6, round 3), set at the same spots with the same faces (`*-old.png`), then the two compared.
const OLD_CSS = `
.oc-chip,.oc-rot{position:absolute;left:0;top:0;width:0;height:0}
.oc-arrow{position:absolute;left:-7px;top:-41px;width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:11px solid var(--town-chip,#3b2f25)}
.oc-face{position:absolute;left:-23px;top:-23px;width:46px;height:46px;padding:0;border-radius:50%;overflow:hidden;background:#fff;border:3px solid var(--town-chip,#3b2f25);box-shadow:0 2px 6px rgba(0,0,0,.3);pointer-events:auto;cursor:pointer}
.oc-face canvas{display:block;width:100%;height:100%;image-rendering:pixelated;pointer-events:none}
.oc-you{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;will-change:transform}
.oc-you::before{content:"";position:absolute;left:-3.5px;top:-3.5px;width:7px;height:7px;box-sizing:border-box;border-radius:50%;background:#ff3b30;border:1.5px solid #fff}
.oc-you::after{content:"";position:absolute;left:-3.5px;top:-10px;width:0;height:0;border-left:3.5px solid transparent;border-right:3.5px solid transparent;border-bottom:5.5px solid #ff3b30}
.oc-big::before{left:-6px;top:-6px;width:12px;height:12px;border-width:2px;box-shadow:0 1px 3px rgba(0,0,0,.4)}
.oc-big::after{left:-6px;top:-17px;border-left-width:6px;border-right-width:6px;border-bottom-width:9px}`;
async function setOld(page, big) {
  await page.evaluate(
    ({ big }) => {
      const d = window.__townMapDot?.(big, true);
      if (d) {
        const g = d.cv.getContext("2d");
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, d.cv.width, d.cv.height);
        if (d.base) g.drawImage(d.base, 0, 0);
        const el = document.createElement("div");
        el.className = big ? "oc-you oc-big oc-old" : "oc-you oc-old";
        el.style.transform = `translate3d(${d.x.toFixed(1)}px, ${d.y.toFixed(1)}px, 0) rotate(${d.h.toFixed(0)}deg)`;
        d.cv.parentElement.appendChild(el);
      }
      if (big) return;
      document.querySelector(".town-chips").style.visibility = "hidden";
      for (const c of window.__townChips(true)) {
        const el = document.createElement("div");
        el.className = "oc-chip oc-old";
        el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
        el.style.setProperty("--town-chip", c.color);
        el.innerHTML = `<div class="oc-rot" style="transform: rotate(${c.a.toFixed(1)}deg)"><div class="oc-arrow"></div></div><button type="button" class="oc-face"><canvas width="92" height="92"></canvas></button>`;
        el.querySelector("canvas").getContext("2d").drawImage(c.face, 0, 0);
        document.querySelector(".town-overlay").appendChild(el);
      }
    },
    { big },
  );
}
async function clearOld(page, big) {
  await page.evaluate((big) => {
    for (const el of document.querySelectorAll(".oc-old")) el.remove();
    document.querySelector(".town-chips").style.visibility = "";
    window.__townMapDot?.(big, true)?.forget();
  }, big);
}
async function diff(a, b) {
  const A = await raw(a);
  const B = await raw(b);
  let n = 0;
  let big = 0;
  let worst = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    if (d > 0) n++;
    if (d > 64) big++;
    worst = Math.max(worst, d);
  }
  // And with a pixel's leeway: a pixel that differs by more than 64 from every pixel round it in the other (not a sub-pixel shift or
  // an edge's antialiasing), both ways.
  const W = A.width;
  const H = A.height;
  const far = (P, Q, x, y) => {
    const i = (y * W + x) * 4;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = (yy * W + xx) * 4;
        if (Math.max(Math.abs(P[i] - Q[j]), Math.abs(P[i + 1] - Q[j + 1]), Math.abs(P[i + 2] - Q[j + 2])) <= 64) return false;
      }
    return true;
  };
  let real = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (far(A.data, B.data, x, y) || far(B.data, A.data, x, y)) real++;
  return `${n} of ${A.width * A.height} pixels differ (${big} by more than 64 of 255), the most ${worst}; with a pixel's leeway ${real}`;
}
if (arg("replica", "") === "1") {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const s of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr, isMobile: s.mobile, hasTouch: s.mobile });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/town?sky=day`);
    await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1", null, { timeout: 120_000 });
    await page.evaluate(() => window.__townStill?.());
    await page.addStyleTag({ content: HIDE + OLD_CSS });
    const shot = async (name, big) => {
      await page.evaluate(() => window.__townHold?.(true));
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/${s.name}-${name}-new.png` });
      await setOld(page, big);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/${s.name}-${name}-old.png` });
      console.log(`${s.name} ${name}: ${await diff(`${OUT}/${s.name}-${name}-old.png`, `${OUT}/${s.name}-${name}-new.png`)}`);
      await clearOld(page, big);
      await page.evaluate(() => window.__townHold?.(false));
    };
    for (const sp of SPOTS) {
      await page.evaluate((sq) => window.__townWalk?.(sq), sp.sq);
      await page.waitForFunction(() => !window.__townYou?.()?.moving, null, { timeout: 60_000, polling: 200 });
      await page.evaluate((d) => window.__townHeading?.(d), sp.heading);
      await page.waitForTimeout(2500);
      await shot(`chips-${sp.id}`, false);
    }
    await page.locator(".tm-small").click();
    await page.waitForTimeout(800);
    await shot("big", true);
    await ctx.close();
  }
  await browser.close();
  process.exit(0);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const chipsOut = {};
for (const s of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr, isMobile: s.mobile, hasTouch: s.mobile });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      localStorage.setItem("hunchess.quests.seenDay", "9999999999999");
      localStorage.setItem("hunchess.quests.noPop", "1");
      localStorage.setItem("hunchess.events.quiet", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/town?sky=day`);
  await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1", null, { timeout: 120_000 });
  await page.evaluate(() => window.__townStill?.());
  await page.addStyleTag({ content: HIDE });
  for (const sp of SPOTS) {
    await page.evaluate((sq) => window.__townWalk?.(sq), sp.sq);
    await page.waitForFunction(() => !window.__townYou?.()?.moving, null, { timeout: 60_000, polling: 200 });
    await page.evaluate((d) => window.__townHeading?.(d), sp.heading);
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.__townHold?.(true));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${s.name}-chips-${sp.id}.png` });
    chipsOut[`${s.name}-${sp.id}`] = await page.evaluate(() => {
      const hook = window.__townChips?.();
      if (hook?.shown) return hook.shown.map((c) => [c.name, Math.round(c.x + c.w / 2), Math.round(c.y + c.h / 2)]);
      return [...document.querySelectorAll(".town-chip")]
        .filter((e) => e.style.display !== "none")
        .map((e) => {
          const r = e.querySelector(".town-chip-face").getBoundingClientRect();
          return [e.querySelector("button").getAttribute("aria-label"), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)];
        });
    });
    await page.evaluate(() => window.__townHold?.(false));
  }
  // The map opened large (the dot where the last spot left you).
  await page.locator(".tm-small").click();
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__townHold?.(true));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${s.name}-big.png` });
  await page.evaluate(() => window.__townHold?.(false));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  // Inside Babur's Circus: its card by a tap on its home (glided to), then Go in.
  await page.evaluate(() => window.__townGlide?.("tiger"));
  await page.waitForTimeout(4000);
  for (let k = 0; k < 10; k++) {
    const at = await page.evaluate(() => window.__townAt?.("home", "tiger"));
    const box = await page.locator(".town-box").boundingBox();
    if (at && box) {
      if (s.mobile) await page.touchscreen.tap(box.x + at.x, box.y + at.y);
      else await page.mouse.click(box.x + at.x, box.y + at.y);
    }
    const go = page.getByRole("button", { name: "Go in" });
    if (await go.isVisible().catch(() => false)) {
      await page.waitForFunction(() => !window.__townYou?.()?.moving, null, { timeout: 30_000, polling: 200 });
      await go.click();
      break;
    }
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${OUT}/${s.name}-inside.png` });
  await ctx.close();
}
writeFileSync(`${OUT}/chips.json`, JSON.stringify(chipsOut, null, 1));
await browser.close();
console.log(JSON.stringify(chipsOut));
