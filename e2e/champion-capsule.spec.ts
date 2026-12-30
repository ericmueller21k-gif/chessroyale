import { expect, type Page } from "@playwright/test";
import { CHROMAS, WELCOME_GIFT, WELCOME_OPEN_XP } from "@chessroyale/core";
import { chance } from "../packages/app/src/components/buy-odds.js";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asSignedIn, expectSameBoxes, test } from "./helpers.js";

const ROLL = WELCOME_GIFT.championCapsule;

/**
 * The Welcome Champion Capsule (Eric, Dec 21; docs/areas/shop.md): its card at the top of the shop's Champions tab, locked below level 5,
 * opened once to a champion that never trades, and gone once watched; and the first notice, which names it beside the Welcome Crate.
 * The server gives it on the account's first load; `?championRoll=` names the champion it draws.
 */
test.use({ actionTimeout: 15_000 });

const toTab = async (page: Page, search = "") => {
  await page.goto(`/shop${search}`);
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  await expect(page.locator(".ct-champion").first()).toBeVisible();
};

test("the Welcome Champion Capsule: locked with your level, then opened once to a champion never tradeable, kept until it's watched, then gone (Dec 21)", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await asSignedIn(page, "capsule");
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
  // Its odds: every one it can give, each as likely, over its window; Escape, then Back, closes only them.
  await window_.getByRole("button", { name: "Show odds" }).click();
  const odds = page.getByRole("dialog", { name: "Champion odds" });
  await expect(odds.locator("section").first().locator("dt")).toHaveText(["Storm Wizard", "Ninja", "Reina", "God Queen", "Goose", "Bunny", "Baboon", "Turtle", "Sumo Wrestler", "T-Rex", "Octopus", "Stargazer"]);
  await expect(odds.locator("section").first().locator("dd")).toHaveText(Array(ROLL.length).fill(chance(1 / ROLL.length)));
  for (const leave of [() => page.keyboard.press("Escape"), () => page.goBack()]) {
    await leave();
    await expect(odds).toHaveCount(0);
    await expect(window_).toBeVisible();
    await window_.getByRole("button", { name: "Show odds" }).click();
  }
  await odds.getByRole("button", { name: "OK" }).click();
  await expect(odds).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(window_).toHaveCount(0);
  await card.click();
  await page.goBack();
  await expect(window_).toHaveCount(0);
  await expect(card).toBeVisible();

  // Level 5: ready, in the same place and size.
  expect((await page.request.post("/api/xp/test", { data: { xp: WELCOME_OPEN_XP } })).ok()).toBe(true);
  await toTab(page, "?championRoll=ninja");
  await expect(card).toHaveAttribute("data-capsule", "ready");
  expectSameBoxes(await boxes(), locked);
  await card.click();
  // An answer that never comes, on both tries: its line, and Open asks about the same capsule.
  let asked = 0;
  await page.route("**/api/shop/capsule", (route) => (asked++, route.abort()));
  await open.click();
  await expect(window_.getByRole("alert")).toHaveText("We couldn't reach the server. Tap Open to try again.");
  expect(asked).toBe(2);
  await page.unroute("**/api/shop/capsule");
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
  // (A new account's odds: the color's weight, a percentage.)
  await expect(opening.locator(".cho-chance")).toHaveText(`${chance(CHROMAS.find((c) => c.id === chroma)!.weight / 100)} chance`);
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
  await page.goto("/");
  const notice = page.getByRole("dialog", { name: "A Welcome Crate and a Champion Capsule are waiting for you" });
  await expect(notice).toContainText("The capsule is under Champions. Both open at level 5, and neither can be traded.");
  const seen = page.waitForResponse((r) => r.url().endsWith("/api/locker/welcome/seen"));
  await notice.getByRole("button", { name: "OK" }).click();
  await expect(notice).toHaveCount(0);
  await seen;
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page.locator(".welcome-notice")).toHaveCount(0);
});

test("a shop window under the maintenance banner and the search bar, at every key size: whole or scrolled to its Close, the bars' words not hidden by the page (Dec 22)", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "it sets every size itself");
  test.setTimeout(3 * 60_000);
  await asSignedIn(page, "capsulebars");
  await toTab(page);
  for (const size of KEY_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    for (const bars of [0, 48, 96]) {
      await page.evaluate((h) => (document.documentElement.style.setProperty("--maint-h", `${Math.min(h, 48)}px`), document.documentElement.style.setProperty("--qbar-h", `${Math.max(0, h - 48)}px`)), bars);
      for (const [tap, name, last] of [[".capsule-card", "Welcome Champion Capsule", "Close"], ['.ct-champion[data-id="ninja"]', "Ninja", "Close"], [".ct-buy .ct-odds-open", "Champion odds", "OK"]] as const) {
        const at = `${name}, ${size.name}, ${bars} px of bars`;
        await page.locator(tap).click();
        const box = page.getByRole("dialog", { name, exact: true });
        const seen = await box.evaluate((d, h) => {
          const back = d.parentElement!;
          const r = d.getBoundingClientRect();
          return { top: r.top >= h, whole: r.bottom <= innerHeight, sideways: back.scrollWidth > back.clientWidth, scrolls: back.scrollHeight > back.clientHeight, page: parseFloat(getComputedStyle(document.querySelector(".crates-backdrop, .crates-tab")!, "::before").top) };
        }, bars);
        expect(seen, at).toMatchObject({ top: true, sideways: false });
        // (It scrolls only when it's taller than the room.)
        expect(seen.whole || seen.scrolls, at).toBe(true);
        if (size.width >= 1024) expect(seen.page, at).toBe(bars);
        const close = box.getByRole("button", { name: last, exact: true });
        await close.scrollIntoViewIfNeeded();
        await expect(close, at).toBeInViewport({ ratio: 0.99 });
        await close.click();
        await expect(box, at).toHaveCount(0);
      }
    }
  }
});
