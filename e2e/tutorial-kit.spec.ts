import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The tutorials' kit (docs/areas/tutorial.md), played on its own sample by tapping only what glows. The admins' switch (`/?tutorial=<part>`) is on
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
  await page.goto("/?nolanding&tutorial=sample");
  await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 30_000 });
  const seen = await playThrough(page);
  // (Every step in order, the second piece's too.)
  expect(seen).toEqual(["opening", "lights", "board", "clock", "piece", "square", "zone", "sheet", "second"]);
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
  await expect(page.locator(".tut-over")).toHaveCount(0);
});

test("only the glow answers a tap, and the box never covers it", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=sample&at=piece");
  const glow = page.getByTestId("tut-glow");
  await expect(glow).toBeVisible({ timeout: 30_000 });
  await page.mouse.click(12, 300);
  await page.mouse.click(12, 300);
  expect(await step(page)).toBe("piece");
  // (And the skip never does: the real screen starts under its strip.)
  const strip = (await page.getByTestId("tut-skip").locator("span").boundingBox())!;
  expect(strip.y + strip.height).toBeLessThanOrEqual((await page.locator(".tut-stage").boundingBox())!.y);
  const [g, b] = [(await glow.boundingBox())!, (await page.getByTestId("tut-box").boundingBox())!];
  expect(g.x + g.width <= b.x || b.x + b.width <= g.x || g.y + g.height <= b.y || b.y + b.height <= g.y).toBe(true);
  await glow.click();
  await expect.poll(() => step(page)).not.toBe("piece");
});

test("Skip tutorial, Escape and Back ask the same question; Keep going changes nothing, Skip goes to the part's end", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=sample&at=board");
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

test("a held clock stops the real move clock and its bar; a move answers two taps or a drag", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=sample&at=clock");
  const bar = page.locator(".tut-stage .timer-bar").first();
  const wide = () => bar.locator(".timer-fill").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  await expect(bar).toHaveAttribute("aria-label", "20 seconds left", { timeout: 30_000 });
  await expect(page.locator(".tut-box.on")).toBeVisible();
  const at = await wide();
  // (Time itself is what's checked.)
  await page.waitForTimeout(2500);
  await expect(bar).toHaveAttribute("aria-label", "20 seconds left");
  expect(Math.abs((await wide()) - at)).toBeLessThan(0.01);
  await page.mouse.click(12, 300);
  await page.mouse.click(12, 300);
  await expect.poll(() => step(page)).toBe("piece");
  await expect(bar).toHaveAttribute("aria-label", /^1\d seconds left/, { timeout: 5000 });
  expect(await wide()).toBeLessThan(at);

  // The drag: from the pawn's glow, let go on its square.
  const glow = page.getByTestId("tut-glow");
  await expect(glow).toBeVisible();
  const g = (await glow.boundingBox())!;
  const words = await page.locator(".tut-words").textContent();
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2, g.y - g.height * 1.5, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => step(page)).toBe("zone");
  await page.goto("/?nolanding&tutorial=sample&at=piece");
  await glow.click({ timeout: 30_000 });
  await expect.poll(() => step(page)).toBe("square");
  await expect(page.locator(".tut-box.on .tut-words")).toHaveText(words!);
});

test("a pop-up over the page stays through Back and Escape, and its button glows and answers", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=sample&at=sheet");
  const sheet = page.getByTestId("sample-sheet");
  const ask = page.getByTestId("tut-skip-ask");
  await expect(page.getByTestId("tut-glow")).toBeVisible({ timeout: 30_000 });
  for (const back of [() => page.goBack(), () => page.keyboard.press("Escape")]) {
    await back();
    await expect(ask).toBeVisible();
    await expect(sheet).toBeVisible();
    await ask.getByRole("button", { name: "Keep going" }).click();
    await expect(ask).toHaveCount(0);
  }
  await page.getByTestId("tut-glow").click();
  await expect(sheet).toHaveCount(0);
  await expect.poll(() => step(page)).toBe("second");
});

test("the part is left and the device's own time is back after every way out: skipped, played to the end, and broken", async ({ page }) => {
  const own = () => page.evaluate(() => /native code/.test(Function.prototype.toString.call(Date.now)));
  const open = async (at: string) => {
    await page.goto(`/?nolanding&tutorial=sample&at=${at}`);
    await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 30_000 });
    expect(await own()).toBe(false);
  };
  await open("board");
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
  expect(await own()).toBe(true);
  // (And the part was left as its card came up: nothing it was playing goes on under it. Once: closing the card leaves nothing again.)
  const left = () => page.evaluate(() => (globalThis as { tutorialLeft?: number }).tutorialLeft);
  expect(await left()).toBe(1);
  await page.goBack();
  await expect(page.locator(".tut-root")).toHaveCount(0);
  expect(await own()).toBe(true);
  expect(await left()).toBe(1);

  // (A cleanup of the part's that throws: the next one still runs, and the end card comes up.)
  await open("board");
  await page.evaluate(() => void ((globalThis as Record<string, unknown>).tutorialLeaveBreaks = true));
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
  expect(await left()).toBe(1);
  expect(await own()).toBe(true);

  await open("second");
  await playThrough(page);
  expect(await own()).toBe(true);

  await open("clock");
  await page.evaluate(() => void ((globalThis as Record<string, unknown>).tutorialBreaks = true));
  await page.mouse.click(12, 300);
  await page.mouse.click(12, 300);
  await expect(page.locator(".tut-root")).toHaveCount(0);
  await expect(page.locator(".tut-over")).toHaveCount(0);
  expect(await own()).toBe(true);
  // (The app under it carries on.)
  await expect(page.locator(".crash")).toHaveCount(0);
});

test("a part that doesn't load says so, and there's a way out: its button, Escape or Back", async ({ page }) => {
  await page.route(/\/assets\/en-[^/]*\.js$/, (r) => r.abort());
  for (const leave of [() => page.getByRole("button", { name: "Go back" }).click(), () => page.keyboard.press("Escape"), () => page.goBack()]) {
    await page.goto("/?nolanding&tutorial=sample");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 30_000 });
    await leave();
    await expect(page.locator(".tut-root")).toHaveCount(0);
    await expect(page.locator(".fd-play")).toBeVisible();
  }
});
