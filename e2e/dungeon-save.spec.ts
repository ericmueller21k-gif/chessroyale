import { expect, type Locator, type Page } from "@playwright/test";
import { asAdmin, bossAloneFromHome, endBattle, keepMazeRun, pickMove, settled, submitMove, test, tokenWalk } from "./helpers.ts";

test.beforeEach(({ context }) => tokenWalk(context));

/**
 * The dungeon's run on the server (docs/areas/dungeon-tokens.md, "Saving"; the app's dungeon-tokens/server-save.ts and the server's
 * dungeon.ts): a run goes up as the page leaves, and a device with no run of its own picks it up as it comes in, where the last move
 * ended and with the maze's newer fields (the lit piece) as they were.
 */
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens());
/** The pawn's first step from the start, (10, 1) to (10, 2), as the maze's own walk test makes it. */
async function step(page: Page) {
  await tapTile(page, "pawn", 10, 2);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 10, r: 2 });
}
/**
 * Picks `piece`'s token (null: it's picked already) and taps tile (c, r), once the maze is drawn and the tile holds still. (The tokens can be
 * tapped before the maze is there: a slow machine's click on a tile found none, or missed it. Dec 22.)
 */
async function tapTile(page: Page, piece: string | null, c: number, r: number) {
  const root = page.locator(".dt-root");
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  if (piece) await page.locator(`[data-piece="${piece}"]`).click();
  await expect(root).toHaveAttribute("data-stage", "picked");
  const at = await settled(page, () => page.evaluate(([c, r]) => (window as any).__dungeonTile(c, r) as { x: number; y: number }, [c, r] as const));
  await page.mouse.click(at.x, at.y);
}
/** What the account's server holds for the Holiday maze. */
const held = async (page: Page) => (await (await page.request.get("/api/dungeon/run?dungeon=holiday")).json()) as { run: { beaten: string[]; at: unknown } | null; savedAt: number | null };

/** An answer a test holds back may take a slow machine longer than the app gives a request (15 s, Dec 25): this page waits 90 s for one. */
const patient = (page: Page) =>
  page.addInitScript(() => {
    const real = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = (ms) => real(Math.max(ms, 90_000));
  });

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

test("a move before the server answers can't replace the account's run: the tokens and Start over wait for its answer; past the wait, a run that never saw it isn't saved over it, and the line says so", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  // Another device's run on the server: Jingle beaten (#1522's review, S1: Ann's deep run, her computer's first visit).
  const run = { at: { c: 17, r: 13 }, beaten: ["jingle"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
  expect((await (await page.request.post("/api/dungeon/run", { data: { dungeon: "holiday", run, savedAt: Date.now(), base: [] } })).json()).saved).toBe(true);
  // (This device's ask held, as on a slow connection: the tokens stay greyed in place, then the wait runs out and you play on.)
  await patient(page);
  let answer = () => undefined as void;
  await page.route(
    (url) => url.pathname === "/api/dungeon/run",
    async (route) => {
      if (route.request().method() === "GET") await new Promise<void>((done) => (answer = done));
      await route.continue().catch(() => undefined);
    },
  );
  // (The wait is 4 s of real time, less than a slow machine may take between two looks from here: the page notes both itself, on the first
  // frame the maze is ready.)
  await page.addInitScript(() => {
    const look = () => {
      if (!document.querySelector('.dt-root[data-ready="1"]')) return void requestAnimationFrame(look);
      const grey = (q: string) => document.querySelector<HTMLButtonElement>(q)?.disabled ?? null;
      (window as any).__greyed = { pawn: grey('[data-piece="pawn"]'), over: grey(".dt-over") };
    };
    requestAnimationFrame(look);
  });
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const over = page.getByRole("button", { name: "Start over" });
  await expect.poll(() => page.evaluate(() => (window as any).__greyed ?? null), { message: "greyed as the maze is ready" }).toEqual({ pawn: true, over: true });
  await expect(page.locator('[data-piece="pawn"]')).toBeEnabled({ timeout: 15_000 });
  await expect(over).toBeEnabled();
  await step(page);
  // (The answer comes now: its copy can't be taken under a run you've played, so the line says what to do. In the line's own place, in
  // two rows at most: nothing shifts.)
  const line = page.getByTestId("dt-line");
  const was = (await line.boundingBox())!;
  answer();
  await expect(line).toHaveText("Your run was saved on another device. Leave and come back in to pick it up.");
  const box = (await line.boundingBox())!;
  expect(box.y).toBeCloseTo(was.y, 0);
  expect(box.height).toBeLessThan(3 * 14 * 1.3 + 12);
  // (It stays the line's words for the visit: a token's tap doesn't clear it. #1522's final delta review, nit 4.)
  // (The pawn stays picked after its step, so this tap puts it back.)
  await page.locator('[data-piece="pawn"]').click();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "idle");
  await expect(line).toHaveText("Your run was saved on another device. Leave and come back in to pick it up.");
  await page.goto("/");
  await page.unroute((url) => url.pathname === "/api/dungeon/run");
  await page.waitForTimeout(500);
  expect((await held(page)).run).toMatchObject({ at: { c: 17, r: 13 }, beaten: ["jingle"] });
});

