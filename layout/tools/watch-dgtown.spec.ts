import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { keepMazeRun, tapInTown, test, type TownThing } from "../../e2e/helpers.ts";
import { DUNGEON_PLACE } from "../../packages/app/src/town/world.ts";
import { SIX, viewportContext } from "./nine.ts";
const OUT = process.env.STILLS_OUT!;
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => ["phone-390x844", "small-phone-360x640", "laptop-1366x768", "tablet-768x1024"].includes(s.id)))
  test(`town ${v.label}`, async ({ browser }) => {
    test.setTimeout(200_000);
    const page = await (await viewportContext(browser, v)).newPage();
    page.setDefaultTimeout(20_000);
    const out: Record<string, unknown> = {};
    await page.goto("/town?sky=day");
    await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    await keepMazeRun(page, { at: { c: 10, r: 4 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 2, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, roll: "queen", seed: 6 });
    const card = page.getByRole("dialog", { name: "Holiday Dungeon", exact: true });
    const enter = async () => {
      await tapInTown(page, "dungeon" as TownThing, 0, card, { glide: [DUNGEON_PLACE!.door.c, DUNGEON_PLACE!.door.r] });
      await card.getByRole("button", { name: "Enter", exact: true }).click();
      await expect(page.locator(".dt-root")).toHaveAttribute("data-drawn", "1", { timeout: 40_000 });
      await page.waitForTimeout(900);
    };
    await enter();
    const ask = page.getByRole("alertdialog");
    await page.evaluate(() => history.back());
    await expect(ask).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/dt-ask--${v.id}.png`, scale: "css" });
    out.words = await ask.innerText();
    if (v.width >= 1024) {
      await ask.getByRole("button", { name: "Stay" }).click();
      await page.locator(".fd-side").getByRole("button", { name: "Ladder" }).click();
      await page.waitForTimeout(1500);
      out.tools = await page.locator(".fd-right button").evaluateAll((bs) => bs.slice(0, 4).map((b) => `${b.getAttribute("aria-label")} ${(b as HTMLButtonElement).disabled}`));
      await page.screenshot({ path: `${OUT}/dt-ladder--${v.id}.png`, scale: "css" });
      await page.locator(".fd-side").getByRole("button", { name: "Chess Town", exact: true }).click();
      await page.waitForTimeout(700);
      await page.evaluate(() => history.back());
    }
    await ask.getByRole("button", { name: "Leave", exact: true }).click();
    await page.waitForTimeout(2500);
    out.left = await page.evaluate(() => [location.pathname, !!document.querySelector(".dt-root"), !!document.querySelector(".town-canvas")]);
    await page.screenshot({ path: `${OUT}/dt-left--${v.id}.png`, scale: "css" });
    writeFileSync(`${OUT}/dt--${v.id}.json`, JSON.stringify(out));
  });
