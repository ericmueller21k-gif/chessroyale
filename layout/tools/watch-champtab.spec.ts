import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { asSignedIn, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";

/**
 * The layout watch's check of the shop's Champions tab (PR #1606): the tab, eight champions in it, the odds, the preview and each of his
 * moves, the four tabs in a row, and the window resized with each window open against a fresh one. WATCH_NAMES="Goose,Reina": only those; STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/champtab");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const ONLY = process.env.STILLS_SIZES?.split(",");
const SIZES = SIX.filter((v) => !ONLY || ONLY.includes(v.id));

async function shoot(page: Page, screen: string, v: Viewport, extra: Record<string, unknown> = {}) {
  const f = `${OUT}/${screen}--${v.id}`;
  await page.screenshot({ path: `${f}.png`, scale: "css" });
  const p = await page.evaluate(() => ({ scrollX: document.documentElement.scrollWidth - innerWidth, scrollY: document.documentElement.scrollHeight - innerHeight }));
  writeFileSync(`${f}.json`, JSON.stringify({ screen, size: v.id, url: page.url(), page: p, watch: await watchMeasure(page), ...extra }, null, 1));
}
const openTab = async (b: Browser, v: Viewport, who: string) => {
  const page = await (await viewportContext(b, v)).newPage();
  await asSignedIn(page, who);
  await page.goto("/shop");
  await page.locator(".area-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
  await expect(page.locator(".ct-champion").first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(500);
  return page;
};
/** The boxes of everything that matters, and any words wider than their box. */
const boxes = (page: Page, sel: string) =>
  page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => {
    const b = e.getBoundingClientRect();
    return { el: (e.getAttribute("aria-label") || e.textContent || e.className.toString()).trim().slice(0, 28), x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), over: (e as HTMLElement).scrollWidth - (e as HTMLElement).clientWidth };
  }), sel);
const POP = ".shop-pop, [role=dialog], [role=dialog] h2, [role=dialog] button, .ct-stage, .ct-stage canvas, .ct-odds-lists, .ct-odds p";
/** His painted pixels on the screen right now, against his stage: how far they pass each side (above 0: cut off), and his frame's own edges. */
const reach = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>(".ct-stage canvas")!;
    const s = document.querySelector(".ct-stage")!.getBoundingClientRect();
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let [l, t, r, b] = [c.width, c.height, -1, -1];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 40) (l = Math.min(l, x)), (r = Math.max(r, x)), (t = Math.min(t, y)), (b = Math.max(b, y));
    const q = c.getBoundingClientRect();
    const k = q.width / c.width;
    return { left: s.left - (q.left + l * k), top: s.top - (q.top + t * k), right: q.left + (r + 1) * k - s.right, bottom: q.top + (b + 1) * k - s.bottom, frame: [l, t, c.width - 1 - r, c.height - 1 - b] };
  });

