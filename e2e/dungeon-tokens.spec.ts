import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The token maze (Eric, Dec 18; admins only at /dungeon-tokens: docs/areas/dungeon-tokens.md): tap a token and the tiles that piece can
 * reach glow; tap one and your pawn walks there; a minion's sight line ends a walk on its first tile, the minion walks up, and its fight
 * is a solo boss battle that comes back to the maze.
 */

type Tile = { c: number; r: number };
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens());
const key = (ts: Tile[]) => ts.map((t) => `${t.c},${t.r}`).sort();

/** Picks `piece`'s token, waits for the camera to frame its tiles, taps tile (c, r) and waits for the move (and any minion) to finish. */
async function move(page: Page, piece: string, c: number, r: number) {
  await page.locator(`[data-piece="${piece}"]`).click();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(300);
  const at = await page.evaluate(([c, r]) => (window as any).__dungeonTile(c, r), [c, r] as const);
  await page.mouse.click(at.x, at.y);
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", /^(idle|fight|done)$/, { timeout: 15_000 });
}

/**
 * The forest's overdraw (Dec 18, docs/decisions/2026-12-18-maze-fill.md; Eric: "we need to have something in place to test these
 * things"): the screen area of every forest quad the GPU draws, over the screen's (`__dungeonFill`), checked at each view. A phone's GPU
 * pays by the pixel, layer on layer; an alpha-tested pixel is shaded however deep it lies. Main before the fix: 5.6 screens, all
 * alpha-tested, at the start on the phone (6.8 on the computer); since: about 2, under 1 of it alpha-tested.
 */
async function fillWithin(page: Page, view: string) {
  const f = await page.evaluate(() => (window as any).__dungeonFill() as { tested: number; solid: number });
  expect(f.tested + f.solid, `${view}: the forest's overdraw (screens)`).toBeLessThan(2.8);
  expect(f.tested, `${view}: of it alpha-tested (screens)`).toBeLessThan(1.25);
}

