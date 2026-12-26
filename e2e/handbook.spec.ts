import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * The HunChess Handbook (Eric, Dec 1; docs/decisions/2026-12-01-handbook.md): it replaced the FAQ and the legal pages. Reached from
 * Settings' one row, a phone's "Chess first ⓘ" under the wordmark, a computer's side menu (and its Chess first line); Chess first is
 * its first section; /privacy, /terms, /copyright, /refunds, /prices and /contact land on their sections, and an old FAQ deep link on
 * the section that took it over.
 */

const phone = () => test.info().project.name === "phone";
/** How far an anchor's top is from the top of the window (near 0 once jumped to). */
const topOf = (page: Page, id: string) => page.evaluate((x) => document.getElementById(x)?.getBoundingClientRect().top ?? -1e9, id);
const landsOn = async (page: Page, id: string) => {
  await expect(page.locator(`#${id}`)).toBeInViewport();
  await expect.poll(() => topOf(page, id), { timeout: 5000 }).toBeLessThan(80);
};

test("Settings: one Handbook row (no mode, privacy, terms or copyright rows); Chess first is its first section; Back to Settings", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: /How each mode works/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Privacy policy|Terms of service|Copyright/ })).toHaveCount(0);
  await page.locator(".fd-settings").getByRole("button", { name: /HunChess Handbook/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "HunChess Handbook" })).toBeVisible();
  await expect(page).toHaveURL(/\/handbook$/);

  // The contents: Chess first first, the privacy policy, the terms and Contact last; every link points at something on the page.
  const toc = page.getByRole("navigation", { name: "Contents" });
  const names = await toc.locator("a").allTextContents();
  expect(names[0]).toBe("Chess first");
  expect(names.slice(-3)).toEqual(["Privacy policy", "Terms of service", "Contact"]);
  for (const h of await toc.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""))) expect(await page.locator(h).count(), h).toBe(1);
  const first = await page.locator("section h2").first().textContent();
  expect(first).toContain("Chess first");

  // A section from the contents comes into view, and the address follows.
  await toc.getByRole("link", { name: "Fair play", exact: true }).click();
  await landsOn(page, "hb-fair-play");
  await expect(page).toHaveURL(/\/handbook#hb-fair-play$/);

  // Nothing shelved or not yet live (Eric, Dec 1), and nothing wider than the window.
  await expect(page.locator("main")).not.toContainText("Mercenary");
  await expect(page.locator("main")).not.toContainText("Auto chess");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: "Back to Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(page).toHaveURL(/\/settings$/);
});

test("the wordmark: HunChess™, and Chess first ⓘ under it (one tap target, 44 px tall) opens the Handbook at Chess first", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  // (A phone's is under home's wordmark; a computer's under the side menu's.)
  const where = page.locator(phone() ? ".fd-top" : ".fd-side");
  await expect(where.locator(".fd-logo")).toContainText("HunChess™");
  const line = where.getByRole("button", { name: /^Chess first/ });
  await expect(line).toBeVisible();
  const box = (await line.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  // Under the wordmark, at its left.
  const logo = (await where.locator(".fd-logo").boundingBox())!;
  expect(box.y + box.height / 2).toBeGreaterThan(logo.y + logo.height / 2);
  expect(Math.abs(box.x - logo.x)).toBeLessThan(14);
  // The live line below keeps its own box: Chess first's text isn't over it.
  if (phone()) {
    const text = await line.evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect().bottom;
    });
    const live = (await page.locator(".fd-home > .fd-live").boundingBox())!;
    expect(text).toBeLessThanOrEqual(live.y + 0.5);
  }
  await line.click();
  await expect(page.getByRole("heading", { level: 1, name: "HunChess Handbook" })).toBeVisible();
  await landsOn(page, "hb-chess-first");
  await expect(page.locator("#hb-chess-first").locator("..")).toContainText("1 v 1 is just chess");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("a computer's side menu: the Handbook near the top", async ({ page }) => {
  test.skip(phone(), "a computer's side menu");
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const items = await page.locator(".fd-side .fd-menu-item").allTextContents();
  expect(items.map((t) => t.trim()).indexOf("Handbook")).toBe(1);
  await page.locator(".fd-side").getByRole("button", { name: "Handbook" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "HunChess Handbook" })).toBeVisible();
  await expect(page.locator(".fd-side").getByRole("button", { name: "Handbook" })).toHaveAttribute("aria-current", "page");
});

