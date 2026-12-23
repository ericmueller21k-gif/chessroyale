import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { play, yourMove } from "../../e2e/boss-battle.ts";
import { asAdmin, bossAloneFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { watchWords } from "./watch-words.ts";
import { only } from "./shots.ts";
/** Hollow alone, Lights Out by the admins' trigger, nobody answering: which of the page's words each of his lines covers, by how much and for how long, a picture of each round, the row under the board with what to find (its size, cut or not, its gap to the meter), and the gap between the meter's "100%" and "needs 70%". The pieces he asks for differ each time, so run it with --repeat-each 2 or more. askline--<size>--<n>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX))
  test(`Hollow's asking lines on ${v.label} (${THEME})`, async ({ browser }, info) => {
    test.setTimeout(5 * 60_000); const n = info.repeatEachIndex, page = await account(browser, v); await asAdmin(page);
    await page.goto("/?debug&clock=60&boss=hollow&laststand=0&nolanding"); await bossAloneFromHome(page); await yourMove(page, { timeout: 90_000 });
    await watchWords(page);
    await page.locator(".ult-test").click(); await page.waitForTimeout(500); await play(page, "e2e4", { timeout: 60_000 }); await expect.poll(() => page.evaluate(() => !!(window as any).match?.phase?.lights), { timeout: 60_000 }).toBe(true);
    for (const r of [0, 1, 2]) { await expect(page.locator(`.lo-marks[data-round="${r}"][data-open="1"]`)).toHaveCount(1, { timeout: 40_000 }); await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/ask-${n}-round${r + 1}--${v.id}.png`, scale: "css" }); }
    // (The meter's two numbers with the longest value in it: how far apart.)
    const gap = await page.evaluate(() => { const a = document.querySelector<HTMLElement>(".lo-meter-pct"), b = document.querySelector<HTMLElement>(".lo-meter-of"); if (!a || !b) return null; const was = a.textContent; a.textContent = "100%"; const at = (e: HTMLElement) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, g = Math.round((at(b).left - at(a).right) * 10) / 10; a.textContent = was; return g; });
    await page.waitForTimeout(3000); writeFileSync(`${OUT}/askline--${v.id}--${n}.json`, JSON.stringify({ ...(await page.evaluate(() => (window as any).__ask)), "(dock)": { ms: 0, lit: false, box: "", over: {}, rows: await page.evaluate(() => (window as any).__dock) }, "(meter)": { ms: 0, lit: false, box: "", over: {}, gap } }, null, 1)); await page.context().close();
  });
