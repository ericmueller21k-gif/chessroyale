import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * The numbers over the board in a computer's 50 v 50, with the widest ones a game can show put in, a shared place ("T34/50") and one of your own ("34/50"): the room from the last number to the board's clock, in px (under 0: on it).
 * STILLS_AT=1024x768,1280x720 for other windows. cfrow--<size>.json.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const ROWS = [["1", "50/50", "in 14 moves", "34/50", "+0.0", "+0.0"], ["4", "50/50", "in 11 moves", "34/50", "−2.5", "+2.0"], ["10", "50/50", "in 5 moves", "34/50", "+6.5", "+7.0"], ["14", "50/50", "34 v 34", "34/50", "+10.5", "+11.0"], ["15", "34/34", "in 10 moves", "24/34", "+10.5", "+11.0"], ["17", "34/34", "in 8 moves", "24/34", "+10.5", "+11.0"], ["35", "12/12", "in 4 moves", "10/12", "+20.5", "+21.0"], ["39", "4/4", "1 v 1 at move 43", "3/4", "+20.5", "+21.0"]];
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`the 50 v 50's numbers on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000); const page = await account(browser, v); await page.goto("/?debug&pace=quick&mode=crowd&rounds=6&clock=280&augments=0"); await page.getByRole("button", { name: "PLAY", exact: true }).click().catch(() => undefined); await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 90_000 }).toBe("play"); await page.waitForTimeout(700);
    if (!(await page.locator(".cf-row .cf-stat").count())) { writeFileSync(`${OUT}/cfrow--${v.id}.json`, JSON.stringify({ none: true })); return; }
    const out: any[] = []; for (const r of ROWS) for (const T of ["", "T"]) {
      out.push(await page.evaluate(([r, T]) => {
        const row = document.querySelector<HTMLElement>(".cf-row")!, live = row.querySelector<HTMLElement>(".hud")!, ghost = live.cloneNode(true) as HTMLElement; live.style.display = "none"; live.after(ghost); const S = [...ghost.querySelectorAll<HTMLElement>(".cf-stat")];
        S.forEach((s, i) => { const e = s.querySelector<HTMLElement>(".cf-val")!; if (i === 3) { const [a, b] = r![i]!.split("/"); e.innerHTML = `${T}<span>${a}</span><span class="muted">/${b}</span>`; } else e.textContent = r![i]!; });
        const ink = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, last = S.at(-1)!, right = Math.max(ink(last.querySelector("i")!).right, last.querySelector(".cf-val")!.getBoundingClientRect().right), pill = [...document.querySelectorAll<HTMLElement>(".board-area *")].filter((e) => /clock|pill|time/i.test(String(e.className)) && e.getClientRects().length).map((e) => ({ c: String(e.className), b: e.getBoundingClientRect() })).filter((x) => x.b.top < live.parentElement!.getBoundingClientRect().bottom + 6 && x.b.width > 30 && x.b.width < 160).sort((a, b) => a.b.left - b.b.left)[0];
        const o = { row: r!.join(" | "), T, n: S.length, px: getComputedStyle(ghost).fontSize, first: Math.round(ink(S[0]!).left - row.getBoundingClientRect().left), gap: pill ? Math.round((pill.b.left - right) * 10) / 10 : null, pill: pill?.c }; (window as any).__ghost = ghost; return o;
      }, [r, T] as const) as any);
      if ((r === ROWS[4] || r === ROWS[7] || r === ROWS[1]) && T) { const b = (await page.locator(".cf-row").boundingBox())!; await page.screenshot({ path: `${OUT}/cf-${ROWS.indexOf(r)}--${v.id}.png`, scale: "css", clip: { x: b.x, y: Math.max(0, b.y), width: b.width, height: 90 } }); }
      await page.evaluate(() => { (window as any).__ghost.remove(); document.querySelector<HTMLElement>(".cf-row > .hud")!.style.display = ""; });
    }
    writeFileSync(`${OUT}/cfrow--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
  });
