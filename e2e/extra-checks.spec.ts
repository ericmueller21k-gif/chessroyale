import { expect, type Page } from "@playwright/test";
import { asAdmin, test } from "./helpers.ts";

/**
 * A 1 v 1's extra checks (an experiment, in no game but the bench's; docs/areas/ranked.md): the real check (checks-run.ts) over the scenes'
 * game, with real taps, and the try-out on the admins' bench.
 */
const line = (page: Page) => page.locator("[data-tut=duel-status]");
const card = (page: Page) => page.locator(".ck-card");
const seconds = (page: Page) => page.locator(".dv-you .ck-secs");
const box = async (page: Page, sel: string) => page.locator(sel).first().boundingBox();

async function tap(page: Page, move: string) {
  const b = (await page.locator("[data-board]").first().boundingBox())!;
  const u = b.width / 8;
  for (const sq of [move.slice(0, 2), move.slice(2)]) await page.mouse.click(b.x + (sq.charCodeAt(0) - 96.5) * u, b.y + (8.5 - Number(sq[1])) * u);
}

/** Two fast moves in the real game, then its clocks run again. */
async function fastMoves(page: Page, moves: [string, string]) {
  await expect(card(page)).toContainText("Fast moves");
  for (const m of moves) {
    await expect(seconds(page)).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".ck-earlier"), "the real game: no frame").toHaveCount(0);
    await tap(page, m);
    await expect(seconds(page)).toBeHidden();
  }
  await expect(line(page)).toHaveText("Clocks are running", { timeout: 10_000 });
  await expect(card(page)).toHaveCount(0);
}

test("jump around: three earlier positions framed, your own move in each, then two fast moves; the board never moves", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/?scene=duel-check-jump");
  await expect(line(page)).toHaveText("Your move", { timeout: 30_000 });
  const before = [await box(page, "[data-board]"), await box(page, "[data-tut=duel-status]")];
  await expect(line(page)).toHaveText("Clocks stopped", { timeout: 15_000 });
  const clock = await page.locator(".dv-you .dv-clock").textContent();
  for (const [i, move] of ["f1g3", "c4b3", "c1e3"].entries()) {
    await expect(card(page).locator(".ck-steps .done")).toHaveCount(i, { timeout: 15_000 });
    await expect(seconds(page)).toBeVisible({ timeout: 15_000 });
    await expect(line(page)).toHaveText("An earlier position");
    await expect(page.locator(".ck-earlier")).toHaveCount(1);
    await expect(card(page)).toContainText("Your real game is waiting.");
    expect([await box(page, "[data-board]"), await box(page, "[data-tut=duel-status]")]).toEqual(before);
    await tap(page, move);
    await expect(card(page).locator(".ck-steps .done")).toHaveCount(i + 1);
  }
  await expect(line(page)).toHaveText("Clocks stopped");
  await expect(page.locator(".dv-you .dv-clock"), "no time gone").toHaveText(clock!);
  await fastMoves(page, ["d3d4", "a4c2"]);
});

test("play it back: both sides' moves, a different one put right, then two fast moves", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/?scene=duel-check");
  await expect(line(page)).toHaveText("White's move", { timeout: 40_000 });
  await tap(page, "b1d2");
  await expect(line(page)).toHaveText("Black's move");
  await tap(page, "a8b8");
  await expect(line(page)).toHaveText("Not that one");
  await expect(line(page)).toHaveText("White's move");
  await tap(page, "d2f1");
  await expect(line(page)).toHaveText("Black's move");
  await tap(page, "c8e6");
  await expect(card(page).locator(".ck-steps .missed")).toHaveCount(1);
  await fastMoves(page, ["c1e3", "d1d2"]);
});

test("openings: the next moves of three, for both sides, each by name, one put right; nothing moves", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/?scene=duel-check-openings");
  await expect(line(page)).toHaveText("Your move", { timeout: 30_000 });
  const before = [await box(page, "[data-board]"), await box(page, "[data-tut=duel-status]")];
  const at = async () => [await box(page, ".ck-in strong"), await box(page, ".ck-steps")].map((b) => b!.y);
  let places: number[] | null = null;
  const asks = [
    ["London System", "Pretend you've played this 6 times.", "f4g3 e8g8 f1d3"],
    ["Queen's Gambit Declined", "Pretend you've played this 6 times.", "f1d3 a7a5 d1c2"],
    ["Sicilian Defense, Najdorf", "A popular opening.", "c1g5 e7e6 f2f4"],
  ] as const;
  for (const [i, [name, words, moves]] of asks.entries()) {
    await expect(card(page)).toContainText(name, { timeout: 15_000 });
    await expect(card(page)).toContainText(`${words} Play three moves, for both sides.`);
    await expect(card(page)).toContainText("Your real game is waiting.");
    await expect(page.locator(".ck-earlier")).toHaveCount(1);
    expect([await box(page, "[data-board]"), await box(page, "[data-tut=duel-status]")]).toEqual(before);
    for (const [k, move] of moves.split(" ").entries()) {
      await expect(line(page)).toHaveText(k === 1 ? "Black's move" : "White's move");
      await expect(seconds(page)).toBeVisible();
      places ??= await at();
      const [inner, outer] = [(await box(page, ".ck-in"))!, (await box(page, ".ck-card"))!];
      expect(inner.y >= outer.y && inner.y + inner.height <= outer.y + outer.height, "the words inside the card").toBe(true);
      await tap(page, move);
      const wrong = move === "a7a5";
      if (wrong) await expect(line(page)).toHaveText("Not that one");
      expect(await at(), "the name and the dots stay where they are").toEqual(places);
      await expect(card(page).locator(".ck-steps i").nth(3 * i + k)).toHaveClass(wrong ? "missed" : "done");
    }
  }
  await fastMoves(page, ["d3d4", "a4c2"]);
});

test("the try-out on the bench: the practice bot's game with extra checks on, and the way back to it", async ({ page }) => {
  test.setTimeout(90_000);
  await asAdmin(page);
  await page.goto("/bench");
  const go = page.getByRole("button", { name: "Play with a check" });
  await page.getByTestId("check-try").getByRole("radio", { name: "Play it back" }).click();
  await go.click();
  await expect(page.getByText("Extra checks are on.")).toBeVisible();
  await expect(page.locator("[data-board]").first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Leave|Resign/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Leave|Resign/ }).click();
  await page.getByRole("button", { name: "Home", exact: true }).first().click();
  await expect(go).toBeVisible();
  await expect(page.getByText("That game ended before a check came.")).toBeVisible();
});