for (const v of SIZES) {
  test(`champtab on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(560_000);
    const page = await openTab(browser, v, `ct${THEME[0]}${v.width}`);
    // The tab, its foot, and the four tabs in a row on each of the shop's areas.
    await shoot(page, "ct-tab", v, { boxes: await boxes(page, ".area-tabs button, .ct-buy > *, .ct-champion, .ct-champion strong, .ct-champion canvas, .shop-wallet, .ct-row") });
    const rows: Record<string, unknown> = {};
    for (const t of ["Shop", "Crates", "Locker", "Champions"]) {
      await page.locator(".area-tabs").getByRole("tab", { name: t, exact: true }).click();
      await page.waitForTimeout(900);
      rows[t] = await boxes(page, ".area-tabs button");
      if (t !== "Champions") await shoot(page, `ct-row-${t.toLowerCase()}`, v);
    }
    await expect(page.locator(".ct-champion").first()).toBeVisible();
    // The odds, then the same window resized to every other size and back.
    await page.getByRole("button", { name: "Show odds" }).click();
    await page.waitForTimeout(400);
    const odds = page.getByRole("dialog", { name: "Champion odds" });
    const scroll = await page.evaluate(() => [...document.querySelectorAll(".ct-odds, .ct-odds *")].filter((e) => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight - e.clientHeight));
    await shoot(page, "ct-odds", v, { boxes: await boxes(page, POP), scroll });
    await odds.getByRole("button", { name: "OK" }).click();
    // Each champion's preview, each move, watched as it plays: how far he passes his stage.
    const names = await page.locator(".ct-champion strong").allTextContents();
    const past: Record<string, unknown> = {};
    for (const n of names.filter((x) => !process.env.WATCH_NAMES || process.env.WATCH_NAMES.split(",").includes(x))) {
      await page.getByRole("button", { name: new RegExp(`^Preview (the )?${n}$`) }).click();
      await page.waitForTimeout(500);
      const dlg = page.getByRole("dialog", { name: n });
      const slug = n.toLowerCase().replace(/ /g, "-");
      await shoot(page, `ct-preview-${slug}`, v, { boxes: await boxes(page, POP) });
      for (const m of ["Strike", "Play a move", "Last Stand", "Take the blows", "Fall", "Get up"]) {
        await dlg.getByRole("button", { name: m }).click();
        const most = { left: -999, top: -999, right: -999, bottom: -999 } as Record<string, number>;
        const least = [999, 999, 999, 999];
        const end = Date.now() + (m === "Last Stand" || m === "Take the blows" ? 2600 : 1900);
        let shot = false;
        while (Date.now() < end) {
          const now = await reach(page);
          for (const s of ["left", "top", "right", "bottom"] as const) most[s] = Math.max(most[s]!, Math.round(now[s]));
          now.frame.forEach((f, i) => (least[i] = Math.min(least[i]!, f)));
          if (!shot && Date.now() > end - (m === "Last Stand" ? 2350 : 1300)) (shot = true), await shoot(page, `ct-${slug}-${m.toLowerCase().replace(/ /g, "")}`, v);
          await page.waitForTimeout(30);
        }
        past[`${n} ${m}`] = { ...most, frameLeft: least };
      }
      await dlg.getByRole("button", { name: "Swap colors" }).click();
      await dlg.getByRole("button", { name: "Close" }).click();
    }
    // Eight champions, as the row will be: today's cells copied, with the longest names.
    await page.evaluate(() => {
      const row = document.querySelector(".ct-row")!;
      const real = [...row.children] as HTMLElement[];
      const more = ["Storm Wizard", "God Queen", "Bunny", "Baboon", "Goose", "Reina", "Storm Wizard", "Ninja"];
      for (let i = row.children.length; i < 8; i++) {
        const from = real[i % real.length]!;
        const c = from.cloneNode(true) as HTMLElement;
        c.querySelector("canvas")!.getContext("2d")!.drawImage(from.querySelector("canvas")!, 0, 0);
        c.querySelector("strong")!.textContent = more[i]!;
        row.append(c);
      }
    });
    await page.waitForTimeout(400);
    await shoot(page, "ct-eight", v, { boxes: await boxes(page, ".ct-champion, .ct-champion strong") });
    await page.evaluate(() => scrollTo(0, 99999));
    await page.waitForTimeout(300);
    await shoot(page, "ct-eight-end", v);
    writeFileSync(`${OUT}/facts--${v.id}.json`, JSON.stringify({ rows, past }, null, 1));
  });
}
if (THEME === "light")
  for (const [a, b] of [["phone", "laptop"], ["laptop", "phone"], ["laptop", "small window"], ["desktop", "eric laptop"], ["small window", "laptop"], ["tablet", "tablet across"], ["tablet across", "tablet"], ["small phone", "big phone"]] as const)
    test(`champtab resized ${a} to ${b}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const from = SIX.find((s) => s.label.startsWith(`${a} `) && s.id.startsWith(`${a.replace(/ /g, "-")}-${/\d/.exec(s.id)?.[0]}`))!;
      const to = SIX.find((s) => s.label.startsWith(`${b} `) && s.id.startsWith(`${b.replace(/ /g, "-")}-${/\d/.exec(s.id)?.[0]}`))!;
      // (The new size on the first page's own kind of screen, so only the size differs.)
      const kind = { ...to, phone: from.phone, scale: from.scale };
      const one = await openTab(browser, from, `rs${from.width}`);
      const two = await openTab(browser, kind, `rf${to.width}`);
      const out: Record<string, unknown> = {};
      const TAB = ".area-tabs button, .ct-buy > *, .ct-champion, .ct-champion strong, .ct-champion canvas";
      const look = async (what: string, sel: string) => {
        await one.setViewportSize({ width: to.width, height: to.height });
        await one.waitForTimeout(700);
        const [x, y] = [await boxes(one, sel), await boxes(two, sel)];
        const diff = x.flatMap((q, i) => (y[i] && ["x", "y", "w", "h"].every((k) => Math.abs((q as any)[k] - (y[i] as any)[k]) <= 1) ? [] : [{ resized: q, fresh: y[i] ?? null }]));
        out[what] = x.length === y.length && !diff.length ? "same" : { n: [x.length, y.length], diff };
        await one.screenshot({ path: `${OUT}/rs-${what}--${from.id}--${to.id}.png`, scale: "css" });
        await two.screenshot({ path: `${OUT}/rs-${what}--${from.id}--${to.id}-fresh.png`, scale: "css" });
        await one.setViewportSize({ width: from.width, height: from.height });
        await one.waitForTimeout(400);
      };
      await look("tab", TAB);
      for (const p of [one, two]) await p.getByRole("button", { name: "Show odds" }).click();
      await look("odds", POP);
      for (const p of [one, two]) await p.getByRole("dialog").getByRole("button", { name: "OK" }).click();
      for (const p of [one, two]) await p.getByRole("button", { name: "Preview the Ninja" }).click();
      await one.waitForTimeout(400);
      await look("preview", POP);
      writeFileSync(`${OUT}/resize--${from.id}--${to.id}.json`, JSON.stringify(out, null, 1));
    });
