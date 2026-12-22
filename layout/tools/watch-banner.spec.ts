import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { named } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** Home's Chess Town button with each of its two pictures at every size: the button's own picture, and how far the street stops short of its sides. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
for (const v of SIX)
  test(`banner on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const out: Record<string, unknown> = {};
    for (const r of [0.1, 0.9]) {
      const page = await (await viewportContext(browser, v)).newPage();
      await named(page, "Playthrough");
      await page.addInitScript((x) => { Math.random = () => x; }, r);
      await page.goto("/?nolanding");
      const b = page.locator(".fd-town");
      await b.waitFor();
      await page.waitForTimeout(2500);
      const id = (await b.getAttribute("data-picture"))!;
      await b.screenshot({ path: `${OUT}/${id}--${v.id}.png`, scale: "css" });
      out[id] = await b.evaluate((e) => { const B = e.getBoundingClientRect(), c = e.querySelector<HTMLCanvasElement>("canvas")!, q = c.getBoundingClientRect(); return { button: [B.width, B.height].map(Math.round), canvas: [q.width, q.height].map(Math.round), pixels: [c.width, c.height], left: Math.round(q.left - B.left), right: Math.round(B.right - q.right) }; });
      await page.context().close();
    }
    writeFileSync(`${OUT}/banner--${v.id}.json`, JSON.stringify(out));
  });
