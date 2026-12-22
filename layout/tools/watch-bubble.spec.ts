import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, bossAloneFromHome, pickMove, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";

/**
 * The God King's opening line, frame by frame: several battles begun at each size, his bubble's box recorded on every frame it shows, and a
 * picture taken when any of it is past the window's edge. WATCH_LASTSTAND: with a first move that brings his Last Stand while he speaks. STILLS_OUT, STILLS_SIZES, STILLS_THEME; WATCH_TIMES battles a size (4). WATCH_CHAMPION=ninja, any champion.
 * `sizes` lists every width and height the box had while the line was up (more than one: it changed as the words were typed).
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const TIMES = Number(process.env.WATCH_TIMES ?? 4);
const LAST = !!process.env.WATCH_LASTSTAND;
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`bubble on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(60_000 + TIMES * 45_000);
    const all: unknown[] = [];
    for (let i = 0; i < TIMES; i++) {
      const page = await (await viewportContext(browser, v)).newPage();
      await asAdmin(page);
      await page.addInitScript(() => {
        localStorage.setItem("hunchess.tutorial.dismissed", "1");
        const log: Record<string, { text: string; frames: number; off: number; worst: number; first: number; last: number; box: number[]; sizes: string[] }> = {};
        (window as any).__bub = log;
        const tick = () => {
          for (const e of document.querySelectorAll<HTMLElement>(".gk-bubble")) {
            const r = e.getBoundingClientRect();
            const s = getComputedStyle(e);
            if (!r.width || s.visibility === "hidden" || Number(s.opacity) < 0.05) continue;
            const text = e.getAttribute("aria-label") || e.textContent || "";
            const past = Math.max(-r.left, -r.top, r.right - innerWidth, r.bottom - innerHeight, 0);
            const l = (log[text] ??= { text, frames: 0, off: 0, worst: 0, first: performance.now(), last: 0, box: [], sizes: [] });
            const now = `${Math.round(e.offsetWidth)}x${Math.round(e.offsetHeight)}`; if (l.sizes.at(-1) !== now) l.sizes.push(now);
            l.frames++;
            l.last = performance.now();
            if (past > 0.5) l.off++;
            if (past >= l.worst) (l.worst = Math.round(past)), (l.box = [r.left, r.top, r.width, r.height].map(Math.round));
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await page.goto("/?nolanding&debug&pace=quick&clock=60&" + (LAST ? "boss=1600&laststand=1" : "laststand=0") + (process.env.WATCH_CHAMPION ? `&champion=${process.env.WATCH_CHAMPION}` : ""));
      await bossAloneFromHome(page);
      await expect.poll(() => page.evaluate(() => Object.keys((window as any).__bub).length), { timeout: 40_000, intervals: [50] }).toBeGreaterThan(0);
      if (LAST) {
        await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
        const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
        await submitMove(page, pickMove(fen, { byName: true }), fen);
        await page.getByRole("alert", { name: /The God King's Last Stand/ }).waitFor({ timeout: 40_000 });
      }
      for (let k = 0; k < 10; k++) {
        const off = await page.evaluate(() => Object.values((window as any).__bub).some((l: any) => l.off > 0));
        if (off || k === 4) await page.screenshot({ path: `${OUT}/bubble-${i}${off ? "-off" : ""}--${v.id}.png`, scale: "css" });
        if (off) break;
        await page.waitForTimeout(300);
      }
      await page.waitForTimeout(2500);
      all.push(await page.evaluate(() => Object.values((window as any).__bub)));
      await page.context().close();
    }
    writeFileSync(`${OUT}/bubble--${v.id}.json`, JSON.stringify(all, null, 1));
    console.log(v.id, JSON.stringify(all));
  });
