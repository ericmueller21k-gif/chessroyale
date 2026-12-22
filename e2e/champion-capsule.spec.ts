import { expect, type Page } from "@playwright/test";
import { WELCOME_OPEN_XP } from "@chessroyale/core";
import { asSignedIn, expectSameBoxes, localSql, pageAccountId, readsProfile, test } from "./helpers.js";

/**
 * The Welcome Champion Capsule (Eric, Dec 21; docs/areas/shop.md): its card at the top of the shop's Champions tab, locked below level 5,
 * opened once to a champion that never trades, and gone once watched; and the first notice, which names it beside the Welcome Crate.
 * While SHOP.champions.roll is empty the server gives none, so these put the row in and send their own roll (`?championRoll=`).
 */
test.use({ actionTimeout: 15_000 });

/** Gives the page's account a capsule, and shows it while it's unopened (the server hides one while its own roll is empty). */
async function give(page: Page) {
  const id = await pageAccountId(page);
  await localSql(page, "INSERT OR IGNORE INTO champion_capsules (user_id, granted_at) VALUES (?, 1)", id);
  let opened = false;
  page.on("request", (r) => void (opened ||= r.method() === "POST" && new URL(r.url()).pathname === "/api/shop/capsule"));
  await page.route(/\/api\/me(\?|$)/, async (route) => {
    if (opened || !readsProfile(route.request())) return route.fallback();
    const response = await route.fetch();
    const me = await response.json();
    if (me.locker?.welcome) me.locker.welcome.capsule ??= {};
    await route.fulfill({ response, json: me });
  });
}
const toTab = async (page: Page, search = "") => {
  await page.goto(`/shop${search}`);
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  await expect(page.locator(".ct-champion").first()).toBeVisible();
};

test("the Welcome Champion Capsule: locked with your level, then opened once to a champion never tradeable, kept until it's watched, then gone (Dec 21)", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await asSignedIn(page, "capsule");
  await give(page);
  await toTab(page);
  const card = page.locator(".capsule-card");
  const window_ = page.getByRole("dialog", { name: "Welcome Champion Capsule" });
  const open = window_.getByRole("button", { name: "Open", exact: true });
  const boxes = () => page.locator(".capsule-card, .ct-buy, .ct-champion").evaluateAll((els) => els.map((e) => (({ x, y, width, height }) => ({ x, y, width, height }))(e.getBoundingClientRect())));

  // Locked: your level, and a window that says what it is; Back closes only the window.
  await expect(card).toContainText("Free, one per account");
  await expect(card).toContainText("Not tradeable");
  // (Its name on one row, in letters of at least 8 px, on the narrowest phone too.)
  const name = await card.locator("strong").evaluate((e) => ({ rows: e.getClientRects().length && e.getBoundingClientRect().height / 16, over: e.scrollWidth - e.clientWidth, px: parseFloat(getComputedStyle(e).fontSize) }));
  expect(name).toMatchObject({ rows: 1, over: 0 });
  expect(name.px).toBeGreaterThanOrEqual(8);
  await expect(card).toContainText("Level 1/5");
  await expect(card).toContainText("Reach level 5 to open");
  const locked = await boxes();
  await card.click();
  await expect(window_).toContainText("The champion is yours to use, but you can never trade it.");
  await expect(open).toBeDisabled();
  await page.goBack();
  await expect(window_).toHaveCount(0);
  await expect(card).toBeVisible();

  // Level 5: ready, in the same place and size.
  expect((await page.request.post("/api/xp/test", { data: { xp: WELCOME_OPEN_XP } })).ok()).toBe(true);
  await toTab(page, "?championRoll=ninja");
  await expect(card).toHaveAttribute("data-capsule", "ready");
  expectSameBoxes(await boxes(), locked);
  await card.click();
  await open.click();
  const opening = page.getByTestId("champion-open");
  await expect(opening).toHaveAttribute("data-champion", "ninja");
  await expect(opening.getByText("Not tradeable", { exact: true })).toHaveCount(1);
  await expect(card).toHaveCount(0);
  const chroma = await opening.getAttribute("data-chroma");

  // Left before its end: the card is still there, and opens on the same champion.
  await toTab(page, "?championRoll=storm-wizard");
  await card.click();
  await open.click();
  await expect(opening).toHaveAttribute("data-champion", "ninja");
  await expect(opening).toHaveAttribute("data-chroma", chroma!);
  await expect(opening).toHaveClass(/ready/);
  await opening.click({ position: { x: 20, y: 20 } });
  await expect(opening).toHaveAttribute("data-ended", "");
  // (The skip is at the end, not playing over from the start: his name and the tag show at once.)
  await expect(opening.locator(".cho-words")).toHaveCSS("opacity", "1", { timeout: 1000 });
  // (The tag is clear of the button under it.)
  const tag = (await opening.locator(".not-tradeable").boundingBox())!;
  expect(tag.y + tag.height).toBeLessThanOrEqual((await page.getByTestId("champion-open-done").boundingBox())!.y);
  const seen = page.waitForResponse((r) => r.url().endsWith("/api/shop/capsule/shown"));
  await page.getByTestId("champion-open-done").click();
  await expect(opening).toHaveCount(0);
  await expect(card).toHaveCount(0);
  expect((await seen).ok()).toBe(true);

  // Gone for good, and he's in the locker, marked.
  await toTab(page);
  await expect(card).toHaveCount(0);
  await page.getByRole("tab", { name: "Locker", exact: true }).click();
  await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
  await expect(page.getByRole("radiogroup", { name: "Champions" }).getByRole("radio", { name: /Ninja/ })).toContainText("Not tradeable");
});

test("the first Welcome Crate's notice names the capsule too, once (Dec 21)", async ({ page }) => {
  await asSignedIn(page, "capsulenote", { welcomeNotice: true });
  await give(page);
  await page.goto("/");
  const notice = page.getByRole("dialog", { name: "A Welcome Crate and a Champion Capsule are waiting for you" });
  await expect(notice).toContainText("The crate is under Crates and the capsule is under Champions. Both open at level 5, and neither can be traded.");
  const seen = page.waitForResponse((r) => r.url().endsWith("/api/locker/welcome/seen"));
  await notice.getByRole("button", { name: "OK" }).click();
  await expect(notice).toHaveCount(0);
  await seen;
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page.locator(".welcome-notice")).toHaveCount(0);
});