test("the maze open in two tabs, and one picks up a run saved on another device: the other tab says so at its next move, and never saves its older run over it", async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator('[data-piece="pawn"]')).toBeEnabled({ timeout: 30_000 });
  const run = { at: { c: 17, r: 13 }, beaten: ["jingle"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
  const savedAt = Date.now();
  expect((await (await page.request.post("/api/dungeon/run", { data: { dungeon: "holiday", run, savedAt, base: [] } })).json()).saved).toBe(true);
  const other = await context.newPage();
  await other.goto("/dungeon-tokens");
  await expect(other.getByTestId("dt-line")).toHaveText("We picked up your saved run.", { timeout: 30_000 });
  await page.bringToFront();
  await step(page);
  await expect(page.getByTestId("dt-line")).toHaveText("Your run was saved on another device. Leave and come back in to pick it up.");
  await page.goto("/");
  await page.waitForTimeout(500);
  expect(await held(page)).toMatchObject({ run: { at: { c: 17, r: 13 }, beaten: ["jingle"] }, savedAt });
  // (Back in, it's the run picked up.)
  await page.goto("/dungeon-tokens");
  await expect(page.locator('[data-piece="pawn"]')).toBeEnabled({ timeout: 30_000 });
  expect(await state(page)).toMatchObject({ you: { c: 17, r: 13 }, beaten: ["jingle"] });
});

test("in that older tab, a move a minion stops starts no fight (it would count for nothing): you're back where it started, and the line says why", async ({ page, context }) => {
  test.setTimeout(90_000);
  const root = page.locator(".dt-root");
  await page.goto("/dungeon-tokens?allpieces");
  // (Standing where the queen sent north walks into Jingle's line, as in dungeon-tokens.spec.ts.)
  const run = { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 2, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
  await keepMazeRun(page, run, { onServer: true });
  await page.reload();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator('[data-piece="queen"]')).toBeEnabled({ timeout: 15_000 });
  const was = (await held(page)).savedAt!;
  const theirs = { ...run, at: { c: 17, r: 13 }, beaten: ["jingle"] };
  expect((await (await page.request.post("/api/dungeon/run", { data: { dungeon: "holiday", run: theirs, savedAt: was + 1, base: [was] } })).json()).saved).toBe(true);
  const other = await context.newPage();
  await other.goto("/dungeon-tokens");
  await expect(other.getByTestId("dt-line")).toHaveText("We picked up your saved run.", { timeout: 30_000 });
  await page.bringToFront();
  await tapTile(page, "queen", 17, 10);
  await expect(page.getByTestId("dt-line")).toHaveText("Your run was saved on another device. Leave and come back in to pick it up.");
  await expect(root).toHaveAttribute("data-stage", "idle", { timeout: 10_000 });
  // (Past the time his "!" and his walk up take before a fight.)
  await page.waitForTimeout(2_500);
  await expect(root).toHaveAttribute("data-stage", "idle");
  expect(await state(page)).toMatchObject({ you: { c: 17, r: 7 }, fight: null, lives: 2 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0);
});

test("a tab opened before the first one's first move, answered after a save of it: it shows the newer run played on this device since", async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator('[data-piece="pawn"]')).toBeEnabled({ timeout: 30_000 });
  const other = await context.newPage();
  await patient(other);
  let ask = () => undefined as void;
  let answer = () => undefined as void;
  const read = new Promise<void>((done) => (ask = done));
  const go = new Promise<void>((done) => (answer = done));
  let asked = false;
  await other.route(
    (url) => url.pathname === "/api/dungeon/run",
    async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      asked = true;
      await read;
      const res = await route.fetch();
      await go;
      await route.fulfill({ response: res });
    },
  );
  await other.goto("/dungeon-tokens?seed=6");
  await expect.poll(() => asked, { timeout: 30_000 }).toBe(true);
  // The first tab: a move, saved as it's hidden; the second tab's answer is read then, and comes after one more move here.
  await page.bringToFront();
  await step(page);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await expect.poll(async () => (await held(page)).run?.at).toEqual({ c: 10, r: 2 });
  ask();
  await other.waitForTimeout(500);
  await tapTile(page, null, 10, 3);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 10, r: 3 });
  answer();
  await other.bringToFront();
  await expect(other.getByTestId("dt-line")).toHaveText("We picked up your saved run.", { timeout: 15_000 });
  await expect.poll(async () => (await state(other)).you).toEqual({ c: 10, r: 3 });
});

