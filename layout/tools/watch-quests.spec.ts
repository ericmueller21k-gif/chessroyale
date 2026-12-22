import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/** Daily Quests with "Squad Up", the Weekly Cup's window and "Edit name & icon": what's drawn outside its own frame. STILLS_OUT, STILLS_SIZES. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`quests on ${v.label}`, async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await account(browser, v);
    const out: Record<string, unknown> = {};
    /** Everything in the window that passes its own frame (the window's inner box, or a picture's framed box). */
    const spill = (n: string) => page.evaluate(() => {
      const d = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].filter((e) => e.getClientRects().length).at(-1)!;
      const r = (e: Element) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map((x) => Math.round(x * 10) / 10); };
      const w = r(d);
      const out: unknown[] = [];
      for (const e of d.querySelectorAll<HTMLElement>("*")) {
        const p = e.parentElement!; const b = r(e), q = r(p);
        if (e.closest("svg") && e.tagName !== "svg") continue;
        const over = [q[0]! - b[0]!, q[1]! - b[1]!, b[2]! - q[2]!, b[3]! - q[3]!].map(Math.round);
        if (Math.max(...over) >= 3 && getComputedStyle(e).position !== "absolute" && b[2]! > b[0]!) out.push([String(e.className).slice(0, 40) || e.tagName, b, "in", String(p.className).slice(0, 40), over]);
      }
      return { window: w, out: out.slice(0, 14) };
    }).then(async (x) => { out[n] = x; await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" }); });
    await page.goto("/?nolanding&quests=squad-up:1,fifty-fifty,regular:3");
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: /^(Daily )?Quests$/ }).first().click();
    await page.waitForTimeout(900);
    await spill("q-quests");
    await page.goto("/?nolanding");
    await page.waitForTimeout(1200);
    await page.getByRole("button", { name: /^Events/ }).last().click();
    await page.waitForTimeout(900);
    if (await page.locator('[role="dialog"]:visible').count()) await spill("q-cup");
    await page.goto("/profile?nolanding");
    await page.getByRole("button", { name: "Edit name & icon" }).click();
    await page.waitForTimeout(700);
    await spill("q-icon");
    writeFileSync(`${OUT}/q--${v.id}.json`, JSON.stringify(out, null, 1));
    await page.context().close();
  });
