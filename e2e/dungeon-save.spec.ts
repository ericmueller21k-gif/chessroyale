import { expect, type Page } from "@playwright/test";
import { pageAccountId, test } from "./helpers.ts";

/**
 * The dungeon's run on the server (docs/areas/dungeon-tokens.md, "Saving"; the app's dungeon-tokens/server-save.ts and the server's
 * dungeon.ts): a run goes up as the page leaves, and a device with no run of its own picks it up as it comes in, where the last move
 * ended and with the maze's newer fields (the lit piece) as they were.
 */
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens());
/** The pawn's first step from the start, (10, 1) to (10, 2), as the maze's own walk test makes it. */
async function step(page: Page) {
  await page.locator('[data-piece="pawn"]').click();
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => (window as any).__dungeonTile(10, 2));
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 10, r: 2 });
}
/** What the account's server holds for the Holiday maze. */
const held = async (page: Page) => (await (await page.request.get("/api/dungeon/run?dungeon=holiday")).json()) as { run: { beaten: string[]; at: unknown } | null; savedAt: number | null };

test("the dungeon's save: a move's run goes up as you leave, and a device with no run picks it up where the move ended", async ({ page }) => {
  // (What the screen sends: never a move; leaving, once; a run that hasn't changed since, nothing. The review of #1522, nit 8.)
  const posts: string[] = [];
  page.on("request", (r) => void (r.method() === "POST" && new URL(r.url()).pathname === "/api/dungeon/run" && posts.push(page.url())));
  // One move from a fixed seed (`?seed=6`: the rook lit, then the knight).
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  expect((await state(page)).roll).toBe("rook");
  await step(page);
  expect((await state(page)).roll).toBe("knight");
  await page.waitForTimeout(500);
  expect(posts).toEqual([]);

  // Leaving sends the run. Back in on the same device, its own copy is kept: nothing is picked up, and leaving again sends nothing.
  await page.goto("/");
  await expect.poll(async () => (await held(page)).run?.at).toEqual({ c: 10, r: 2 });
  expect(posts).toHaveLength(1);
  await page.goto("/dungeon-tokens");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).not.toHaveText("We picked up your saved run.");
  expect(await state(page)).toMatchObject({ you: { c: 10, r: 2 }, roll: "knight" });
  await expect(page.locator('[data-piece="pawn"]')).toBeEnabled();

  // A device with no run (its key wiped, as a new device has none) picks up the server's copy as it comes in.
  await page.evaluate(() => localStorage.removeItem("hunchess.tokenMaze.holiday.v1"));
  await page.reload();
  expect(posts).toHaveLength(1);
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
  await step(page);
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
  await expect.poll(async () => (await page.request.post("/api/dungeon/run", { data: { dungeon: "holiday", run, savedAt, base: [] } })).status()).toBe(200);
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

test("a move before the server answers can't replace the account's run: the tokens wait for its answer, and past the wait a run that never saw it isn't saved over it", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  // Another device's run on the server: Jingle beaten (#1522's review, S1: Ann's deep run, her computer's first visit).
  const run = { at: { c: 17, r: 13 }, beaten: ["jingle"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
  expect((await (await page.request.post("/api/dungeon/run", { data: { dungeon: "holiday", run, savedAt: Date.now(), base: [] } })).json()).saved).toBe(true);
  // (This device's ask held, as on a slow connection: the tokens stay greyed in place, then the wait runs out and you play on.)
  let answer = () => undefined as void;
  await page.route(
    (url) => url.pathname === "/api/dungeon/run",
    async (route) => {
      if (route.request().method() === "GET") await new Promise<void>((done) => (answer = done));
      await route.continue().catch(() => undefined);
    },
  );
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator('[data-piece="pawn"]')).toBeDisabled();
  await expect(page.locator('[data-piece="pawn"]')).toBeEnabled({ timeout: 15_000 });
  await step(page);
  await page.goto("/");
  answer();
  await page.unroute((url) => url.pathname === "/api/dungeon/run");
  await page.waitForTimeout(500);
  expect((await held(page)).run).toMatchObject({ at: { c: 17, r: 13 }, beaten: ["jingle"] });
});

test("another account's run on this device is never shown or sent: the next account opens the maze to a new run", async ({ page }) => {
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await step(page);
  await page.goto("/");
  await expect.poll(async () => (await held(page)).run?.at).toEqual({ c: 10, r: 2 });
  // (Signed out: the next session is another account on the same device, #1522's review, S2.)
  await page.context().clearCookies();
  await page.goto("/dungeon-tokens");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator('[data-piece="pawn"]')).toBeEnabled();
  expect((await state(page)).you).toEqual({ c: 10, r: 1 });
  await page.goto("/");
  await page.waitForTimeout(500);
  expect(await held(page)).toEqual({ run: null, savedAt: null });
});

test("following the account's wall of ice isn't play: the run follows it, and nothing goes up", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (r) => void (r.method() === "POST" && new URL(r.url()).pathname === "/api/dungeon/run" && posts.push(r.url())));
  await page.goto("/dungeon-tokens");
  // (The page's own account, made by its first requests, before the maze asks for the quest: its wall still stands.)
  await pageAccountId(page);
  await page.evaluate(() => {
    const run = { at: { c: 10, r: 1 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, wallDown: true };
    localStorage.setItem("hunchess.tokenMaze.holiday.v1", JSON.stringify(run));
  });
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect.poll(async () => (await state(page)).wallDown).toBe(false);
  await page.goto("/");
  await page.waitForTimeout(500);
  expect(posts).toEqual([]);
});
