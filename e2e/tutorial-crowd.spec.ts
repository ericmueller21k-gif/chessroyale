import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";
import { WALK_TEST_MS, walkTutorial } from "./tutorial-walk.ts";

/** The 50 v 50's tutorial (docs/areas/crowd.md): its whole script on the real screens, tapping only what glows. The admins' switch is on for the local server. */
const words = (page: Page) => page.locator(".tut-words").textContent();

/** What each box said, by step, until the end card. */
async function playThrough(page: Page): Promise<Map<string, string[]>> {
  const said = new Map<string, string[]>();
  await walkTutorial(page, ({ step, state, words: text }) => {
    if (state !== "line") return;
    const had = said.get(step) ?? [];
    if (!had.includes(text)) said.set(step, [...had, text]);
  });
  return said;
}

test("the 50 v 50 tutorial plays from the beam to its end by tapping only what glows, and saves nothing", async ({ page }) => {
  test.setTimeout(WALK_TEST_MS);
  // (The helpers start every test as coached already: this one starts as a new player's device, so a count would show.)
  const kept = ["hunchess.crowdCoached", "brc.voteHintSeen"];
  await page.addInitScript((keys) => keys.forEach((k) => localStorage.removeItem(k)), kept);
  const sent: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/?nolanding&tutorial=crowd");
  await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 30_000 });
  page.on("request", (r) => r.method() !== "GET" && /\/api\/(lobby|match|solo|xp|coins|quests)/.test(r.url()) && sent.push(r.url()));
  const said = await playThrough(page);
  // (The match is the same in every browser as in the unit test: 16 out on each side, and you're through.)
  expect(said.get("cut")?.[0]).toBe("32 players are out, and you're still in.");
  expect([...said.keys()]).toEqual(expect.arrayContaining(["shrink", "vote-pick", "pick", "power", "cut", "mate", "podium", "rank"]));
  expect([...said.values()].flat().filter((t) => /[{}]|tutorial\.|undefined|NaN/.test(t))).toEqual([]);
  expect(errors).toEqual([]);
  expect(sent).toEqual([]);
  expect(await page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), kept)).toEqual([null, null]);
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
});

test("skipping the 50 v 50 tutorial goes to its end card", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=crowd&at=clock");
  await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 30_000 });
  expect(await words(page)).toContain("This is your clock.");
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
});

test("the window resized at the podium and tapped on at once: the XP step's row is lit, on the screen", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "a computer's window");
  test.setTimeout(120_000);
  for (const [width, height] of [[1366, 768], [1920, 1080]] as const) {
    await page.setViewportSize({ width: 900, height: 700 });
    await page.goto("/?nolanding&quick&tutorial=crowd&at=podium");
    const at = (step: string) => page.locator(`.tut-root[data-step="${step}"][data-state="line"]`);
    await expect(at("podium")).toBeVisible({ timeout: 60_000 });
    // (Long enough for the light to have found the podium whole on the screen.)
    await page.waitForTimeout(600);
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await expect(async () => {
      if (!(await at("xp").count())) await page.mouse.click(12, 300);
      await expect(at("xp")).toBeVisible({ timeout: 400 });
    }).toPass({ intervals: [50], timeout: 2500 });
    await page.waitForTimeout(500);
    const row = (await page.locator('.tut-stage [data-tut~="xp"]').boundingBox())!;
    expect(row.y, `${width} x ${height}`).toBeGreaterThan(0);
    expect(row.y + row.height, `${width} x ${height}`).toBeLessThan(height);
  }
});
