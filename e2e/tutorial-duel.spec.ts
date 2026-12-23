import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The 1 v 1 tutorial (docs/areas/ranked.md, "The tutorial's match"), played start to end by tapping only what glows, on a phone and a
 * computer. The kit's own taps, questions and keys are tutorial-kit.spec.ts's.
 */
const root = (page: Page) => page.locator(".tut-root[data-step]");
const area = async (page: Page, id: string) => (await page.getByTestId(id).boundingBox())!;

test("plays to its end by tapping only what glows: the match is a real one's screens, and nothing is sent or kept", async ({ page }) => {
  test.setTimeout(150_000);
  const sent: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && /\/api\/(duel|ranked|report|match)/.test(r.url()) && sent.push(r.url()));
  const sockets: string[] = [];
  page.on("websocket", (w) => /duel/.test(w.url()) && sockets.push(w.url()));
  await page.goto("/?nolanding&tutorial=duel");
  const seen: string[] = [];
  const end = page.getByTestId("tut-end");
  const glow = page.getByTestId("tut-glow");
  const box = page.locator(".tut-box.on");
  await expect(async () => {
    const step = await root(page).getAttribute("data-step", { timeout: 1000 });
    if (step && step !== seen.at(-1)) seen.push(step);
    // (What he's saying never covers the one thing to tap.)
    if ((await box.isVisible()) && (await glow.isVisible())) {
      const [g, b] = [await area(page, "tut-glow"), await area(page, "tut-box")];
      if (g && b) expect.soft(g.x + g.width <= b.x || b.x + b.width <= g.x || g.y + g.height <= b.y || b.y + b.height <= g.y, step!).toBe(true);
    }
    if (await glow.isVisible()) await glow.click({ timeout: 1000 });
    else if (await box.isVisible()) await page.locator(".tut-over").click({ position: { x: 8, y: 300 }, timeout: 1000 });
    expect(await end.isVisible()).toBe(true);
  }).toPass({ intervals: [80], timeout: 120_000 });
  for (const step of ["versus", "vote", "line", "e4-to", "impossible", "undo", "sheet", "back", "mate-to", "points"]) expect(seen).toContain(step);
  // The end page behind the card: a win with its points, and nothing paid.
  await expect(page.locator(".tut-stage")).toContainText("Checkmate");
  await expect(page.locator(".tut-stage")).toContainText("No coins for this game.");
  expect(sent).toEqual([]);
  expect(sockets).toEqual([]);
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
});

test("skipped in the middle of a pop-up, it goes to its end, and closing it leaves nothing behind", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=duel&at=sheet");
  await expect(page.locator('[data-tut="report-sheet"]')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-over")).toHaveCount(0);
  await expect(page.locator('[data-tut="report-sheet"]')).toHaveCount(0);
});
