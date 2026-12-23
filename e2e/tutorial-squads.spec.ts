import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/** The Squads tutorial (packages/app/src/tutorial/squads), played as a player does: the glow when there's one, else a tap anywhere. */
const step = (page: Page) => page.locator(".tut-root[data-step]").getAttribute("data-step");

test("the Squads tutorial plays from the beam to its end card by tapping only what glows", async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?nolanding&tutorial=squads");
  await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 30_000 });
  const end = page.getByTestId("tut-end");
  const glow = page.getByTestId("tut-glow");
  const seen: string[] = [];
  await expect(async () => {
    if (await end.isVisible()) return;
    const at = await step(page);
    if (at && at !== seen.at(-1)) seen.push(at);
    if (await glow.isVisible()) await glow.click({ timeout: 1000 });
    else if (await page.locator(".tut-box.on").isVisible()) await page.mouse.click(4, 300);
    expect(await end.isVisible()).toBe(true);
  }).toPass({ intervals: [80], timeout: 120_000 });
  // (It went through the votes, the three rounds and the bracket.)
  for (const s of ["squad", "vote-clock", "first-move", "relay-won", "pick-lock", "token", "final-lock", "autochess"]) expect(seen).toContain(s);
  expect(errors).toEqual([]);
  // The real screens, at the end the lesson tells: your squad the champions.
  await expect(page.locator('.tut-stage [data-tut="sq-bracket-r2m0"] .sq-bline.won')).toContainText("Rooks");
});

test("the Squads tutorial stands still while he talks, and skips from the middle of a match", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=squads&at=pick");
  await expect(page.getByTestId("tut-glow")).toBeVisible({ timeout: 30_000 });
  // The match stands still while he talks: its clocks, the free seconds and the round's card. (Time itself is what's checked.)
  const drawn = () => page.locator(".tut-stage").innerText();
  const before = await drawn();
  await page.waitForTimeout(3000);
  expect(await drawn()).toBe(before);
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
  // (Nothing of the lesson's lobby is kept as a seat to go back to.)
  expect(await page.evaluate(() => Object.values(localStorage).some((v) => v.includes("DEMO")))).toBe(false);
});
