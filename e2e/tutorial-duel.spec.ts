import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";
import { WALK_TEST_MS, noteSteps, walkTutorial } from "./tutorial-walk.ts";

/**
 * The 1 v 1 tutorial (docs/areas/ranked.md, "The tutorial's match"), played start to end by tapping only what glows, on a phone and a
 * computer. The kit's own taps, questions and keys are tutorial-kit.spec.ts's.
 */
const root = (page: Page) => page.locator(".tut-root[data-step]");

test("plays to its end by tapping only what glows: the match is a real one's screens, and nothing is sent or kept", async ({ page }) => {
  test.setTimeout(WALK_TEST_MS);
  const sent: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && /\/api\/(duel|ranked|report|match)/.test(r.url()) && sent.push(r.url()));
  const sockets: string[] = [];
  page.on("websocket", (w) => /duel/.test(w.url()) && sockets.push(w.url()));
  const steps = await noteSteps(page);
  await page.goto("/?nolanding&tutorial=duel");
  // (What he's saying never covers the one thing to tap.)
  await walkTutorial(page, ({ step, clear }) => expect.soft(clear, step).toBe(true));
  const seen = await steps();
  for (const step of ["versus", "vote", "line", "e4-to", "impossible", "undo", "third", "scored", "wrong", "case", "one", "flagged", "climb-acted", "climb-quiet", "climb-enough", "sheet", "back", "take-to", "taken", "mate-to", "points"]) expect(seen).toContain(step);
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

test("the end page's rank bar stands still under \"Checkmate! You won.\", and fills once he talks about the points", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=duel&at=won");
  const at = (step: string) => page.locator(`.tut-root[data-step="${step}"][data-state="line"]`);
  const bar = async () => Number(await page.getByTestId("es-now-rp").evaluate((e) => e.firstChild!.textContent));
  const height = async () => (await page.getByTestId("es-rewards").boundingBox())!.height;
  const next = async (step: string) =>
    expect(async () => {
      if (!(await at(step).count())) await page.mouse.click(12, 300);
      await expect(at(step)).toBeVisible({ timeout: 400 });
    }).toPass({ intervals: [50], timeout: 15_000 });
  await expect(at("won")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("es-now-rp")).toBeVisible();
  const before = await bar();
  const tall = await height();
  // (Longer than the whole count takes to reach the bar: END_SCREEN's start, count, hold and lob.)
  await page.waitForTimeout(3_500);
  expect(await bar()).toBe(before);
  await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "wait");
  await next("points");
  await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "done", { timeout: 15_000 });
  const after = await bar();
  expect(after).toBeGreaterThan(before);
  expect(await height()).toBe(tall);
  // Left and come back to in the middle of it: at its end from the first, never filled again.
  await page.goto("/?nolanding&tutorial=duel&at=points");
  await expect(at("points")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "done", { timeout: 400 });
  expect(await bar()).toBe(after);
});