test("a page the browser may bring back with Back isn't left for good: a save lost as it went away is sent again", async ({ page }) => {
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator('[data-piece="pawn"]')).toBeEnabled({ timeout: 30_000 });
  await step(page);
  // (The save as the page goes away never gets through. The page's own fetch, stubbed for that one.)
  const lost = await page.evaluate(async () => {
    const real = window.fetch;
    let sent = 0;
    window.fetch = (u, i) => (String(u) === "/api/dungeon/run" && !sent++ ? Promise.reject(new TypeError("offline")) : real.call(window, u, i));
    dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    await new Promise((r) => setTimeout(r, 100));
    return sent;
  });
  expect(lost).toBe(1);
  expect((await held(page)).run).toBeNull();
  await page.goto("/");
  await expect.poll(async () => (await held(page)).run?.at).toEqual({ c: 10, r: 2 });
});

test("back from a fight, its result waits for the server's answer: a run saved meanwhile on another device is picked up, the fight's result going with the run it replaces", async ({ page }) => {
  test.setTimeout(180_000);
  const root = page.locator(".dt-root");
  await page.goto("/dungeon-tokens?allpieces");
  // A run of yours, saved, standing where the queen sent north walks into Jingle's line (dungeon-tokens.spec.ts plays it).
  await keepMazeRun(page, { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false }, { onServer: true });
  await page.reload();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Start over" })).toBeEnabled({ timeout: 15_000 });
  // (Another device saves over the same copy meanwhile (#1522's delta review, S2): it stands just north of the start.)
  const was = await held(page);
  const other = { at: { c: 10, r: 2 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
  expect((await (await page.request.post("/api/dungeon/run", { data: { dungeon: "holiday", run: other, savedAt: was.savedAt! + 1, base: [was.savedAt] } })).json()).saved).toBe(true);
  // Jingle's fight, resigned: a loss.
  await tapTile(page, "queen", 17, 10);
  await expect.poll(async () => (await state(page)).fight?.minion, { timeout: 15_000 }).toBe("jingle");
  await expect(page.getByRole("status", { name: /Gingerbread Man, threat/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 10_000 });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  const back = page.getByRole("button", { name: "Back to the dungeon" });
  await expect(back.or(root)).toBeVisible({ timeout: 30_000 });
  if (await back.isVisible()) await back.click();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 10_000 });
  // The copy saved meanwhile is the run now, its extra life still there; nothing more goes up until you play.
  await expect(page.getByTestId("dt-line")).toHaveText("We picked up your saved run.");
  expect(await state(page)).toMatchObject({ you: { c: 10, r: 2 }, fight: null, lives: 1, beaten: [] });
  await page.goto("/");
  await page.waitForTimeout(500);
  expect((await held(page)).savedAt).toBe(was.savedAt! + 1);
});

test("a page loaded again while a fight's result waits under the cover for the server still settles it, once; a fight starting drops a result kept from before", async ({ page }) => {
  test.setTimeout(180_000);
  const root = page.locator(".dt-root");
  const KEPT = "hunchess.tokenMaze.result.v1";
  const kept = () => page.evaluate((k) => sessionStorage.getItem(k), KEPT);
  await page.goto("/dungeon-tokens?allpieces");
  // A run of yours, saved, standing where the queen sent north walks into Jingle's line (dungeon-tokens.spec.ts plays it).
  await keepMazeRun(page, { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false }, { onServer: true });
  await page.reload();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Start over" })).toBeEnabled({ timeout: 15_000 });
  // (A result left in the tab from before, as if a fight's: the fight starting drops it, so it can't settle this one.)
  await page.evaluate((k) => sessionStorage.setItem(k, JSON.stringify({ result: { won: true, n: 9, minion: "jingle" }, fought: { refereed: false, had: null } })), KEPT);
  // Jingle's fight, resigned: a loss.
  await tapTile(page, "queen", 17, 10);
  await expect.poll(async () => (await state(page)).fight?.minion, { timeout: 15_000 }).toBe("jingle");
  await expect(page.getByRole("status", { name: /Gingerbread Man, threat/ })).toBeVisible({ timeout: 60_000 });
  expect(await kept()).toBeNull();
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 10_000 });
  // (The maze's next ask is never answered, so the result waits under the cover. A stub of this page's own fetch, not a held route: a
  // reload cancels a real request, and its failure settled the result in the page going away, which an app killed never does.)
  await page.evaluate(() => {
    const real = window.fetch.bind(window);
    window.fetch = (u: RequestInfo | URL, i?: RequestInit) => (String(u).startsWith("/api/dungeon/run?") ? new Promise<Response>(() => undefined) : real(u, i));
  });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  const back = page.getByRole("button", { name: "Back to the dungeon" });
  await expect(back.or(root)).toBeVisible({ timeout: 30_000 });
  if (await back.isVisible()) await back.click();
  // Back in the maze, the result waits under the cover (`saveWaitMs`, 4 s). The page is loaded again then.
  // (The cover is on from the maze's first render; its test hook is set in an effect after the first paint, so it's waited for.)
  await expect(page.locator(".dt-cover")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__dungeonTokens?.() ?? null)).toMatchObject({ fight: { minion: "jingle" }, lives: 1 });
  expect(JSON.parse((await kept())!)).toMatchObject({ result: { won: false, minion: "jingle" } });
  await page.reload();
  // It's still settled: the extra life spent, back where the move started, and the fight isn't played again.
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).toContainText("Jingle won. You get your move back", { timeout: 15_000 });
  expect(await state(page)).toMatchObject({ you: { c: 17, r: 7 }, fight: null, lives: 0 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 10_000 });
  expect(await kept()).toBeNull();
  // Once: loaded again, the run is as it was left, and nothing is settled a second time.
  await page.reload();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator('[data-piece="pawn"]')).toBeEnabled({ timeout: 15_000 });
  await expect(page.getByTestId("dt-line")).not.toContainText("won. You get your move back");
  expect(await state(page)).toMatchObject({ you: { c: 17, r: 7 }, fight: null, lives: 0 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0);
  // Another fight's result never settles the one waiting (#1599's review, nit 2): a win over Jingle left in the tab, the run waiting on
  // Tinsel. It's dropped, and Tinsel's fight is played (his kind's battle), not won.
  await keepMazeRun(page, { at: { c: 17, r: 7 }, beaten: ["jingle"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion: "tinsel", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "pawn" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false }, { onServer: true });
  await page.evaluate((k) => sessionStorage.setItem(k, JSON.stringify({ result: { won: true, n: 9, minion: "jingle" }, fought: { refereed: false, had: null } })), KEPT);
  await page.reload();
  await expect(page.getByRole("status", { name: /threat/ })).toBeVisible({ timeout: 60_000 });
  expect(await kept()).toBeNull();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("hunchess.tokenMaze.holiday.v1")!))).toMatchObject({ beaten: ["jingle"], fight: { minion: "tinsel" } });
});

