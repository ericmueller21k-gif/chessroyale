import { expect, type Page } from "@playwright/test";
import { steps } from "../packages/app/src/tutorial/tower/steps.ts";
import { test } from "./helpers.ts";

/** The Battle Tower's tutorial (docs/areas/tutorial.md): played by tapping only what glows, skipped, and its start at the tower's door. */
const step = (page: Page) => page.locator(".tut-root[data-step]").getAttribute("data-step");
const end = (page: Page) => page.getByTestId("tut-end");

test("the tower's tutorial plays from the beam to its end by tapping only what glows, and asks the server for no climb, floor or shop", async ({ page }) => {
  test.setTimeout(150_000);
  const asked: string[] = [];
  page.on("request", (r) => /\/api\/(tower\/|engine|xp|games)/.test(r.url()) && asked.push(`${r.method()} ${new URL(r.url()).pathname}`));
  await page.goto("/?nolanding&tutorial=tower");
  await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 40_000 });
  const glow = page.getByTestId("tut-glow");
  const box = page.getByTestId("tut-box");
  const seen: string[] = [];
  await expect(async () => {
    const at = await step(page);
    if (at && at !== seen.at(-1)) seen.push(at);
    if (await end(page).isVisible()) return;
    if (await glow.isVisible()) {
      const [g, b] = [await glow.boundingBox(), await box.boundingBox()];
      if (g && b && (await box.getAttribute("class"))?.includes(" on")) expect.soft(g.x + g.width <= b.x || b.x + b.width <= g.x || g.y + g.height <= b.y || b.y + b.height <= g.y, `his box is off the glow: ${at}`).toBe(true);
      await glow.click({ timeout: 1000 });
    } else if (await page.locator(".tut-box.on").isVisible()) await page.mouse.click(12, 300);
    expect(await end(page).isVisible()).toBe(true);
  }).toPass({ intervals: [80], timeout: 130_000 });
  expect(seen).toEqual(["opening", "lights", ...steps.map((s) => s.id)]);
  expect(asked).toEqual([]);
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
});

test("skipped in the middle of the floor, it goes to its end and closes", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=tower&at=meter");
  await expect.poll(() => step(page), { timeout: 40_000 }).toBe("meter");
  await expect(page.locator('.tut-stage [data-tut="floor-boss-moo"]')).toBeVisible();
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(end(page)).toBeVisible();
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
});

test("the first walk into the tower starts it once; an account that has climbed walks in as ever @phone-only", async ({ page }) => {
  const climbed = { on: false };
  await page.route("**/api/tower", async (route) => {
    const r = await route.fetch();
    const body = await r.json();
    await route.fulfill({ response: r, json: { ...body, runs: { solo: null, party: null }, best: { solo: climbed.on ? 3 : 0, party: 0 } } });
  });
  const enter = async () => {
    await page.goto("/town?clerkend=3&towerdoor");
    // (The town's lobby; the tutorial, once open, has one of its own over it.)
    await expect(page.locator(".town-shop-canvas").first()).toBeAttached({ timeout: 40_000 });
  };
  await enter();
  await expect(page.locator('.tut-root[data-tutorial="tower"]')).toBeVisible({ timeout: 20_000 });
  // (Again: not a second time.)
  await enter();
  await page.waitForTimeout(3000);
  await expect(page.locator(".tut-root")).toHaveCount(0);
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("brc.tutorial.tower.")).forEach((k) => localStorage.removeItem(k)));
  climbed.on = true;
  await enter();
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("brc.tutorial.tower.")))).toBe(true);
  await expect(page.locator(".tut-root")).toHaveCount(0);
});
