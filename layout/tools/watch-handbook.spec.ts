import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** The Handbook, scrolled to each line that has some words (HB_WORDS="random champion|Belgium"): a picture of each, and whether any words pass their box or the window. handbook--<size>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME. */
const OUT = process.env.STILLS_OUT!, WORDS = new RegExp(process.env.HB_WORDS ?? "random champion|Belgium", "i").source;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
for (const v of SIX)
  test(`handbook on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await (await viewportContext(browser, v)).newPage();
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    await page.goto("/handbook?nolanding"); await page.waitForTimeout(2500);
    // (Sections that open on a tap are all opened.)
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    const got: unknown[] = [];
    for (let i = 0; i < 6; i++) {
      const r = await page.evaluate(([w, n]) => { const e = [...document.querySelectorAll<HTMLElement>("li, p")].filter((x) => new RegExp(w as string, "i").test(x.innerText) && x.getClientRects().length)[n as number]; if (!e) return null; e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); return { t: e.innerText.slice(0, 400), box: [b.left, b.top, b.right, b.bottom].map(Math.round), past: b.left < 0 || b.right > innerWidth, over: e.scrollWidth > e.clientWidth + 1 }; }, [WORDS, i] as const);
      if (!r) break; got.push(r); await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/handbook-${i}--${v.id}.png`, scale: "css" });
    }
    writeFileSync(`${OUT}/handbook--${v.id}.json`, JSON.stringify(got, null, 1)); await page.context().close();
  });