/** You stand where Jingle sees you two tiles on, the queen lit, with one extra life. */
const BY_JINGLE = { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, roll: "queen", lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
/**
 * Jingle's fight waiting in the maze, with one extra life: it starts as the maze opens; a move of yours, so it's kept; then the app
 * opened again on home. `moves`: the kept game is given that many moves of yours. (An admin's page, and `?debug`: endBattle's hook.)
 */
async function leaveFight(page: Page, moves = 1) {
  await keepMazeRun(page, { ...BY_JINGLE, fight: { minion: "jingle", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "queen" } }, { onServer: true });
  await page.goto("/dungeon-tokens?debug");
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  const turn = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, allowed: ((window as any).match.runner.crowdAllowed() ?? null) as string[] | null }));
  await submitMove(page, pickMove(turn.fen, { allowed: turn.allowed }), turn.fen);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("brc.soloKept") !== null), { timeout: 30_000 }).toBe(true);
  await page.goto("/?debug");
  await expect(page.getByTestId("game-in-progress")).toBeVisible({ timeout: 30_000 });
  if (moves === 1) return;
  await page.evaluate((n) => {
    const k = JSON.parse(localStorage.getItem("brc.soloKept")!);
    k.kept.moves = Array.from({ length: n }, () => k.kept.moves[0]);
    localStorage.setItem("brc.soloKept", JSON.stringify(k));
  }, moves);
  await page.reload();
  await expect(page.getByTestId("game-in-progress")).toContainText(`Move ${moves}`, { timeout: 30_000 });
}
const phase = (page: Page) => page.evaluate(() => (window as any).match?.phase?.kind ?? null);
/** The maze drawn, with nothing over it. */
async function mazeShown(page: Page) {
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 15_000 });
}

