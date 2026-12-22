import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Browser, type Page } from "@playwright/test";
import { asAdmin, bossAloneFromHome, chatTyper, named, openBossRaid, soloFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * The matches with the window changed while they're open: one page opens each match at the first size, stays in the same turn, and goes through the
 * others. It saves the same names as watch-matches (m-boss-first, m-raid-first, m-crowd-pick, m-duel-start, m-squads-pairs), so
 * `good.py check <this run> 4 <a watch-matches run>` lists what differs from a fresh opening.
 * (The page keeps the first window's pixel ratio, so a board that snaps to whole pixels is up to 5 px off a fresh one at 1536 x 730's 1.25.) WATCH_CASES picks matches, -g "tablet" the device.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const LONG = "WWMWWMWWMWWMWWMW"; // the same names as watch-matches
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase?.kind ?? "none").catch(() => "none");
const size = (id: string) => SIX.find((s) => s.id.startsWith(id))!;
const WAYS: Record<string, Viewport[]> = {
  computer: [size("desktop"), size("small-window"), size("laptop"), size("eric-laptop"), size("small-window"), size("desktop")],
  tablet: [size("tablet-768"), size("tablet-across"), size("tablet-768")],
};
const open = async (b: Browser, v: Viewport, name = LONG) => {
  const page = await (await viewportContext(b, v)).newPage();
  await named(page, name);
  await page.addInitScript((t) => { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("brc.theme", t); }, THEME);
  return page;
};
const CASES: Record<string, (b: Browser, v: Viewport) => Promise<[Page, string]>> = {
  boss: async (b, v) => {
    const p = await open(b, v);
    await asAdmin(p);
    await p.goto("/?nolanding&debug&pace=quick&clock=60&laststand=0&boss=tiger");
    await bossAloneFromHome(p);
    await expect.poll(() => phase(p), { timeout: 90_000 }).toBe("play");
    return [p, "m-boss-first"];
  },
  raid: async (b, v) => {
    const p = await open(b, v);
    await asAdmin(p);
    await p.goto("/?nolanding&debug&pace=quick&clock=60&laststand=0&boss=gardener");
    await openBossRaid(p);
    await p.getByRole("button", { name: /^Play with bots/ }).click();
    await expect.poll(() => phase(p), { timeout: 120_000 }).toBe("play");
    return [p, "m-raid-first"];
  },
  crowd: async (b, v) => {
    const p = await open(b, v);
    await p.goto("/?nolanding&debug&pace=quick&mode=crowd&rounds=2&clock=60&augments=0");
    await soloFromHome(p);
    await expect.poll(() => phase(p), { timeout: 120_000 }).toBe("play");
    return [p, "m-crowd-pick"];
  },
  duel: async (b, v) => {
    const pool = `lw${Math.random().toString(36).slice(2, 8)}`;
    const ps = [await open(b, v), await open(b, v, "MWMMWMMWMMWMMWMM")] as const;
    for (const p of ps) { await p.goto("/?nolanding"); await chatTyper(p); }
    for (const p of ps) await p.goto(`/1v1?nolanding&debug&pool=${pool}`);
    await expect(ps[0].locator(".dv-status")).toBeVisible({ timeout: 60_000 });
    return [ps[0], "m-duel-start"];
  },
  squads: async (b, v) => {
    const p = await open(b, v);
    await p.goto("/squads/test/pairs?nolanding&debug&clock=60,0,3,0");
    await p.getByRole("button", { name: "Skip votes" }).click({ timeout: 40_000 });
    await expect(p.locator(".sq-game")).toBeVisible({ timeout: 30_000 });
    await p.waitForTimeout(900);
    return [p, "m-squads-pairs"];
  },
};
test.describe.configure({ mode: "parallel" });
for (const c of (process.env.WATCH_CASES ?? Object.keys(CASES).join(",")).split(","))
  for (const [device, steps] of Object.entries(WAYS))
    test(`rematch ${c} on a ${device} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000);
      const [page, screen] = await CASES[c]!(browser, steps[0]!);
      await page.waitForTimeout(600);
      for (const v of steps.slice(1)) {
        await page.setViewportSize({ width: v.width, height: v.height });
        await page.waitForTimeout(1200);
        const f = `${OUT}/${screen}--${v.id}`;
        await page.screenshot({ path: `${f}.png`, scale: "css" });
        writeFileSync(`${f}.json`, JSON.stringify({ screen, size: v.id, phase: await phase(page), watch: await watchMeasure(page) }, null, 1));
      }
      await page.context().close();
    });
