import { mkdirSync, writeFileSync } from "node:fs";
import { type Page } from "@playwright/test";
import { openBossRaid, test } from "../../e2e/helpers.ts";
import { yourMove } from "../../e2e/boss-battle.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * A guest (chat off) in a raid and in a 50 v 50, who reloads in the same turn once some players have picked: the count of picks before and
 * after, every 150 ms for 6 s, and the chat's own words ("Turn on chat…") with whether they fit. back--<case>--<size>.json.
 * STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const count = (page: Page) => page.evaluate(() => { const m = document.body.innerText.match(/(\d+)\/(\d+)\s*picked|picked\s*(\d+)\/(\d+)/i); return m ? Number(m[1] ?? m[3]) : null; }).catch(() => null);
const chat = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<HTMLElement>("input, textarea, button, span, p")].filter((e) => /turn on chat/i.test((e as HTMLInputElement).placeholder || (e.children.length ? "" : (e.textContent ?? ""))) && e.getBoundingClientRect().width > 1).map((e) => {
    const s = getComputedStyle(e), t = (e as HTMLInputElement).placeholder || e.textContent!, c = document.createElement("canvas").getContext("2d")!;
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    return { t, needs: Math.round(c.measureText(t).width * 10) / 10, has: e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) };
  }));
for (const v of SIX)
  for (const kind of ["raid", "crowd"] as const)
    test(`back ${kind} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(170_000);
      const ctx = await viewportContext(browser, v), page = await ctx.newPage();
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      if (kind === "raid") {
        await page.goto("/?nolanding&debug&clock=60");
        await openBossRaid(page);
        await page.getByRole("main").getByRole("button", { name: /^Join a Boss Battle/ }).click();
      } else {
        await page.goto("/?nolanding&debug&mode=crowd&rounds=3&clock=60&augments=0");
        await page.getByRole("button", { name: "PLAY", exact: true }).click();
      }
      await yourMove(page, { timeout: 120_000 });
      const before: (number | null)[] = [], after: [number, number | null][] = [];
      const t = Date.now();
      while (Date.now() - t < 30_000) { const n = await count(page); before.push(n); if (n !== null && n >= 20) break; await page.waitForTimeout(250); }
      const words = await chat(page);
      await page.screenshot({ path: `${OUT}/back-${kind}-before--${v.id}.png`, scale: "css" });
      await page.reload();
      const r = Date.now();
      while (Date.now() - r < 9000) { after.push([Date.now() - r, await count(page)]); await page.waitForTimeout(150); }
      await page.screenshot({ path: `${OUT}/back-${kind}-after--${v.id}.png`, scale: "css" });
      writeFileSync(`${OUT}/back--${kind}--${v.id}.json`, JSON.stringify({ last: before.at(-1), after: after.filter(([, n], i) => n !== after[i - 1]?.[1]), words }));
      await ctx.close();
    });
