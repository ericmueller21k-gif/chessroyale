import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { bossAloneFromHome, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * What moves on a real boss battle's end page once it's shown: a win in one move, two quests nearly done, the server's answers held RV_LATE ms (0,3000) from the winning move on; every part's box read after each paint until 9 s after the page is up.
 * REALMOVES lines (at, part, from > to), rv-<late>-<1 shown|2 all>--<size>.png. RV_BOSSES=gingerbread,folio; RV_QUESTS (?quests=). STILLS_OUT, STILLS_AT.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const quests = process.env.RV_QUESTS ?? "warm-up:2,regular:9";
for (const v of SIX) for (const boss of (process.env.RV_BOSSES ?? "gingerbread,folio").split(",")) for (const late of (process.env.RV_LATE ?? "0,3000").split(",").map(Number)) test(`a real end page, ${boss}, answers ${late} ms late, on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(150_000); const ctx = await viewportContext(browser, v), page = await ctx.newPage(), at = `${boss}-${late}--${v.id}`; let held = false; page.setDefaultTimeout(30_000);
  await page.addInitScript(() => { const w = window as any; w.__m = []; w.__in = {}; let old: Record<string, number[]> = {}, from = 0; const S = [".es-head", ".results-duo", ".rd-boss .boss-char", ".you-pawn-hop", ".xp-bar", ".es-coin-strip", ".es-quests", ".ls-card", ".actions .btn-primary", ".actions .btn:last-child"], c = new MessageChannel();
    c.port1.onmessage = () => { if (!document.querySelector(".es-screen")) return; from ||= performance.now(); const t = Math.round(performance.now() - from); for (const s of S) { const e = document.querySelector<HTMLElement>(s); if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const b = e.getBoundingClientRect(), n = [b.left, b.top + scrollY, b.right, b.bottom + scrollY].map(Math.round), o = old[s]; if (!o) w.__in[s] = t; else if (!/hop|boss-char/.test(s) ? n.some((q, i) => Math.abs(q - o[i]!) > 1) : Math.abs(n[3]! - n[1]! - (o[3]! - o[1]!)) > 1) w.__m.push([t, s, o, n]); old[s] = n; } }; const f = () => { requestAnimationFrame(f); c.port2.postMessage(0); }; f(); });
  await page.goto(`/?nolanding&debug&pace=quick&win=1&boss=${boss}&xpgame=12&quests=${quests}`); await expect.poll(async () => (await ctx.cookies()).some((c) => c.name === "hc_session"), { timeout: 20_000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => fetch("/api/quests").then((r) => r.json()).then((q) => q.quests?.length ?? 0).catch(() => 0)), { timeout: 20_000 }).toBeGreaterThan(1);
  await bossAloneFromHome(page); await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  if (late) await page.route("**/api/**", async (r) => { if (held) await new Promise((ok) => setTimeout(ok, late)); await r.continue().catch(() => undefined); }); held = true;
  await submitMove(page, "h5f7"); await page.locator(".es-screen .results-duo").waitFor({ timeout: 60_000 }); await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/rv-${at}-1.png`, scale: "css" }); await page.waitForTimeout(8500 + late); const ok = page.getByTestId("reward-box").getByRole("button", { name: "▶ OK" }); if (await ok.isVisible()) await ok.click(); await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/rv-${at}-2.png`, scale: "css" });
  const got = await page.evaluate(() => ({ m: (window as any).__m as [number, string, number[], number[]][], shown: (window as any).__in })); writeFileSync(`${OUT}/rv-${at}.json`, JSON.stringify(got, null, 1));
  console.log(`REALMOVES ${v.id} ${boss} late ${late}: shown ${JSON.stringify(got.shown)}; ${got.m.length} moves: ${got.m.slice(0, 6).map(([t, s, a, b]) => `${t} ms ${s} ${a} > ${b}`).join(" | ")}`); await ctx.close();
});
