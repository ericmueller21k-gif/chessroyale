import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { localSql, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
import { OUT, only, shooter } from "./shots.ts";
/**
 * The Welcome Chest, at each of the nine sizes, signed in with friends and chat showing: the Crates tab with it waiting; its page (locked, ready, opened), scrolled, a slot open, an item's preview, "Colors and purity";
 * the refusal; its opening a picture every 60 ms, and a card for each slot with the longest names; what the cards' parts do from card to card; the walk starting; the locker's All / Tradeable / Not tradeable on every tab.
 * CH_PARTS=page,open,locker. shots-chest--<size>.json (shots-report.py) and chest--<size>--<theme>.json. STILLS_THEME, STILLS_SIZES.
 */
const PARTS = (process.env.CH_PARTS ?? "page,open,locker").split(","), FIVE = ["crowd", "duel", "boss", "squads", "tower"];
const LONG = [["fire-ice-crown", "oceanic", 0], ["fake-mustache", "midnight", 100], ["gingerbread", "holly", 50], ["gift-tube", "oceanic", 3]] as const;
for (const v of only(SIX))
  test(`welcome chest on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(8 * 60_000);
    const page = await account(browser, v), { shoot, step, errors } = shooter(page, v, "chest"), out: Record<string, unknown> = {};
    const id = await page.evaluate(async () => (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string);
// (The tutorials are admins' alone until they go live, by the server's word. One of the local server's admin addresses for each size, playwright.config.ts' ADMINS.)
    const mail = `ops-admin-${["shop", "claw", "xp-rewards", "fairplay", "battle-tower", "trades", "scoresheets", "testers", "welcome-chest"][SIX.indexOf(v) % 9]}-phone@e2e.test`;
    await localSql(page, `UPDATE users SET email = NULL WHERE email = '${mail}'; UPDATE users SET email = '${mail}' WHERE id = '${id}'`);
    const played = async (n: number) => { await localSql(page, "DELETE FROM tutorials WHERE user_id = ?", id); for (const p of FIVE.slice(0, n)) await localSql(page, "INSERT INTO tutorials (user_id, part, started_at, finished_at) VALUES (?, ?, 1, 2)", id, p); };
    const crates = async () => { await page.goto("/shop"); await page.getByRole("tab", { name: "Crates", exact: true }).click(); await page.getByRole("region", { name: "Ready to open" }).waitFor(); await page.waitForTimeout(600); };
    const row = page.locator('[data-crate="welcome-chest"]'), chest = page.getByTestId("chest-page"), openBtn = chest.locator(".crate-open-btn");
    const bottom = () => page.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('[data-testid="chest-layer"], [data-testid="chest-layer"] *')) if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6; });
    const boxes = (sels: string[]) => page.evaluate((sels) => Object.fromEntries(sels.map((s) => { const e = document.querySelector(s); if (!e) return [s, null]; const b = e.getBoundingClientRect(); return [s, [b.left, b.top, b.right, b.bottom].map(Math.round).join()]; })), sels);
    if (PARTS.includes("page")) await step("page", async () => {
      await played(5); await crates(); await row.scrollIntoViewIfNeeded(); await shoot("a1-crates"); await row.click(); await expect(openBtn).toBeEnabled(); await page.waitForTimeout(900); await shoot("a2-ready");
      out.ready = { window: await windowFacts(page, '[data-testid="chest-layer"]'), ...(await boxes([".cr-stage", '[data-testid="chest-page"]', ".crate-title", ".crate-open-btn", ".crate-inside"])) };
      await bottom(); await page.waitForTimeout(300); await shoot("a3-bottom");
      for (const [i, s] of ["head", "face", "skin", "weapon"].entries()) { const b = chest.locator(`[data-slot="${s}"]`); await b.click(); await b.scrollIntoViewIfNeeded(); await b.evaluate((e) => e.scrollIntoView({ block: "start" })); await page.waitForTimeout(250); await shoot(`a4-slot${i}-${s}`); if (i === 0) { await chest.locator(".crate-tile").first().click(); await page.waitForTimeout(600); await shoot("a5-peek"); out.peek = await windowFacts(page); await page.keyboard.press("Escape"); await page.waitForTimeout(350); out.peek_escape_left_page = await chest.count(); } await b.click(); }
      await chest.locator(".odds-colors summary").click(); await bottom(); await page.waitForTimeout(300); await shoot("a6-colors");
      await chest.getByRole("button", { name: "‹ Back" }).click(); await expect(chest).toHaveCount(0); out.back_to = await page.locator('.area-tabs [aria-selected="true"], .shop-tabs [aria-selected="true"]').allInnerTexts();
      // (Refused: a mark on this device, and four parts of five.)
      await played(4); await page.evaluate((k) => localStorage.setItem(k, "1"), `hunchess-chest-unseen.${id}`); await crates(); await row.click(); await openBtn.click(); await page.locator(".cox-status.error").waitFor(); await page.waitForTimeout(400); await shoot("b1-refused");
      await page.getByRole("button", { name: "▶ OK" }).click(); await page.waitForTimeout(500); await shoot("b2-locked"); await expect(openBtn).toBeDisabled();
    });
    if (PARTS.includes("open")) await step("open", async () => {
      await played(5); await crates(); await row.click(); await expect(openBtn).toBeEnabled(); await page.waitForTimeout(500);
      // (The longest names in place of what it rolled; the answer held for a second, for "Opening…".)
      await page.route("**/api/locker/open", async (r) => { const a = await r.fetch(), j = await a.json(); await new Promise((d) => setTimeout(d, 1200)); await r.fulfill({ response: a, json: { ...j, items: j.items.map((it: object, i: number) => ({ ...it, def: LONG[i]![0], color: LONG[i]![1], blemish: 100 - LONG[i]![2] })) } }); }, { times: 1 });
      await page.evaluate(() => {
        const w = window as any; w.__f = []; let last = ""; const t0 = performance.now();
        const at = () => { const o: Record<string, string> = {}; for (const s of [".cox-head h2", ".cox-status", ".reveal-name", ".reveal-actions button", ".reveal-art", ".cox-room"]) { const e = document.querySelector(s); if (e) { const b = e.getBoundingClientRect(); if (b.width) o[s] = [b.left, b.top, b.right, b.bottom].map(Math.round).join(); } } const k = JSON.stringify(o); if (k !== last) { last = k; w.__f.push([Math.round(performance.now() - t0), document.querySelector(".cox-status")?.textContent, o]); } if (w.__f.length < 900) requestAnimationFrame(at); }; at();
      });
      await openBtn.click(); await page.waitForTimeout(500); await shoot("c0-opening");
      const st = page.locator(".cox-status");
      for (let i = 1; i <= 4; i++) {
        await expect(st).toHaveText(`${i} of 4`); for (let k = 0; k < 4; k++) { await page.screenshot({ path: `${OUT}/c${i}-frame${k}--${v.id}.png`, scale: "css" }); await page.waitForTimeout(60); }
        await page.waitForTimeout(1600); await shoot(`c${i}-card`); out[`card${i}`] = await boxes([".cox-head", ".reveal-name", ".reveal-actions", ".reveal-actions button", ".cox-room"]);
        out[`card${i}_window`] = await windowFacts(page, '[data-testid="chest-open"]');
        await page.getByTestId("chest-open").getByRole("button", { name: i < 4 ? "▶ Next" : "▶ Go to your locker" }).click();
      }
      out.frames = await page.evaluate(() => (window as any).__f);
      // (The walk follows: is there ever a frame with neither the chest nor the walk?)
      for (let k = 0; k < 5; k++) { await page.screenshot({ path: `${OUT}/d0-after${k}--${v.id}.png`, scale: "css" }); await page.waitForTimeout(150); }
      await page.locator('.tut-root[data-tutorial="chest"]').waitFor(); await page.waitForTimeout(2500); await page.screenshot({ path: `${OUT}/d1-walk--${v.id}.png`, scale: "css" });
      await page.getByTestId("tut-skip").click(); await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click(); await expect(page.locator(".tut-root")).toHaveCount(0); await page.waitForTimeout(600); await shoot("d2-skipped"); out.after = { chest: await page.getByTestId("chest-layer").count(), url: page.url() };
      // (Its page once opened: nothing more to show.)
      await page.evaluate((k) => localStorage.setItem(k, "1"), `hunchess-chest-unseen.${id}`); await crates(); await row.click(); await page.route("**/api/locker/open", async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, json: { ...(await a.json()), items: [] } }); }, { times: 1 }); await openBtn.click(); await expect(openBtn).toHaveText(/You've opened it\.$/); await page.waitForTimeout(500); await shoot("d3-opened"); out.opened = await boxes([".crate-open-btn", ".crate-title"]);
    });
    if (PARTS.includes("locker")) await step("locker", async () => {
      await page.goto("/shop"); await page.getByRole("tab", { name: "Locker" }).click(); const f = page.getByTestId("locker-trade"); await f.waitFor(); await page.waitForTimeout(900); await shoot("e1-all");
      const keep = [".locker-preview", ".locker-tabs", ".locker-trade"], at: Record<string, unknown> = { all: await boxes(keep) };
      for (const [n, name] of [["yes", "Tradeable"], ["no", "Not tradeable"]] as const) { await f.getByRole("button", { name, exact: true }).click(); await page.waitForTimeout(350); await shoot(`e2-${n}`); at[n] = await boxes(keep); }
      await page.evaluate(() => document.querySelector(".locker-trade")!.scrollIntoView({ block: "center" })); await page.waitForTimeout(250); await shoot("e3-no-scrolled");
      const tabs = page.locator(".locker-tabs [role=tab]"), n = await tabs.count(); for (let i = 0; i < n; i++) { const name = (await tabs.nth(i).innerText()).trim(); await tabs.nth(i).click(); await page.waitForTimeout(350); at[`tab ${name}`] = { ...(await boxes(keep)), says: await page.locator(".locker-tabs ~ p.muted").allInnerTexts() }; if (/face|board|champ/i.test(name)) await shoot(`e4-tab${i}`); }
      out.locker = at;
    });
    writeFileSync(`${OUT}/chest--${v.id}--${THEME}.json`, JSON.stringify({ ...out, errors }, null, 1)); await page.context().close();
  });
