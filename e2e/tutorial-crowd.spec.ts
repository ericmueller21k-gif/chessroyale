import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/** The 50 v 50's tutorial (docs/areas/crowd.md): its whole script on the real screens, tapping only what glows. The admins' switch is on for the local server. */
const words = (page: Page) => page.locator(".tut-words").textContent();

/** What each box said, by step, until the end card. */
async function playThrough(page: Page): Promise<Map<string, string[]>> {
  const said = new Map<string, string[]>();
  const end = page.getByTestId("tut-end");
  const glow = page.getByTestId("tut-glow");
  const root = page.locator(".tut-root[data-step]");
  await expect(async () => {
    if (await end.isVisible()) return;
    if ((await root.getAttribute("data-state")) === "line") {
      const step = (await root.getAttribute("data-step"))!;
      const text = (await words(page)) ?? "";
      const had = said.get(step) ?? [];
      if (!had.includes(text)) said.set(step, [...had, text]);
      if (await glow.isVisible()) await glow.click({ timeout: 1000 });
      else await page.mouse.click(12, 300);
    }
    expect(await end.isVisible()).toBe(true);
  }).toPass({ intervals: [60], timeout: 200_000 });
  return said;
}

test("the 50 v 50 tutorial plays from the beam to its end by tapping only what glows, and saves nothing", async ({ page }) => {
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
