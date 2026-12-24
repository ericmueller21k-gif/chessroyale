import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { BOARD_SEL, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, shooter } from "./shots.ts";
/**
 * A boss battle with others (bots from the boss picker), from its start to its result: pictures of each step, and for every frame of the first RL_FOR seconds
 * how much of each name in the players' list the champion's bubble covers. STILLS_OUT; RL_FOR=20.
 */
const OUT = process.env.STILLS_OUT!, FOR = Number(process.env.RL_FOR ?? 20) * 1000; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of SIX) if (only([v]).length)
  test(`raid line on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(400_000); const page = await account(browser, v), { shoot, errors } = shooter(page, v, "raidline"), wait = (ms: number) => page.waitForTimeout(ms);
    await page.addInitScript(() => { const w = window as any; w.__r = []; let t0 = 0; const f = () => { requestAnimationFrame(f); const rows = [...document.querySelectorAll<HTMLElement>(".race-row, .rt-row, .tower-row, [class*=tower] [class*=row]")].filter((e) => e.checkVisibility()), b = [...document.querySelectorAll<HTMLElement>(".gk-bubble")].find((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.innerText.trim()); if (!document.querySelector(".boss-dock, .gk-bubble, .race-tower")) return; t0 ||= performance.now(); const B = b?.getBoundingClientRect(); w.__r.push([Math.round(performance.now() - t0), B ? [B.left, B.top, B.right, B.bottom].map(Math.round) : null, b?.innerText.trim().slice(0, 70) ?? "", rows.slice(0, 4).map((r) => { const q = r.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round); })]); }; f(); });
    await page.goto("/?nolanding"); await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).filter({ visible: true }).first().click(); await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible(); await wait(700);
    await page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio").nth(1).click(); await wait(700); for (let i = 1; i <= 2; i++) { await page.getByRole("button", { name: "Add a bot", exact: true }).first().click(); await expect(page.locator(".bs-mate")).toHaveCount(i); } await wait(400);
    await page.getByRole("button", { name: /^START$/i }).click(); await expect(page.locator(".gk-bubble, .boss-dock").first()).toBeAttached({ timeout: 90_000 });
    await shoot("rl-start"); await expect.poll(() => page.evaluate(() => { const a = (window as any).__r, n = a.length, t = a[n - 1]?.[2]; return !!t && a[Math.max(0, n - 40)]?.[2] === t; }), { timeout: 30_000 }).toBe(true); await shoot("rl-line");
    const b = (await page.locator(`.board-area ${BOARD_SEL.squares}`).first().boundingBox())!, tap = async (q: string) => page.mouse.click(b.x + (q.charCodeAt(0) - 96.5) * (b.width / 8), b.y + (8.5 - Number(q[1])) * (b.height / 8));
    await tap("e2"); await tap("e4"); await wait(1200); await shoot("rl-picked"); await wait(Math.max(0, FOR - 7000)); await shoot("rl-later");
    const classes = await page.evaluate(() => [...new Set([...document.querySelectorAll("[class*=tower],[class*=race]")].map((e) => e.className).filter((c) => typeof c === "string"))].slice(0, 30));
    writeFileSync(`${OUT}/raidline--${v.id}--${THEME}.json`, JSON.stringify({ classes, errors, frames: await page.evaluate(() => (window as any).__r) }));
    await page.getByRole("button", { name: "Match options" }).click(); await wait(400); await shoot("rl-options"); await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave the match)$/ }).click(); await wait(400); await shoot("rl-resign"); await page.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click(); await wait(3500); await shoot("rl-result");
  });
