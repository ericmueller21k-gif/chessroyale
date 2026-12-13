import { expect, type Page } from "@playwright/test";
import { asAdmin, test } from "./helpers.ts";

/**
 * The sizes page and the scenes (Eric, Dec 13: "see every different screen size ... for each different possible thing on a moment's
 * notice"; docs/decisions/2026-12-13-sizes-page.md): /sizes is refused to anyone not an admin; an admin sees every key size of a scene, a
 * phone's frame a touch screen and the sideways tablet's the laptop's frame; a scene opens its screen straight from its address, with no
 * game played and no page error.
 */

/** The page's errors from now on. */
function errorsOf(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("/sizes is refused to anyone not an admin", async ({ page }) => {
  await page.goto("/sizes");
  await expect(page.getByText("This page is for admins only.")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("an admin's /sizes: every key size, labeled; phones and tablets touch screens, the sideways tablet the laptop's frame", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "A computer's tool");
  await asAdmin(page);
  await page.goto("/sizes?scene=duel-countdown&theme=light");
  await expect(page.locator(".sz-cell figcaption")).toHaveText([
    "small phone · 360 × 640",
    "phone · 390 × 844",
    "big phone · 430 × 932",
    "tablet · 768 × 1024",
    "tablet across · 1024 × 768",
    "small window · 900 × 700",
    "laptop · 1366 × 768",
    "desktop · 1920 × 1080",
  ]);
  const frame = (i: number) => page.frameLocator(".sz-cell iframe").nth(i);
  // (Each frame's screen drawn: the countdown over the board.)
  for (const i of [1, 4, 6]) await expect(frame(i).locator(".dv-sx-timer")).toBeVisible({ timeout: 20_000 });
  const html = (i: number) => frame(i).locator("html");
  await expect(html(1)).toHaveClass(/device-touch/);
  await expect(html(4)).toHaveClass(/tablet-across/);
  await expect(html(6)).not.toHaveClass(/device-touch|tablet-across/);
  await expect(html(1)).toHaveAttribute("data-theme", "light");
});

test("scenes open straight from the address, no page error: an end page, the 1 v 1's countdown, home", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("/?scene=boss-win&theme=dark");
  await expect(page.locator(".es-head.es-win")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".es-head .es-title")).toHaveText("Victory!");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.goto("/?scene=duel-countdown");
  await expect(page.locator(".dv-sx-timer")).toBeVisible({ timeout: 20_000 });

  await page.goto("/?scene=home");
  await expect(page).toHaveURL(/\/\?nolanding$/);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 20_000 });
  expect(errors).toEqual([]);
});