test("/privacy, /terms, /copyright, /refunds, /prices and /contact land on their sections; an old FAQ deep link on the section that took it over; Back from an address goes home", async ({ page }) => {
  test.skip(!phone(), "one run is enough");
  await page.goto("/privacy");
  await landsOn(page, "hb-privacy");
  // Every kind of data still says why and for how long.
  const items = page.locator(".legal-item");
  expect(await items.count()).toBeGreaterThan(8);
  for (const item of await items.all()) {
    await expect(item).toContainText("Why:");
    await expect(item).toContainText("Kept:");
  }
  // (The admins' draft list isn't for players.)
  await expect(page.getByText("To decide before it's final")).toHaveCount(0);
  await page.goto("/terms");
  await landsOn(page, "hb-terms");
  await page.goto("/copyright");
  await landsOn(page, "hb-copyright");
  await expect(page.locator("#hb-copyright + p")).toContainText("Is someone using your likeness or your work?");
  // The payments pages (PR 11, Dec 2), and the terms' own link to the refund policy jumps there.
  await page.goto("/refunds");
  await landsOn(page, "hb-refunds");
  await page.goto("/prices");
  await landsOn(page, "hb-prices");
  await expect(page.locator("section[aria-labelledby=hb-prices] table")).toContainText("$1.99");
  await page.goto("/contact");
  await landsOn(page, "hb-contact");
  await expect(page.locator("section[aria-labelledby=hb-contact]")).toContainText("Never send your card number or a sign-in code.");
  await page.locator("#hb-buying ~ ul").getByRole("link", { name: "refund policy" }).click();
  await landsOn(page, "hb-refunds");
  // The FAQ's old links: the God King's Last Stand, a boss's block.
  await page.goto("/faq#faq-last-stand");
  await landsOn(page, "hb-god-king");
  await page.goto("/faq#faq-boss-alfil");
  await landsOn(page, "hb-boss-list");
  // Opened straight from its address, Back goes home.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a phone's Back to top: hidden at the top; fades in after a scroll down and a second's rest; hidden while scrolling; a tap goes to the top", async ({ page }) => {
  test.skip(!phone(), "phones only (a computer's frame hides it)");
  await page.goto("/handbook");
  await expect(page.getByRole("heading", { level: 1, name: "HunChess Handbook" })).toBeVisible();
  const btn = page.locator(".hb-top");
  // Near the top, it stays hidden even after a rest.
  await page.waitForTimeout(1300);
  await expect(btn).not.toHaveClass(/shown/);
  // A scroll down past a screen, then a rest: it fades in at the bottom center, 44 px tall, clear of the bottom edge.
  await page.mouse.wheel(0, 3000);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  await expect(btn).not.toHaveClass(/shown/);
  await expect(btn).toHaveClass(/shown/, { timeout: 3000 });
  const box = (await btn.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(2);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  // Scrolling again fades it out.
  await page.mouse.wheel(0, 400);
  await expect(btn).not.toHaveClass(/shown/);
  await expect(btn).toHaveClass(/shown/, { timeout: 3000 });
  // A real tap (touch, as on an iPhone: a touch on the pill must not hide it before its click lands; Eric, Dec 5) takes the reader to
  // the top, and it hides there.
  await btn.tap();
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 5000 }).toBe(0);
  await page.waitForTimeout(1300);
  await expect(btn).not.toHaveClass(/shown/);
});

test("a boss you've unlocked is told of once the server answers, and what you're reading under him keeps its place (Eric, Dec 26: only what you've unlocked)", async ({ page }) => {
  test.skip(!phone(), "one run is enough");
  let answer = () => {};
  await page.route("**/api/tower", async (r) => {
    await new Promise<void>((ok) => (answer = ok));
    await r.fulfill({ json: { unlocked: ["stranger"], beaten: [], best: { solo: 10, party: 0 } } });
  });
  // (Safari keeps no place by itself: Chromium's own is off here.)
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>* { overflow-anchor: none !important }</style>")));
  await page.goto("/privacy");
  await landsOn(page, "hb-privacy");
  const told = page.locator("#hb-boss-list ~ ul li", { hasText: /^The Stranger/ });
  await expect(told).toHaveCount(0);
  const top = await topOf(page, "hb-privacy");
  await expect.poll(() => (answer(), told.count()), { timeout: 10_000 }).toBe(1);
  expect(Math.abs((await topOf(page, "hb-privacy")) - top)).toBeLessThanOrEqual(1);
});
