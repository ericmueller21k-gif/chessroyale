import { expect } from "@playwright/test";
import { CHAMPION_LINES, CHROMAS, SHOP, SNOWMAN_PRIZE } from "@chessroyale/core";
import { CHAMPION_VOICES, DEFAULT_CHAMPION } from "../packages/app/src/characters/champion-voices.js";
import { chance } from "../packages/app/src/components/buy-odds.js";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asSignedIn, expectSameBoxes, localSql, test } from "./helpers.js";

/**
 * The shop's Champions tab (Eric, Dec 21; docs/areas/shop.md): "Loading champions" alone until its files are here, then the buy,
 * every champion under his name with one of them moving now and then, the odds from the lists, and the preview: his moves, his two colors,
 * and Back or a tap outside closing it, one step. (A figure's canvas says the move he's in: `data-move`.)
 */
/** The shop's: every one but the God King and the one that's a prize, who shows only to an account that has him (Dec 27). */
const NAMES = Object.entries(CHAMPION_VOICES).filter(([id]) => id !== DEFAULT_CHAMPION && id !== SNOWMAN_PRIZE.champion).map(([, v]) => v.title);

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
  expect(rows.slice(0, NAMES.length).sort()).toEqual(NAMES.map((n) => [n, chance(1 / NAMES.length)]).sort());
  expect(rows.slice(NAMES.length)).toEqual(CHROMAS.map((c) => [c.name, chance(c.weight / all)]));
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

test("no champion's effect is cut by the preview's edges, at any key size (Dec 22)", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const phone = test.info().project.name === "phone";
  const sizes = [...KEY_SIZES, { name: "laptop", width: 1536, height: 730, mobile: false }].filter((s) => s.mobile === phone);
  // (Drawn at one size, the big phone or a computer's window; how far one reaches, in the square's sides, is the same at every size.)
  const drawn = sizes.find((s) => s.width === (phone ? 430 : 1366))!;
  await page.setViewportSize(drawn);
  // (An account that has won the prize champion sees him too, last in the row.)
  const user = await asSignedIn(page, "champedge");
  await localSql(page, "INSERT INTO champions (user_id, champion, chroma, got_at, no_trade) VALUES (?, ?, 'opal', 1, 1)", user, SNOWMAN_PRIZE.champion);
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  const cells = page.getByRole("button", { name: /^Preview / });
  await expect(cells).toHaveCount(NAMES.length + 1);
  await expect(cells.last()).toHaveAccessibleName("Preview the Abominable Snowman");

  /** Plays a move of the one in the preview: how far his effect's pixels reach left and up of the square's middle, and the middle's place, in the square's sides. */
  const play = (move: string) =>
    page.evaluate(async (move) => {
      const svg = document.querySelector<SVGSVGElement>(".ct-fx")!;
      [...document.querySelectorAll<HTMLElement>(".ct-moves button")].find((b) => b.textContent!.trim() === move)!.click();
      const shots = new Set<string>();
      let square: SVGRectElement | null = null;
      for (const t0 = performance.now(); performance.now() - t0 < 4000; ) {
        await new Promise((r) => requestAnimationFrame(r));
        const now = svg.querySelector("rect");
        if (!now && square) break;
        if (!now) continue;
        square ??= now.cloneNode() as SVGRectElement;
        // (The effect alone, without the square and what's on it.)
        shots.add([...svg.children].slice(1).map((e) => e.outerHTML).join(""));
      }
      const [x, y, side] = ["x", "y", "width"].map((a) => Number(square!.getAttribute(a))) as [number, number, number];
      const middle = [x + side / 2, y + side / 2] as const;
      const [w, h, out] = [svg.clientWidth, svg.clientHeight, side];
      const cv = Object.assign(document.createElement("canvas"), { width: w + out, height: h + out });
      const g = cv.getContext("2d", { willReadFrequently: true })!;
      let [left, top] = [Infinity, Infinity];
      for (const shot of shots) {
        const im = new Image();
        im.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${cv.width}" height="${cv.height}" viewBox="${-out} ${-out} ${cv.width} ${cv.height}">${shot}</svg>`)}`;
        await im.decode();
        g.clearRect(0, 0, cv.width, cv.height);
        g.drawImage(im, 0, 0);
        const { data } = g.getImageData(0, 0, cv.width, cv.height);
        for (let i = 3; i < data.length; i += 4)
          if (data[i]! > 40) {
            const at = (i - 3) / 4;
            left = Math.min(left, (at % cv.width) - out);
            top = Math.min(top, Math.floor(at / cv.width) - out);
          }
      }
      return { shots: shots.size, reach: [(middle[0] - left) / side, (middle[1] - top) / side] as const, middle: [middle[0] / side, middle[1] / side] as const };
    }, move);

  const far = [0, 0];
  for (const cell of await cells.all()) {
    await cell.click();
    for (const move of ["Strike", "Play a move"]) {
      const { shots, reach } = await play(move);
      expect(shots, `${await cell.getAttribute("aria-label")}, ${move}: frames of an effect`).toBeGreaterThan(5);
      for (const i of [0, 1]) far[i] = Math.max(far[i]!, reach[i]!);
    }
    await page.keyboard.press("Escape");
    await expect(page.locator(".ct-stage")).toHaveCount(0);
  }
  await cells.first().click();
  for (const { name, width, height } of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const { middle } = await play("Strike");
    for (const [i, edge] of ["left", "top"].entries()) expect.soft(middle[i], `${name}, ${width} x ${height}: room at the stage's ${edge}`).toBeGreaterThanOrEqual(far[i]!);
  }
});
