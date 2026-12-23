import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/** Squads' test lobbies: the admins' "Next round" button against the board's number, the status row, the clocks and the column, in SN_START=relay,pairs,mercenary, at every computer size (one battle, its window changed). sqnext-<start>--<theme>.json. */
test.describe.configure({ mode: "parallel" });
for (const start of (process.env.SN_START ?? "relay,pairs").split(","))
  test(`squads' next round, ${start} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000);
    const sizes = only(SIX).filter((s) => !s.phone), page = await account(browser, sizes.at(-1)!), { errors } = shooter(page, sizes.at(-1)!, `sn-${start}`), got: Record<string, unknown> = {}; await asAdmin(page);
    await page.goto(`/squads/test/${start}?${new URLSearchParams({ nolanding: "", debug: "", mode: "classic", seat: "white" })}`);
    await expect(page.locator(".sq-next").first()).toBeVisible({ timeout: 120_000 });
    // (Past the votes: the board with its number.)
    await expect(page.locator(".sq-board-no").first()).toBeVisible({ timeout: 120_000 });
    for (const v of sizes) { await page.setViewportSize({ width: v.width, height: v.height }); await page.waitForTimeout(1200);
      got[v.id] = await page.evaluate(() => { const n = document.querySelector(".sq-next"), b = n?.getBoundingClientRect(); if (!b?.width) return null; const on: string[] = []; const w = document.createTreeWalker(document.querySelector(".sq-game, .screen.game") ?? document.body, NodeFilter.SHOW_TEXT); for (let t = w.nextNode(); t; t = w.nextNode()) { if (!t.textContent?.trim() || n!.contains(t) || !t.parentElement!.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const r = document.createRange(); r.selectNodeContents(t); const q = r.getBoundingClientRect(); if (Math.min(q.right, b.right) - Math.max(q.left, b.left) > 1 && Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top) > 1) on.push(t.textContent.trim().slice(0, 30)); } const board = document.querySelector(".board-wrap, .hb-container")?.getBoundingClientRect(); return { button: [b.left, b.top, b.right, b.bottom].map(Math.round), board: board && [board.left, board.top, board.right, board.bottom].map(Math.round), no: (() => { const q = document.querySelector(".sq-board-no")?.getBoundingClientRect(); return q && [q.left, q.top, q.right, q.bottom].map(Math.round); })(), hud: (() => { const q = document.querySelector(".sq-hud")?.getBoundingClientRect(); return q && [q.left, q.top, q.right, q.bottom].map(Math.round); })(), on }; });
      await page.screenshot({ path: `${OUT}/sn-${start}--${v.id}.png`, scale: "css" }); }
    writeFileSync(`${OUT}/sqnext-${start}--${THEME}.json`, JSON.stringify({ got, errors })); await page.context().close();
  });
