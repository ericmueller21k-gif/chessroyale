import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, bossAloneFromHome, test } from "../../e2e/helpers.ts";
import { playQuiet, yourMove } from "../../e2e/boss-battle.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
import { SIX, THEME } from "./nine.ts";
/** A boss battle alone, won on the next move (the admins' "Win this match"): where his bar and the board are in every frame from that move to the result page, and for how long. BE_BOSSES="hollow,gardener"; BE_QUICK=1 for the quick pace; STILLS_OUT, STILLS_SIZES, STILLS_THEME. bossend-<boss>--<size>.json. */
const OUT = process.env.STILLS_OUT!;
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX)) for (const boss of (process.env.BE_BOSSES ?? "hollow,gardener").split(","))
  test(`${boss} beaten on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000); const page = await account(browser, v); await asAdmin(page);
    await page.goto(`/?debug${process.env.BE_QUICK ? "&pace=quick" : ""}&clock=600&boss=${boss}&laststand=0&nolanding`); await bossAloneFromHome(page); await yourMove(page, { timeout: 60_000 }); await page.waitForTimeout(1500);
    await page.evaluate(() => (window as any).match.winForm()); await page.waitForTimeout(300);
    await page.evaluate(() => {
      const w = window as any, t0 = performance.now(); w.__be = [];
      const at = (s: string) => { const e = document.querySelector(s), r = e?.getBoundingClientRect(); return r && r.width ? [r.left, r.top, r.right, r.bottom].map(Math.round).join() : ""; };
      const look = () => { const now = { bar: at(".boss-bar"), board: at(".board"), over: !!w.match?.boss?.result || w.match?.phase?.kind === "result", page: document.querySelector(".end-screen") ? "end" : "play" }, last = w.__be.at(-1); if (!last || JSON.stringify(last.now) !== JSON.stringify(now)) w.__be.push({ ms: Math.round(performance.now() - t0), now }); requestAnimationFrame(look); };
      look();
    });
    await playQuiet(page, { wait: { settle: false }, from: "runner", want: ["e2e4", "d2d4", "g1f3"] } as any);
    await expect.poll(() => page.evaluate(() => (window as any).__be.some((x: any) => x.now.over)), { timeout: 60_000, intervals: [50] }).toBe(true); await page.waitForTimeout(350); await page.screenshot({ path: `${OUT}/bossend-${boss}--${v.id}.png` });
    await page.waitForTimeout(9000); await page.screenshot({ path: `${OUT}/bossend-${boss}-later--${v.id}.png` });
    writeFileSync(`${OUT}/bossend-${boss}--${v.id}.json`, JSON.stringify(await page.evaluate(() => (window as any).__be), null, 1)); await page.context().close();
  });