test("the token maze: the roll, a token's tiles glow, a tap walks you there, a piece picked up, the pawn's two-step and staying picked, the big map, Jingle stops the queen on the first tile of his line, a lost fight costs the extra life, and the minimap paints only after a move", async ({ page }) => {
  test.setTimeout(120_000);
  // The roll (Eric, Dec 19), from a fixed seed (`?seed=6`: the rook, then the knight): only the pawn and the lit piece can be used, the
  // rest greyed in place; after a move another piece is lit. The line explains it the first time.
  await page.goto("/dungeon-tokens?seed=6");
  await page.evaluate(() => localStorage.removeItem("hunchess.tokenMaze.holiday.v1"));
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).toHaveText("Use your pawn or the lit piece. A new piece lights up after each move.");
  expect((await state(page)).roll).toBe("rook");
  await expect(page.locator('[data-piece="rook"]')).toHaveClass(/dt-rolled/);
  for (const p of ["pawn", "rook"]) await expect(page.locator(`[data-piece="${p}"]`), p).toBeEnabled();
  // (The queen and the king could go up the corridor: they're greyed because they aren't lit.)
  for (const p of ["knight", "bishop", "queen", "king"]) await expect(page.locator(`[data-piece="${p}"]`), p).toBeDisabled();
  await page.locator('[data-piece="pawn"]').click();
  await page.waitForTimeout(300);
  const step = await page.evaluate(() => (window as any).__dungeonTile(10, 2));
  await page.mouse.click(step.x, step.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 10, r: 2 });
  expect((await state(page)).roll).toBe("knight");
  await expect(page.locator('[data-piece="knight"]')).toHaveClass(/dt-rolled/);
  await expect(page.locator('[data-piece="rook"]')).toBeDisabled();

  // (The rest of the walk uses any piece: `?allpieces`, a test switch.)
  await page.goto("/dungeon-tokens?allpieces");
  await page.evaluate(() => localStorage.removeItem("hunchess.tokenMaze.holiday.v1"));
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).toHaveText("Tap a token to see where that piece can go.");
  await expect(page.getByRole("img", { name: "Extra life left" })).toBeVisible();
  // Every token is a thumb's size, 44 px or more, and the tray fits the screen.
  const vw = page.viewportSize()!.width;
  for (const p of ["pawn", "knight", "bishop", "rook", "queen", "king"]) {
    const b = (await page.locator(`[data-piece="${p}"]`).boundingBox())!;
    expect(Math.min(b.width, b.height), p).toBeGreaterThanOrEqual(44);
  }
  const tray = (await page.locator(".dt-tray").boundingBox())!;
  expect(tray.x + tray.width).toBeLessThanOrEqual(vw);
  await fillWithin(page, "the start");

  // The rook from the start (10, 1): up the corridor to the room's far side; nothing through the woods.
  await page.locator('[data-piece="rook"]').click();
  await expect(page.locator('[data-piece="rook"]')).toHaveAttribute("aria-pressed", "true");
  expect(key((await state(page)).glow)).toEqual(key([2, 3, 4, 5, 6, 7].map((r) => ({ c: 10, r }))));
  // Tapped again, the token goes back and nothing glows.
  await page.locator('[data-piece="rook"]').click();
  expect((await state(page)).glow).toEqual([]);
  // (The camera looks down the path, Dec 18: the queen's tiles up the corridor are all on screen, above the tray, and a thumb's height
  // apart at the far end, so each can be tapped.)
  await page.locator('[data-piece="queen"]').click();
  await page.waitForTimeout(300);
  const up = await page.evaluate(() => (window as any).__dungeonTokens().glow.map((t: Tile) => (window as any).__dungeonTile(t.c, t.r)) as { x: number; y: number }[]);
  expect(up.length).toBe(6);
  for (const p of up) expect(p.x > 0 && p.x < vw && p.y < tray.y, `${p.x}, ${p.y}`).toBe(true);
  const ys = up.map((p) => p.y).sort((a, b) => a - b);
  expect(ys[1]! - ys[0]!, "the far rows' spacing (px)").toBeGreaterThanOrEqual(10);
  await fillWithin(page, "the queen picked");
  await page.locator('[data-piece="queen"]').click();
  // A pawn steps up or sideways, never down: in the corridor, only up, and two tiles, since nothing has moved yet (Dec 19).
  await page.locator('[data-piece="pawn"]').click();
  expect(key((await state(page)).glow)).toEqual(["10,2", "10,3"]);
  await page.locator('[data-piece="pawn"]').click();

  const map = () => page.evaluate(() => (window as any).__dungeonMap() as { paints: number; tiles: number });
  const before = await map();
  await move(page, "rook", 10, 6);
  expect((await state(page)).you).toEqual({ c: 10, r: 6 });
  await fillWithin(page, "the first room");
  // (Unlimited for now: the token shows ∞ and stays.)
  expect((await state(page)).tokens.rook).toBeNull();
  await expect(page.locator('[data-piece="rook"] .dt-count')).toHaveText("∞");
  // The minimap painted once for the move, and not again while you stand still.
  const after = await map();
  expect(after.paints).toBe(before.paints + 1);
  await page.waitForTimeout(800);
  expect(await map()).toEqual(after);

  // (The camera is locked close: a phone sees about four tiles to each side, so the room is crossed in two slides.)
  await move(page, "rook", 14, 6);
  // The pawn's two-step (Eric, Dec 19): the rook just moved east, so the pawn goes one tile east, (16, 6) out of reach, and two west.
  // ((14, 8) is woods.)
  await page.locator('[data-piece="pawn"]').click();
  expect((await state(page)).last).toBe("E");
  expect(key((await state(page)).glow)).toEqual(["12,6", "13,6", "14,7", "15,6"]);
  // A piece to pick up (Eric, Dec 19): the pawn steps onto the little knight at (14, 7). It's picked up, and the knight is lit for the
  // next move. (Tokens are unlimited for now, so its count stays ∞; the unit tests count one up.)
  await page.waitForTimeout(300);
  const nook = await page.evaluate(() => (window as any).__dungeonTile(14, 7));
  await page.mouse.click(nook.x, nook.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 14, r: 7 });
  expect((await state(page)).grabbed).toEqual(["14,7"]);
  expect((await state(page)).roll).toBe("knight");
  await expect(page.locator('[data-piece="knight"]')).toHaveClass(/dt-rolled/);
  await expect(page.getByTestId("dt-line")).toHaveText("You picked up a knight token, and the knight is lit for your next move.");
  // The pawn stays picked after its move, its new tiles glowing at once: a tap on one moves it again with no tap on the token.
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "picked");
  await expect(page.locator('[data-piece="pawn"]')).toHaveAttribute("aria-pressed", "true");
  expect(key((await state(page)).glow)).toEqual(["13,7", "15,7", "16,7"]);
  await page.waitForTimeout(300);
  const next = await page.evaluate(() => (window as any).__dungeonTile(15, 7));
  await page.mouse.click(next.x, next.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 15, r: 7 });
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "picked");
  // (It just moved east: one tile east, so (17, 7) is out of reach.)
  expect((await state(page)).last).toBe("E");
  expect(key((await state(page)).glow)).toEqual(["13,7", "14,7", "16,7"]);
  await page.locator('[data-piece="pawn"]').click();
  await move(page, "rook", 17, 7);
  expect((await state(page)).you).toEqual({ c: 17, r: 7 });

  // The big map (Eric, Dec 19): a tap on the minimap opens the whole maze over the screen, drawn once, with your trail. The minimap keeps
  // its place. Nothing under the map takes a tap; a tap anywhere closes it.
  const mini = page.getByRole("button", { name: "Open the map" });
  const miniBox = await mini.boundingBox();
  // (The trail: the start, the corridor, the room's tiles walked to (14, 6), the nook and the row above to (17, 7).)
  expect((await state(page)).trail).toBe(14);
  await mini.click();
  const big = page.getByRole("dialog", { name: "Map of the maze" });
  await expect(big).toBeVisible();
  const vh = page.viewportSize()!.height;
  const mapBox = (await page.getByTestId("dt-bigmap").boundingBox())!;
  expect(mapBox.x >= 0 && mapBox.y >= 0 && mapBox.x + mapBox.width <= vw && mapBox.y + mapBox.height <= vh, JSON.stringify(mapBox)).toBe(true);
  const close = (await big.getByRole("button", { name: "Close" }).boundingBox())!;
  expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(500);
  await expect(page.getByTestId("dt-bigmap")).toHaveAttribute("data-draws", /^\d+$/);
  const draws = await page.getByTestId("dt-bigmap").getAttribute("data-draws");
  await page.waitForTimeout(500);
  await expect(page.getByTestId("dt-bigmap")).toHaveAttribute("data-draws", draws!);
  // (A tap where the rook's token is lands on the map, which closes, and picks nothing.)
  const rookBox = (await page.locator('[data-piece="rook"]').boundingBox())!;
  await page.mouse.click(rookBox.x + rookBox.width / 2, rookBox.y + rookBox.height / 2);
  await expect(big).toBeHidden();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "idle");
  expect(await mini.boundingBox()).toEqual(miniBox);

  // The queen sent up to (17, 10) walks into Jingle's line (he looks south from (17, 12)): it stops on the first tile, (17, 9).
  await move(page, "queen", 17, 10);
  const s = await state(page);
  expect(s.stage).toBe("fight");
  expect(s.you).toEqual({ c: 17, r: 9 });
  expect(s.fight).toMatchObject({ minion: "jingle", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "queen" });
  const card = page.getByRole("dialog", { name: "Jingle spotted you" });
  await expect(card).toBeVisible();

  // The fight: a solo boss battle. Resigned, it's a loss: the extra life is spent, and you're back where the move started, token back.
  await card.getByRole("button", { name: "Fight" }).click();
  // (Jingle is a gingerbread man, so the match is against the Gingerbread Man himself, at Jingle's strength.)
  await expect(page.getByRole("status", { name: /Gingerbread Man, threat/ })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  const back = page.getByRole("button", { name: "Back to the dungeon" });
  const root = page.locator(".dt-root");
  await expect(back.or(root)).toBeVisible({ timeout: 30_000 });
  if (await back.isVisible()) await back.click();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page).toHaveURL(/\/dungeon-tokens$/);
  const after2 = await state(page);
  expect(after2).toMatchObject({ you: { c: 17, r: 7 }, fight: null, beaten: [], lives: 0 });
  expect(after2.tokens.queen).toBeNull();
  await expect(page.getByTestId("dt-line")).toContainText("Jingle won this time");
  await expect(page.getByRole("img", { name: "Extra life used" })).toBeVisible();
});
