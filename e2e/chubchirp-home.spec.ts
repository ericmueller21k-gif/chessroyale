import { expect, type Page } from "@playwright/test";
import { asAdmin, tapInTown, test, townReady } from "./helpers.ts";

/**
 * Chub & Chirp's burrow (Dec 17; docs/areas/town-square.md, "Chub & Chirp's burrow"), on a phone and a computer: in by Go in to their
 * burrow, its name's banner, Bun & Bug's Talk saying a line in a bubble (no Boss Crate yet), a page over the room stopping its frames. Then their challenge on the clover lawn: the line with
 * Chirp's chirp, the carrot kicked across (its toss, up and down, its thunk as it lands stuck), the table's pop, their rising wipe.
 * Test hooks: the room's canvas (`data-room`, `data-ready`), `__shopAt`, `__shopKeeperSay()`, `__shopIntro()` (its `carrot`), `__soundLog`.
 */
test.use({ actionTimeout: 15_000 });

type Carrot = { anim: string | null; lift: number; u: number } | null;
type Hooks = {
  __soundLog?: string[];
  __shopAt?: (k: string, s?: [number, number]) => { x: number; y: number } | null;
  __shopKeeperSay?: () => string | null;
  __shopCam?: () => { focus: [number, number]; frames: number } | null;
  __shopIntro?: () => { step: string; carrot?: Carrot } | null;
  __hopperLog?: { step: string; carrot: Carrot }[];
  __covered?: boolean;
};
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
/** You've stopped and the view rests on you (the room's camera on your square). */
const viewOnYou = (p: Page) =>
  expect
    .poll(
      () =>
        p.evaluate(() => {
          const c = (window as unknown as Hooks).__shopCam?.();
          const you = document.querySelector<HTMLCanvasElement>("canvas.town-shop-canvas")?.dataset.you;
          if (!c || !you) return false;
          const [x, y] = you.split(",").map(Number);
          return Math.hypot(c.focus[0] - x!, c.focus[1] - y!) < 0.01;
        }),
      { message: "you've stopped and the view rests on you", timeout: 10_000, intervals: [50] },
    )
    .toBe(true);
const sounds = (p: Page) => p.evaluate(() => (window as unknown as Hooks).__soundLog ?? []);

test("Chub & Chirp's burrow: in by Go in, its banner, Bun & Bug's Talk says a line", async ({ page }) => {
  test.setTimeout(120_000);
  await asAdmin(page);
  await page.goto("/town?sky=day");
  await townReady(page);
  const home = page.getByRole("dialog", { name: "Chub & Chirp's Grassland", exact: true });
  await tapInTown(page, "home", "hopper", home);
  await expect(home.getByText("Coming soon")).toHaveCount(0);
  await home.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await expect(room(page)).toHaveAttribute("data-room", "hopper");
  await expect(page.locator(".area-banner .area-banner-title")).toHaveText("CHUB & CHIRP'S GRASSLAND");
  // (Up the passage past the lawn and round the bend, as Hollow's cave: each square tapped once you've stopped and it's on screen.)
  for (const sq of [[13, 14], [11, 9], [10, 8], [7, 6]] as const)
    await expect(async () => {
      await viewOnYou(page);
      const at = await page.evaluate((s) => (window as unknown as Hooks).__shopAt?.("square", s) ?? null, [...sq] as [number, number]);
      expect(at, `${sq} on screen`).not.toBeNull();
      const box = (await room(page).boundingBox())!;
      await page.mouse.click(box.x + at!.x, box.y + at!.y);
      await expect(room(page)).toHaveAttribute("data-you", sq.join(","), { timeout: 6000 });
    }).toPass({ timeout: 30_000 });
  // (Bun & Bug behind the counter: a tap on them walks you in front of it, and Talk has them say a line.)
  await viewOnYou(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__shopAt?.("keeper") ?? null)).not.toBeNull();
  const xy = (await page.evaluate(() => (window as unknown as Hooks).__shopAt!("keeper")))!;
  const cv = (await room(page).boundingBox())!;
  await page.mouse.click(cv.x + xy.x, cv.y + xy.y);
  const keeper = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  // A page opened over the room as you walk (Dec 22, docs/decisions/2026-12-22-covered-rooms.md): the walk ends under it (their card), then
  // the room draws no frames until the page closes.
  await page.getByRole("button", { name: "Shop & crates", exact: true }).click();
  const over = page.getByTestId("town-layer");
  await expect(over.getByRole("tab", { name: "Crates" })).toBeVisible();
  await expect(keeper).toBeVisible({ timeout: 30_000 });
  const drawn = () => page.evaluate(() => (window as unknown as Hooks).__shopCam!()!.frames);
  const inHalfASecond = async () => {
    const n = await drawn();
    await page.waitForTimeout(500);
    return (await drawn()) - n;
  };
  await expect.poll(inHalfASecond, { message: "no frames under the page", timeout: 15_000 }).toBe(0);
  const covered = await drawn();
  await over.getByRole("button", { name: "Back" }).first().click();
  await expect(over).toHaveCount(0);
  await expect.poll(drawn, { message: "the room draws again" }).toBeGreaterThan(covered);
  await expect(keeper).toBeVisible({ timeout: 30_000 });
  await keeper.getByRole("button", { name: "Talk" }).click();
  await expect(keeper).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__shopKeeperSay?.() ?? null)).toMatch(/^(I counted the carrots|Chirp sorted these|Chub and Chirp are out hopping)/);
});

