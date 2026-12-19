import { expect, type Page } from "@playwright/test";
import { asAdmin, tapInTown, test, townReady } from "./helpers.ts";

/**
 * Sawyer's Woodshed (Dec 17; docs/areas/town-square.md, "Sawyer's Woodshed"), on a phone and a computer: in by Go in, the room's name
 * banner, Chip the Shopkeeper on the workbench, his Talk saying a line (no Boss Crate yet). Then Sawyer's challenge played to its wipe
 * (`introPreview`): the tape run out and snapped back, his line, his rev, the table's pop, his spinning blades' wipe.
 * Test hooks: the room's canvas (`data-room`, `data-ready`), `__shopAt`, `__shopKeeperSay`, `__shopIntro()`, `__soundLog`.
 */
test.use({ actionTimeout: 15_000 });

type Hooks = {
  __soundLog?: string[];
  __shopAt?: (k: string, s?: [number, number]) => { x: number; y: number } | null;
  __shopKeeperSay?: () => string | null;
  __shopIntro?: () => { step: string } | null;
  __sawyerSteps?: string[];
  __covered?: boolean;
};
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
const STILLS = process.env.SAWYER_STILLS;

test("Sawyer's Woodshed: in by Go in, its banner, Chip on the workbench; his Talk says a line", async ({ page }, info) => {
  test.setTimeout(120_000);
  await asAdmin(page);
  await page.goto("/town?sky=day");
  await townReady(page);
  const home = page.getByRole("dialog", { name: "Sawyer's Woodshed", exact: true });
  await tapInTown(page, "home", "sawyer", home);
  await home.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(room(page)).toHaveAttribute("data-room", "sawyer");
  await expect(page.locator(".area-banner .area-banner-title")).toHaveText("SAWYER'S WOODSHED");
  if (STILLS) await page.waitForTimeout(2500), await page.screenshot({ path: `${STILLS}/walk-in-${info.project.name}.png` });
  // (Up the aisle past the circle first, on the walking keys: from the door, on a phone, the chat box lies over Chip.)
  await page.keyboard.down("ArrowUp");
  await expect.poll(async () => Number((await room(page).getAttribute("data-you"))?.split(",")[1] ?? 99), { timeout: 15_000 }).toBeLessThanOrEqual(6);
  await page.keyboard.up("ArrowUp");
  // (The tap on Chip from a fresh point each try: the camera may still be gliding after the walk.)
  const keeper = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(async () => {
    if (await keeper.isVisible()) return;
    const xy = await page.evaluate(() => (window as unknown as Hooks).__shopAt?.("keeper") ?? null);
    expect(xy, "Chip is drawn, clear to tap").not.toBeNull();
    const cv = (await room(page).boundingBox())!;
    await page.mouse.click(cv.x + xy!.x, cv.y + xy!.y);
    await expect(keeper).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });
  await keeper.getByRole("button", { name: "Talk" }).click();
  // (His card closes and his line shows in a bubble over him.)
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__shopKeeperSay?.() ?? null)).toMatch(/Chip/);
  await expect(keeper).toBeHidden();
  if (STILLS) await page.screenshot({ path: `${STILLS}/talk-${info.project.name}.png` });
});

test("his challenge: the tape out and back with his line, his rev, the table's pop, his spinning blades' wipe", async ({ page }, info) => {
  test.setTimeout(180_000);
  await asAdmin(page);
  await page.addInitScript(() => {
    const w = window as unknown as Hooks;
    w.__soundLog = [];
    w.__sawyerSteps = [];
    const tick = () => {
      const s = w.__shopIntro?.();
      if (s && w.__sawyerSteps!.at(-1) !== s.step) w.__sawyerSteps!.push(s.step);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    // (His wipe covering the screen, noted as it's set: covered, it can be gone in well under a second.)
    new MutationObserver(() => {
      if (document.querySelector('canvas.boss-storm[data-boss="sawyer"][data-covered="1"]')) w.__covered = true;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-covered"] });
  });
  await page.goto("/town?sky=day&introPreview=1");
  await townReady(page);
  const card = page.getByRole("dialog", { name: "Sawyer", exact: true });
  await tapInTown(page, "boss", "sawyer", card);
  await card.getByRole("button", { name: "Challenge alone" }).click();
  await page.getByRole("dialog", { name: "Challenge Sawyer?" }).getByRole("button", { name: "Fight" }).click();
  if (STILLS) {
    const step = () => page.evaluate(() => (window as unknown as Hooks).__shopIntro?.()?.step ?? null);
    for (const [s, wait] of [["line", 600], ["rev", 500], ["table", 100]] as const) {
      await expect.poll(step, { timeout: 90_000, intervals: [50] }).toBe(s);
      await page.waitForTimeout(wait);
      await page.screenshot({ path: `${STILLS}/intro-${s}-${info.project.name}.png` });
    }
  }
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__covered === true), { timeout: 90_000 }).toBe(true);
  const steps = await page.evaluate(() => (window as unknown as Hooks).__sawyerSteps ?? []);
  expect(steps.filter((s) => ["face", "tape", "line", "snap", "rev", "pop", "table"].includes(s))).toEqual(["face", "tape", "line", "snap", "rev", "pop", "table"]);
  const log = await page.evaluate(() => (window as unknown as Hooks).__soundLog ?? []);
  const n = (s: string) => log.filter((l) => l.startsWith(`${s}:`)).length;
  // (The tape out and back, his rev, the table's pop, the blades' saw.)
  expect(n("sawyerTape")).toBeGreaterThanOrEqual(2);
  for (const s of ["sawyerRev", "pop", "sawyerBigSaw"]) expect(n(s), s).toBeGreaterThanOrEqual(1);
});
