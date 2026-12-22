import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * "Your game, move by move" under a result: the line about a move, with long real lines put in it, and how many px of each don't fit. RL_SCENES (scenes.ts ids), RL_LINES="one|two" (the last " · " part is the points).
 * reviewline--<scene>--<size>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
const LINES = (process.env.RL_LINES ?? "Move 1 of 2 · no move · best e4 · +0.00|Move 12 of 38 · Nf3 · best Bxe5 · +8.42|Move 38 of 40 · Nbxd2+ · best exd8=Q+ · -40.25|Move 12 of 38 · Nf3 · best Bxe5 · 7/50 found · +8.42|Move 38 of 40 · Nbxd2+ · best exd8=Q+ · 50/50 found · -40.25|Move 38 of 40 · Nbxd2+ !! ⚡ · best exd8=Q+ · 50/50 found · -40.25").split("|");
test.describe.configure({ mode: "parallel" });
for (const scene of (process.env.RL_SCENES ?? "raid,crowd-unranked,boss-alone").split(","))
  for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
    test(`review line, ${scene} on ${v.label} (${THEME})`, async ({ browser }) => {
      const page = await (await viewportContext(browser, v)).newPage();
      await page.goto(`/?scene=${scene}`); const has = await page.locator(".bm-step-text").first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
      const out: unknown[] = [];
      if (has) for (const [i, line] of LINES.entries()) {
        out.push(await page.evaluate(({ line, i }) => {
          const e = document.querySelector<HTMLElement>(".bm-step-text")!, first = i === 0 ? e.innerText : undefined, cut = line.lastIndexOf(" · ") + 3, s = document.createElement("span"); s.className = "bm-score good"; s.textContent = line.slice(cut);
          e.replaceChildren(line.slice(0, cut), s); e.scrollIntoView({ block: "center" });
          return { was: first, line, room: e.clientWidth, needs: e.scrollWidth, mid: Math.round(e.parentElement!.getBoundingClientRect().width), size: getComputedStyle(e).fontSize };
        }, { line, i })); await page.screenshot({ path: `${OUT}/${scene}-${i}--${v.id}.png`, scale: "css" });
      }
      writeFileSync(`${OUT}/reviewline--${scene}--${v.id}.json`, JSON.stringify({ has, out }, null, 1)); await page.context().close();
    });
