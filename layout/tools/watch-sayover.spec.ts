import { writeFileSync } from "node:fs";
import { yourMove } from "../../e2e/boss-battle.ts";
import { asAdmin, bossAloneFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/** What a boss's words cover in his own bar: a short line and a long one said at each size, every word and meter in the bar under the box, in px, and a picture of each (SO_BOSSES="gardener,hollow"). over-<boss>--<size>.json. */
test.describe.configure({ mode: "parallel" });
const LINES = ["Mind the flower beds.", "Check! Bussin. Is that the word? Yes it is."];
for (const v of only(SIX)) for (const boss of (process.env.SO_BOSSES ?? "gardener,hollow,chandy,hopper,zebra,dash").split(","))
  test(`${boss}'s words on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000); const page = await account(browser, v), { shoot, step, save } = shooter(page, v, `sayover-${boss}`), res: Record<string, unknown> = {}; await asAdmin(page);
    await page.goto(`/?debug&pace=quick&clock=600&laststand=0&boss=${boss}&nolanding`); await bossAloneFromHome(page); await yourMove(page); await page.waitForTimeout(3000);
    for (const [i, line] of LINES.entries()) await step(`line${i}`, async () => {
      await page.waitForTimeout(3500); await page.evaluate((t) => (window as any).sayBoss(t), line); await page.waitForTimeout(1600); await shoot(`say-${boss}-${i}`);
      res[line] = await page.evaluate(() => {
        const bub = [...document.querySelectorAll<HTMLElement>(".bc-bar-bubble")].find((e) => e.getClientRects().length), bar = document.querySelector<HTMLElement>(".boss-bar"); if (!bub || !bar) return { bubble: null };
        const q = bub.getBoundingClientRect(), b = bar.getBoundingClientRect(), over: string[] = [];
        for (const e of bar.querySelectorAll<HTMLElement>("*")) {
          if (bub.contains(e) || e.contains(bub) || e.closest("canvas") || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()); if (!own && !/meter|strip|bar|timers|ult|count/.test(String(e.className))) continue;
          const g = document.createRange(); g.selectNodeContents(e); const r = own ? g.getBoundingClientRect() : e.getBoundingClientRect(), x = Math.min(q.right, r.right) - Math.max(q.left, r.left), y = Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top); if (x > 0.5 && y > 0.5) over.push(`${own ? e.innerText.trim().slice(0, 24) : "." + e.className} ${y.toFixed(1)} of ${r.height.toFixed(0)}`);
        }
        const words = bub.querySelector<HTMLElement>(".speech-clip") ?? bub; return { box: [q.left, q.top, q.width, q.height].map(Math.round), pastBar: Math.round(q.bottom - b.bottom), cutLines: words.scrollHeight - words.clientHeight, over };
      });
    });
    save(); writeFileSync(`${OUT}/over-${boss}--${v.id}.json`, JSON.stringify(res, null, 1)); await page.context().close();
  });
