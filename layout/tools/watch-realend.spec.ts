import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { bossAloneFromHome, named, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * A real boss battle won in one move whose end finishes two quests, with a Coin Boost Crate dropped: the reward card with its three prizes, then the
 * end page. Every part past the card's inside, how a done count sits in its row, and the buttons past the window. RL_QUESTS (?quests=), RL_BOSS; STILLS_OUT.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
const quests = process.env.RL_QUESTS ?? "warm-up:2:boost,squad-up,regular:9", boss = process.env.RL_BOSS ?? "gingerbread";
test.describe.configure({ mode: "parallel" });
for (const v of SIX) test(`a real win's end on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(150_000);
  const ctx = await viewportContext(browser, v), page = await ctx.newPage(), at = `${v.id}--${THEME}`;
  await page.goto(`/?nolanding&debug&pace=quick&win=1&boss=${boss}&xpgame=12&quests=${quests}`);
  await expect.poll(async () => (await ctx.cookies()).some((c) => c.name === "hc_session"), { timeout: 20_000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => fetch("/api/quests").then((r) => r.json()).then((q) => q.quests?.length ?? 0).catch(() => 0)), { timeout: 20_000 }).toBeGreaterThan(1);
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await submitMove(page, "h5f7");
  await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "done", { timeout: 120_000 });
  const box = page.getByTestId("reward-box"); await expect(box).toBeVisible({ timeout: 20_000 }); await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/card--${at}.png` });
  const card = await page.evaluate(() => { const c = document.querySelector(".reward-card") as HTMLElement, r = c.getBoundingClientRect(), s = getComputedStyle(c), right = r.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
    return { card: [Math.round(r.left), Math.round(r.right)], inside: Math.round(right), text: c.innerText.replace(/\s+/g, " ").slice(0, 400), past: [...c.querySelectorAll("*")].map((e) => { const b = e.getBoundingClientRect(); return { e: e.className?.toString().slice(0, 30) || e.tagName, by: Math.round(b.right - right) }; }).filter((x) => x.by > 1) }; });
  await box.getByRole("button", { name: "▶ OK" }).click(); await expect(box).toHaveCount(0); await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/end--${at}.png` });
  const end = await page.evaluate(() => ({ counts: [...document.querySelectorAll(".es-q-count")].map((e) => { const g = document.createRange(); g.selectNodeContents(e); return { text: e.textContent, lines: new Set([...g.getClientRects()].map((r) => Math.round(r.top / 4))).size, w: Math.round(e.getBoundingClientRect().width) }; }),
    buttons: [...document.querySelectorAll(".results button")].map((b) => ({ t: (b as HTMLElement).innerText.trim().slice(0, 24), r: b.getBoundingClientRect() })).filter((b) => /Play again|Home/i.test(b.t)).map((b) => `${b.t} ${Math.round(b.r.top)}-${Math.round(b.r.bottom)} of ${innerHeight}`) }));
  writeFileSync(`${OUT}/real--${at}.json`, JSON.stringify({ card, end }, null, 1)); console.log(named ? `REAL ${at} ${JSON.stringify({ card, end })}` : ""); await ctx.close();
});
