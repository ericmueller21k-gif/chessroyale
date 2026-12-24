import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/** Where a computer's side menu stands on home, in the 1 v 1's search, a live 1 v 1 between two signed-in players and its result, at each window of MP_WINDOWS: its left and right edge and the board's. menuplace.json, a picture of each. The menu should stay where home has it. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
const W = (process.env.MP_WINDOWS ?? "1200x800,1366x768,1536x730,1600x900,1700x959,1800x959,1886x959,1920x1080,2200x1200").split(",").map((s) => s.split("x").map(Number) as [number, number]);
const at = (p: Page) => p.evaluate(() => { const m = [...document.querySelectorAll<HTMLElement>("a,button")].find((e) => /^\s*Main menu\s*$/.test(e.innerText) && e.getClientRects().length), b = document.querySelector<HTMLElement>(".cg-board, .hb-board, .board"), f = (e?: HTMLElement | null) => { if (!e) return null; const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round); }; return { menu: f(m), board: f(b), across: document.scrollingElement!.scrollWidth - innerWidth }; });
test(`the side menu's place (${THEME})`, async ({ browser }) => {
  test.setTimeout(400_000); const v = { ...SIX.find((s) => !s.phone)!, id: "pc" }, a = await account(browser, v), b = await account(browser, v), rows: unknown[] = [], pool = `m${Math.random().toString(36).slice(2, 9)}`;
  const all = async (n: string, p: Page) => { for (const [width, height] of W) { await p.setViewportSize({ width, height }); await p.waitForTimeout(500); rows.push({ n, w: `${width}x${height}`, ...(await at(p)) }); await p.screenshot({ path: `${OUT}/${n}--${width}x${height}.png` }); } };
  const st = (p: Page) => p.evaluate(() => { const s = (window as any).duel?.snapshot?.(); return s ? { phase: s.phase, you: s.you, end: s.end } : null; }).catch(() => null);
  await all("home", a);
  for (const p of [a, b]) await p.goto(`/1v1?nolanding&debug&pool=${pool}`);
  for (const p of [a, b]) await expect.poll(async () => (await st(p))?.phase, { timeout: 90_000 }).toBe("play");
  await all("live", a);
  await a.evaluate(() => (window as any).duel.resign?.()); await a.waitForTimeout(4000); await all("result", a);
  writeFileSync(`${OUT}/menuplace.json`, JSON.stringify(rows, null, 1)); for (const r of rows as any[]) console.log(r.n, r.w, "menu", r.menu?.join(","), "board", r.board?.join(","), "across", r.across);
});