test("a minion's fight left for home and resumed from its card goes back to the maze with its result: a win beats him, a loss costs a life (Dec 22)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await asAdmin(page);
  await page.goto("/?debug");
  for (const outcome of ["win", "loss"] as const) {
    await leaveFight(page);
    await page.getByTestId("game-in-progress").getByRole("button", { name: "Resume" }).click({ timeout: 30_000 });
    await endBattle(page, outcome);
    await page.getByRole("button", { name: "Back to the dungeon" }).click({ timeout: 30_000 });
    await mazeShown(page);
    expect(await state(page), outcome).toMatchObject(outcome === "win" ? { you: { c: 17, r: 9 }, fight: null, beaten: ["jingle"], lives: 1 } : { you: { c: 17, r: 7 }, fight: null, beaten: [], lives: 0 });
    await page.goto("/?debug");
  }
});

test("a minion's fight left before move 1 says it's a loss and goes back to the maze, and it is one there (Dec 22)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  await asAdmin(page);
  await page.goto("/?debug");
  await keepMazeRun(page, { ...BY_JINGLE, fight: { minion: "jingle", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "queen" } }, { onServer: true });
  // (Seen before your first move's clock starts: the app's own question, asked as soon as the fight can be left.)
  await page.goto("/dungeon-tokens?debug");
  await page.waitForFunction(() => (window as any).match?.exit === "leave", null, { timeout: 60_000 });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: "Leave the match" }).click();
  const ask = page.getByRole("alertdialog", { name: "Leave the match?" });
  await expect(ask).toContainText("You'll go back to the maze, and the Gingerbread Man wins this fight. It counts as a loss.");
  await ask.getByRole("button", { name: "Leave", exact: true }).click();
  await mazeShown(page);
  await expect(page.getByTestId("dt-line")).toHaveText("Jingle won. You get your move back, with no extra lives left.");
  expect(await state(page)).toMatchObject(LOST);
});

/** After the loss: back where the move started, the one extra life gone, and no fight waiting. */
const LOST = { you: { c: 17, r: 7 }, fight: null, beaten: [], lives: 0 };
const deviceRun = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("hunchess.tokenMaze.holiday.v1")!));

test("a minion's fight forfeited from home's card costs a life after 10 moves; under 10 it waits in the maze and starts again (Dec 22)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await asAdmin(page);
  await page.goto("/?debug");
  const card = page.getByTestId("game-in-progress");
  await leaveFight(page, 10);
  await expect(card).toContainText("Forfeiting counts as a loss.");
  await card.getByRole("button", { name: "Forfeit" }).click();
  // (On the device and on the account at once, the maze not opened.)
  await expect.poll(() => deviceRun(page), { timeout: 15_000 }).toMatchObject({ at: LOST.you, fight: null, lives: 0 });
  await expect.poll(async () => (await held(page)).run, { timeout: 15_000 }).toMatchObject({ at: LOST.you, lives: 0 });
  await page.goto("/dungeon-tokens?debug");
  await mazeShown(page);
  expect(await state(page)).toMatchObject(LOST);

  await page.goto("/?debug");
  await leaveFight(page, 9);
  await expect(card).toContainText("Under 10 moves, forfeiting doesn't count.");
  await card.getByRole("button", { name: "Forfeit" }).click();
  await expect(card).toHaveCount(0);
  expect(await deviceRun(page)).toMatchObject({ lives: 1, fight: { minion: "jingle" } });
  await page.goto("/dungeon-tokens?debug");
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
});

