import { expect } from "@playwright/test";
import { asAdmin, soloFromHome, switchesOff, test, bossAloneFromHome } from "./helpers.ts";

/**
 * The test switches in the address (docs/areas/ops.md, "Test switches"): `?debug`, `?boss=`, `?fischer=1`, … work only
 * for an admin or where the server has TEST_SWITCHES on. This server has it on (the rest of the suite needs it), so
 * here the app is told otherwise, as hunchess.com tells a player: every switch is then ignored. The server's own checks
 * (a lobby's options, a queue's pool, a crate's forced roll) are in packages/server/test/test-switches.test.ts.
 */

test("a player's test switches are ignored: no menu skipped, no match on window, no crate test boxes; an admin's work (not a crate's: Nov 9)", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await switchesOff(page);
  // (The Beta Crate's row is listed though none is held: "Show unowned" ticked, Dec 2.)
  await page.addInitScript(() => localStorage.setItem("hunchess.crates.showUnowned", "1"));

  // A player: Boss Battle's START begins the battle with the boss picked (?boss= is a test switch, off for a player).
  await page.goto("/?debug&boss=pig&laststand=1");
  await bossAloneFromHome(page);
  await expect(page.locator(".boss-intro, .board-row").first()).toBeVisible({ timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).match ?? null)).toBeNull();
  await page.goto("/?debug&boss=pig");
  // ?debug would put the match on `window`: a Solo match starts without it.
  await soloFromHome(page);
  // (Home, and so the queue, shows only once your account is known: the switches are decided by then.)
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  expect(await page.evaluate(() => (window as any).match?.phase?.kind ?? null)).toBeNull();
  // ?fischer=1: no "Testing:" boxes on a crate's page (and the server ignores a forced roll from a player). The shop
  // shows before your account is known: wait for it.
  // (The load's /api/me: a POST when it settles a solo game left, since Dec 3; a GET otherwise.)
  const me = page.waitForResponse((r) => r.url().includes("/api/me") && ["GET", "POST"].includes(r.request().method()));
  await page.goto("/shop?crates&fischer=1");
  await me;
  await page.locator('.crate-row[data-crate="beta-001"]').click();
  await expect(page.getByRole("button", { name: /Open · 1 key/ })).toBeVisible();
  await expect(page.locator(".test-switches")).toHaveCount(0);

  // An admin: the same addresses work, but a crate's (Eric, Nov 9: no admin special ability for opening crates; ?fischer and ?shiny
  // only where the server's TEST_SWITCHES is on, which the app is told it isn't here).
  await asAdmin(page);
  await page.goto("/shop?crates&fischer=1");
  await page.locator('.crate-row[data-crate="beta-001"]').click();
  await expect(page.getByRole("button", { name: /Open · 1 key/ })).toBeVisible();
  await expect(page.locator(".test-switches")).toHaveCount(0);
  await page.goto("/?debug&boss=pig");
  await soloFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null)).not.toBeNull();
});
