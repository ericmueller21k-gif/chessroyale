import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, localSql, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
import { OUT, shooter } from "./shots.ts";
/**
 * The tutorials' ways in, at each of the nine sizes: home's card ("Tutorial 2/5"), the bottom of Settings, and the list with none, three and all five played (the chest ready, and opened);
 * and home and Settings of a player who isn't an admin where the test switches are off, which must show no trace. tutlist--<size>--<theme>.json. STILLS_THEME.
 */
const FIVE = ["crowd", "duel", "boss", "squads", "tower"];
for (const v of SIX)
  test(`tutorials' list on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000);
    const page = await account(browser, v), { step, errors } = shooter(page, v, "tutlist"), out: Record<string, unknown> = {};
    const id = await page.evaluate(async () => (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string);
    const shot = (n: string) => page.screenshot({ path: `${OUT}/tl-${n}--${v.id}.png`, scale: "css" });
    const home = async () => { await page.goto("/?nolanding"); await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 40_000 }); await page.waitForTimeout(700); };
    /** Each text in `sel` that's cut or runs past its button or the window, and what lies on the button. */
    const facts = (sel: string) => page.evaluate((sel) => {
      const root = document.querySelector<HTMLElement>(sel); if (!root) return null;
      const bad: string[] = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const s = n.textContent?.trim(); if (!s) continue; const r = document.createRange(); r.selectNodeContents(n); const t = r.getBoundingClientRect(); if (!t.width) continue;
        for (let e = n.parentElement; e && root.contains(e); e = e.parentElement) if (getComputedStyle(e).overflowX !== "visible" || e.matches("button")) { const b = e.getBoundingClientRect(); if (t.right > b.right + 0.6 || t.bottom > b.bottom + 1.5 || t.top < b.top - 1.5) { bad.push(`"${s.slice(0, 40)}" out of ${e.className || e.tagName}`); break; } }
        if (t.right > innerWidth || t.left < 0) bad.push(`"${s.slice(0, 40)}" past the window`);
      }
      const b = root.getBoundingClientRect(), under: string[] = [];
      for (const e of [root, ...root.querySelectorAll("button")]) { const q = e.getBoundingClientRect(), at = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (e.matches("button") && at && !e.contains(at)) under.push(`${(e as HTMLElement).innerText.slice(0, 20)} under ${at.className || at.tagName}`); }
      const scroll = [root, ...root.querySelectorAll<HTMLElement>("*")].filter((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => `${e.className} ${e.scrollHeight - e.clientHeight}`);
      return { box: [b.left, b.top, b.right, b.bottom].map(Math.round), text: root.innerText.replace(/\s+/g, " ").slice(0, 400), bad, under, scroll };
    }, sel);
    const played = async (parts: string[]) => { await localSql(page, "DELETE FROM tutorials WHERE user_id = ?", id); for (const p of parts) await localSql(page, "INSERT INTO tutorials (user_id, part, started_at, finished_at) VALUES (?, ?, ?, ?)", id, p, Date.now() - 900_000, Date.now() - 600_000); };
    // (A player on the real site: no test switches, not an admin.)
    await step("player", async () => {
      await page.route("**/api/auth/config", async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, json: { ...(await a.json()), testSwitches: false } }); });
      await home(); await shot("player-home"); out.player_home = await page.evaluate(() => (document.body.innerText.match(/tutorial/gi) ?? []).length + document.querySelectorAll('[data-testid*="tutorial"], [class*="tl-"], [class*="tut-"]').length);
      await page.goto("/settings?nolanding"); await page.waitForTimeout(1200); await page.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>("*")) if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6; scrollTo(0, 1e6); }); await page.waitForTimeout(300);
      await shot("player-settings"); out.player_settings = await page.evaluate(() => (document.body.innerText.match(/tutorial/gi) ?? []).length + document.querySelectorAll('[data-testid*="tutorial"], [class*="tl-"], [class*="tut-"]').length);
      await page.goto("/?nolanding&tutorial=sample"); await page.waitForTimeout(2500); out.player_link = await page.locator(".tut-root").count();
      await page.unroute("**/api/auth/config");
    });
    await asAdmin(page);
    for (const [name, parts] of [["none", []], ["three", ["crowd", "duel", "squads"]], ["opened", FIVE], ["ready", FIVE]] as [string, string[]][])
      await step(name, async () => {
        // (The chest waiting to be opened: the account's own answer with it put in.)
        if (name === "ready") await page.route(/\/api\/me(\?|$)/, async (r) => { const a = await r.fetch(), j = await a.json(); if (j.locker) j.locker.chest = "ready"; await r.fulfill({ response: a, json: j }); });
        await played(parts); await home(); await shot(`home-${name}`); out[`home_${name}`] = await facts('[data-testid="home-tutorials"]');
        const hero = await page.evaluate(() => { const l = document.querySelector('[data-testid="home-tutorials"]'), c = l?.parentElement; if (!l || !c) return null; const a = l.getBoundingClientRect(); return [...c.querySelectorAll<HTMLElement>("*")].filter((e) => !l.contains(e) && !e.contains(l) && (e.childElementCount === 0 && (e.innerText?.trim() || e.matches("canvas,img,svg")) || e.matches("button"))).filter((e) => { const b = e.getBoundingClientRect(); return b.width && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1; }).map((e) => `${e.tagName}.${String((e as HTMLElement).className?.toString()).slice(0, 30)} ${e.innerText?.slice(0, 20) ?? ""}`); });
        out[`home_${name}_on`] = hero;
        if (await page.getByTestId("home-tutorials").count()) await page.getByTestId("home-tutorials").click(); else { await page.goto("/settings?nolanding"); await page.getByTestId("settings-tutorials").click(); }
        await expect(page.getByTestId("tutorials")).toBeVisible(); await page.waitForTimeout(500); await shot(`list-${name}`); out[`list_${name}`] = { ...(await facts('[data-testid="tutorials"]')), window: await windowFacts(page) };
        await page.locator(".tl-card .qo-x").click(); await expect(page.getByTestId("tutorials")).toHaveCount(0);
      });
    await step("settings", async () => {
      await played(["crowd", "duel", "squads"]); await page.goto("/settings?nolanding"); const row = page.getByTestId("settings-tutorials"); await row.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await shot("settings"); out.settings = await facts('[data-testid="settings-tutorials"]'); await row.click(); await expect(page.getByTestId("tutorials")).toBeVisible(); await page.waitForTimeout(400); await shot("settings-list");
    });
    writeFileSync(`${OUT}/tutlist--${v.id}--${THEME}.json`, JSON.stringify({ ...out, errors }, null, 1)); await page.context().close();
  });
