import { writeFileSync } from "node:fs";
import { test, bossAloneFromHome, asAdmin } from "../../e2e/helpers.ts";
import { playBest } from "../../e2e/boss-battle.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/**
 * A boss's words while a power takes him onto the board (a leap): his box in every frame, where he's drawn, and what words, buttons and numbers the box covers; pictures while he's out.
 * LW=sawyer:split,bigboy:bounce (boss:power), LW_TURNS turns played after the first (0). leapwords-<boss>--<size>--<theme>.json; `rows` has a line each time anything changed.
 */
const WHAT = (process.env.LW ?? "sawyer:split,bigboy:bounce,hopper:leapfrog,pig:showdown").split(",").map((x) => x.split(":") as [string, string]);
const BEST = { wait: { timeout: 60_000, settle: false as const, pause: 300 }, timeout: 20_000 };
test.describe.configure({ mode: "parallel" });
for (const [boss, power] of WHAT) for (const v of only(SIX))
  test(`${boss}'s words, ${power}, on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000);
    const page = await account(browser, v), { errors } = shooter(page, v, `lw-${boss}`); await asAdmin(page);
    await page.goto(`/?nolanding&debug&clock=60&boss=${boss}&laststand=0&power=${power}`); await bossAloneFromHome(page);
    await page.evaluate(() => {
      const w = window as any, rows: any[] = (w.__lw = []); let last = ""; const t0 = performance.now(), R = (r: DOMRect) => [r.left, r.top, r.right, r.bottom].map(Math.round).join();
      const covers = (r: DOMRect, box: Element) => { const got: string[] = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = tw.nextNode(); n; n = tw.nextNode()) { const p = n.parentElement; if (!n.textContent?.trim() || !p || box.contains(p) || p.closest("script, style, .bc-bubble, .gk-bubble") || !p.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect(); if (q.width < 2 || Math.min(q.right, r.right) - Math.max(q.left, r.left) < 2 || Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) < 2) continue;
          const x = (Math.max(q.left, r.left) + Math.min(q.right, r.right)) / 2, y = (Math.max(q.top, r.top) + Math.min(q.bottom, r.bottom)) / 2, was = (box as HTMLElement).style.display; (box as HTMLElement).style.display = "none"; const t = document.elementFromPoint(x, y); (box as HTMLElement).style.display = was; if (t && !t.contains(p) && !p.contains(t)) continue; got.push(`${n.textContent.trim().slice(0, 30)} (${String(p.className).slice(0, 24)})`); } return got; };
      const look = () => {
        const b = [...document.querySelectorAll<HTMLElement>(".bc-bubble")].find((e) => e.getClientRects().length), out = [...document.querySelectorAll<HTMLElement>("canvas.boss-moment")].find((c) => c.getClientRects().length && getComputedStyle(c).visibility !== "hidden");
        const s = b && getComputedStyle(b), r = b?.getBoundingClientRect(), row = { text: b?.getAttribute("aria-label") ?? "", box: r ? R(r) : "", seen: !!s && s.visibility !== "hidden" && Number(s.opacity) > 0.05, cls: b?.className ?? "", o: s ? Number(s.opacity).toFixed(1) : "", out: !!out };
        const key = JSON.stringify(row); if (key !== last) { last = key; rows.push({ t: Math.round(performance.now() - t0), ...row, him: out ? R(out.getBoundingClientRect()) : "", past: r ? Math.max(0, Math.round(-r.left), Math.round(-r.top), Math.round(r.right - innerWidth), Math.round(r.bottom - innerHeight)) : 0, covers: r && row.seen ? covers(r, b!) : [] }); }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    try {
      await playBest(page, BEST);
      for (let i = 0, k = 0; i < 260 && k < 9; i++) { const o = await page.evaluate(() => { const r = (window as any).__lw.at(-1); return r?.out && r.seen; }); if (o) await page.screenshot({ path: `${OUT}/lw-${boss}${test.info().repeatEachIndex || ""}-${k++}--${v.id}.png`, scale: "css" }); await page.waitForTimeout(120); }
      await page.waitForTimeout(3000); await page.screenshot({ path: `${OUT}/lw-${boss}${test.info().repeatEachIndex || ""}-9--${v.id}.png`, scale: "css" });
    } catch (e) { errors.push(String(e).slice(0, 300)); await page.screenshot({ path: `${OUT}/lw-${boss}${test.info().repeatEachIndex || ""}-failed--${v.id}.png`, scale: "css" }); }
    writeFileSync(`${OUT}/leapwords-${boss}${test.info().repeatEachIndex || ""}--${v.id}--${THEME}.json`, JSON.stringify({ errors, rows: await page.evaluate(() => (window as any).__lw) }, null, 1)); await page.context().close();
  });
