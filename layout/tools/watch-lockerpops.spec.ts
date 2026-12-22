import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { localSql, pageAccountId, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
import { watchMeasure } from "./watch-measure.ts";
/** The locker signed in, friends and chat showing: every tab, the previews of a hat, a ride, a HunChess ride, a board and a copy with a Scoresheet, both delete questions; each Close tapped. STILLS_OUT, STILLS_SIZES, STILLS_THEME. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`locker pops on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await account(browser, v, { outfit: true });
    const id = await pageAccountId(page);
    const [it] = await localSql<{ id: string }>(page, `SELECT id FROM items WHERE user_id = '${id}' AND def = 'magician-cape'`);
    const out: Record<string, unknown> = {};
    for (const [i, e] of (process.env.WATCH_ETCH ?? "pawns,wins,pieces").split(",").entries())
      await localSql(page, `INSERT INTO etchings (id, item_id, etching, slot, tier, count, moves, checks, made_at) VALUES ('w${i}-${it!.id}', '${it!.id}', '${e}', ${i}, 'mythic', 1234, 56, 78, 1)`).catch((x) => (out.etch = String(x).slice(0, 200)));
    const save = async (n: string, win = false) => {
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
      const p = await page.evaluate(() => ({ scrollX: document.documentElement.scrollWidth - innerWidth, scrollY: document.documentElement.scrollHeight - innerHeight }));
      writeFileSync(`${OUT}/${n}--${v.id}.json`, JSON.stringify({ screen: n, size: v.id, url: page.url(), page: p, win: win ? await windowFacts(page) : undefined, watch: await watchMeasure(page) }, null, 1));
    };
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Locker", exact: true }).click();
    await page.locator(".locker-item").first().waitFor();
    await page.waitForTimeout(1500);
    const close = async (n: string, name: RegExp) => {
      const dlg = page.locator('[role="dialog"]:visible').last();
      await dlg.getByRole("button", { name }).first().click({ timeout: 4000 }).catch(() => (out[`close ${n}`] = "can't be tapped"));
      await expect(dlg).toBeHidden({ timeout: 3000 }).catch(() => (out[`closed ${n}`] = "stayed open"));
      await page.keyboard.press("Escape");
    };
    const tabs = await page.locator(".locker-tabs [role=tab]").allInnerTexts();
    out.tabs = tabs;
    for (const t of tabs) {
      await page.locator(".locker-tabs").getByRole("tab", { name: t.trim(), exact: true }).click();
      await page.evaluate(() => (scrollTo(0, 0), (document.body.scrollTop = 0)));
      await save(`lock-${t.trim().toLowerCase()}`);
    }
    await page.locator(".locker-tabs").getByRole("tab", { name: "All", exact: true }).click();
    for (const [n, name] of [["hood", /Easter Bunny Hood/], ["chirp", /Chirp/], ["buggy", /HunChess Big Boy/], ["board", /Santa.s Board/], ["cape", /Magician.s Cape/]] as const) {
      const b = page.getByRole("button", { name: new RegExp(`^Preview .*${name.source}`) }).first();
      if (!(await b.count())) { out[n] = "no tile"; continue; }
      await b.scrollIntoViewIfNeeded();
      await b.click();
      await page.locator(".item-preview").waitFor();
      await save(`prev-${n}`, true);
      await close(`prev-${n}`, /Close/);
    }
    for (const [n, i] of [["del-stack", /Beanie.*x3|Beanie/], ["del-one", /Magician.s Cape/]] as const) {
      const b = page.locator(".locker-item").filter({ hasText: i }).filter(n === "del-stack" ? { hasText: "×" } : {}).first();
      if (!(await b.count())) { out[n] = "no tile"; continue; }
      await b.click({ button: "right" });
      await page.locator(".locker-dialog").waitFor({ timeout: 5000 }).catch(() => (out[n] = "didn't open"));
      await save(n, true);
      await close(n, /Cancel/);
    }
    writeFileSync(`${OUT}/facts--${v.id}.json`, JSON.stringify(out, null, 1));
    console.log(v.id, JSON.stringify(out));
    await page.context().close();
  });
