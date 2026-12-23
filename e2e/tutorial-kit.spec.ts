import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The tutorials' kit (docs/areas/tutorial.md), played on a part by tapping only what glows. The admins' switch (`/?tutorial=<part>`) is on
 * for the local server. Each part's own spec plays its own script.
 */
const step = (page: Page) => page.locator(".tut-root[data-step]").getAttribute("data-step");

/** Taps through to the part's end: the glow when there's one, else anywhere. */
async function playThrough(page: Page): Promise<string[]> {
  const seen: string[] = [];
  const end = page.getByTestId("tut-end");
  const glow = page.getByTestId("tut-glow");
  await expect(async () => {
    if (await end.isVisible()) return;
    const at = await step(page);
    if (at && at !== seen.at(-1)) seen.push(at);
    if (await glow.isVisible()) await glow.click({ timeout: 1000 });
    else if (await page.locator(".tut-box.on").isVisible()) await page.mouse.click(12, 300);
    expect(await end.isVisible()).toBe(true);
  }).toPass({ intervals: [80], timeout: 60_000 });
  return seen;
}

test("a tutorial opens in the beam of light and plays to its end by tapping only what glows", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=duel");
  await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 30_000 });
  const seen = await playThrough(page);
  expect(seen[0]).toBe("opening");
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
  await expect(page.locator(".tut-over")).toHaveCount(0);
});

test("only the glow answers a tap, and the box never covers it", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=duel&at=move");
  const glow = page.getByTestId("tut-glow");
  await expect(glow).toBeVisible({ timeout: 30_000 });
  await page.mouse.click(12, 300);
  await page.mouse.click(12, 300);
  expect(await step(page)).toBe("move");
  const [g, b] = [(await glow.boundingBox())!, (await page.getByTestId("tut-box").boundingBox())!];
  expect(g.x + g.width <= b.x || b.x + b.width <= g.x || g.y + g.height <= b.y || b.y + b.height <= g.y).toBe(true);
  await glow.click();
  await expect.poll(() => step(page)).not.toBe("move");
});

test("Skip tutorial, Escape and Back ask the same question; Keep going changes nothing, Skip goes to the part's end", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=duel&at=board");
  const ask = page.getByTestId("tut-skip-ask");
  await expect(page.getByTestId("tut-skip")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".tut-box.on")).toBeVisible();
  for (const open of [() => page.getByTestId("tut-skip").click(), () => page.keyboard.press("Escape"), () => page.goBack()]) {
    await open();
    await expect(ask).toContainText("Skip this tutorial?");
    await expect(ask).toContainText("You can play it any time from the bottom of Settings.");
    await ask.getByRole("button", { name: "Keep going" }).click();
    await expect(ask).toHaveCount(0);
    expect(await step(page)).toBe("board");
  }
  await page.getByTestId("tut-skip").click();
  await ask.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
});
