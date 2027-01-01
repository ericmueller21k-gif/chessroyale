import { expect, type Page } from "@playwright/test";
import { adminFirstBosses } from "@chessroyale/core";
import { asServerAdmin, asSignedIn, bossAloneFromHome, switchesOff, test } from "./helpers.ts";

/**
 * "See the game as a player" (Dec 30; docs/decisions/2026-12-30-admin-sweep.md; app admin-tools.ts): one switch in Settings' Testing section
 * that takes every admin tool and extra out of the game on this device. A real admin here, on a server that says it has no test switches, as
 * the live one does.
 */
const theSwitch = (page: Page) => page.getByRole("switch", { name: /See the game as a player/ });
const testing = (page: Page) => page.locator(".fd-section", { has: page.getByRole("heading", { name: "TESTING" }) });
/** The line under the switch: while the 1 v 1 test ladder is on, ranked games are against its bot in the player's view too. Its room is always there. */
const ladderLine = (page: Page) => page.locator(".as-player-line");
const first = adminFirstBosses().map((b) => b.name);

/** How many of an admin's things are on these screens: the bosses for admins first, the grants, their copies of the items, the sizes page. */
async function adminThings(page: Page) {
  await page.goto("/boss");
  const tiles = page.getByRole("radiogroup", { name: "Bosses" });
  await expect(tiles.getByRole("radio", { name: "Boingo the Clown", exact: true })).toBeVisible();
  const names = await tiles.getByRole("radio").evaluateAll((r) => r.map((b) => b.getAttribute("aria-label") ?? ""));
  const bosses = first.filter((n) => names.includes(n)).length;
  await page.goto("/shop?crates");
  await expect(page.locator(".token-cell").first()).toBeVisible();
  const grants = await page.locator(".admin-grants").count();
  const tokens = await page.locator(".token-cell").count();
  await page.goto("/sizes");
  await expect(page.locator("#app > *").first()).toBeVisible();
  await page.waitForTimeout(500);
  const sizes = await page.locator("iframe").count();
  return { bosses, grants, tokens, sizes };
}

/** What the server itself answers this device: whether an admin's copies of every item are in the shop and the locker, and the account's admin mark. */
const served = (page: Page) =>
  page.evaluate(async () => {
    const [shop, locker, me] = await Promise.all(["/api/shop", "/api/locker", "/api/me"].map(async (p) => (await fetch(p)).json()));
    return { shop: !!shop.admin?.length, locker: JSON.stringify(locker).includes('"admin:'), admin: me.admin === true };
  });

/** A Boss alone battle to its board, through the test switches' address. Whether the switches and the testing buttons are there. */
async function battle(page: Page) {
  await page.goto("/?debug&clock=60&boss=clown&laststand=0");
  await bossAloneFromHome(page, "Boingo the Clown");
  await expect(page.locator(".boss-dock-main")).toBeVisible({ timeout: 90_000 });
  await expect(page.locator(".board-row")).toBeVisible();
  await page.waitForTimeout(1500);
  return page.evaluate(() => ({
    debug: "match" in window,
    buttons: [...document.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") || b.textContent || "").filter((n) => /testing|Win this|Engine move/i.test(n)).length,
    brain: document.querySelectorAll(".brain-debug").length,
  }));
}

test("an admin turns on See the game as a player: every admin tool is gone but the switch, and comes back with it", async ({ page }) => {
  test.setTimeout(6 * 60_000);
  await switchesOff(page);
  await page.goto("/?nolanding");
  await asServerAdmin(page);

  const as = await adminThings(page);
  expect(await served(page)).toEqual({ shop: true, locker: true, admin: true });
  expect(as.bosses).toBe(first.length);
  expect(as.grants).toBe(1);
  expect(as.sizes).toBeGreaterThan(0);
  const fight = await battle(page);
  expect(fight.debug).toBe(true);
  expect(fight.buttons).toBeGreaterThan(0);

  await page.goto("/settings");
  await expect(theSwitch(page)).not.toBeChecked();
  await expect(testing(page).getByRole("switch", { name: /Practice mode/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tutorials" })).toHaveCount(1);
  // (Practice mode left on: it goes with the rest.)
  await testing(page).getByRole("switch", { name: /Practice mode/ }).click();
  await testing(page).getByRole("switch", { name: /1 v 1 test ladder/ }).click();
  await expect(page.locator(".test-ladder-line")).toHaveText("On. Your next ranked 1 v 1 is against a bot.");
  await expect(ladderLine(page)).toHaveText("");
  const room = (await ladderLine(page).boundingBox())!.height;
  await theSwitch(page).click();
  await expect(theSwitch(page)).toBeChecked();
  await expect(ladderLine(page)).toHaveText("The 1 v 1 test ladder is on, so your ranked games are against the test bot.");
  expect((await ladderLine(page).boundingBox())!.height).toBe(room);
  await expect(testing(page).locator("button, input, a, select")).toHaveCount(1);
  // (The tutorials are everyone's since Jan 1.)
  await expect(page.getByRole("heading", { name: "Tutorials" })).toHaveCount(1);

  expect(await adminThings(page)).toEqual({ bosses: 0, grants: 0, tokens: as.tokens - first.length, sizes: 0 });
  // (The server plays along, not only the screens: docs/decisions/2026-12-30-admin-as-player.md.)
  expect(await served(page)).toEqual({ shop: false, locker: false, admin: true });
  expect(await battle(page)).toEqual({ debug: false, buttons: 0, brain: 0 });

  await page.goto("/settings");
  await theSwitch(page).click();
  await expect(theSwitch(page)).not.toBeChecked();
  await expect(testing(page).getByRole("switch", { name: /Practice mode/ })).toBeChecked();
  await page.goto("/shop?crates");
  await expect(page.locator(".admin-grants")).toBeVisible();
  expect(await served(page)).toEqual({ shop: true, locker: true, admin: true });
});

test("a player never sees the switch, whatever their device keeps", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await switchesOff(page);
  await page.goto("/?nolanding");
  await asSignedIn(page);
  for (const kept of ["1", "0"]) {
    await page.evaluate((v) => localStorage.setItem("hunchess.adminTools", v), kept);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "TESTING" })).toHaveCount(0);
    await expect(theSwitch(page)).toHaveCount(0);
  }
});
