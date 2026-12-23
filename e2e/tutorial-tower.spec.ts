import { expect, type Page } from "@playwright/test";
import { steps } from "../packages/app/src/tutorial/tower/steps.ts";
import { asSignedIn, test } from "./helpers.ts";
import { WALK_TEST_MS, noteSteps, walkTutorial } from "./tutorial-walk.ts";

/** The Battle Tower's tutorial (docs/areas/tutorial.md): played by tapping only what glows, skipped, and its start at the tower's door. */
const step = (page: Page) => page.locator(".tut-root[data-step]").getAttribute("data-step");
const end = (page: Page) => page.getByTestId("tut-end");

test("the tower's tutorial plays from the beam to its end by tapping only what glows, and asks the server for no climb, floor or shop", async ({ page }) => {
  // (About 40 s, and 3 minutes on a machine that draws 3 frames a second.)
  test.setTimeout(WALK_TEST_MS);
  const asked: string[] = [];
  page.on("request", (r) => /\/api\/(tower\/|engine|xp|games)/.test(r.url()) && asked.push(`${r.method()} ${new URL(r.url()).pathname}`));
  const seen = await noteSteps(page);
  await page.goto("/?nolanding&tutorial=tower");
  await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 40_000 });
  await walkTutorial(page, (at) => expect.soft(at.clear, `his box is off the glow: ${at.step}`).toBe(true));
  expect(await seen()).toEqual(["opening", "lights", ...steps.map((s) => s.id)]);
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

test.describe("at the tower's door", () => {
  test.use({ tutorialsTaken: false });

  test("the first walk into the tower starts it once; an account that has climbed walks in as ever @phone-only", async ({ page }) => {
    test.setTimeout(120_000);
    const climbed = { on: false };
    let asked = 0;
    await page.route("**/api/tower", async (route) => {
      asked++;
      const r = await route.fetch();
      const body = await r.json();
      await route.fulfill({ response: r, json: { ...body, runs: { solo: null, party: null }, best: { solo: climbed.on ? 3 : 0, party: 0 } } });
    });
    // (On a test server every account is a new one: here it's one from before the tutorials.)
    await page.route(/\/api\/me(\?|$)/, async (route) => {
      const r = await route.fetch();
      const { tutorialsWaiting: _new, ...me } = await r.json();
      await route.fulfill({ response: r, json: me });
    });
    const enter = async () => {
      await page.goto("/town?clerkend=3&towerdoor");
      // (The town's lobby; the tutorial, once open, has one of its own over it.)
      await expect(page.locator(".town-shop-canvas").first()).toBeAttached({ timeout: 40_000 });
    };
    const noted = () => page.evaluate(() => /:tower( |$)/.test(localStorage.getItem("hunchess.tutorials.taken") ?? ""));
    await page.goto("/?nolanding");
    await asSignedIn(page, "door");
    await enter();
    await expect(page.locator('.tut-root[data-tutorial="tower"]')).toBeVisible({ timeout: 20_000 });
    expect(await noted()).toBe(true);
    // (Again: not a second time.)
    await enter();
    await page.waitForTimeout(3000);
    await expect(page.locator(".tut-root")).toHaveCount(0);
    await page.evaluate(() => localStorage.removeItem("hunchess.tutorials.taken"));
    climbed.on = true;
    asked = 0;
    await enter();
    await expect.poll(noted, { timeout: 20_000 }).toBe(true);
    expect(asked).toBeGreaterThan(0);
    await expect(page.locator(".tut-root")).toHaveCount(0);
  });
});
