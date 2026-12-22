import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";

/** The layout watch's check of the champion opening (PR #1615): its moments as it plays, skipped at five moments, reduced motion, resized
 *  halfway, and opened from Settings. Every part against the window, and the end against a fresh one. */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/champopen");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const ONLY = process.env.STILLS_SIZES?.split(",");
const SIZES = SIX.filter((v) => !ONLY || ONLY.includes(v.id));
type Box = { el: string; x: number; y: number; w: number; h: number; op: number };
const SEL = ".cho, .cho-stage, .cho-lid, .cho-champ canvas, .cho-name, .cho-color, .cho-chance, .cho-done";
const boxes = (page: Page): Promise<Box[]> =>
  page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => {
    const b = e.getBoundingClientRect();
    return { el: e.className.toString().split(" ")[0] || e.tagName, x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), op: +getComputedStyle(e).opacity };
  }), SEL);
/** WATCH_OPEN="baboon:stained-glass,bunny:inferno": whom to open; the first is skipped, resized and seen with reduced motion too. */
const OPEN = (process.env.WATCH_OPEN ?? "storm-wizard:stained-glass,ninja:inferno").split(",").map((w) => [w, w.split(":")[0]!] as const);
const FIRST = OPEN[0]![0];
const start = async (b: Browser, v: Viewport, who: string, extra = {}) => {
  const page = await (await viewportContext(b, v, extra)).newPage();
  await page.goto(`/?champion-open=${who}`);
  await page.locator(".cho.ready").waitFor({ timeout: 40_000 });
  return page;
};
/** What stands past the window's edges at the end: his frame's empty border may, his words and Done never. */
const past = (all: Box[], W: number, H: number) => all.filter((b) => !/cho$|cho-stage|cho-lid/.test(b.el) && (b.x < 0 || b.y < 0 || b.x + b.w > W || b.y + b.h > H));
const near = (a: Box[], b: Box[]) => a.length === b.length && a.every((q, i) => ["x", "y", "w", "h"].every((k) => Math.abs((q as any)[k] - (b[i] as any)[k]) <= 1) && Math.abs(q.op - b[i]!.op) < 0.05);

for (const v of SIZES) {
  test(`opening on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(200_000);
    const facts: Record<string, unknown> = {};
    const size = (p: Page) => p.evaluate(() => [innerWidth, innerHeight] as const);
    let end: Box[] = [];
    for (const [who, tag] of OPEN) {
      const page = await start(browser, v, who);
      const t0 = Date.now();
      for (const [at, n] of [[1250, "stir"], [2150, "lift"], [2800, "lit"], [3300, "strike"], [5400, "end"]] as const) {
        await page.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
        await page.screenshot({ path: `${OUT}/co-${tag}-${n}--${v.id}.png`, scale: "css" });
      }
      const all = await boxes(page);
      if (who === FIRST) end = all;
      const [W, H] = await size(page);
      facts[tag] = { end: all, past: past(all, W, H), window: [W, H], scroll: await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]) };
      await page.context().close();
    }
    // Skipped at five moments: each ends as the whole one does.
    const skips: Record<string, unknown> = {};
    for (const at of [250, 1300, 2050, 2700, 3400]) {
      const page = await start(browser, v, FIRST);
      await page.waitForTimeout(at);
      const [W, H] = await size(page);
      await page.mouse.click(W / 2, H / 4);
      await page.waitForTimeout(700);
      const all = await boxes(page);
      skips[at] = near(all, end) ? "same" : { all };
      if (at === 1300) await page.screenshot({ path: `${OUT}/co-skipped--${v.id}.png`, scale: "css" });
      await page.context().close();
    }
    const still = await start(browser, v, FIRST, { reducedMotion: "reduce" });
    await still.waitForTimeout(400);
    await still.screenshot({ path: `${OUT}/co-reduced-early--${v.id}.png`, scale: "css" });
    await still.waitForTimeout(5000);
    await still.screenshot({ path: `${OUT}/co-reduced--${v.id}.png`, scale: "css" });
    const r = await boxes(still);
    writeFileSync(`${OUT}/facts--${v.id}.json`, JSON.stringify({ ...facts, skips, reduced: near(r, end) ? "same" : r }, null, 1));
  });
  test(`opening from settings on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await (await viewportContext(browser, v)).newPage();
    await asAdmin(page);
    await page.goto("/settings");
    const go = page.getByTestId("champion-open-try");
    await go.scrollIntoViewIfNeeded({ timeout: 30_000 });
    await page.screenshot({ path: `${OUT}/co-settings--${v.id}.png`, scale: "css" });
    await go.click();
    await page.locator(".cho.ready").waitFor({ timeout: 40_000 });
    await page.waitForTimeout(5200);
    await page.screenshot({ path: `${OUT}/co-over--${v.id}.png`, scale: "css" });
    const all = await boxes(page);
    const [W, H] = await page.evaluate(() => [innerWidth, innerHeight] as const);
    await page.locator(".cho-done").click({ timeout: 5000 });
    await expect(page.locator(".cho")).toHaveCount(0);
    writeFileSync(`${OUT}/settings--${v.id}.json`, JSON.stringify({ end: all, past: past(all, W, H) }, null, 1));
  });
}
if (THEME === "light")
  for (const [a, b] of [["phone-390x844", "laptop-1366x768"], ["laptop-1366x768", "phone-390x844"], ["desktop-1920x1080", "small-window-900x700"], ["tablet-768x1024", "tablet-across-1024x768"], ["tablet-across-1024x768", "tablet-768x1024"], ["small-window-900x700", "eric-laptop-1536x730"]] as const)
    test(`opening resized ${a} to ${b}`, async ({ browser }) => {
      const [from, to] = [a, b].map((i) => SIX.find((s) => s.id === i)!) as [Viewport, Viewport];
      const out: Record<string, unknown> = {};
      const fresh = await start(browser, { ...to, phone: from.phone, scale: from.scale }, FIRST);
      for (const at of [900, 2100, 3000, 5200]) {
        const page = await start(browser, from, FIRST);
        await page.waitForTimeout(at);
        await page.setViewportSize({ width: to.width, height: to.height });
        await page.waitForTimeout(Math.max(700, 5400 - at));
        const [x, y] = [await boxes(page), await boxes(fresh)];
        out[at] = near(x, y) ? "same" : { x, y };
        if (at === 2100) await page.screenshot({ path: `${OUT}/co-rs--${a}--${b}.png`, scale: "css" });
        await page.context().close();
      }
      writeFileSync(`${OUT}/resize--${a}--${b}.json`, JSON.stringify(out, null, 1));
    });
