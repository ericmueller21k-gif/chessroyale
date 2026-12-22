import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { named, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** The gear's Options window over each end page: whatever is drawn over the window is listed, and its Close is tapped. STILLS_OUT, STILLS_SIZES, WATCH_ENDS. */
const OUT = process.env.STILLS_OUT!;
const ONLY = process.env.STILLS_SIZES?.split(",");
const ENDS = (process.env.WATCH_ENDS ?? "crowd-ranked,squads,duel-win,boss-win,raid,tower-floor,tower-climb-over").split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`options on ${v.label}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const out: Record<string, unknown> = {};
    for (const id of ENDS) {
      const page = await (await viewportContext(browser, v)).newPage();
      await named(page, "Options");
      await page.goto(`/?scene=${id}&theme=${THEME}`);
      const gear = page.getByRole("button", { name: /options|settings/i }).locator("visible=true").last();
      if (!(await gear.waitFor({ timeout: 25_000 }).then(() => true, () => false))) {
        out[id] = "no gear";
        await page.screenshot({ path: `${OUT}/op-${id}--${v.id}.png`, scale: "css" });
        await page.context().close();
        continue;
      }
      await page.waitForTimeout(2500);
      await gear.click();
      const dlg = page.getByRole("dialog").first();
      if (!(await dlg.waitFor({ timeout: 8000 }).then(() => true, () => false))) out[id] = "no window";
      else {
        await page.waitForTimeout(500);
        // Points over the whole screen where something other than the window's own layer is on top.
        const over = await dlg.evaluate((d) => {
          const layer = d.closest(".mm-scrim") ?? d;
          const all = document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "*{pointer-events:auto!important}" }));
          const hits: Record<string, number> = {};
          for (let x = 4; x < innerWidth; x += 8) for (let y = 4; y < innerHeight; y += 8) {
            const e = document.elementFromPoint(x, y);
            if (e && !layer.contains(e) && e !== document.documentElement && e !== document.body) { const k = `${e.tagName}.${(e as HTMLElement).className?.toString().slice(0, 40)}`; hits[k] = (hits[k] ?? 0) + 1; }
          }
          all.remove();
          return hits;
        });
        out[id] = over;
      }
      await page.screenshot({ path: `${OUT}/op-${id}--${v.id}.png`, scale: "css" });
      if (out[id] !== "no window") {
        await dlg.getByRole("button", { name: /close/i }).first().click({ timeout: 5000 }).catch(() => (out[`${id} close`] = "can't be tapped"));
        await expect(dlg).toBeHidden({ timeout: 3000 }).catch(() => (out[`${id} closed`] = "stayed open"));
      }
      await page.context().close();
    }
    writeFileSync(`${OUT}/options--${v.id}.json`, JSON.stringify(out, null, 1));
    console.log(v.id, JSON.stringify(out));
  });
