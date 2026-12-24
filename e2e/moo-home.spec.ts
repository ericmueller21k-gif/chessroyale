import { expect, type Page } from "@playwright/test";
import { asAdmin, tapInTown, test, townReady } from "./helpers.ts";

/**
 * Moo & Moon's barn (Dec 17; docs/areas/town-square.md, "Moo & Moon's barn"), on a phone and a computer: their home's card goes in to the
 * barn, its banner, Twinkle the Shopkeeper's Talk (no crate yet: a line). Then their challenge at the hay table: Moo's moo with the line,
 * the star up to the cowbell and its smack, the bell's ring, the beam bringing the board down onto the stack, the wipe.
 * Test hooks: the room's canvas (`data-room`, `data-ready`, `data-you`), `__shopAt`, `__shopKeeperSay()`, `__shopIntro()`, `__soundLog`.
 */
test.use({ actionTimeout: 15_000 });

type Intro = { step: string; star: { anim: string | null; lift: number } | null; bell: string | null; beam: boolean; board: boolean; drop: number };
type Hooks = {
  __soundLog?: string[];
  __shopAt?: (k: string, s?: [number, number]) => { x: number; y: number } | null;
  __shopIntro?: () => Intro | null;
  __mooSeen?: string[];
  __shopKeeperSay?: () => string | null;
  __shopKeeperTag?: () => boolean | null;
  __covered?: boolean;
  __shopStill?: () => { ghosts: string[] } | null;
};
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
const SAYS = ["Moo's out back, counting stars.", "Shh. The cows are sleeping.", "That bell? Don't ring it. It does funny things."];

test("Moo & Moon's barn: in from their home's card, its banner, Twinkle's Talk says a line", async ({ page }) => {
  test.setTimeout(120_000);
  await asAdmin(page);
  await page.goto("/town?sky=day");
  await townReady(page);
  const home = page.getByRole("dialog", { name: "Moo & Moon Meadow", exact: true });
  await tapInTown(page, "home", "moo", home);
  await home.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(room(page)).toHaveAttribute("data-room", "moo");
  await expect(page.locator(".area-banner .area-banner-title")).toHaveText("MOO & MOON MEADOW");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "night");
  // (You start just inside the doorway, in the aisle's middle: the doorway's lintel goes see-through over you, so you show whole.)
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__shopStill?.()?.ghosts ?? []), { timeout: 10_000 }).toContain("entrance");
  // Twinkle on the counter at the aisle's far end: walked up the aisle (from the door the town chat's box lies over the far end), his
  // card, Talk, a line (no Boss Crate yet).
  const cv = (await room(page).boundingBox())!;
  const sq = (await page.evaluate(() => (window as unknown as Hooks).__shopAt!("square", [7, 7])))!;
  await page.mouse.click(cv.x + sq.x, cv.y + sq.y);
  await expect(room(page)).toHaveAttribute("data-you", "7,7", { timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__shopAt?.("keeper") ?? null), { timeout: 10_000 }).not.toBeNull();
  const xy = (await page.evaluate(() => (window as unknown as Hooks).__shopAt!("keeper")))!;
  await page.mouse.click(cv.x + xy.x, cv.y + xy.y);
  const keeper = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(keeper).toBeVisible({ timeout: 15_000 });
  await keeper.getByRole("button", { name: "Talk" }).click();
  // (His line in a bubble over him; his card closes so it shows.)
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__shopKeeperSay?.() ?? null)).not.toBeNull();
  expect(SAYS).toContain(await page.evaluate(() => (window as unknown as Hooks).__shopKeeperSay!()));
  // (His name tag waits while he talks, so his bubble never covers it, and is back once he's done: Dec 24.)
  await expect.poll(() => page.evaluate(() => { const w = window as unknown as Hooks; return w.__shopKeeperSay!() === null ? "done" : w.__shopKeeperTag!(); })).toBe(false);
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__shopKeeperTag!()), { timeout: 15_000 }).toBe(true);
  await expect(keeper).toBeHidden();
});

test("their challenge: Moo's line, the star smacks the cowbell, it rings, the beam brings the board down onto the hay, the wipe @phone-only", async ({ page }) => {
  test.setTimeout(180_000);
  await asAdmin(page);
  await page.addInitScript(() => {
    const w = window as unknown as Hooks;
    w.__soundLog = [];
    w.__mooSeen = [];
    const tick = () => {
      const s = w.__shopIntro?.();
      if (s && s.step !== "walk") {
        const k = `${s.step}:${s.star ? `star-${s.star.anim}` : "-"}:${s.bell}:${s.beam ? "beam" : "-"}:${s.board ? "board" : "-"}`;
        if (w.__mooSeen!.at(-1) !== k) w.__mooSeen!.push(k);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    new MutationObserver(() => {
      if (document.querySelector('canvas.boss-wipe[data-boss="moo"][data-covered="1"]')) w.__covered = true;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-covered"] });
  });
  await page.goto("/town?sky=day&introPreview=1");
  await townReady(page);
  const card = page.getByRole("dialog", { name: "Moo & Moon", exact: true });
  await tapInTown(page, "boss", "moo", card);
  await card.getByRole("button", { name: "Challenge alone" }).click();
  await page.getByRole("dialog", { name: "Challenge Moo & Moon?" }).getByRole("button", { name: "Fight" }).click();
  await expect(room(page)).toHaveAttribute("data-room", "moo", { timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__covered === true), { timeout: 90_000 }).toBe(true);
  const seen = await page.evaluate(() => (window as unknown as Hooks).__mooSeen ?? []);
  const steps = [...new Set(seen.map((k) => k.split(":")[0]))];
  expect(steps).toEqual(expect.arrayContaining(["face", "line", "star", "smack", "beam", "table"]));
  for (const [a, b] of [["line", "star"], ["star", "smack"], ["smack", "beam"], ["beam", "table"]] as const) expect(steps.indexOf(a)).toBeLessThan(steps.indexOf(b));
  // (The cowbell hangs still from the walk in; the star flies up to it, smacks it and it rings; then the beam and the board under it;
  // the board stays on the stack after the beam goes out.)
  expect(seen.find((k) => k.startsWith("face:"))).toBe("face:-:idle:-:-");
  expect(seen.some((k) => k.startsWith("star:star-fly:idle:"))).toBe(true);
  expect(seen.some((k) => k.startsWith("smack:") && k.includes(":ring:"))).toBe(true);
  expect(seen.some((k) => k.startsWith("beam:-:idle:beam:board"))).toBe(true);
  expect(seen.some((k) => k.startsWith("table:-:idle:-:board"))).toBe(true);
  const log = await page.evaluate(() => (window as unknown as Hooks).__soundLog ?? []);
  for (const s of ["mooHappy:", "mooBell:", "mooBeam:"]) expect(log.some((l) => l.startsWith(s)), s).toBe(true);
});
