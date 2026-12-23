import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, bossAloneFromHome, soloFromHome, test } from "../../e2e/helpers.ts";
import { phase, yourMove } from "../../e2e/boss-battle.ts";
import { account } from "./watch-account.ts";
import { SIX, THEME } from "./nine.ts";
import { tail } from "./watch-tail.ts";
/**
 * A boss's one-row and two-row words in a bar with a count (does the tail stay inside the box's height?), and the 50 v 50 list's points column at the widest scores (does the name's room change?).
 * TL_PARTS=bar,list; TL_BOSSES="gardener,chandy"; STILLS_OUT, STILLS_SIZES, STILLS_THEME. tail--<boss>--<size>.json, points--<size>.json. The tower's split bar: WATCH_TAIL=1 on watch-tower.
 */
const OUT = process.env.STILLS_OUT!, PARTS = (process.env.TL_PARTS ?? "bar,list").split(","), BOSSES = (process.env.TL_BOSSES ?? "gardener,chandy").split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id))) {
  if (PARTS.includes("bar")) for (const boss of BOSSES) test(`${boss}'s tail on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000); const page = await account(browser, v), out: unknown[] = []; await asAdmin(page);
    await page.goto(`/?debug&pace=quick&clock=600&laststand=0&boss=${boss}&nolanding`); await bossAloneFromHome(page); await yourMove(page); await page.waitForTimeout(3000);
    for (const [i, line] of ["Check!", "Mind the flower beds.", "Check! Bussin. Is that the word? Yes it is."].entries()) {
      await page.waitForTimeout(2500); await page.evaluate((t) => (window as any).sayBoss(t), line); await page.waitForTimeout(1600); out.push(await tail(page));
      const bar = await page.locator(".boss-bar").first().boundingBox(); if (bar) await page.screenshot({ path: `${OUT}/tail-${boss}-${i}--${v.id}.png`, clip: { x: Math.max(0, bar.x), y: Math.max(0, bar.y - 6), width: Math.min(bar.width, 480), height: bar.height + 12 } });
    }
    writeFileSync(`${OUT}/tail--${boss}--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
  });
  if (PARTS.includes("list")) test(`points column on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000); const page = await account(browser, v); await asAdmin(page);
    await page.goto("/?nolanding&debug&mode=crowd&rounds=9&clock=60&augments=0"); await soloFromHome(page); await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play"); await page.waitForTimeout(1200);
    const set = (score: string | null) => page.evaluate((n) => {
      const rows = [...document.querySelectorAll<HTMLElement>(".tower-rows .tower-row")].filter((e) => e.getClientRects().length && e.querySelector(".t-pts"));
      const o = rows.map((r) => { const p = r.querySelector<HTMLElement>(".t-pts")!; if (n) p.textContent = n; const m = r.querySelector<HTMLElement>(".t-name")!, x = r.querySelector<HTMLElement>(".t-name-text")!, g = document.createRange(); g.selectNodeContents(p); const w = g.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(x); const nx = p.nextElementSibling?.getBoundingClientRect();
        return { name: x.innerText, room: Math.round(m.getBoundingClientRect().width * 10) / 10, cut: Math.round(Math.max(0, t.getBoundingClientRect().width - x.getBoundingClientRect().width) * 10) / 10, col: Math.round(p.getBoundingClientRect().width * 10) / 10, number: Math.round(w.width * 10) / 10, overName: Math.round((x.getBoundingClientRect().right - w.left) * 10) / 10, overNext: nx?.width ? Math.round((w.right - nx.left) * 10) / 10 : null }; });
      return { rows: o.length, rooms: [...new Set(o.map((r) => r.room))], cols: [...new Set(o.map((r) => r.col))], number: Math.max(...o.map((r) => r.number)), overName: Math.max(...o.map((r) => r.overName)), overNext: Math.max(...o.map((r) => r.overNext ?? -99)), cut: o.filter((r) => r.cut > 0.3).map((r) => `${r.name} ${r.cut}`) };
    }, score);
    const out: Record<string, unknown> = { asIs: await set(null) };
    for (const s of ["+0.00", "−12.34", "+88.88", "−88.88"]) { out[s] = await set(s); await page.screenshot({ path: `${OUT}/points-${s.replace(/\W/g, "")}${s[0] === "+" ? "p" : "m"}--${v.id}.png` }); }
    writeFileSync(`${OUT}/points--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
  });
}