test("their challenge: the line with a chirp, the carrot kicked across and stuck, the table's pop, their rising wipe @phone-only", async ({ page }) => {
  test.setTimeout(180_000);
  await asAdmin(page);
  await page.addInitScript(() => {
    const w = window as unknown as Hooks;
    w.__soundLog = [];
    w.__hopperLog = [];
    const tick = () => {
      const s = w.__shopIntro?.();
      if (s) w.__hopperLog!.push({ step: s.step, carrot: s.carrot ?? null });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    // (Their wipe covering the screen, noted as it's set: covered, it can be gone in well under a second when the battle loads fast.)
    new MutationObserver(() => {
      if (document.querySelector('canvas.boss-storm[data-boss="hopper"][data-covered="1"]')) w.__covered = true;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-covered"] });
  });
  await page.goto("/town?sky=day&introPreview=1");
  await townReady(page);
  const card = page.getByRole("dialog", { name: "Chub & Chirp", exact: true });
  await tapInTown(page, "boss", "hopper", card);
  await card.getByRole("button", { name: "Challenge alone" }).click();
  await page.getByRole("dialog", { name: "Challenge Chub & Chirp?" }).getByRole("button", { name: "Fight" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__covered === true), { timeout: 90_000 }).toBe(true);
  const log = await page.evaluate(() => (window as unknown as Hooks).__hopperLog ?? []);
  const steps = log.map((l) => l.step).filter((s, i, a) => s !== a[i - 1]);
  expect(steps).toEqual(expect.arrayContaining(["face", "line", "kick", "land", "pop", "table"]));
  expect(steps.indexOf("line")).toBeLessThan(steps.indexOf("kick"));
  expect(steps.indexOf("kick")).toBeLessThan(steps.indexOf("pop"));
  // (The carrot: lying at Chirp's feet on the marks, up in the air as it flies, stuck on the table's spot as it lands, gone with the pop.)
  expect(log.find((l) => l.step === "face")?.carrot).toMatchObject({ anim: "lie", lift: 0 });
  expect(Math.max(...log.filter((l) => l.step === "kick").map((l) => l.carrot?.lift ?? 0))).toBeGreaterThan(0.5);
  expect(log.filter((l) => l.step === "land").every((l) => l.carrot?.anim === "stuck" && l.carrot.u === 1 && l.carrot.lift === 0)).toBe(true);
  expect(log.filter((l) => l.step === "table").every((l) => l.carrot === null)).toBe(true);
  const heard = await sounds(page);
  for (const s of ["hopperChirp:", "hopperToss:", "hopperThunk:", "pop:", "hopperHop:"]) expect(heard.some((l) => l.startsWith(s)), s).toBe(true);
});
