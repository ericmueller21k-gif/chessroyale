import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, shooter } from "./shots.ts";
/**
 * One step of a tutorial, with the window changing size at a set time after the step begins: is what it lights still on the screen, 4 s later?
 * TS_TAP=1: the change comes in the step before, and the tap that ends it `wait` ms after that.
 * TS_BACK=1: from the second size to the first in the step before, on 1.7 s later, and back again `wait` ms into the step.
 * TUT_PART, TUT_AT (the step before), TUT_STEP (the step), TS_FROM and TS_TO (sizes, by the start of their names), TS_WAITS (ms). tutshrink-<part>-<step>--<from>-<to>.json, and a picture of each that isn't.
 */
const E = process.env, PART = E.TUT_PART ?? "crowd", BEFORE = E.TUT_AT ?? "podium", STEP = E.TUT_STEP ?? "xp", AT = (n: string) => SIX.find((s) => s.id.startsWith(n))!;
const A = AT(E.TS_FROM ?? "desktop"), B = AT(E.TS_TO ?? "small-window");
test(`${PART} ${STEP}: ${A.id} to ${B.id} (${THEME})`, async ({ browser }) => {
  test.setTimeout(9 * 60_000); const out: unknown[] = [];
  for (const wait of (E.TS_WAITS ?? "0,60,120,250,500,1000,2000").split(",").map(Number)) {
    const page = await account(browser, E.TS_BACK ? B : A); shooter(page, A, "tutshrink"); await asAdmin(page); await page.goto(`/?nolanding&quick&tutorial=${PART}&at=${BEFORE}`);
    await page.waitForFunction((b) => document.querySelector<HTMLElement>(".tut-root")?.dataset.step === b && document.querySelector(".tut-hint.on"), BEFORE, { timeout: 60_000 }); await page.waitForTimeout(600);
    // (The time from the step's beginning is kept by the page itself; the change comes a moment after it, `real` says when.)
    await page.evaluate((s) => { const w = window as any; const look = () => { if (document.querySelector<HTMLElement>(".tut-root")?.dataset.step === s) w.__began = performance.now(); else requestAnimationFrame(look); }; look(); addEventListener("resize", () => (w.__changed ??= performance.now()), true); }, STEP);
    if (E.TS_BACK) { await page.setViewportSize({ width: A.width, height: A.height }); await page.waitForTimeout(1700); }
    if (E.TS_TAP) { await page.setViewportSize({ width: B.width, height: B.height }); await page.waitForTimeout(wait); }
    for (let i = 0; i < 40 && !(await page.evaluate(() => (window as any).__began)); i++) { await page.mouse.click(E.TS_TAP ? B.width / 2 : A.width / 2, (E.TS_TAP ? B : A).width === 1024 ? 130 : 34); await page.waitForTimeout(30); }
    if (!E.TS_TAP) { await page.waitForTimeout(wait); await page.setViewportSize({ width: B.width, height: B.height }); } await page.waitForTimeout(4000);
    const r = await page.evaluate(() => { const w = window as any; return { step: document.querySelector<HTMLElement>(".tut-root")?.dataset.step, real: Math.round(w.__changed - w.__began), scrolled: document.querySelector(".tut-stage")?.scrollTop, high: innerHeight, lit: [...document.querySelectorAll(".tut-dim .wt-hole")].map((h) => ["x", "y", "width", "height"].map((k) => Math.round(Number(h.getAttribute(k)))).join()) }; });
    const off = r.lit.length === 0 || r.lit.some((q) => { const [, y, , h] = q.split(",").map(Number); return y! < 0 || y! + h! > r.high; }); out.push({ wait, off, ...r }); if (off) await page.screenshot({ path: `${OUT}/shrink-${STEP}-${B.id}-${wait}.png`, scale: "css" }); await page.context().close();
  }
  writeFileSync(`${OUT}/tutshrink-${PART}-${STEP}${E.TS_TAP ? "-tap" : E.TS_BACK ? "-back" : ""}--${A.id}-${B.id}.json`, JSON.stringify(out, null, 1)); expect(out.length).toBeGreaterThan(0);
});
