import { mkdirSync, writeFileSync } from "node:fs";
import { named, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";
/** No event coming: the Weekly Cup's window on home, then the side menu's Events page. STILLS_OUT, STILLS_SIZES, STILLS_THEME. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`no events on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await (await viewportContext(browser, v)).newPage();
    await named(page, "Playthrough");
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    await page.route((u) => u.pathname === "/api/events", (r) => r.fulfill({ json: { now: Date.now(), events: [], you: {}, refusal: null, prizes: [], chest: "none", paused: false } }));
    const out: Record<string, unknown> = {};
    const shoot = async (n: string, sel: string) => {
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
      const b = await page.locator(sel).first().boundingBox();
      out[n] = { box: b && [b.x, b.y, b.width, b.height].map(Math.round), watch: await watchMeasure(page) };
    };
    await page.goto("/?nolanding&noevents");
    await page.locator(".rd-trio .rd-card").nth(2).click();
    await shoot("ne-window", ".ev-livebox strong");
    await page.goto("/events?nolanding");
    await shoot("ne-page", ".ev-page .ld-empty");
    writeFileSync(`${OUT}/noevents--${v.id}.json`, JSON.stringify(out, null, 1));
  });
