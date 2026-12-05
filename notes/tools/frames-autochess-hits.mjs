// node frames.mjs <outdir> <w> <h> <mobile 0|1> <url> [shots] [stepMs]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, w, h, mob, url, shotsArg, stepArg] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, isMobile: mob === "1", hasTouch: mob === "1", deviceScaleFactor: 1, recordVideo: { dir: out, size: { width: +w, height: +h } } });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await page.goto("http://localhost:8787" + url);
await page.waitForSelector(".ac-root", { timeout: 30000 });
// Record every "−N" as it is put on (a MutationObserver), and the HP texts.
await page.evaluate(() => {
  window.__pops = [];
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.classList.contains("ac-hit-n")) window.__pops.push({ t: performance.now(), n: n.textContent, you: document.querySelector(".ac-hp-you b")?.textContent, bot: document.querySelector(".ac-hp-bot b")?.textContent }); }).observe(document.body, { childList: true, subtree: true });
});
if (process.env.BUY) {
  // Buy whatever the shop offers until the buy step ends (a big army, for a won round).
  await page.waitForFunction(() => document.querySelector(".ac-root")?.dataset.phase === "buy", null, { timeout: 30000 });
  const until = Date.now() + 6000;
  while (Date.now() < until) {
    const card = page.locator(".ac-buy:not(.off)").first();
    if (await card.count()) await card.click({ timeout: 500 }).catch(() => {});
    else await page.waitForTimeout(150);
  }
}
await page.waitForFunction(() => /result|over/.test(document.querySelector(".ac-root")?.dataset.phase ?? ""), null, { timeout: 180000, polling: 16 });
const t0 = Date.now();
const startHp = await page.evaluate(() => ({ you: document.querySelector(".ac-hp-you b")?.textContent, bot: document.querySelector(".ac-hp-bot b")?.textContent, sparks: document.querySelectorAll(".ac-spark").length }));
const shots = +(shotsArg ?? 16), step = +(stepArg ?? 140), from = +(process.env.FROM ?? 0);
for (let i = 0; i < shots; i++) {
  const due = t0 + from + i * step;
  const wait = due - Date.now();
  if (wait > 0) await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/f${String(i).padStart(2, "0")}.png` });
}
await page.waitForTimeout(1500);
const end = await page.evaluate(() => ({ you: document.querySelector(".ac-hp-you b")?.textContent, bot: document.querySelector(".ac-hp-bot b")?.textContent, head: document.querySelector(".ac-card-head")?.textContent, text: document.querySelector(".ac-card .ac-card-text")?.textContent, pops: window.__pops, sparksLeft: document.querySelectorAll(".ac-spark").length }));
console.log(JSON.stringify({ startHp, end, errs }, null, 1));
await ctx.close();
await browser.close();
