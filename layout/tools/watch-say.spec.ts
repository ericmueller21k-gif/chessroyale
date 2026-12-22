import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, bossAloneFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * Given lines in a boss's own bubble (or the God King's), said through the page's test hook: how many rows each takes, and whether it's
 * past the window. SAY_BOSS=gingerbread; SAY_LINES="one|two"; SAY_WHO=boss|king; STILLS_OUT, STILLS_SIZES, STILLS_THEME. say--<size>.json.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const KING = process.env.SAY_WHO === "king";
const LINES = (process.env.SAY_LINES ?? "Gotcha, gingersnap!|Crumbled!|Snap! You're done!|Sweet, sweet victory!").split("|");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`say on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const page = await (await viewportContext(browser, v)).newPage();
    await asAdmin(page);
    await page.goto(`/?nolanding&debug&laststand=0&pace=quick&clock=600&boss=${process.env.SAY_BOSS ?? "gingerbread"}`);
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
    await page.waitForTimeout(6000);
    const out: unknown[] = [];
    for (const [i, line] of LINES.entries()) {
      await page.evaluate(([l, k]) => (window as any)[k!]?.(l), [line, KING ? "sayKing" : "sayBoss"]);
      const box = page.locator(`${KING ? ".gk-bubble" : ".bc-bubble"}[aria-label="${line}"]`).filter({ visible: true }).first();
      const up = await box.waitFor({ timeout: 8000 }).then(() => true, () => false);
      await page.waitForTimeout(1200);
      out.push(up ? await box.evaluate((e, line) => {
        const l = e.querySelector<HTMLElement>(".speech-line")!, r = e.getBoundingClientRect(), z = visualViewport?.scale ?? 1;
        return { line, rows: Math.round(l.offsetHeight / parseFloat(getComputedStyle(l).lineHeight)), px: +(parseFloat(getComputedStyle(l).fontSize) * z).toFixed(1), box: [r.x, r.y, r.width, r.height].map(Math.round), past: Math.max(0, Math.round(Math.max(-r.left, -r.top, r.right - innerWidth, r.bottom - innerHeight))) };
      }, line).catch((e) => ({ line, gone: String(e).slice(0, 80) })) : { line, up });
      await page.screenshot({ path: `${OUT}/say-${i}--${v.id}.png`, scale: "css" });
      await page.waitForTimeout(3500);
    }
    writeFileSync(`${OUT}/say--${v.id}.json`, JSON.stringify(out, null, 1));
  });
