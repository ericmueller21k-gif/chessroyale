import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/** The Boss Battle tutorial (docs/areas/bosses.md): the scripted fight with Hollow, played by tapping only what glows. (The walk to him: tutorial-town.spec.ts.) */
const step = (page: Page) => page.locator(".tut-root[data-step]").getAttribute("data-step");

test("the fight with Hollow plays from the dark to checkmate by tapping only what glows, and nothing of it is kept", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const posts: string[] = [];
  await page.goto("/?nolanding");
  // (Not `quests.shown`: the quests home last showed you, which home itself writes as it loads.)
  const kept = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /boss|tip|solo|resume|quest/i.test(k) && k !== "hunchess.quests.shown").sort()));
  const before = await kept();
  page.on("request", (r) => r.method() === "POST" && posts.push(new URL(r.url()).pathname));
  await page.goto("/?nolanding&tutorial=boss&at=hollow");
  const [end, glow, box] = [page.getByTestId("tut-end"), page.getByTestId("tut-glow"), page.locator(".tut-box.on")];
  const seen: string[] = [];
  await expect(async () => {
    if (!(await end.isVisible())) {
      const at = await step(page);
      if (at && at !== seen.at(-1)) seen.push(at);
      if (await glow.isVisible()) await glow.click({ timeout: 1000 });
      else if (await box.isVisible()) await page.mouse.click(12, 300);
    }
    expect(await end.isVisible()).toBe(true);
  }).toPass({ intervals: [80], timeout: 4 * 60_000 });
  for (const id of ["bulbs", "dark", "careful", "queen", "fast", "king", "held", "play", "won", "others"]) expect(seen).toContain(id);
  await expect(page.locator(".tut-stage .boss-bar")).toContainText("Defeated!");
  expect(posts.filter((p) => /solo|match|battle|challenge/.test(p))).toEqual([]);
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
  expect(await kept()).toBe(before);
  expect(errors).toEqual([]);
});

test("the box never covers what a step lights, and Skip leaves the fight for the end card", async ({ page }) => {
  for (const at of ["yours", "clock", "champion"]) {
    await page.goto(`/?nolanding&tutorial=boss&at=${at}`);
    const box = page.locator(".tut-box.on");
    await expect(box).toBeVisible({ timeout: 30_000 });
    expect(await step(page)).toBe(at);
    const b = (await box.boundingBox())!;
    for (const lit of at === "yours" ? ["you-pawn", "champion"] : [at]) {
      const g = (await page.locator(`.tut-stage [data-tut="${lit}"]`).boundingBox())!;
      expect(g.x + g.width <= b.x || b.x + b.width <= g.x || g.y + g.height <= b.y || b.y + b.height <= g.y, `${at}: ${lit}`).toBe(true);
    }
  }
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
});
