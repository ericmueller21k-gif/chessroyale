import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { bossAloneFromHome, tapInTown, test, type TownThing } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * Do taps land where they look? A boss battle's board (each of your pieces tapped, then one dragged), the town (a boss's home), the
 * dungeon's maze through its gate, and the Handbook and Settings scrolled. STILLS_OUT, STILLS_SIZES, STILLS_THEME, WATCH_CASES="board,town,dungeon,scroll".
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = (process.env.STILLS_SIZES ?? "tablet-across-1024x768").split(",");
const WANT = (process.env.WATCH_CASES ?? "board,town,dungeon,scroll").split(",");
type V = (typeof SIX)[number];
const tap = (p: Page, v: V, x: number, y: number) => (v.phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
const shot = (p: Page, n: string, v: V) => p.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
const CASES: Record<string, (page: Page, v: V, out: Record<string, unknown>) => Promise<void>> = {
  board: async (page, v, out) => {
    await page.goto("/?nolanding&debug&clock=60&laststand=0&boss=tiger");
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
    await page.waitForTimeout(1500);
    const facts = () => page.evaluate(() => {
      const b = document.querySelector(".hb-board")!.getBoundingClientRect(), s = document.querySelector(".hb-board square.selected")?.getBoundingClientRect();
      return { b: [b.left, b.top, b.width] as const, at: s ? [Math.round((s.left - b.left) / (b.width / 8)), Math.round((s.top - b.top) / (b.width / 8))] : null };
    });
    const { b } = await facts(), q = b[2] / 8, wrong: unknown[] = [];
    let n = 0;
    for (const row of [6, 7]) for (let c = 0; c < 8; c++) for (const [fx, fy] of [[0.5, 0.5], [0.12, 0.12], [0.88, 0.88]] as const) {
      await tap(page, v, b[0] + (c + fx) * q, b[1] + (row + fy) * q);
      await page.waitForTimeout(40);
      const { at } = await facts();
      n++;
      if (!at || at[0] !== c || at[1] !== row) wrong.push({ c, row, fx, at });
      await tap(page, v, b[0] + 0.5 * q, b[1] + 3.5 * q);
      await page.waitForTimeout(40);
    }
    out.taps = n; out.wrong = wrong; out.box = b;
    await tap(page, v, b[0] + 4.5 * q, b[1] + 6.5 * q);
    await tap(page, v, b[0] + 4.5 * q, b[1] + 4.5 * q);
    await page.waitForTimeout(900);
    out.pawnMoved = await page.evaluate(() => (window as any).match?.sans?.slice?.(0, 2) ?? document.querySelector(".movelist, .moves")?.textContent?.slice(0, 60) ?? null);
    await shot(page, "taps-board", v);
  },
  town: async (page, v, out) => {
    await page.goto("/town?debug");
    await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-you", /,/, { timeout: 60_000 });
    await page.waitForTimeout(1500);
    await tapInTown(page, "boss" as TownThing, "tiger" as never, page.locator(".town-card").first());
    await page.waitForTimeout(600);
    await shot(page, "taps-town", v);
    out.town = await page.locator(".town-card").filter({ visible: true }).first().innerText();
  },
  dungeon: async (page, v, out) => {
    await page.goto("/dungeon-tokens");
    await page.waitForTimeout(6000);
    await shot(page, "taps-dungeon", v);
    out.dungeon = await watchMeasure(page);
    out.dungeonUrl = page.url();
  },
  scroll: async (page, v, out) => {
    for (const [n, path] of [["handbook", "/handbook"], ["settings", "/settings"]] as const) {
      await page.goto(`${path}?nolanding`);
      await page.waitForTimeout(1200);
      await page.mouse.move(v.phone ? 680 : v.width / 2, v.phone ? 500 : v.height / 2);
      await page.evaluate(() => { document.body.scrollTop = 1500; window.scrollTo(0, 1500); });
      await page.waitForTimeout(700);
      await shot(page, `scrolled-${n}`, v);
      out[n] = await page.evaluate(() => ({ body: document.body.scrollTop, win: scrollY, fixed: [...document.querySelectorAll<HTMLElement>("body *")].filter((e) => getComputedStyle(e).position === "fixed" && e.offsetWidth).map((e) => [String(e.className).slice(0, 30), ...(({ left, top, right, bottom }) => [left, top, right, bottom].map(Math.round))(e.getBoundingClientRect())]).slice(0, 12) }));
    }
  },
};
test.describe.configure({ mode: "parallel" });
for (const c of WANT) for (const v of SIX.filter((s) => ONLY.includes(s.id)))
  test(`${c} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const page = await (await viewportContext(browser, v)).newPage();
    page.setDefaultTimeout(20_000);
    await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
    const out: Record<string, unknown> = {};
    try { await CASES[c]!(page, v, out); } finally { writeFileSync(`${OUT}/taps-${c}--${v.id}.json`, JSON.stringify(out)); }
  });