test("a minion's fight forfeited over the maze is lost there: from the card, which the fight waits for; walking into a fight with a game kept asks over the maze, before the black (Dec 22)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await asAdmin(page);
  await page.goto("/?debug");
  await leaveFight(page, 10);
  const kept = await page.evaluate(() => localStorage.getItem("brc.soloKept")!);
  const line = page.getByTestId("dt-line");
  await page.goto("/dungeon-tokens?debug");
  await mazeShown(page);
  await expect(page.locator(".dt-root")).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  // (The fight waiting would start now: it waits for the card, with no black over it.)
  await page.waitForTimeout(1500);
  await expect(page.locator(".boss-wipe")).toHaveCount(0);
  await page.getByTestId("game-in-progress").getByRole("button", { name: "Forfeit" }).click();
  await expect(line).toHaveText("Jingle won. You get your move back, with no extra lives left.", { timeout: 15_000 });
  expect(await state(page)).toMatchObject(LOST);
  await expect.poll(async () => (await held(page)).run, { timeout: 15_000 }).toMatchObject({ at: LOST.you, lives: 0 });

  // Kept by another tab, as you walk into Jingle: what's asked shows over the maze, before his fight's black opening.
  const walkIn = async (minion: string) => {
    await page.evaluate((k) => localStorage.setItem("brc.soloKept", k), kept.replace('"minion":"jingle"', `"minion":"${minion}"`));
    await tapTile(page, "queen", 17, 9);
  };
  const wipe = page.locator(".boss-wipe");
  // This very fight: its card, and Forfeit is the loss.
  await walkIn("jingle");
  await expect(page.getByTestId("game-in-progress")).toBeVisible({ timeout: 30_000 });
  await expect(wipe).toHaveCount(0);
  await page.getByTestId("game-in-progress").getByRole("button", { name: "Forfeit" }).click();
  await expect(line).toHaveText("Jingle beat you with no extra lives left, so your run starts over.", { timeout: 15_000 });
  expect(await phase(page)).toBeNull();
  expect(await state(page)).toMatchObject({ fight: null, beaten: [] });

  // Another minion's: the question. Cancel gives your move back; Forfeit costs this run nothing, and Jingle's fight starts.
  await page.goto("/?debug");
  await keepMazeRun(page, BY_JINGLE, { onServer: true });
  await page.goto("/dungeon-tokens?debug");
  await mazeShown(page);
  const ask = page.getByRole("alertdialog", { name: "Forfeit your game in progress?" });
  await walkIn("tinsel");
  await expect(ask).toBeVisible({ timeout: 30_000 });
  await expect(wipe).toHaveCount(0);
  // (Its last line is never one word alone: "loss." was.)
  const lastLine = await ask.locator(".mm-confirm-note").evaluate((el) => {
    const text = el.firstChild as Text, r = document.createRange();
    const top = (i: number) => (r.setStart(text, i), r.setEnd(text, i + 1), r.getBoundingClientRect().top);
    let from = text.length - 1;
    while (from > 0 && Math.abs(top(from - 1) - top(text.length - 1)) < 4) from--;
    return text.data.slice(from).trim();
  });
  expect(lastLine).toContain(" ");
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(line).toHaveText("You get your move back.");
  expect(await state(page)).toMatchObject({ you: { c: 17, r: 7 }, fight: null, lives: 1 });
  await walkIn("tinsel");
  await ask.getByRole("button", { name: "Forfeit" }).click({ timeout: 30_000 });
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  expect(await deviceRun(page)).toMatchObject({ lives: 1, fight: { minion: "jingle" } });
});

