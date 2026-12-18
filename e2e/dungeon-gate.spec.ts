import { expect, type Page } from "@playwright/test";
import { DUNGEON_PLACE } from "../packages/app/src/town/world.ts";
import { tapInTown, test, townTap, type TownThing } from "./helpers.ts";

/**
 * The Holiday Dungeon's way in from Chess Town (Dec 18; docs/areas/dungeon-gate.md): the west gate, on a phone and a computer. Open
 * (`?dungeon=1`; settings.ts `HOLIDAY_DUNGEON`'s dates otherwise): a tap on the gate walks you to the square in front of its arch and
 * opens its card (the name and Enter, greyed with "Coming soon" until the dungeon's own page is on main), and the large map marks it with
 * a wreath, a tap on which walks you there. Shut (`?dungeon=0`, and any day outside the dates): the gate is a wall as before, no card
 * and no mark.
 */
test.use({ actionTimeout: 15_000 });

// (As town.spec.ts: the chat log's box lies over a corner of the map and takes taps there; these tests aim at the map.)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
});

const canvas = (p: Page) => p.locator("canvas.town-canvas");
const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!.split(",").map(Number) as [number, number];
const moving = (p: Page) => p.evaluate(() => (window as unknown as { __townYou?: () => { moving: boolean } | null }).__townYou?.()?.moving ?? false);
const glide = (p: Page, to: readonly [number, number]) => p.evaluate((sq) => (window as unknown as { __townGlide?: (to: readonly [number, number]) => void }).__townGlide?.(sq), to);

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

const door = DUNGEON_PLACE!.door;
// (`__townAt("dungeon")`: the west gate's tap point. Named here, not in helpers.ts's `TownThing`: a change to that file runs every spec.)
const GATE = "dungeon" as TownThing;

test("the dungeon open: a tap on the west gate walks you to the square in front of its arch and opens its card (\"Holiday Dungeon\", Enter greyed, \"Coming soon\"); the large map marks the gate with a wreath and a tap on it walks you there", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day&dungeon=1");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });

  const card = page.getByRole("dialog", { name: "Holiday Dungeon", exact: true });
  await tapInTown(page, GATE, 0, card, { glide: [door.c, door.r] });
  await expect(card.getByRole("heading", { name: "Holiday Dungeon" })).toBeVisible();
  const enter = card.getByRole("button", { name: "Enter", exact: true });
  await expect(enter).toBeVisible();
  await expect(enter).toBeDisabled();
  await expect(card.getByText("Coming soon", { exact: true })).toBeVisible();
  // You stand in front of the arch, outside the wall: the gate's own squares (its row) are never walked.
  expect(await you(page), "at the gate's door square").toEqual([door.c, door.r]);

  // The card closes, and you walk off (the map's tap has somewhere to bring you back from).
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  expect(await townTap(page, "tap-square", [door.c, door.r - 4]), "a square down the plaza tapped").toBe(true);
  await expect.poll(async () => (await you(page))[1], { message: "you walk off down the plaza", timeout: 15_000 }).toBeLessThan(door.r - 1);
  await expect.poll(() => moving(page), { timeout: 15_000 }).toBe(false);

  // The large map: one wreath where the gate is; a tap on it closes the map and walks you to the gate.
  await page.locator(".tm-small").click();
  const big = page.getByRole("dialog", { name: "Map of the town" });
  await expect(big).toBeVisible();
  const wreath = page.locator(".tm-big [data-icon=dungeon]");
  await expect(wreath).toHaveCount(1);
  const wb = (await wreath.boundingBox())!;
  await page.mouse.click(wb.x + wb.width / 2, wb.y + wb.height / 2);
  await expect(big, "the map closes").toHaveCount(0);
  await expect.poll(async () => (await you(page)).join(","), { message: "you walk to the gate", timeout: 30_000 }).toBe(`${door.c},${door.r}`);
  expect(errors).toEqual([]);
});

test("the dungeon shut: the west gate is a wall as before (a tap on it opens no card) and the large map has no wreath", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day&dungeon=0");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });

  await page.locator(".tm-small").click();
  await expect(page.getByRole("dialog", { name: "Map of the town" })).toBeVisible();
  await expect(page.locator(".tm-big [data-icon=colosseum]")).toHaveCount(1);
  await expect(page.locator(".tm-big [data-icon=dungeon]")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // The gate brought into view and tapped: you may walk toward it, and no card opens.
  await glide(page, [door.c, door.r]);
  expect(await townTap(page, GATE, 0, 20_000), "the gate drawn and tapped").toBe(true);
  // (A walk the tap starts, if any, has begun and ended; a card would be up from the tap on.)
  await page.waitForTimeout(500);
  await expect.poll(() => moving(page), { timeout: 30_000 }).toBe(false);
  await expect(page.locator(".town-card").filter({ visible: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});
