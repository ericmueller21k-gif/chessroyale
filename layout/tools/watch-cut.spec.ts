import { expect, type Page } from "@playwright/test";
import { createLobbyFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, shooter } from "./shots.ts";
/** A 50 v 50 lost for real (a lobby of you and 99 bots where you never pick): the cut screen, "Why was I cut?", the options, then watching: the other side and yours choosing, a reveal, and the next cut (scrolled to its end too, where it scrolls). Signed in, friends and chat showing. Read it with shots-report.py. */
test.describe.configure({ mode: "parallel" });
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase?.kind ?? "none").catch(() => "none");
for (const v of only(SIX))
  test(`cut on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(6 * 60_000);
    const page = await account(browser, v), { shoot, save } = shooter(page, v, "cut");
    await page.goto("/?debug&nolanding&pace=quick&mode=crowd&format=team&rounds=1&clock=4&afk=0"); await createLobbyFromHome(page); await page.getByRole("button", { name: /Start with 1 player/ }).click();
    await expect.poll(() => page.evaluate(() => { const p = (window as any).match?.phase; return p?.kind === "stageBreak" && !!p.youOut; }), { timeout: 4 * 60_000, intervals: [150] }).toBe(true);
    await expect(page.locator(".crowd-cut .co-title")).toBeVisible({ timeout: 6000 }); await page.waitForTimeout(400); await shoot("cut-0"); await expect.poll(() => page.evaluate(() => { const e = document.querySelector('.crowd-cut .co-title'); return !!e && e.checkVisibility({ opacityProperty: true }) && Number(getComputedStyle(e).opacity) > 0.95; }), { timeout: 5000 }).toBe(true).catch(() => undefined); await page.waitForTimeout(1500); await shoot("cut"); const first = await page.evaluate(() => (window as any).match.phase.stage);
    await page.getByRole("button", { name: /Why was I cut\?/ }).click({ timeout: 2500 }).then(async () => { await page.waitForTimeout(500); await shoot("cut-why"); await page.getByRole("button", { name: "Close", exact: true }).click({ timeout: 4000 }); }, () => undefined);
    const seen = new Set<string>(); 
    for (const end = Date.now() + 100_000; Date.now() < end && seen.size < 5; ) {
      const k = await phase(page); if (k === "results" || k === "none") { await page.waitForTimeout(1500); await shoot("end"); break; }
      if (k === "stageBreak" && (await page.evaluate(() => (window as any).match.phase.stage)) === first) { await page.waitForTimeout(150); continue; }
      const st = k === "stageBreak" ? "later-cut" : k === "watching" ? `watching-${await page.evaluate(() => (window as any).match.phase.side ?? (window as any).match.phase.team ?? "")}` : k;
      if (!seen.has(st)) { seen.add(st); await page.waitForTimeout(st === "later-cut" ? 2200 : 500); await shoot(`after-${st}`); if (st === "later-cut" && (await page.evaluate(() => { scrollTo(0, 9999); return scrollY; })) > 1) { await page.waitForTimeout(300); await shoot("later-cut-scrolled"); await page.evaluate(() => scrollTo(0, 0)); } }
      await page.waitForTimeout(120);
    }
    save(); await page.context().close();
  });
