import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const url = "http://localhost:8787/autochess?quick=1&seed=9&intro=0&level=10&gold=60";
for (const mode of ["reduced", "skip"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: mode === "reduced" ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(url);
  await page.waitForSelector(".ac-root");
  await page.waitForFunction(() => document.querySelector(".ac-root")?.dataset.phase === "result", null, { timeout: 120000, polling: 16 });
  const at0 = await page.evaluate(() => ({ hp: document.querySelector(".ac-hp-you b")?.textContent, sparks: document.querySelectorAll(".ac-spark").length, text: document.querySelector(".ac-card-text")?.textContent }));
  if (mode === "reduced") {
    await page.waitForTimeout(2500);
    const end = await page.evaluate(() => ({ hp: document.querySelector(".ac-hp-you b")?.textContent, pops: [...document.querySelectorAll(".ac-hit-n")].map((e) => e.textContent), sparks: document.querySelectorAll(".ac-spark").length }));
    console.log(mode, JSON.stringify({ at0, end, errs }));
  } else {
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "Next round" }).tap();
    await page.waitForTimeout(100);
    const after = await page.evaluate(() => ({ phase: document.querySelector(".ac-root")?.dataset.phase, hp: document.querySelector(".ac-hp-you b")?.textContent, sparks: document.querySelectorAll(".ac-spark").length, layer: !!document.querySelector(".ac-hits") }));
    await page.waitForTimeout(1500);
    const later = await page.evaluate(() => ({ hp: document.querySelector(".ac-hp-you b")?.textContent, pawnHopping: [...document.querySelectorAll(".ac-pawn.hopping")].length }));
    console.log(mode, JSON.stringify({ at0, after, later, errs }));
  }
  await ctx.close();
}
await browser.close();
