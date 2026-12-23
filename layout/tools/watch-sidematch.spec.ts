import { writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { bossAloneFromHome, createLobbyFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/**
 * A computer's side menu during a match: each of its items tapped, the window it opens (its words, whether it's whole, what lies on it, whether its buttons can be tapped), closed again, and whether the match is still there after.
 * Signed in, friends and chat showing. SM_IN=boss,crowd. (Auto Chess has no side menu.) Pictures of each different window, side--<mode>--<size>.json, and shots-side-<mode>--<size>.json for shots-report.py. Sizes with no side menu are left out.
 */
test.describe.configure({ mode: "parallel" });
const START: Record<string, (p: Page) => Promise<unknown>> = {
  boss: async (p) => { await p.goto("/?debug&clock=600&laststand=0&boss=smudgy&nolanding"); await bossAloneFromHome(p); await expect(p.locator(".board-wrap").first()).toBeVisible({ timeout: 60_000 }); },
  crowd: async (p) => { await p.goto("/?debug&nolanding&mode=crowd&format=team&rounds=9&clock=600&afk=0"); await createLobbyFromHome(p); await p.getByRole("button", { name: /Start with 1 player/ }).click(); await expect.poll(() => p.evaluate(() => (window as any).match?.phase?.kind), { timeout: 90_000 }).toBe("play"); },
};
for (const v of only(SIX).filter((s) => s.width >= 1024)) for (const mode of (process.env.SM_IN ?? "boss,crowd").split(","))
  test(`side menu in ${mode} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000);
    const page = await account(browser, v), { shoot, step, errors, save } = shooter(page, v, `side-${mode}`), out: any = {}, seen = new Set<string>();
    await step("start", () => START[mode]!(page)); await page.waitForTimeout(2500); await shoot(`${mode}-0`);
    const nav = page.locator(".gm-frame > .fd-side"); out.menu = await nav.count(); const items = out.menu ? await nav.getByRole("button").evaluateAll((l) => l.map((e) => (e.getAttribute("aria-label") || (e as HTMLElement).innerText).replace(/\s+/g, " ").trim())) : []; out.items = items;
    for (const [i, name] of items.entries()) await step(`${mode}-${name}`, async () => {
      const at = page.url(); await nav.getByRole("button").nth(i).click({ timeout: 4000 }); await page.waitForTimeout(700);
      const f = await windowFacts(page), d = page.locator('[role="alertdialog"]:visible, [role="dialog"]:visible').last(), says = f ? (await d.innerText()).replace(/\s+/g, " ") : "no window";
      out[name] = { says, ...f, url: page.url() === at ? undefined : page.url() };
      if (!seen.has(says)) { seen.add(says); await shoot(`${mode}-${name.replace(/\W+/g, "-").slice(0, 24)}`); }
      if (f) { const b = d.getByRole("button", { name: /^(stay|keep playing|cancel|close|not now|back|no|go back)/i }).first(); if (await b.count()) await b.click({ timeout: 3000 }); else { out[name].noClose = await d.getByRole("button").allInnerTexts(); await page.keyboard.press("Escape"); } await expect(d).toBeHidden({ timeout: 3000 }); }
      out[name].still = await nav.count();
    });
    save(); writeFileSync(`${OUT}/side--${mode}--${v.id}.json`, JSON.stringify({ errors, ...out }, null, 1)); await page.context().close();
  });
