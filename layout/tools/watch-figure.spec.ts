import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { bossAloneFromHome, submitMove, test } from "../../e2e/helpers.ts";
import { yourMove } from "../../e2e/boss-battle.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * A champion's drawn figure in the dock, every frame from his arrival through a Strike, a Play move, a Last Stand and his rise: how many of
 * his painted pixels lie over the clock, over the turn line and over your own pawn, and how far they pass the window. Pictures about every 120 ms.
 * WATCH_CHAMPION="god-queen,god-king" (compare one with the other); STILLS_OUT, STILLS_SIZES, STILLS_THEME. figure--<who>--<size>.json; figure-report.py <folder>.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const WHO = (process.env.WATCH_CHAMPION ?? "god-queen,god-king").split(",");
test.describe.configure({ mode: "parallel" });
const watch = () => {
  const w = window as any; w.__part = "arrival"; w.__fig = {};
  const text = (s: string) => { const e = document.querySelector(s); if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.width ? b : null; };
  const look = () => {
    requestAnimationFrame(look);
    const c = document.querySelector<HTMLCanvasElement>(".gk-canvas"); if (!c?.width) return;
    const q = c.getBoundingClientRect(); if (!q.width || Number(getComputedStyle(c.closest(".gk-unit") ?? c).opacity) < 0.1) return;
    let d: Uint8ClampedArray; try { d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; } catch { return; }
    const spots: Record<string, DOMRect | null> = { clock: text(".dk-clock .dk-time") ?? text(".dk-clock"), line: text(".dk-text"), pawn: document.querySelector(".you-pawn")?.getBoundingClientRect() ?? null };
    const over: Record<string, number> = { clock: 0, line: 0, pawn: 0 }; const kx = q.width / c.width, ky = q.height / c.height; let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 90) {
      const X = q.left + (x + 0.5) * kx, Y = q.top + (y + 0.5) * ky; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
      for (const k in spots) { const b = spots[k]; if (b && X > b.left && X < b.right && Y > b.top && Y < b.bottom) over[k]! += kx * ky; }
    }
    if (x1 < 0) return;
    const past = Math.max(0, -x0, -y0, x1 - innerWidth, y1 - innerHeight), p = (w.__fig[w.__part] ??= { frames: 0, clock: 0, clockFrames: 0, line: 0, lineFrames: 0, pawn: 0, past: 0, box: [1e9, 1e9, -1e9, -1e9] });
    // (The canvas's own edge: pixels painted on its last row or column are cut there.)
    let edge = 0; for (let y = 0; y < c.height; y++) { if (d[(y * c.width) * 4 + 3]! > 90) edge++; if (d[(y * c.width + c.width - 1) * 4 + 3]! > 90) edge++; }
    p.edge = Math.max(p.edge ?? 0, edge);
    p.frames++; if (over.clock! > 1) p.clockFrames++; if (over.line! > 1) p.lineFrames++;
    for (const k of ["clock", "line", "pawn"]) p[k] = Math.max(p[k], Math.round(over[k]!));
    p.past = Math.max(p.past, Math.round(past)); p.box = [Math.min(p.box[0], x0), Math.min(p.box[1], y0), Math.max(p.box[2], x1), Math.max(p.box[3], y1)].map(Math.round);
    p.anims = [...new Set([...(p.anims ?? []), document.querySelector("[data-anim]")?.getAttribute("data-anim")])];
    w.__now = { clock: Math.round(over.clock!), past: Math.round(past) };
  };
  requestAnimationFrame(look);
};
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  for (const who of WHO)
    test(`figure of ${who} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000);
      const page = await (await viewportContext(browser, v)).newPage();
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME); await page.addInitScript(watch);
      const film = async (part: string, ms: number, act: () => Promise<unknown>) => {
        await page.evaluate((p) => ((window as any).__part = p), part); await act();
        const t0 = Date.now(); let worst = 0;
        while (Date.now() - t0 < ms) {
          const n = await page.evaluate(() => (window as any).__now ?? { clock: 0, past: 0 }); const bad = n.clock + n.past;
          const shot = await page.screenshot({ scale: "css" }); const m = await page.evaluate(() => (window as any).__now ?? { clock: 0, past: 0 });
          if (bad > worst || worst === 0) { worst = Math.max(worst, Math.min(bad, m.clock + m.past), 0.5); writeFileSync(`${OUT}/f-${who}-${part}--${v.id}.png`, shot); }
          await page.waitForTimeout(40);
        }
      };
      await page.goto(`/?debug&nolanding&laststand=1&clock=60&boss=gingerbread${who === "god-king" ? "" : `&champion=${who}`}`);
      await bossAloneFromHome(page); await yourMove(page, { timeout: 60_000 }); await page.waitForTimeout(800);
      await film("strike", 4500, () => page.evaluate(() => (window as any).match.callKing(true)));
      await yourMove(page, { timeout: 60_000 });
      await film("play", 5500, () => page.evaluate(() => (window as any).match.callKing(false)));
      await yourMove(page, { timeout: 60_000 });
      const mv = await page.evaluate(() => (window as any).match.phase.board?.fen ?? null);
      if (mv) { const { legalMoves } = await import("@chessroyale/chess"); await film("stand", 13_000, () => submitMove(page, legalMoves(mv).find((m: any) => String(m.uci ?? m).startsWith("h2")) as any)); }
      const out = await page.evaluate(() => (window as any).__fig);
      writeFileSync(`${OUT}/figure--${who}--${v.id}.json`, JSON.stringify(out, null, 1));
      console.log(who, v.id, JSON.stringify(out));
      expect(Object.keys(out).length).toBeGreaterThan(2);
      await page.context().close();
    });
