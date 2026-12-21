import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The dungeon's run on the server (docs/areas/dungeon-tokens.md, "Saving"; the app's dungeon-tokens/server-save.ts and the server's
 * dungeon.ts): a run goes up as the page leaves, and a device with no run of its own picks it up as it comes in, where the last move
 * ended and with the maze's newer fields (the lit piece) as they were.
 */
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens());

test("the dungeon's save: a move's run goes up as you leave, and a device with no run picks it up where the move ended", async ({ page }) => {
  // One move from a fixed seed (`?seed=6`: the rook lit, then the knight), as the maze's own walk test makes it.
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  expect((await state(page)).roll).toBe("rook");
  await page.locator('[data-piece="pawn"]').click();
  await page.waitForTimeout(300);
  const step = await page.evaluate(() => (window as any).__dungeonTile(10, 2));
  await page.mouse.click(step.x, step.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 10, r: 2 });
  expect((await state(page)).roll).toBe("knight");

  // Leaving sends the run. Back in on the same device, its own copy is kept: nothing is picked up.
  await page.goto("/dungeon-tokens");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).not.toHaveText("We picked up your saved run.");
  expect(await state(page)).toMatchObject({ you: { c: 10, r: 2 }, roll: "knight" });

  // A device with no run (its key wiped, as a new device has none) picks up the server's copy as it comes in.
  await page.evaluate(() => localStorage.removeItem("hunchess.tokenMaze.holiday.v1"));
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).toHaveText("We picked up your saved run.");
  expect(await state(page)).toMatchObject({ you: { c: 10, r: 2 }, roll: "knight" });
});

// (Feedback: guests get nothing stored. The dungeon's own check sends a guest's run nowhere (dungeon-save.test.ts), and the app's guest guard
// answers any request it may not make unsent: either is enough here.)
test("a guest where sign-in is set up: the run stays on the device, and nothing is asked of the server or sent to it", async ({ page }) => {
  await page.route("**/api/auth/config", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...((await res.json()) as object), onlineNeedsSignIn: true } });
  });
  const asked: string[] = [];
  page.on("request", (r) => void (r.url().includes("/api/dungeon/run") && asked.push(r.method())));
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await page.locator('[data-piece="pawn"]').click();
  await page.waitForTimeout(300);
  const step = await page.evaluate(() => (window as any).__dungeonTile(10, 2));
  await page.mouse.click(step.x, step.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 10, r: 2 });
  // Leaving and coming back: the device's own run, and not one request about it.
  await page.goto("/dungeon-tokens");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  expect(await state(page)).toMatchObject({ you: { c: 10, r: 2 }, roll: "knight" });
  await page.waitForTimeout(1_000);
  expect(asked).toEqual([]);
});

test("a copy taken from the server that opens the last stretch: the maze is built again with it under the cover, where the copy stands", async ({ page }) => {
  test.setTimeout(90_000);
  const root = page.locator(".dt-root");
  await page.goto("/dungeon-tokens?allpieces");
  await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 30_000 });
  expect((await state(page)).rows).toBe(31);
  // Another device's run on the server: Holly beaten, two tiles north of her (as dungeon-last-stretch.spec.ts keeps one on the device).
  const run = { at: { c: 17, r: 27 }, beaten: ["jingle", "tinsel", "sprout", "holly"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
  const savedAt = Date.now();
  await expect.poll(async () => (await page.request.post("/api/dungeon/run", { data: { dungeon: "holiday", run, savedAt } })).status()).toBe(200);
  // (Its answer held until this device's maze is drawn, so the world is built a second time, as on a slow connection.)
  let held = false;
  await page.route(
    (url) => url.pathname === "/api/dungeon/run",
    async (route) => {
      if (route.request().method() === "GET") {
        held = true;
        await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 30_000 });
      }
      await route.continue();
    },
  );
  await page.reload();
  await expect(page.getByTestId("dt-line")).toHaveText("We picked up your saved run.", { timeout: 30_000 });
  expect(held).toBe(true);
  await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 30_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 10_000 });
  expect(await state(page)).toMatchObject({ rows: 48, you: { c: 17, r: 27 }, beaten: ["jingle", "tinsel", "sprout", "holly"] });
});
