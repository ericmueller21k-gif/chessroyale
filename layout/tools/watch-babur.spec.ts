import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { phase } from "../../e2e/boss-battle.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { party } from "./watch-party.ts";
/** Babur the tiger on a tower party's floor (his bar is taller): the board, the crowd's list and the chat at each computer window. The bosses are drawn by chance, so run it with `--repeat-each 20`: a run that draws another boss measures it too, for comparison. babur--<boss>--<n>.json. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
test(`Babur's floor (${THEME})`, async ({ browser }, info) => {
  test.setTimeout(4 * 60_000); const page = await account(browser, SIX.find((s) => s.id.startsWith("laptop"))!); await party(page); await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play"); await page.waitForTimeout(1200);
  const boss = await page.evaluate(() => (window as any).match.boss.id as string), out: any = {};
  for (const [width, height] of [[900, 700], [1024, 768], [1098, 700], [1098, 800], [1100, 800], [1240, 800], [1366, 768], [1536, 730], [1920, 1080]]) {
    await page.setViewportSize({ width: width!, height: height! }); await page.waitForTimeout(900);
    out[`${width}x${height}`] = await page.evaluate(() => Object.fromEntries([["board", ".board-row > .board-wrap"], ["list", ".mini-tower"], ["side", ".tower-side"], ["chat", ".qchat"], ["bar", ".boss-bar"]].map(([k, q]) => { const e = [...document.querySelectorAll<HTMLElement>(q!)].find((x) => x.getClientRects().length), b = e?.getBoundingClientRect(); return [k, b ? [b.left, b.top, b.width, b.height].map(Math.round).join() : null]; })));
    if (boss === "tiger") await page.screenshot({ path: `${OUT}/babur--${width}x${height}.png`, scale: "css" });
  }
  writeFileSync(`${OUT}/babur--${boss}--${info.repeatEachIndex}.json`, JSON.stringify(out, null, 1)); await page.context().close();
});
