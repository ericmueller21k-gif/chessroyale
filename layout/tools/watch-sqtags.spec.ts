import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/** Squads' final: the teammates' name tags over the board, read ten times a second for ST_SECONDS (100): two tags on each other, or a tag cut short, with a picture of each new pair (at most six). Bots vote; nobody taps. sqtags--<size>--<theme>.json. */
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX))
  test(`squads' name tags on ${v.id} (${THEME})`, async ({ browser }) => {
    const secs = Number(process.env.ST_SECONDS ?? 100); test.setTimeout((secs + 200) * 1000);
    const page = await account(browser, v), { errors } = shooter(page, v, "st"), seen: Record<string, unknown> = {}; let looks = 0, withTwo = 0, on = 0, n = 0; await asAdmin(page);
    await page.goto(`/squads/test/final?${new URLSearchParams({ nolanding: "", debug: "", mode: "classic", seat: "white" })}`);
    await expect(page.locator(".sq-pick-tag").first()).toBeVisible({ timeout: 150_000 });
    for (const end = Date.now() + secs * 1000; Date.now() < end; await page.waitForTimeout(100)) {
      const got = await page.evaluate(() => { const t = [...document.querySelectorAll<HTMLElement>(".sq-pick-tag")].map((e) => { const b = e.getBoundingClientRect(); return { text: e.textContent ?? "", cut: e.scrollWidth > e.clientWidth + 1, box: [b.left, b.top, b.right, b.bottom].map(Math.round) }; }); const pairs: string[] = []; for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const a = t[i]!.box, c = t[j]!.box, x = Math.min(a[2]!, c[2]!) - Math.max(a[0]!, c[0]!), y = Math.min(a[3]!, c[3]!) - Math.max(a[1]!, c[1]!); if (x > 3 && y > 3) pairs.push(`${t[i]!.text} [${a}] / ${t[j]!.text} [${c}]: ${x} x ${y}`); } return { n: t.length, pairs, cut: t.filter((q) => q.cut).map((q) => `cut: ${q.text} [${q.box}]`) }; });
      looks++; if (got.n > 1) withTwo++; if (got.pairs.length) on++;
      for (const p of [...got.pairs, ...got.cut]) if (!seen[p]) { seen[p] = looks; if (n < 6) await page.screenshot({ path: `${OUT}/st-${++n}--${v.id}.png`, scale: "css" }); }
    }
    writeFileSync(`${OUT}/sqtags--${v.id}--${THEME}.json`, JSON.stringify({ looks, withTwo, on, seen, errors }, null, 1)); await page.context().close();
  });