test("a kept game's card or question and \"Leave the dungeon?\" are never up together: the back gesture and Escape go to the one on top (Dec 22)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await asAdmin(page);
  await page.goto("/?debug");
  await leaveFight(page);
  const kept = await page.evaluate(() => localStorage.getItem("brc.soloKept")!);
  const dialogs = page.getByRole("alertdialog");
  const leaving = page.getByRole("alertdialog", { name: "Leave the dungeon?" });
  const line = page.getByTestId("dt-line");
  /** The one dialog up, over the maze still. */
  const only = async (d: Locator) => {
    await expect(d).toBeVisible({ timeout: 30_000 });
    await expect(dialogs).toHaveCount(1);
    await expect(page).toHaveURL(/\/dungeon-tokens/);
  };
  // The card waits for Resume or Forfeit: a back gesture (twice) or Escape changes nothing.
  await page.goto("/dungeon-tokens?debug");
  await mazeShown(page);
  const card = page.getByTestId("game-in-progress");
  await only(card);
  for (const away of [() => page.goBack(), () => page.goBack(), () => page.keyboard.press("Escape")]) {
    await away();
    await page.waitForTimeout(300);
    await only(card);
  }

  // Another minion's kept game: the question, as you walk into Jingle. The gesture and Escape are its Cancel, and you're still in the maze.
  await page.goto("/?debug");
  await keepMazeRun(page, BY_JINGLE, { onServer: true });
  await page.evaluate(() => localStorage.removeItem("brc.soloKept"));
  await page.goto("/dungeon-tokens?debug");
  await mazeShown(page);
  await page.evaluate((k) => localStorage.setItem("brc.soloKept", k), kept.replace('"minion":"jingle"', '"minion":"tinsel"'));
  const ask = page.getByRole("alertdialog", { name: "Forfeit your game in progress?" });
  for (const away of [() => page.goBack(), () => page.keyboard.press("Escape")]) {
    await tapTile(page, "queen", 17, 9);
    await only(ask);
    await away();
    await expect(dialogs).toHaveCount(0);
    await expect(line).toHaveText("You get your move back.");
    await expect(page).toHaveURL(/\/dungeon-tokens/);
    expect(await state(page)).toMatchObject({ you: { c: 17, r: 7 }, fight: null, lives: 1 });
  }

  // "Leave the dungeon?" asked on the walk to him: his fight, and its question, wait for the answer.
  // (Back is pressed in the page as the tile's tap ends: a slow machine's own tap on it came after the walk, on the question. Dec 23.)
  await page.locator('[data-piece="queen"]').click();
  const pressed = await page.evaluateHandle(() => {
    const at = { stage: "", onTop: false };
    const press = () => {
      const back = document.querySelector<HTMLElement>('.dt-top button[aria-label="Back"]')!;
      const b = back.getBoundingClientRect();
      at.stage = (window as any).__dungeonTokens().stage;
      at.onTop = back.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
      back.click();
    };
    addEventListener("click", press, { once: true });
    return at;
  });
  await tapTile(page, null, 17, 9);
  await only(leaving);
  expect(await pressed.jsonValue()).toEqual({ stage: "moving", onTop: true });
  await expect.poll(async () => (await state(page)).stage, { timeout: 15_000 }).toBe("fight");
  await page.waitForTimeout(500);
  await only(leaving);
  await leaving.getByRole("button", { name: "Stay", exact: true }).click();
  await only(ask);
  // (The gesture is the question's now; the next one asks to leave.)
  await page.goBack();
  await expect(line).toHaveText("You get your move back.");
  await expect(dialogs).toHaveCount(0);
  await page.goBack();
  await only(leaving);
});

test("a minion's fight resumed from its card over the maze plays on, and the maze doesn't start it again meanwhile (Dec 22)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(180_000);
  await asAdmin(page);
  await page.goto("/?debug");
  await leaveFight(page);
  await page.goto("/dungeon-tokens?debug");
  await mazeShown(page);
  const wipes = await page.evaluateHandle(() => {
    const seen = { n: 0 };
    new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => void ((n as Element).classList?.contains("boss-wipe") && seen.n++)))).observe(document.body, { childList: true });
    return seen;
  });
  await page.getByTestId("game-in-progress").getByRole("button", { name: "Resume" }).click();
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  expect((await wipes.jsonValue()).n).toBe(0);
  await expect(page.getByTestId("game-in-progress")).toHaveCount(0);
  await endBattle(page, "win");
  await page.getByRole("button", { name: "Back to the dungeon" }).click({ timeout: 30_000 });
  await mazeShown(page);
  expect(await state(page)).toMatchObject({ you: { c: 17, r: 9 }, fight: null, beaten: ["jingle"], lives: 1 });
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
  // (A run of the page's own account, saved, with the wall down; the account's wall still stands.)
  await keepMazeRun(page, { at: { c: 10, r: 1 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, wallDown: true }, { onServer: true });
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect.poll(async () => (await state(page)).wallDown).toBe(false);
  await page.goto("/");
  await page.waitForTimeout(500);
  expect(posts).toEqual([]);
});

