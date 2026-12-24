import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { soloFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** A 50 v 50 miss's words under the reveal, the 1st to the 3rd: rows, cut off or not, and what lies under them. MISS lines; ml-<n>--<size>.png. MI_N (3), STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of SIX) test(`a miss's words on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(5 * 60_000); const ctx = await viewportContext(browser, v), page = await ctx.newPage(); await page.goto("/?nolanding&debug&pace=quick&mode=crowd&clock=6&augments=0"); await soloFromHome(page); let last = "";
  for (let n = 1; n <= Number(process.env.MI_N ?? 3); n++) {
    const got = await page.waitForFunction((was) => { const e = [...document.querySelectorAll<HTMLElement>(".poll-result .result-text")].find((x) => /miss/i.test(x.innerText)); if (!e || e.innerText.trim() === was) return null; const b = e.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); const r = [...g.getClientRects()].filter((x) => x.width), box = e.closest(".poll-result")!.getBoundingClientRect();
      return { words: e.innerText.trim(), high: Math.round(b.height), rows: new Set(r.map((x) => Math.round(x.top))).size, cut: e.scrollWidth - e.clientWidth, past: Math.round(Math.max(...r.map((x) => x.right)) - box.right), wide: Math.round(b.width) }; }, last, { timeout: 90_000, polling: "raf" }).then((h) => h.jsonValue()).catch(() => null);
    if (!got) { console.log(`MISS ${v.id} ${n}: none`); break; } last = got.words; await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/ml-${n}--${v.id}--${THEME}.png` }); console.log(`MISS ${v.id} ${n}: ${JSON.stringify(got)}`);
  }
  expect(last).not.toBe(""); await ctx.close();
});
