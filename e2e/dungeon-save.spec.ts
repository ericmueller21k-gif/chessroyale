import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The dungeon's run on the server (docs/areas/dungeon-tokens.md, "Saving"; the app's dungeon-tokens/server-save.ts and the server's
 * dungeon.ts): a run goes up as the page leaves, and a device with no run of its own picks it up as it comes in, where the last move
 * ended and with the maze's newer fields (the lit piece) as they were.
 */
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens());

test("the dungeon's save: a move's run goes up as you leave, and a device with no run picks it up where the move ended", async ({ page }) => {
  // One move from a fixed seed (`?seed=6`: the rook lit, then the knight), as the maze's own walk test makes it.
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  expect((await state(page)).roll).toBe("rook");
  await page.locator('[data-piece="pawn"]').click();
  await page.waitForTimeout(300);
  const step = await page.evaluate(() => (window as any).__dungeonTile(10, 2));
  await page.mouse.click(step.x, step.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 10, r: 2 });
  expect((await state(page)).roll).toBe("knight");

  // Leaving sends the run. Back in on the same device, its own copy is kept: nothing is picked up.
  await page.goto("/dungeon-tokens");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).not.toHaveText("We picked up your saved run.");
  expect(await state(page)).toMatchObject({ you: { c: 10, r: 2 }, roll: "knight" });

  // A device with no run (its key wiped, as a new device has none) picks up the server's copy as it comes in.
  await page.evaluate(() => localStorage.removeItem("hunchess.tokenMaze.holiday.v1"));
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).toHaveText("We picked up your saved run.");
  expect(await state(page)).toMatchObject({ you: { c: 10, r: 2 }, roll: "knight" });
});
