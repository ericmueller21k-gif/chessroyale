import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { RANKED_1V1, rankView } from "@chessroyale/core";
import { asSignedIn, giveCrates, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** Layout fixes at each size: the ladder with four-digit records and long names, Squads' queue as its count goes from one digit to two, "Open this crate?" and what it leaves tappable beside it. small4--<size>.json. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
for (const v of SIX)
  test(`small fixes on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const ctx = await viewportContext(browser, v), page = await ctx.newPage(), out: any = { errors: [] };
    page.setDefaultTimeout(15_000);
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    const step = (n: string, run: () => Promise<void>) => run().catch(async (e) => { out.errors.push(`${n}: ${String(e).slice(0, 260)}`); await page.screenshot({ path: `${OUT}/${n}-failed--${v.id}.png` }); });
    await page.goto("/?nolanding"); await asSignedIn(page, `s4${THEME[0]}${v.width}`);
    await step("ladder", async () => {
      const names = ["Maximilian Wolfe", "WWWWWWWWWWWWWWWW", "Queen's Gambit Q", "Bo", "Player 5"];
      const rows = [[1234, 1180], [9999, 9999], [700, 480], [99, 100], [3, 2]].map(([wins, losses], i) => ({ uid: `x${i}`, name: names[i], look: null, place: i + 1, rank: rankView({ games: 99, ladder: 9990 - i * 900, place: i + 1 } as any, RANKED_1V1), games: wins! + losses!, wins, losses, draws: 0 }));
      await page.route(/\/api\/ladder/, (r) => r.fulfill({ json: { season: 1, mode: "1v1", total: 5, rows, you: rows[1] } }));
      await page.goto("/ladder"); await page.locator(".ld-list .ld-row").first().waitFor(); await page.waitForTimeout(900);
      out.ladder = await page.evaluate(() => [...document.querySelectorAll(".ld-row")].map((row) => { const s = row.querySelector(".ld-rec strong"), e = row.querySelector(".ld-emblem"), k = row.querySelector<HTMLElement>(".ld-rank"); if (!s || !e || !k) return row.textContent; const r = document.createRange(); r.selectNodeContents(s); const b = r.getBoundingClientRect(), w = row.getBoundingClientRect(); return { rec: s.textContent, gap: Math.round(b.left - e.getBoundingClientRect().right), right: Math.round(w.right - b.right), rankCut: k.scrollWidth - k.clientWidth, px: [s, k].map((x) => getComputedStyle(x).fontSize).join(" ") }; }));
      await page.screenshot({ path: `${OUT}/ladder--${v.id}.png`, scale: "css" });
    });
    await step("crate", async () => {
      await giveCrates(page, "beta-001", 3);
      await page.goto("/shop?crates"); await page.waitForTimeout(1500);
      await page.locator('.crate-row[data-crate="beta-001"]').click(); await page.waitForTimeout(1000);
      await page.locator(".crate-art-btn").click();
      await page.locator(".crate-confirm-overlay").waitFor(); await page.waitForTimeout(500);
      out.crate = await page.evaluate(() => {
        const o = document.querySelector<HTMLElement>(".crate-confirm-overlay")!, d = o.firstElementChild!.getBoundingClientRect(), beside: Record<string, number> = {};
        for (let x = 6; x < innerWidth; x += 12) for (let y = 6; y < innerHeight; y += 12) { const e = document.elementFromPoint(x, y); if (e && !o.contains(e) && !e.contains(o)) { const k = `${e.tagName}.${String((e as HTMLElement).className).slice(0, 30)}`; beside[k] = (beside[k] ?? 0) + 1; } }
        return { box: [d.left, d.top, d.right, d.bottom].map(Math.round), beside: Object.entries(beside).sort((a, b) => b[1] - a[1]).slice(0, 5), inner: [innerWidth, innerHeight] };
      });
      await page.screenshot({ path: `${OUT}/crate--${v.id}.png`, scale: "css" });
      await page.locator(".crate-confirm-overlay").getByRole("button", { name: /cancel|not now/i }).click(); await expect(page.locator(".crate-confirm-overlay")).toHaveCount(0);
    });
    await step("squads", async () => {
      await page.goto("/squads/test/relay?nolanding&debug&clock=90,0,3,0");
      await page.locator(".fd-count-n").waitFor({ timeout: 20_000 });
      const read = () => page.evaluate(() => { const b = (s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [r.left, r.right].map((n) => Math.round(n * 10) / 10); }; return [document.querySelector(".fd-count-n")!.textContent!.trim(), b(".fd-count-n"), b(".fd-count-of")]; });
      out.squads = [await read()];
      await page.screenshot({ path: `${OUT}/squads--${v.id}.png`, scale: "css" });
      const t0 = Date.now(); while (Date.now() - t0 < 14_000 && (await page.locator(".fd-count-n").count())) { const r = await read().catch(() => null); if (r && r[0] !== out.squads.at(-1)[0]) out.squads.push(r); await page.waitForTimeout(80); }
    });
    writeFileSync(`${OUT}/small4--${v.id}.json`, JSON.stringify(out, null, 1));
    console.log(v.id, JSON.stringify(out));
    await ctx.close();
    expect(out.errors).toEqual([]);
  });
