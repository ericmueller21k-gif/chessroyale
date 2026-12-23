import { writeFileSync } from "node:fs";
import { asAdmin, giveItems, test, wearItem } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, only } from "./shots.ts";
/** The Welcome Chest's walk for a pawn with an outfit on: the steps wear, worn ("Your outfit covers everything else…") and off, and whether the words fit their box; then its page after the walk. chestfit--<size>--<theme>.json. */
for (const v of only(SIX))
  test(`chest walk with an outfit on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(3 * 60_000); const page = await account(browser, v), out: Record<string, unknown> = {}; await asAdmin(page);
    const [suit] = await giveItems(page, [{ def: "banana-suit", color: "yellow" }]); await wearItem(page, "outfit", suit!);
    await page.goto("/?nolanding&tutorial=chest&quick&at=wear");
    for (const s of ["wear", "worn", "off"]) {
      await page.waitForFunction((s) => document.querySelector<HTMLElement>(".tut-root")?.dataset.step === s && !!document.querySelector(".tut-box.on") && !!document.querySelector(".tut-hint.on"), s, { timeout: 40_000 }); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/cf-${s}--${v.id}.png`, scale: "css" });
      out[s] = await page.evaluate(() => { const w = document.querySelector<HTMLElement>(".tut-box.on .tut-words")!, h = document.querySelector<HTMLElement>(".tut-box.on .tut-hint")!, r = document.createRange(); r.selectNodeContents(w); const a = r.getBoundingClientRect(), b = h.getBoundingClientRect(); return { text: w.textContent, cut: [w.scrollWidth - w.clientWidth, w.scrollHeight - w.clientHeight], words: [a.top, a.bottom].map(Math.round), hint: [b.top, b.bottom].map(Math.round), font: getComputedStyle(w).fontSize }; });
      if (s === "wear") await page.getByTestId("tut-glow").click(); else await page.mouse.click(v.width / 2, v.id.startsWith("tablet-across") ? 130 : 34);
    }
    writeFileSync(`${OUT}/chestfit--${v.id}--${THEME}.json`, JSON.stringify(out, null, 1)); await page.context().close();
  });
