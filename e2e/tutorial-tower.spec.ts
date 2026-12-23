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

  /** An account from before the tutorials: on a test server every account is a new one. (`never`: nor has it ever started the tower's.) */
  const older = (page: Page, never = () => false) =>
    page.route(/\/api\/me(\?|$)/, async (route) => {
      const r = await route.fetch();
      const { tutorialsWaiting: _new, towerTutorialBegun: begun, ...me } = await r.json();
      await route.fulfill({ response: r, json: { ...me, ...(begun && !never() ? { towerTutorialBegun: true } : {}) } });
    });
  const tower = (page: Page) => page.locator('.tut-root[data-tutorial="tower"]');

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
    await older(page, () => climbed.on);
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

  test("a new account's opens under the door's black: the lobby never shows before it, and does as it's left", async ({ page }) => {
    test.setTimeout(120_000);
    // (Every frame until it's up: whether the lobby could be seen, neither under the black nor under the tutorial's own.)
    await page.addInitScript(() => {
      const seen = ((window as any).__lobbySeen = [] as string[]);
      const look = () => {
        const [fade, lobby] = [document.querySelector(".town-fade"), document.querySelector("[data-room='tower'][data-ready='1']")];
        const covered = document.documentElement.classList.contains("tut-on") || [...document.querySelectorAll<HTMLElement>("body div")].some((d) => d.style.zIndex === "2147482000");
        if (document.querySelector(".tut-root")) return;
        if (fade && lobby && !covered && Number(getComputedStyle(fade).opacity) < 0.97) seen.push(getComputedStyle(fade).opacity);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto("/?nolanding&tutorial=sample");
    await asSignedIn(page, `flash-${test.info().project.name}`);
    await page.goto("/town?clerkend=3");
    await expect(tower(page)).toBeVisible({ timeout: 60_000 });
    expect(await page.evaluate(() => (window as any).__lobbySeen)).toEqual([]);
    await page.getByTestId("tut-skip").click({ timeout: 30_000 });
    await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
    await page.getByRole("button", { name: "Finish later" }).click();
    await expect(page.locator(".tut-root")).toHaveCount(0);
    await expect(page.locator(".town-fade")).toHaveCSS("opacity", "0", { timeout: 10_000 });
    // (And you can walk to the clerk: the door is done.)
    await expect(page.locator("[data-room='tower']")).toHaveAttribute("data-ready", "1");
  });

  test("started and skipped on one device, it doesn't open at the door of another @phone-only", async ({ page, browser }) => {
    test.setTimeout(120_000);
    await older(page);
    await page.goto("/?nolanding");
    await asSignedIn(page, "door-two");
    await page.goto("/town?clerkend=3&towerdoor");
    await expect(tower(page)).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.towerTutorialBegun)), { timeout: 20_000 }).toBe(true);
    // (The same account in a second browser: signed in, with nothing of the first's on it.)
    const other = await (await browser.newContext({ storageState: { cookies: await page.context().cookies(), origins: [] } })).newPage();
    await older(other);
    await other.goto("/town?clerkend=3&towerdoor");
    await expect(other.locator(".town-shop-canvas").first()).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    await other.waitForTimeout(3000);
    await expect(other.locator(".tut-root")).toHaveCount(0);
    await other.context().close();
  });

  test("never climbed as the door asked, but up to floor 1 since: back in the lobby, it doesn't open over the climb @phone-only", async ({ page }) => {
    test.setTimeout(180_000);
    await older(page);
    let answer = () => {};
    const late = new Promise<void>((ok) => (answer = ok));
    await page.route("**/api/tower", async (route) => {
      await late;
      await route.fallback();
    });
    await page.goto("/?nolanding");
    await asSignedIn(page, "climbs");
    await page.goto("/town?clerkend=3&towerdoor");
    const room = page.locator(".town-shop-canvas").first();
    await expect(room).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    // The clerk's card is open as the answer comes, so it's held; then his Start.
    const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
    await expect(async () => {
      if (await clerk.isVisible()) return;
      const [at, box] = [await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), await room.boundingBox()];
      await page.mouse.click(box!.x + at!.x, box!.y + at!.y);
      await expect(clerk).toBeVisible({ timeout: 8000 });
    }).toPass({ timeout: 40_000 });
    answer();
    const start = clerk.getByRole("button", { name: "Start", exact: true });
    await expect(start).toBeEnabled({ timeout: 20_000 });
    await start.click();
    const floor = () => page.evaluate(() => (window as any).__towerFloor?.()?.floor ?? null);
    await expect.poll(floor, { timeout: 60_000 }).toBe(1);
    await expect(room).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect.poll(floor, { timeout: 40_000 }).toBeNull();
    await expect(room).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
    await page.waitForTimeout(4000);
    await expect(page.locator(".tut-root")).toHaveCount(0);
  });

  test("Back tapped while the lobby is still black for it: you go out, and it's still to come @phone-only", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/?nolanding&tutorial=sample");
    await asSignedIn(page, "black");
    // (The friends list never answers, so the lobby stays black for `inviteWaitMs`.)
    await page.route(/\/api\/friends(\?|$)/, () => undefined);
    await page.goto("/town?clerkend=3");
    await expect(page.locator("[data-room='tower']")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page.locator(".town-shop-canvas")).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator(".tut-root")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("hunchess.tutorials.taken") ?? "")).not.toContain(":tower");
  });

  for (const over of ["the seal's shop", "a question or a window"] as const)
    test(`the server's answer late, it doesn't open over ${over} in the lobby: it waits until that closes`, async ({ page }, info) => {
      test.setTimeout(120_000);
      await older(page);
      let answer = () => {};
      const late = new Promise<void>((ok) => (answer = ok));
      await page.route("**/api/tower", async (route) => {
        await late;
        await route.fallback();
      });
      await page.goto("/?nolanding");
      await asSignedIn(page, `late-${over.length}-${info.project.name}`);
      await page.goto("/town?clerkend=3&towerdoor");
      const lobby = page.locator(".town-shop-canvas").first();
      await expect(lobby).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      const shop = page.getByRole("dialog", { name: "Shop", exact: true });
      const leave = page.getByRole("alertdialog", { name: "Leave Chess Town?" });
      const settings = page.getByRole("dialog", { name: "Town settings" });
      const open = over === "the seal's shop" ? shop : info.project.name === "desktop" ? leave : settings;
      if (open === shop)
        await expect(async () => {
          if (await shop.isVisible()) return;
          const [at, box] = [await page.evaluate(() => (window as any).__shopAt?.("aside") ?? null), await lobby.boundingBox()];
          await page.mouse.click(box!.x + at!.x, box!.y + at!.y);
          await expect(shop).toBeVisible({ timeout: 8000 });
        }).toPass({ timeout: 40_000 });
      else await page.getByRole("button", { name: open === leave ? "Main menu" : "Town settings" }).first().click();
      await expect(open).toBeVisible();
      answer();
      await page.waitForTimeout(3000);
      await expect(open).toBeVisible();
      await expect(page.locator(".tut-root")).toHaveCount(0);
      if (open === leave) await leave.getByRole("button", { name: "Stay" }).click();
      else await page.keyboard.press("Escape");
      await expect(tower(page)).toBeVisible({ timeout: 20_000 });
    });
});
