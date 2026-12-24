import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { playBest, phase } from "../../e2e/boss-battle.ts";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, shooter } from "./shots.ts";
/** A boss battle with two bots from the menu, a few good moves in: the gap between each row's rating and the figure after it in the players' list, with the flame of the best rating. EF_TURNS (6). STILLS_OUT; elofire.json. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of SIX) if (only([v]).length)
  test(`the rating's flame on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(400_000); const page = await account(browser, v), { shoot } = shooter(page, v, "elofire"), wait = (ms: number) => page.waitForTimeout(ms), out: any[] = [];
    await page.addLocatorHandler(page.getByRole("button", { name: "▶ OK" }), async (b) => { await b.click(); });
    await page.goto("/?nolanding&debug"); await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).filter({ visible: true }).first().click(); await wait(700); await page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio").nth(1).click();
    for (let i = 1; i <= 2; i++) { await page.getByRole("button", { name: "Add a bot", exact: true }).first().click(); await expect(page.locator(".bs-mate")).toHaveCount(i); } await page.getByRole("button", { name: /^START$/i }).click();
    for (let n = 1; n <= Number(process.env.EF_TURNS ?? 6); n++) {
      await expect.poll(() => phase(page), { timeout: 90_000 }).toMatch(/^(play|results)$/); if ((await phase(page)) === "results") break; await wait(700); await shoot(`ef-${n}`);
      out.push(await page.evaluate(() => { const T = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), all: any[] = []; for (let t = T.nextNode(); t; t = T.nextNode()) { const s = t.textContent!.trim(); if (!/^\d+$/.test(s) || !t.parentElement!.checkVisibility()) continue; const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); if (b.width) all.push([s, +b.left.toFixed(1), +b.right.toFixed(1), Math.round(b.top)]); } return all.filter((a) => /^\d{4}$/.test(a[0])).map((a) => { const q = all.filter((c) => Math.abs(c[3] - a[3]) < 5 && c[1] > a[1]).sort((x, y) => x[1] - y[1])[0]; return { elo: a[0], next: q?.[0], gap: q ? +(q[1] - a[2]).toFixed(1) : null }; }); }));
      await playBest(page, { timeout: 60_000 }); await expect.poll(() => phase(page), { timeout: 60_000 }).not.toBe("play");
    }
    writeFileSync(`${OUT}/elofire--${v.id}.json`, JSON.stringify(out)); await page.context().close();
  });
