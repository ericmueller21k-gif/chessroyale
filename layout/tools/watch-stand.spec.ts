import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { bossAloneFromHome, submitMove, test } from "../../e2e/helpers.ts";
import { yourMove } from "../../e2e/boss-battle.ts";
import { LAST_STAND } from "../../packages/chess/src/boss-timing.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * A champion's Last Stand on the a- and h-files, moment by moment with the page's clock standing still: a picture of the board and its edges
 * each time, and whether the figure passes the window. WATCH_CHAMPION=reina,storm-wizard,goose,god-king; STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const WHO = (process.env.WATCH_CHAMPION ?? "god-king").split(",");
const L = LAST_STAND;
const AT = [L.fallAt + 120, L.crashAt + 40, L.crashAt + 250, L.crashAt + 800, L.slideAt + 250, L.slashAt + 200, L.slashAt + 700, L.slashAt + 1300, L.staggerAt + 150, L.collapseAt + 120, L.collapseAt + 400, L.collapseAt + 800].map(Math.round);
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  for (const who of WHO)
    test(`stand of ${who} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000);
      const page = await (await viewportContext(browser, v)).newPage();
      const out: Record<string, unknown> = {};
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript(() => {
        const w = window as any, real = Date.now.bind(Date);
        w.__hold = null;
        Date.now = () => w.__hold ?? real();
        const look = () => { const e = document.querySelector<HTMLElement>(".last-stand"); if (e && w.__hold === null) { w.__start = Number(e.dataset.start); w.__hold = real(); } requestAnimationFrame(look); };
        requestAnimationFrame(look);
      });
      for (const mv of ["a2a4", "h2h4"]) {
        await page.goto(`/?debug&nolanding&laststand=1&clock=60&boss=gingerbread${who === "god-king" ? "" : `&champion=${who}`}`);
        await bossAloneFromHome(page);
        await yourMove(page, { timeout: 60_000 });
        await page.waitForTimeout(600);
        await submitMove(page, mv);
        await expect.poll(() => page.evaluate(() => (window as any).__hold !== null), { timeout: 40_000, intervals: [50] }).toBe(true);
        for (const ms of AT) {
          await page.evaluate((d) => new Promise<void>((r) => { const w = window as any; w.__hold = w.__start + d; requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r()))); }), ms);
          await page.waitForTimeout(60);
          const m = await page.evaluate(() => {
            const b = document.querySelector(".board-wrap")!.getBoundingClientRect();
            // (The figure as painted: the pixels its canvas has, on the page.)
            const c = document.querySelector<HTMLCanvasElement>(".ls-god canvas");
            let fig: number[] | null = null;
            if (c?.width) {
              const q = c.getBoundingClientRect(), d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
              let [x0, y0, x1, y1] = [c.width, c.height, -1, -1];
              for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
              if (x1 >= 0) fig = [q.left + (x0 / c.width) * q.width, q.top + (y0 / c.height) * q.height, q.left + ((x1 + 1) / c.width) * q.width, q.top + ((y1 + 1) / c.height) * q.height].map(Math.round);
              if (fig && c.style.transform.includes("-1")) fig.push(-1);
            }
            const status = [...document.querySelectorAll<HTMLElement>(".boss-dock-status, .boss-dock-status *")].filter((e) => e.offsetWidth && getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1).map((e) => `${e.innerText} (${e.scrollWidth - e.clientWidth} px)`)[0] ?? null;
            return { board: [b.left, b.top, b.right, b.bottom].map(Math.round), fig, win: [innerWidth, innerHeight], past: fig && Math.max(0, -fig[0]!, fig[2]! - innerWidth, fig[3]! - innerHeight), statusCut: status, text: document.querySelector<HTMLElement>(".boss-dock-status")?.innerText.replace(/\s+/g, " ") };
          });
          out[`${mv} ${ms}`] = m;
          const [x0, y0, x1, y1] = m.board as [number, number, number, number], pad = Math.round((x1 - x0) / 8);
          const X = Math.max(0, x0 - pad), Y = Math.max(0, y0 - pad);
          await page.screenshot({ path: `${OUT}/ls-${who}-${mv}-${String(ms).padStart(5, "0")}--${v.id}.png`, scale: "css", clip: { x: X, y: Y, width: Math.min(v.width, x1 + pad) - X, height: Math.min(v.height, y1 + pad) - Y } });
        }
      }
      writeFileSync(`${OUT}/ls-${who}--${v.id}.json`, JSON.stringify({ errors, ...out }, null, 1));
      await page.context().close();
    });