test.describe("a minion's fight whose code won't load (Dec 23)", () => {
  // (No service worker: it answers the game's files from its copy, so a failed load can't be staged through it.)
  test.use({ serviceWorkers: "block" });
  const SAID = "Couldn't load the game. Check your connection and try again.";
  const solo = /\/assets\/solo-[^/]*\.js$/;

  // (Home showed instead, and the next battle, an ordinary one, was settled as the minion's: a loss took the maze's extra life.)
  for (const outcome of ["win", "loss"] as const)
    test(`you're back in the maze with nothing lost, and the next boss battle is an ordinary one (a ${outcome})`, { tag: "@phone-only" }, async ({ page }) => {
      test.setTimeout(180_000);
      await asAdmin(page);
      await page.goto("/?debug");
      await keepMazeRun(page, BY_JINGLE, { onServer: true });
      await page.route(solo, (r) => r.abort("connectionreset"));
      // (An older browser, CI's and Safari, keeps the failed file: Boss Battle loads the page again as it opens. The tests' hooks stay on.)
      await page.addInitScript(() => void (/[?&]debug/.test(location.search) || history.replaceState(history.state, "", `${location.pathname}?debug`)));
      await page.goto("/dungeon-tokens?debug");
      await mazeShown(page);
      await tapTile(page, "queen", 17, 9);
      await expect(page.getByTestId("dt-line")).toHaveText(SAID, { timeout: 30_000 });
      await mazeShown(page);
      const before = { you: { c: 17, r: 7 }, fight: null, beaten: [], lives: 1 };
      expect(await state(page)).toMatchObject(before);
      // The code can be had again: out of the maze to home, and a battle from Boss Battle on this same page.
      await page.unroute(solo);
      await page.locator('.dt-top button[aria-label="Back"]').click();
      await page.getByRole("alertdialog", { name: "Leave the dungeon?" }).getByRole("button", { name: "Leave", exact: true }).click();
      await bossAloneFromHome(page);
      // (START loads the page again here, see above: waited for in a way that lives through it. endBattle's own question, asked just as the
      // page went, failed twice on main, Dec 23.)
      await page.waitForFunction(() => (window as any).match?.phase?.kind === "play", undefined, { timeout: 60_000 });
      await endBattle(page, outcome);
      await expect(page.locator(".es-screen .actions .btn").first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("button", { name: "Back to the dungeon" })).toHaveCount(0);
      expect(await deviceRun(page)).toMatchObject({ at: before.you, fight: null, beaten: [], lives: 1 });
    });

  test("the pair's fight failing twice: the second meeting loads the page again on the maze, once, and their match opens", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(180_000);
    // (It fails until the page is asked for again, as in a browser that keeps a failed file.)
    let loads = 0;
    await page.goto("/");
    await keepMazeRun(page, { ...BY_JINGLE, at: { c: 15, r: 21 }, beaten: ["jingle", "tinsel", "sprout"], roll: "rook" }, { onServer: true });
    page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++));
    await page.route(solo, (r) => (loads === 1 ? r.abort("connectionreset") : r.continue()));
    await page.goto("/dungeon-tokens");
    await mazeShown(page);
    await tapTile(page, "rook", 17, 21);
    await expect(page.getByTestId("dt-line")).toHaveText(SAID, { timeout: 30_000 });
    await mazeShown(page);
    expect(await state(page)).toMatchObject({ you: { c: 15, r: 21 }, fight: null, lives: 1 });
    expect(loads, "no reload by itself").toBe(1);
    await tapTile(page, "rook", 17, 21);
    await expect(page.locator(".tb-pane .boss-bar .boss-name strong")).toHaveText(["Little Snowman", "Little Reindeer"], { timeout: 60_000 });
    expect(loads, "loaded again by the move, once").toBe(2);
    expect(await deviceRun(page)).toMatchObject({ lives: 1, fight: { minion: "cocoa" } });
  });
});
