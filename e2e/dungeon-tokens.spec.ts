import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The token dungeon (Eric, Dec 18; admins only at /dungeon-tokens: docs/areas/dungeon-tokens.md): tap a token and the tiles that piece
 * can reach glow; tap one and your pawn moves there; a minion's sight line ends a move on its first tile, the minion walks up, and its
 * fight is a solo boss battle that comes back to the dungeon.
 */

type Tile = { c: number; r: number };
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens());
const key = (ts: Tile[]) => ts.map((t) => `${t.c},${t.r}`).sort();

/** Picks `piece`'s token, waits for the camera to frame its tiles, taps tile (c, r) and waits for the move (and any minion) to finish. */
async function move(page: Page, piece: string, c: number, r: number) {
  await page.locator(`[data-piece="${piece}"]`).click();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(900);
  const at = await page.evaluate(([c, r]) => (window as any).__dungeonTile(c, r), [c, r] as const);
  await page.mouse.click(at.x, at.y);
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", /^(idle|fight|done)$/, { timeout: 15_000 });
}

test("the token dungeon: a token's tiles glow, a tap moves you there, a minion stops the move on the first tile of its line, and its fight comes back to the dungeon", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/dungeon-tokens");
  await page.evaluate(() => localStorage.removeItem("hunchess.dungeonTokens.v1"));
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).toHaveText("Tap a token to see where that piece can go.");

  // The rook from the start (2, 1): north up the path to its corner, and the tile beside you; nothing off the path.
  await page.locator('[data-piece="rook"]').click();
  await expect(page.locator('[data-piece="rook"]')).toHaveAttribute("aria-pressed", "true");
  expect(key((await state(page)).glow)).toEqual(key([{ c: 3, r: 1 }, ...[2, 3, 4, 5, 6, 7, 8, 9].map((r) => ({ c: 2, r }))]));
  // Tapped again, the token goes back and nothing glows.
  await page.locator('[data-piece="rook"]').click();
  expect((await state(page)).glow).toEqual([]);
  // A pawn steps forward or sideways, never back.
  await page.locator('[data-piece="pawn"]').click();
  expect(key((await state(page)).glow)).toEqual(["2,2", "3,1"]);
  await page.locator('[data-piece="pawn"]').click();

  await move(page, "rook", 2, 8);
  expect((await state(page)).you).toEqual({ c: 2, r: 8 });
  await move(page, "rook", 9, 8);
  expect((await state(page)).you).toEqual({ c: 9, r: 8 });

  // A rook sent to (9, 15) runs into Jingle's line (he looks south from (10, 16), four tiles): it stops on the first, (9, 12).
  await move(page, "rook", 9, 15);
  const s = await state(page);
  expect(s.stage).toBe("fight");
  expect(s.you).toEqual({ c: 9, r: 12 });
  expect(s.fight).toMatchObject({ minion: "jingle", from: { c: 9, r: 8 }, at: { c: 9, r: 12 } });
  const card = page.getByRole("dialog", { name: "Jingle spotted you" });
  await expect(card).toBeVisible();

  // The fight: a solo boss battle. Resigned, it's a loss: back in the dungeon where the move started.
  await card.getByRole("button", { name: "Fight" }).click();
  // (The stand-in boss, Ginger, at Jingle's strength.)
  await expect(page.getByRole("status", { name: /^Ginger/ })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  const back = page.getByRole("button", { name: "Back to the dungeon" });
  const root = page.locator(".dt-root");
  await expect(back.or(root)).toBeVisible({ timeout: 30_000 });
  if (await back.isVisible()) await back.click();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page).toHaveURL(/\/dungeon-tokens$/);
  const after = await state(page);
  expect(after.you).toEqual({ c: 9, r: 8 });
  expect(after.fight).toBeNull();
  expect(after.beaten).toEqual([]);
  await expect(page.getByTestId("dt-line")).toContainText("Jingle won this time");
});
