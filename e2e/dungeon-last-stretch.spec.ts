import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The maze's last stretch (Eric, Dec 19; docs/areas/dungeon-tokens.md, "The last stretch"): the path from Holly straight north to
 * Santa's workshop is part of the maze only once Holly is beaten. A new run's maze is built without it; a run with her beaten has it,
 * and you walk it to the goal at the workshop's door. The forest's overdraw is held on the stretch as it is everywhere else in the maze
 * (dungeon-tokens.spec.ts `fillWithin`'s numbers). On the stretch the blizzard builds a row at a time: more of the snowfall's flakes
 * show and the veil whitens, from the calm's 500 flakes to all 2,400 where Santa's sight stops your walk.
 */
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens());

/** Picks `piece`'s token, taps tile (c, r) and waits for the move to finish (as dungeon-tokens.spec.ts `move`). */
async function move(page: Page, piece: string, c: number, r: number) {
  await page.locator(`[data-piece="${piece}"]`).click();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(300);
  const at = await page.evaluate(([c, r]) => (window as any).__dungeonTile(c, r), [c, r] as const);
  await page.mouse.click(at.x, at.y);
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", /^(idle|done)$/, { timeout: 15_000 });
}

async function fillWithin(page: Page, view: string) {
  const f = await page.evaluate(() => (window as any).__dungeonFill() as { tested: number; solid: number });
  expect(f.tested + f.solid, `${view}: the forest's overdraw (screens)`).toBeLessThan(2.8);
  expect(f.tested, `${view}: of it alpha-tested (screens)`).toBeLessThan(1.25);
  // (The numbers go in the job's log, for the PR.)
  console.log(`The last stretch's overdraw (${test.info().project.name}), ${view}: ${(f.tested + f.solid).toFixed(2)} screens, ${f.tested.toFixed(2)} of them alpha-tested`);
}

test("the maze's last stretch: not built until Holly is beaten, then walked north to a tile short of where Santa sees you", async ({ page }) => {
  test.setTimeout(120_000);
  // A new run: the maze as it was, 31 rows, with nothing of the stretch in it.
  await page.goto("/dungeon-tokens?allpieces");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  expect((await state(page)).rows).toBe(31);
  // (No blizzard can blow there: the maze's own 500 flakes, and no veil.)
  expect(await state(page)).toMatchObject({ storm: 0, flakes: 500 });
  await expect(page.locator(".dt-storm")).toHaveCount(0);

  // A run with Holly beaten, standing two tiles north of her (kept as the device keeps a run): the stretch is part of the maze.
  await page.evaluate(() => {
    const run = { at: { c: 17, r: 27 }, beaten: ["jingle", "tinsel", "sprout", "holly"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
    localStorage.setItem("hunchess.tokenMaze.holiday.v1", JSON.stringify(run));
  });
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const s = await state(page);
  expect(s.rows).toBe(48);
  expect(s.you).toEqual({ c: 17, r: 27 });
  await expect(page.locator(".dt-root")).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  await fillWithin(page, "the stretch's foot");
  // Two rows north of Holly the blizzard has only begun: two of the 17 rows to where Santa's sight stops you, 224 more flakes, the
  // veil barely there.
  await expect.poll(async () => (await state(page)).storm).toBeCloseTo(2 / 17, 5);
  expect((await state(page)).flakes).toBe(724);
  const veil = page.locator(".dt-storm");
  await expect(veil).toHaveCount(1);
  expect(Number(await veil.evaluate((e) => (e as HTMLElement).style.opacity))).toBeCloseTo(0.42 * (2 / 17) ** 2 + 0.43 * (2 / 17) ** 10, 5);

  // North up the stretch, three tiles a move, to the last tile Santa can't see (he stands in front of the workshop's door: his arrival
  // is dungeon-santa-arrival.spec.ts).
  for (const r of [30, 33, 36]) {
    await move(page, "rook", 17, r);
    expect((await state(page)).you).toEqual({ c: 17, r });
  }
  await fillWithin(page, "the middle of the stretch");
  // Eleven rows up it blows well over half: 1,729 flakes.
  await expect.poll(async () => (await state(page)).storm).toBeCloseTo(11 / 17, 5);
  expect((await state(page)).flakes).toBe(1729);
  for (const r of [39, 41]) {
    await move(page, "rook", 17, r);
    expect((await state(page)).you).toEqual({ c: 17, r });
  }
  await fillWithin(page, "the workshop in view");

  // The big map is cropped to what you've seen (the director, Dec 19): with only the stretch's tiles seen it shows them alone, tall and
  // narrow, inside the screen, and not the whole maze's 21 by 48 tiles.
  await page.evaluate(() => {
    const run = JSON.parse(localStorage.getItem("hunchess.tokenMaze.holiday.v1")!);
    const seen = "0".repeat(21 * 48).split("");
    for (let r = 25; r <= 42; r++) for (let c = 16; c <= 18; c++) seen[r * 21 + c] = "1";
    localStorage.setItem("hunchess.tokenMaze.holiday.v1", JSON.stringify({ ...run, seen: seen.join("") }));
  });
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  expect((await state(page)).you).toEqual({ c: 17, r: 41 });
  await page.getByRole("button", { name: "Open the map" }).click();
  const big = page.getByTestId("dt-bigmap");
  await expect(big).toBeVisible();
  const cut = ((await big.getAttribute("data-box")) ?? "").split(",").map(Number);
  // (The tiles round where you stand are always seen, so the box reaches a few rows north of you; never the maze's full width.)
  expect(cut[0]).toBeGreaterThanOrEqual(12);
  expect(cut[2]).toBeLessThanOrEqual(20);
  expect(cut[1]).toBe(24);
  expect(cut[3]).toBeGreaterThanOrEqual(43);
  const vp = page.viewportSize()!;
  const box = (await big.boundingBox())!;
  expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width && box.y + box.height <= vp.height, JSON.stringify(box)).toBe(true);
  // (Cropped, each tile is far bigger than the whole maze's would be: over 16 px a tile, where 48 rows would leave about 12.)
  expect(box.height / (cut[3]! - cut[1]! + 1)).toBeGreaterThan(16);
  await page.getByRole("dialog", { name: "Map of the maze" }).getByRole("button", { name: "Close" }).click();
  await expect(big).toBeHidden();
  // A tile short of Santa's sight it blows all but full: 16 of the 17 rows, 2,288 of the 2,400 flakes, the veil two thirds white (it
  // stayed under half until the director's look at the game, Dec 19: the pawn was still plain here). Nobody has met him yet.
  await expect.poll(async () => (await state(page)).storm).toBeCloseTo(16 / 17, 5);
  expect((await state(page)).flakes).toBe(2288);
  expect(Number(await page.locator(".dt-storm").evaluate((e) => (e as HTMLElement).style.opacity))).toBeCloseTo(0.42 * (16 / 17) ** 2 + 0.43 * (16 / 17) ** 10, 5);
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "idle");
  expect((await state(page)).fight).toBeNull();
});
