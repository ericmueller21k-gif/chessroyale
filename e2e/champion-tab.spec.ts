import { expect } from "@playwright/test";
import { CHAMPION_LINES, CHROMAS, SHOP } from "@chessroyale/core";
import { CHAMPION_VOICES, DEFAULT_CHAMPION } from "../packages/app/src/characters/champion-voices.js";
import { asSignedIn, expectSameBoxes, test } from "./helpers.js";

/**
 * The shop's Champions tab (Eric, Dec 21; docs/areas/shop.md): "Loading champions" alone until its files are here, then the buy,
 * every champion under his name with one of them moving now and then, the odds from the lists, and the preview: his moves, his two colors,
 * and Back or a tap outside closing it, one step. (A figure's canvas says the move he's in: `data-move`.)
 */
const NAMES = Object.entries(CHAMPION_VOICES).filter(([id]) => id !== DEFAULT_CHAMPION).map(([, v]) => v.title);

test("the Champions tab: loading, the display, the odds, a champion's preview, his colors and Back (Dec 21)", async ({ page }) => {
  await asSignedIn(page, "champtab");
  // (The tab's chunk held, so its loading shows for as long as this looks.)
  let letGo = () => {};
  const held = new Promise<void>((r) => (letGo = r));
  await page.route(/\/assets\/ChampionsTab-[^/]*\.js/, async (route) => (await held, route.continue()));
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  const loading = page.getByText("Loading champions", { exact: true });
  await expect(loading).toBeVisible();
  await expect(page.getByText("One random champion")).toHaveCount(0);
  await expect(page.locator(".ct-champion")).toHaveCount(0);
  // (The page's frames held: the display waits for none of them, however slow the device, Dec 22.)
  await page.evaluate(() => {
    const w = window as any;
    const raf = window.requestAnimationFrame;
    const later: FrameRequestCallback[] = [];
    window.requestAnimationFrame = (f) => (later.push(f), -1);
    w.__framesOn = () => ((window.requestAnimationFrame = raf), later.forEach((f) => raf(f)));
  });
  letGo();

  // Everyone at once, whole: every figure drawn, inside the page, and nothing moves around them after.
  const cells = page.locator(".ct-champion");
  await expect(cells).toHaveCount(NAMES.length);
  await expect(loading).toHaveCount(0);
  expect((await cells.locator("strong").allTextContents()).sort()).toEqual([...NAMES].sort());
  const drawn = await cells.locator("canvas").evaluateAll((all) => (all as HTMLCanvasElement[]).map((c) => c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 0)));
  expect(drawn).toEqual(NAMES.map(() => true));
  await page.evaluate(() => (window as any).__framesOn());
  const boxes = () => page.locator(".ct-buy, .ct-champion, .area-tabs").evaluateAll((els) => els.map((e) => (({ x, y, width, height }) => ({ x, y, width, height }))(e.getBoundingClientRect())));
  const before = await boxes();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // No move of any champion can reach a name, his own or a neighbor's: the whole frame each is drawn on stays clear of them all.
  const covered = await page.locator(".champions-tab").evaluate((tab) => {
    const [figures, names] = ["canvas", "strong"].map((s) => [...tab.querySelectorAll(`.ct-champion ${s}`)].map((e) => e.getBoundingClientRect()));
    return figures!.flatMap((f) => names!.filter((n) => f.left < n.right && n.left < f.right && f.top < n.bottom - 0.5 && n.top < f.bottom - 0.5)).length;
  });
  expect(covered).toBe(0);

  // The buy: its price, on sale.
  await expect(page.getByRole("button", { name: `${SHOP.champions.price} coins`, exact: true })).toBeEnabled();
  await expect(page.getByText("Buying opens soon")).toHaveCount(0);

  // Now and then one of them does a move, one at a time.
  const moving = () => cells.locator("canvas").evaluateAll((all) => (all as HTMLCanvasElement[]).filter((c) => c.dataset.move).length);
  await expect.poll(moving, { timeout: 20_000, intervals: [100] }).toBe(1);
  expectSameBoxes(await boxes(), before);

  // The odds are the lists'.
  await page.getByRole("button", { name: "Show odds" }).click();
  const odds = page.getByRole("dialog", { name: "Champion odds" });
  const all = CHROMAS.reduce((t, c) => t + c.weight, 0);
  const rows = await odds.locator("dl > div").evaluateAll((els) => els.map((e) => [e.querySelector("dt")!.textContent, e.querySelector("dd")!.textContent]));
  expect(rows.slice(0, NAMES.length).sort()).toEqual(NAMES.map((n) => [n, `${Number((100 / NAMES.length).toFixed(2))}%`]).sort());
  expect(rows.slice(NAMES.length)).toEqual(CHROMAS.map((c) => [c.name, `${Number(((100 * c.weight) / all).toFixed(2))}%`]));
  await expect(odds).toContainText(CHAMPION_LINES.again);
  await page.goBack();
  await expect(odds).toHaveCount(0);
  await expect(cells).toHaveCount(NAMES.length);

  // (A champion named as a person goes without "the".)
  await expect(page.getByRole("button", { name: "Preview Reina", exact: true })).toBeVisible();

  // The preview: a tap plays a move, another cuts to it, and the fall keeps him down.
  await page.evaluate(() => ((window as unknown as { __soundLog: string[] }).__soundLog = []));
  const open = () => page.getByRole("button", { name: "Preview the Ninja" }).click();
  await open();
  const preview = page.getByRole("dialog", { name: "Ninja" });
  const figure = preview.locator("canvas");
  await preview.getByRole("button", { name: "Last Stand" }).click();
  await expect(figure).toHaveAttribute("data-move", "lastStand");
  // (His own effect with it: the boss's king on a square, and his cuts over it. Watched from before the tap, every change: his cuts are up
  // for a few frames, which a slow machine's looks fell between, Dec 23.)
  const effect = preview.locator(".ct-fx");
  await effect.evaluate((svg) => {
    const seen = ((window as unknown as { __fx: { king: number; cuts: number } }).__fx = { king: 0, cuts: 0 });
    new MutationObserver(() => {
      seen.king = Math.max(seen.king, svg.querySelectorAll("image").length);
      seen.cuts = Math.max(seen.cuts, svg.querySelectorAll("path, polygon").length);
    }).observe(svg, { childList: true, subtree: true });
  });
  await preview.getByRole("button", { name: "Strike" }).click();
  await expect(figure).toHaveAttribute("data-move", "strike");
  await expect(preview.getByRole("button", { name: "Strike" })).toHaveAttribute("aria-pressed", "true");
  await expect(preview.getByRole("button", { name: "Strike" })).toHaveAttribute("aria-pressed", "false", { timeout: 10_000 });
  await expect(effect.locator("*")).toHaveCount(0);
  const fx = await page.evaluate(() => (window as unknown as { __fx: { king: number; cuts: number } }).__fx);
  expect(fx.king, "the boss's king").toBe(1);
  expect(fx.cuts, "his cuts").toBeGreaterThan(0);
  const heard = await page.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.map((s) => s.split(":")[0]));
  expect(heard.filter((s) => s === "gkSlash").length).toBeGreaterThanOrEqual(1);

  // His colors swap on the spot, mid-move too: the same pose, other pixels. (Not in the blows: their flash paints both the same.)
  await preview.getByRole("button", { name: "Last Stand" }).click();
  const [was, now] = await figure.evaluate((c: HTMLCanvasElement) => {
    const read = () => Array.from(c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data).join();
    const a = read();
    [...c.closest("[role=dialog]")!.querySelectorAll("button")].find((b) => b.textContent === "Swap colors")!.click();
    return [a, read()];
  });
  expect(now === was).toBe(false);
  await expect(figure).toHaveAttribute("data-look", "black");
  await expect(figure).toHaveAttribute("data-move", "lastStand");

  // Back closes the window alone; so does a tap outside; then Back leaves the shop.
  await page.goBack();
  await expect(preview).toHaveCount(0);
  await expect(cells).toHaveCount(NAMES.length);
  await open();
  await expect(preview).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(preview).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/shop");
  expectSameBoxes(await boxes(), before);
});
