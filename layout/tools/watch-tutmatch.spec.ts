import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, pickMode, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, only, shooter } from "./shots.ts";
/** The tutorials' list with a match on: each part's button tapped, "Finish your match first." in its row, and whether anything in the list changes size or place. TM_FROM=settings opens the list from Settings, not from home's link. tutmatch--<size>--<theme>.json. */
for (const v of only(SIX))
  test(`tutorials' list in a match on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(3 * 60_000); const page = await account(browser, v), { errors } = shooter(page, v, "tutmatch"), out: Record<string, unknown> = {}; await asAdmin(page);
    // (The 50 v 50's queue, stepped out of: its connection stays open, as a match's does.)
    await page.goto(`/?nolanding&debug&pool=tm${Math.random().toString(36).slice(2, 8)}`); await pickMode(page, "50 v 50"); await page.getByRole("button", { name: "PLAY", exact: true }).click(); await page.locator(".fd-seats").waitFor({ timeout: 30_000 }); await page.waitForTimeout(700);
    if (!(await page.getByTestId("home-tutorials").count())) await page.getByRole("button", { name: /^(Back|Exit, keep)/ }).first().click(); await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/tm-out--${v.id}.png`, scale: "css" });
    // (Settings, opened from inside the app where it has a button; else home's own link.)
    out.on = await page.evaluate(() => (window as any).match?.phase?.kind ?? null);
    if (process.env.TM_FROM === "settings") { await page.locator('button[aria-label="Settings"], a[aria-label="Settings"], button:has-text("Settings"), a:has-text("Settings")').filter({ visible: true }).first().click(); await page.getByTestId("settings-tutorials").click(); }
    else { const home = page.getByTestId("home-tutorials"); await expect(home).toBeAttached({ timeout: 8000 }); await home.evaluate((b) => (b as HTMLElement).click()); }
    await expect(page.getByTestId("tutorials")).toBeVisible();
    const boxes = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>(".tl-card, .tl-card li, .tl-chest, .tl-card button, .tl-card .tl-about, .tl-card .tl-name")].map((e, i) => { const b = e.getBoundingClientRect(); return [`${i} ${String(e.className).split(" ").slice(0, 2).join(".")}`, [b.left, b.top, b.right, b.bottom].map((n) => Math.round(n * 10) / 10).join()]; })));
    await page.waitForTimeout(500); const was = await boxes(); await page.screenshot({ path: `${OUT}/tm-list--${v.id}.png`, scale: "css" });
    for (const part of ["crowd", "duel", "boss", "squads", "tower"]) { await page.locator(`li[data-part="${part}"] .tl-play`).click(); await page.waitForTimeout(250); const now = await boxes(); out[part] = { says: await page.locator(`li[data-part="${part}"] .tl-about`).innerText(), changed: Object.keys(was).filter((k) => was[k] !== now[k] && !/tl-about/.test(k)).map((k) => `${k}: ${was[k]} > ${now[k]}`), tutorial: await page.locator(".tut-root").count(), cut: await page.locator(`li[data-part="${part}"] .tl-about`).evaluate((e) => e.scrollWidth > e.clientWidth + 1) }; if (part === "crowd" || part === "tower") await page.screenshot({ path: `${OUT}/tm-${part}--${v.id}.png`, scale: "css" }); }
    writeFileSync(`${OUT}/tutmatch--${v.id}--${THEME}.json`, JSON.stringify({ ...out, errors }, null, 1)); await page.context().close();
  });
