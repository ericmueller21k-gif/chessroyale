// node scripts/sheet-autochess-hits.mjs <outdir> <url>: every key size (KEY_SIZES) of a lost round, mid-flight and at the first hit.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { KEY_SIZES } from "./key-sizes.mjs";
const [out, url] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const report = [];
for (const s of KEY_SIZES) {
  const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto("http://localhost:8787" + url);
  await page.waitForSelector(".ac-root", { timeout: 30000 });
  await page.waitForFunction(() => /result|over/.test(document.querySelector(".ac-root")?.dataset.phase ?? ""), null, { timeout: 120000, polling: 16 });
  const t0 = Date.now();
  await page.waitForTimeout(Math.max(0, 520 - (Date.now() - t0)));
  await page.screenshot({ path: `${out}/${s.width}x${s.height}-flight.png` });
  await page.waitForSelector(".ac-hit-n", { timeout: 5000 });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${out}/${s.width}x${s.height}-hit.png` });
  // Every particle box inside the window, sampled through the flight.
  const outside = await page.evaluate(async () => {
    let bad = 0;
    for (let i = 0; i < 30; i++) {
      for (const el of document.querySelectorAll(".ac-spark")) {
        const r = el.getBoundingClientRect();
        if (getComputedStyle(el).opacity !== "0" && (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)) bad++;
      }
      await new Promise((res) => requestAnimationFrame(res));
    }
    return bad;
  });
  report.push(`${s.name} ${s.width}x${s.height}: particles outside the window ${outside}, side scroll ${await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)}`);
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/report.txt`, report.join("\n") + "\n");
console.log(report.join("\n"));
