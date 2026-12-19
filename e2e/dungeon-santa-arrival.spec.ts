import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * Santa's arrival at the end of the maze's last stretch (Eric, Dec 19; docs/areas/dungeon-tokens.md, "Santa's arrival"). Your walk north
 * stops where he sees you, two tiles from him, with the blizzard at its thickest. An "!" shows over him, the snow winds into his two
 * hands while the blizzard eases off, and he says his three lines in a bubble over his head (a tap moves on). Then the bosses' wipe
 * starts his fight: Santa himself, in the match the server makes for it (a one-seat lobby; the checks' server has no engine server, so
 * the match plays on the device and wins no crate). Left or resigned, it costs your extra life and you're back where the move
 * started, as with any minion.
 */
type State = { stage: string; you: { c: number; r: number }; storm: number; flakes: number; said: number; swirl: number; act: string; bang: boolean; streams: boolean; fight: { minion: string } | null; lives: number; beaten: string[] };
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens() as State);
const LINES = [
  "The storm turns most people back. I let it, because I don't care for visitors.",
  "I have watched chess played in every home in the world, for longer than anyone has kept count.",
  "Nobody has ever walked back down this path with a win. Come closer and find out why.",
];

test("Santa's arrival: your walk stops in the blizzard, the snow is drawn into his hands, he says three lines and his fight starts", async ({ page }) => {
  test.setTimeout(240_000);
  // A run with Holly beaten, standing four tiles short of Santa (kept as the device keeps a run).
  await page.goto("/dungeon-tokens?allpieces");
  await page.evaluate(() => {
    const run = { at: { c: 17, r: 40 }, beaten: ["jingle", "tinsel", "sprout", "holly"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
    localStorage.setItem("hunchess.tokenMaze.holiday.v1", JSON.stringify(run));
  });
  await page.reload();
  const root = page.locator(".dt-root");
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  const s0 = await state(page);
  expect(s0).toMatchObject({ stage: "idle", you: { c: 17, r: 40 }, said: 0, swirl: 0, act: "", bang: false });
  // (The picture of the snow's streams loaded with the stretch.)
  expect(s0.streams).toBe(true);
  await expect(page.getByTestId("dt-say")).toHaveCount(0);

  // The rook toward him: the walk ends on the further of the two tiles he sees, and he doesn't walk up.
  await page.locator('[data-piece="rook"]').click();
  await expect(root).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => (window as any).__dungeonTile(17, 43));
  await page.mouse.click(at.x, at.y);
  await expect(root).toHaveAttribute("data-stage", "spotted", { timeout: 10_000 });
  // The "!" over him, with the blizzard at its thickest: every flake.
  await expect.poll(async () => (await state(page)).bang, { intervals: [50], timeout: 3000 }).toBe(true);
  const s1 = await state(page);
  expect(s1.you).toEqual({ c: 17, r: 42 });
  expect(s1.fight).toMatchObject({ minion: "santa" });
  if (s1.act === "") expect(s1).toMatchObject({ storm: 1, flakes: 2400 });
  // His arms go out and the two streams of snow show while the blizzard eases off.
  await expect.poll(async () => (await state(page)).act, { intervals: [50], timeout: 5000 }).toBe("draw");
  await expect.poll(async () => (await state(page)).swirl, { intervals: [50], timeout: 5000 }).toBeGreaterThan(0.5);
  // Then he speaks: the blizzard down to almost nothing, his first line in a bubble inside the screen, the streams gone.
  await expect(root).toHaveAttribute("data-stage", "intro", { timeout: 10_000 });
  const say = page.getByTestId("dt-say");
  await expect(say).toHaveText(LINES[0]!);
  const s2 = await state(page);
  expect(s2).toMatchObject({ said: 1, swirl: 0, act: "speak", bang: false });
  expect(s2.storm).toBeLessThan(0.1);
  expect(s2.flakes).toBeLessThan(700);
  const vp = page.viewportSize()!;
  const box = (await say.boundingBox())!;
  expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width && box.y + box.height <= vp.height, JSON.stringify(box)).toBe(true);
  // (Clear of the line at the screen's head and above your pawn.)
  const pawn = await page.evaluate(() => (window as any).__dungeonTile(17, 42));
  expect(box.y + box.height).toBeLessThan(pawn.y);
  // A tap moves on to the next line; left alone, a line moves on by itself.
  await say.click();
  await expect(say).toHaveText(LINES[1]!);
  await expect(say).toHaveAttribute("data-line", "2");
  await expect(say).toHaveText(LINES[2]!, { timeout: 8000 });
  const asked = page.waitForResponse((r) => r.url().endsWith("/api/dungeon/santa") && r.request().method() === "POST", { timeout: 30_000 });
  await say.click();

  // His fight: the bosses' wipe, then the match against Santa himself, in the lobby the server made for it.
  await expect(page.locator('.boss-wipe[data-boss="dungeon-boss"]')).toBeAttached({ timeout: 10_000 });
  const seat = (await (await asked).json()) as { lobby?: string; seat?: number };
  expect(seat.lobby).toMatch(/^[A-Z0-9]+$/);
  expect(seat.seat).toBe(0);
  await expect(page).toHaveURL(new RegExp(`/lobby/${seat.lobby}`), { timeout: 20_000 });
  await expect(page.getByRole("status", { name: /Santa, threat/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 20_000 });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave the match)$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click();
  const back = page.getByRole("button", { name: "Back to the dungeon" });
  await expect(back.or(root)).toBeVisible({ timeout: 30_000 });
  if (await back.isVisible()) await back.click();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 10_000 });
  // A loss to him costs what a minion's does: the extra life, and you're back where the move started, in the blizzard again.
  const s3 = await state(page);
  expect(s3).toMatchObject({ stage: "idle", you: { c: 17, r: 40 }, fight: null, lives: 0, said: 0 });
  expect(s3.beaten).not.toContain("santa");
  await expect(page.getByTestId("dt-line")).toContainText("Santa Claus won this time");
  await expect.poll(async () => (await state(page)).storm).toBeCloseTo(15 / 17, 5);
});
