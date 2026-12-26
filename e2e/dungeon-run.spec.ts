import { expect, type Page } from "@playwright/test";
import { asAdmin, endBattle, keepMazeRun, test } from "./helpers.ts";

/**
 * Running through the Holiday Dungeon (Eric, Dec 26; docs/areas/dungeon-tokens.md, "Running"): a tap on a tile, the keyboard's arrows and
 * the on-screen arrows held; a minion's line stops you, a lost fight costs nothing, a won one lets you by. The older way, by piece tokens,
 * is dungeon-tokens.spec.ts (`tokenWalk`).
 */
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens());
const you = async (page: Page) => (await state(page)).you as { c: number; r: number };
const ready = async (page: Page) => {
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator(".dt-root")).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 15_000 });
};
const tap = async (page: Page, c: number, r: number) => {
  const at = await page.evaluate(([c, r]) => (window as any).__dungeonTile(c, r) as { x: number; y: number }, [c, r] as const);
  await page.mouse.click(at.x, at.y);
};

test("running through the dungeon: a tap, the keys and a held arrow; Jingle stops you, a loss costs nothing, a win lets you by; a reload keeps your place", async ({ page }) => {
  test.setTimeout(240_000);
  await asAdmin(page);
  await page.goto("/dungeon-tokens?debug");
  await ready(page);
  // No pieces and no lives on screen; Chess Town's arrows, inside the maze's box.
  await expect(page.locator(".dt-tray, [data-piece]")).toHaveCount(0);
  const box = (await page.locator(".dt-view").boundingBox())!;
  const pad = (await page.locator(".dt-root .town-keys").boundingBox())!;
  expect(pad.x > box.x && pad.y > box.y && pad.x + pad.width <= box.x + box.width && pad.y + pad.height <= box.y + box.height, JSON.stringify({ pad, box })).toBe(true);
  await expect(page.getByTestId("dt-line")).toHaveText("Tap a tile to run to it, or use the arrows.");

  // A tap runs there, however many tiles away.
  await tap(page, 10, 5);
  await expect.poll(() => you(page)).toEqual({ c: 10, r: 5 });
  // One press of a key is one tile.
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "idle");
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => you(page)).toEqual({ c: 10, r: 4 });
  // The on-screen arrow, held, keeps you running to the room's far side, where the woods stop you.
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "idle");
  const up = (await page.locator(".town-key-up").boundingBox())!;
  await page.mouse.move(up.x + up.width / 2, up.y + up.height / 2);
  await page.mouse.down();
  await expect.poll(() => you(page)).toEqual({ c: 10, r: 7 });
  await page.mouse.up();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "idle");
  // A reload: you're where you stood.
  await page.reload();
  await ready(page);
  expect(await you(page)).toEqual({ c: 10, r: 7 });

  // A run kept in the token way, two tiles short of Jingle's line, opens where it stood.
  await keepMazeRun(page, { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, roll: "queen", lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false }, { onServer: true });
  await page.goto("/dungeon-tokens?debug");
  await ready(page);
  expect(await you(page)).toEqual({ c: 17, r: 7 });
  for (const outcome of ["loss", "win"] as const) {
    // (An arrow held runs into his line and no further: its first tile, (17, 9).)
    await page.keyboard.down("w");
    await expect.poll(async () => (await state(page)).fight, { timeout: 15_000 }).toMatchObject({ minion: "jingle", from: { c: 17, r: 8 }, at: { c: 17, r: 9 } });
    await page.keyboard.up("w");
    await expect(page.getByTestId("dt-line")).toHaveText("Jingle spotted you!");
    await endBattle(page, outcome);
    await page.getByRole("button", { name: "Back to the dungeon" }).click({ timeout: 30_000 });
    await ready(page);
    if (outcome === "win") break;
    // Lost: the last tile before he saw you, nothing spent, and he's still there.
    expect(await state(page)).toMatchObject({ you: { c: 17, r: 8 }, fight: null, beaten: [], lives: 1 });
    await expect(page.getByTestId("dt-line")).toHaveText("Jingle won. You're back where you stood before the fight.");
    await page.goto("/dungeon-tokens?debug");
    await ready(page);
    expect(await state(page)).toMatchObject({ you: { c: 17, r: 8 }, beaten: [] });
  }
  expect(await state(page)).toMatchObject({ you: { c: 17, r: 9 }, fight: null, beaten: ["jingle"], lives: 1 });
  // Past where he stood.
  await page.keyboard.down("ArrowUp");
  await expect.poll(async () => (await you(page)).r).toBeGreaterThan(12);
  await page.keyboard.up("ArrowUp");
});
