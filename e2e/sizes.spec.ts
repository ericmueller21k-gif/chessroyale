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

/**
 * What the play-through of Dec 21 found on the pages a match ends on (docs/decisions/2026-12-22-play-fixes-layout.md), on the scenes that
 * draw them: on a computer the side menu stays at the window's left edge, where the match had it, with the page in the middle of the rest;
 * the knocked-out card's coins are clear of its XP bar; on the smallest phone the line under "You resigned" is clear of the gear, and
 * Play again and Home come before the tables.
 */
test("the pages a match ends on: the side menu at the window's edge and the page centered beside it; the knocked-out card's coins under its XP bar; a resigned 50 v 50's line clear of the gear, its buttons above the tables; Squads' place said once", async ({ browser }) => {
  test.skip(test.info().project.name === "phone", "it opens its own windows");
  test.setTimeout(3 * 60_000);
  const open = async (w: number, h: number, touch: boolean) => (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch })).newPage();
  const scene = async (page: Page, id: string) => {
    await page.goto(`/?scene=${id}&theme=dark`);
    await expect(page.locator(id === "squads-out" ? ".sq-out .es-coin-strip" : ".es-head")).toBeVisible({ timeout: 20_000 });
  };

  const pc = await open(1366, 768, false);
  for (const id of ["crowd-resigned", "crowd-ranked"]) {
    await scene(pc, id);
    for (const [width, height] of [[1280, 800], [1366, 768], [1920, 1080]] as const) {
      await pc.setViewportSize({ width, height });
      const g = await pc.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const side = document.querySelector(".gm-frame > .fd-side")!.getBoundingClientRect();
        const box = document.querySelector(".gm-main > .screen")!.getBoundingClientRect();
        return { left: side.left, off: (box.left + box.right) / 2 - (side.right + document.documentElement.clientWidth) / 2 };
      });
      expect(Math.abs(g.left), `${id}, ${width} px: the menu ${g.left} px in from the edge`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(g.off), `${id}, ${width} px: the page ${g.off} px off the middle of the rest`).toBeLessThanOrEqual(1);
    }
  }

  const phone = await open(360, 640, true);
  await scene(phone, "squads-out");
  const gap = await phone.evaluate(() => document.querySelector(".sq-out .es-coin-strip")!.getBoundingClientRect().top - document.querySelector('.sq-out [data-testid="es-track-xp"]')!.getBoundingClientRect().bottom);
  expect(gap, "the coins under the XP bar").toBeGreaterThanOrEqual(8);
  // (Its buttons' words whole on one row: Dec 22, "Spectate the bracket" took two.)
  for (const width of [320, 360]) {
    await phone.setViewportSize({ width, height: 640 });
    const rows = await phone.locator(".sq-out .fd-btn").evaluateAll((els) =>
      els.map((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        return { words: e.textContent, rows: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size, cut: e.scrollWidth > e.clientWidth };
      }),
    );
    expect(rows, `${width} px`).toEqual([{ words: "Watch the bracket", rows: 1, cut: false }, { words: "Queue again", rows: 1, cut: false }]);
  }
  await phone.setViewportSize({ width: 360, height: 640 });

  // (Squads' end page says your place once, in its headline.)
  await scene(phone, "squads");
  await expect(phone.locator(".sq-results .es-title")).toHaveText("2nd of 8");
  await expect(phone.locator(".sq-results .es-line")).toHaveText("Rooks");
  await expect(phone.locator(".sq-results > p.muted").first()).toHaveText("You got 1 crate.");

  await scene(phone, "crowd-resigned");
  const end = await phone.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector(".left-line")!);
    const gear = document.querySelector(".mm-more")!.getBoundingClientRect();
    const under = [...range.getClientRects()].filter((r) => r.right > gear.left && r.left < gear.right && r.bottom > gear.top && r.top < gear.bottom).length;
    const rewards = document.querySelector(".es-rewards")!.getBoundingClientRect();
    const actions = document.querySelector(".es-screen .actions")!.getBoundingClientRect();
    return { under, below: actions.top - rewards.bottom, buttons: document.querySelectorAll(".es-screen .actions .btn").length };
  });
  expect(end.under, "the line's rows under the gear").toBe(0);
  expect(end.buttons).toBe(2);
  expect(end.below, "Play again and Home right under the rewards").toBeGreaterThanOrEqual(0);
  expect(end.below, "Play again and Home right under the rewards").toBeLessThanOrEqual(24);
});
