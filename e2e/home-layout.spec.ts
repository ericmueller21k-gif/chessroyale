import { expect, type Page } from "@playwright/test";
import { asAdmin, asSignedIn, bossAloneFromHome, chatTyper, named, test, openPlayWithFriends, pickMode, leaveQueue, expectSameBoxes, quickLine, townReady } from "./helpers.ts";

/**
 * Light or dark, and the computer's home with its queue in place (DECISIONS.md, "Light and dark, a switch", "A cleaner
 * computer home" and "The computer's play column, your icon, no sun"). This device is in dark mode: the app follows it
 * until someone picks.
 */
test.use({ colorScheme: "dark" });

const desktop = () => test.info().project.name === "desktop";
const run = Date.now().toString(36).slice(-5);
const shown = (p: Page) => p.evaluate(() => document.documentElement.getAttribute("data-theme"));
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const bg = (p: Page, sel: string) => p.locator(sel).first().evaluate((el) => getComputedStyle(el).backgroundColor);
const statusBar = (p: Page) => p.locator('meta[name="theme-color"]').getAttribute("content");
const LIGHT_GROUND = "rgb(244, 242, 238)";
const DARK_GROUND = "rgb(20, 22, 27)";

test("light or dark lives in Settings (Match device / Light / Dark), not on home; the pick survives a reload with no flash", async ({ page }) => {
  await named(page, "Sunny");
  // Every value <html data-theme> takes, from the very start of each load (before the page's own scripts).
  await page.addInitScript(() => {
    const log: string[] = ((window as any).__themes = []);
    new MutationObserver((records) => {
      for (const r of records) if (r.target === document.documentElement) log.push((r.target as Element).getAttribute("data-theme") ?? "none");
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-theme"] });
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  // Nothing picked: the device's dark. No sun on home (Eric, Oct 9): not in the side menu, not in the phone's top bar.
  expect(await shown(page)).toBe("dark");
  await expect(page.locator(".fd-theme")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Dark mode" })).toHaveCount(0);
  expect(await bg(page, ".fd-root")).toBe(DARK_GROUND);

  // Settings: Theme, Match device checked.
  await page.goto("/settings");
  const themeChoice = page.getByRole("radiogroup", { name: "Theme" });
  await expect(themeChoice.getByRole("radio")).toHaveText(["Match device", "Light", "Dark"]);
  await expect(themeChoice.getByRole("radio", { name: "Match device" })).toHaveAttribute("aria-checked", "true");
  for (const r of await themeChoice.getByRole("radio").all()) expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // Light, forced on a dark device.
  await themeChoice.getByRole("radio", { name: "Light" }).click();
  expect(await shown(page)).toBe("light");
  expect(await bg(page, ".fd-root")).toBe(LIGHT_GROUND);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim())).toBe("#f3f1ec");

  // Home, reloaded: light from the first moment (the script in index.html), never dark on the way.
  await page.goto("/");
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as any).__themes)).toEqual(["light"]);
  expect(await bg(page, ".fd-root")).toBe(LIGHT_GROUND);
  // The installed app's status bar is solid, in the page's ground (Nov 20: iOS frosted home's top bar under a translucent one).
  expect(await statusBar(page)).toBe("#f4f2ee");
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveCount(0);

  // Every front-door page honors it, and the game's colors too.
  for (const path of ["/settings", "/profile"]) {
    await page.goto(path);
    await expect(page.locator(".fd-root").first()).toBeVisible();
    expect(await bg(page, ".fd-root"), path).toBe(LIGHT_GROUND);
  }
  // (The Shop's four tabs sit on the page's own color since Dec 22, SHOP_COLORS: each had a fade of its own from Dec 13.)
  await page.goto("/shop");
  for (const tab of ["Shop", "Crates", "Champions", "Inventory"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    const layer = page.locator(".crates-bg-plain");
    await expect(layer, tab).toHaveCount(1);
    expect(await layer.evaluate((e) => [getComputedStyle(e, "::before").backgroundImage, getComputedStyle(e, "::before").backgroundColor]), tab).toEqual(["none", LIGHT_GROUND]);
  }
  // (So do a crate's own page and the trade window since Dec 25, Eric: "we don't want the colorful backgrounds anymore for consistency".)
  for (const [path, open] of [["/shop?crates", ".crate-row"], ["/?scene=trade", null]] as const) {
    await page.goto(path);
    if (open) await page.locator(open).first().click();
    const layer = page.locator(open ? ".crate-page.crates-bg-plain" : ".trade-page .crates-bg-plain");
    await expect(layer, path).toHaveCount(1);
    expect(await layer.evaluate((e) => [getComputedStyle(e, "::before").backgroundImage, getComputedStyle(e, "::before").backgroundColor]), path).toEqual(["none", LIGHT_GROUND]);
  }

  // Match device: dark again (the device), and it follows the device live.
  await page.goto("/settings");
  await expect(themeChoice.getByRole("radio", { name: "Light" })).toHaveAttribute("aria-checked", "true");
  await themeChoice.getByRole("radio", { name: "Match device" }).click();
  expect(await shown(page)).toBe("dark");
  expect(await bg(page, ".fd-root")).toBe(DARK_GROUND);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => shown(page)).toBe("light");
  // Dark, picked: the device going light doesn't change it, nor does a reload.
  await themeChoice.getByRole("radio", { name: "Dark" }).click();
  expect(await shown(page)).toBe("dark");
  expect(await bg(page, ".fd-root")).toBe(DARK_GROUND);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim())).toBe("#16181d");
  await page.reload();
  await expect(page.getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
  expect(await shown(page)).toBe("dark");
  expect(await page.evaluate(() => (window as any).__themes)).toEqual(["dark"]);
  expect(await statusBar(page)).toBe("#14161b");
  // Back home: dark.
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(await bg(page, ".fd-root")).toBe(DARK_GROUND);
  expect(await sideways(page)).toBe(0);
});

test("computer: the play column in the phone's order (the RANKED row, its panel, PLAY, Chess Town's button, Other modes with Boss Battle, Auto chess and Events at the bottom); the panel greyed (none selected, not tappable) and PLAY dimmed until a mode is picked; no Shop, Profile or Play with friends buttons", async ({ page }) => {
  test.skip(!desktop(), "the computer's layout");
  await named(page, "Columned");
  const main = page.getByRole("main");
  for (const [w, h] of [
    [1024, 768],
    [1280, 800],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    const play = main.getByRole("button", { name: "PLAY", exact: true });
    await expect(play).toBeVisible();
    // Nothing picked yet: PLAY dimmed, and the panel there, greyed with nothing selected (Eric, Oct 25).
    await expect(play).toBeDisabled();
    await expect(page.locator(".fd-mode-panel.idle")).toBeVisible();
    await expect(page.getByRole("radio", { name: /^Solo queue/ })).toBeDisabled();
    await pickMode(page, "50 v 50");
    await expect(page.locator(".fd-mode-panel")).toBeVisible();
    await expect(page.locator(".fd-mode-panel.idle")).toHaveCount(0);
    await expect(play).toBeEnabled();
    // The shop, your profile and Play with friends: the side menu's, not repeated on home.
    await expect(main.getByRole("button", { name: "Shop & crates" })).toHaveCount(0);
    await expect(main.getByRole("button", { name: "Profile", exact: true })).toHaveCount(0);
    await expect(main.getByRole("button", { name: "Play with friends" })).toHaveCount(0);
    const menu = page.getByRole("navigation", { name: "Menu" });
    await expect(menu.getByRole("button", { name: "Shop & crates" })).toBeVisible();
    await expect(menu.getByRole("button", { name: "Profile" })).toBeVisible();
    await expect(menu.getByRole("button", { name: "Play with friends" })).toBeVisible();
    // Top to bottom, as on a phone (Eric, Oct 19: chess first): the RANKED row, its panel (matchmaking), the line above PLAY
    // (Oct 28) and PLAY, then Chess Town's button (PLAY's size; Nov 1, in the old Boss Arena card's place), "Other modes" (Oct 24),
    // and Boss Battle and Auto chess side by side at the bottom (Eric, Oct 26: half width each; since Dec 3, Eric's Weekly Cup design:
    // "scrunch boss and auto chess and put a reserved button to the far right", Events, so a third each).
    const box = async (l: import("@playwright/test").Locator) => (await l.boundingBox())!;
    const town = await box(main.getByRole("button", { name: "Chess Town", exact: true }));
    const solo = await box(main.getByRole("button", { name: /^Boss Battle/ }));
    const auto = await box(main.getByRole("button", { name: /^Auto chess/ }));
    const events = await box(main.locator(".fd-events-card"));
    const modes = await box(main.getByRole("radiogroup", { name: "RANKED" }));
    const types = await box(main.getByRole("radiogroup", { name: "Matchmaking" }));
    const p = await box(play);
    const hint = await box(page.locator(".fd-hint"));
    expect(town.height - p.height, `${w}: Chess Town taller than PLAY by the Other modes heading's room (Nov 22)`).toBeGreaterThan(15);
    expect(Math.abs(town.width - modes.width), `${w}: Chess Town full width`).toBeLessThan(2);
    expect(modes.y + modes.height).toBeLessThanOrEqual(types.y);
    expect(types.y + types.height, `${w}: the modes right above PLAY's line`).toBeLessThanOrEqual(hint.y);
    expect(hint.y - (types.y + types.height)).toBeLessThan(30);
    expect(hint.y + hint.height, `${w}: the line above PLAY`).toBeLessThanOrEqual(p.y);
    expect(p.y - (hint.y + hint.height), `${w}: the line just above PLAY`).toBeLessThan(12);
    expect(town.y, `${w}: Chess Town below PLAY`).toBeGreaterThanOrEqual(p.y + p.height);
    expect(solo.y, `${w}: the pair under Chess Town (no Other modes heading, Nov 22)`).toBeGreaterThanOrEqual(town.y + town.height);
    expect(Math.abs(solo.y - auto.y), `${w}: Boss Battle and Auto chess side by side`).toBeLessThan(2);
    expect(Math.abs(solo.y - events.y), `${w}: Events beside them`).toBeLessThan(2);
    expect(events.x, `${w}: Events at the far right`).toBeGreaterThan(auto.x + auto.width);
    expect(Math.abs(solo.width - auto.width), `${w}: the three cards the same width`).toBeLessThan(2);
    expect(Math.abs(events.width - auto.width), `${w}: the three cards the same width`).toBeLessThan(2);
    const gap = events.x - (auto.x + auto.width);
    expect(Math.abs(auto.x - (solo.x + solo.width) - gap), `${w}: the two gaps equal`).toBeLessThan(2);
    expect(Math.abs(solo.width * 3 + gap * 2 - town.width), `${w}: three cards and their gaps are Chess Town's width`).toBeLessThan(2);
    await expect(page.locator(".fd-hint")).toHaveText(/Starts within|Usually about|Start at once/);
    if (w >= 1280) {
      // Beside your card: the Boss raid card ends level with your card's bottom, and the room above is free (for a live
      // game).
      const card = await box(page.locator(".fd-hero"));
      expect(Math.abs(auto.y + auto.height - (card.y + card.height)), `${w}: the column's foot level with the card's`).toBeLessThan(12);
      expect(modes.y - card.y, `${w}: room above`).toBeGreaterThan(200);
      expect(p.x).toBeGreaterThanOrEqual(card.x + card.width);
    }
    expect(await sideways(page), `${w}`).toBe(0);
  }
});

test("your tag sits above your pawn's head, centered over it: the icon left of your name and rating, as tall as those two lines (a drawn icon, pixel-sharp)", async ({ page }) => {
  await named(page, "Iconic");
  // A drawn icon (48 x 48 PNG) in the server's answer: gold with a blue diagonal.
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAMAAABg3Am1AAAABlBMVEUeOorywU4ACwF6AAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAh0lEQVRIx7XWWw4AEBQD0WP/myZiAUbCf+Nx2w7WGmERFapCVah7qKdS76HeXH0r9XXVeagTVGeuukT1lepE1buq29V8qIlSM6imVs252gxql6jto/aV2nBqJ6otqvau2tRqt6s0UPmhEkdllEo1lYMqOVXWqnRWeX6P26MIRH/9NPz8yGzFBJLdB737VQ42AAAAAElFTkSuQmCC";
  await page.route("**/api/me*", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    if (body?.user) body.user.icon = png;
    await route.fulfill({ response: res, json: body });
  });
  const widths = desktop() ? [1024, 1280, 1440] : [320, 375, 430];
  for (const width of widths) {
    await page.setViewportSize({ width, height: desktop() ? 800 : 740 });
    await page.goto("/");
    const hero = page.locator(".fd-hero");
    await expect(hero.locator(".fd-hero-name")).toHaveText("Iconic");
    const icon = hero.locator(".fd-hero-icon img.user-icon");
    await expect(icon).toBeVisible();
    await expect(icon).toHaveAttribute("src", png);
    const i = (await icon.boundingBox())!;
    const name = (await hero.locator(".fd-hero-name").boundingBox())!;
    const sub = (await hero.locator(".fd-hero-sub").boundingBox())!;
    // Left of the name and the rating line, and a square.
    expect(i.x + i.width, `${width}`).toBeLessThanOrEqual(Math.min(name.x, sub.x));
    expect(i.width, `${width}: a square`).toBeCloseTo(i.height, 0);
    // Above your pawn's head, centered over it (its top is the card's, the head sits under it). A short card (a 640 px
    // phone or less, or a short window) puts the tag beside the pawn instead, so home still fits (styles.css).
    const pawn = (await hero.locator(".fd-pawn-hero").boundingBox())!;
    const short = (await hero.boundingBox())!.height <= 189;
    // (As tall as the two lines together, level with the name: the tall card's tag. Oct 25: the options panel is there in
    // the first view, so a 320 px phone's card is short from the start, and beside the pawn its rating line can wrap,
    // which leaves the icon shorter than the two lines, as home with a mode picked has always been.)
    if (!short) {
      expect(Math.abs(i.height - (sub.y + sub.height - name.y)), `${width}: the icon as tall as the two lines`).toBeLessThanOrEqual(1.5);
      expect(Math.abs(i.y - name.y), `${width}: the icon level with the name`).toBeLessThanOrEqual(1.5);
    }
    if (short) {
      expect(i.x, `${width}: beside the pawn on a short card`).toBeGreaterThanOrEqual(pawn.x + pawn.width - 1);
      expect(name.x, `${width}: the name beside the icon`).toBeGreaterThanOrEqual(i.x + i.width - 0.5);
    } else {
      const tagBottom = Math.max(i.y + i.height, sub.y + sub.height);
      expect(tagBottom, `${width}: the tag above the pawn`).toBeLessThanOrEqual(pawn.y + 1);
      const tagLeft = Math.min(i.x, name.x);
      const tagRight = Math.max(name.x + name.width, sub.x + sub.width);
      expect(Math.abs((tagLeft + tagRight) / 2 - (pawn.x + pawn.width / 2)), `${width}: the tag centered over the pawn`).toBeLessThanOrEqual(3);
    }
    await expect(hero.locator(".fd-hero-sub")).toContainText(/Unranked|Placement|·/);
    // (No outfit line: the names of what you wear are gone from home.)
    await expect(hero.locator(".fd-hero-sub")).not.toContainText(",");
    expect(await sideways(page), `${width}`).toBe(0);
  }
});

test("computer: PLAY fills the queue in place (the menu, the live panel and your card stay); Cancel is home; nothing sideways at 1024, 1280, 1440", async ({ page }) => {
  test.skip(!desktop(), "the computer's layout");
  test.setTimeout(2 * 60_000);
  await named(page, "Placed");
  const menu = page.getByRole("navigation", { name: "Menu" });
  const panel = page.getByRole("complementary", { name: "Live" });
  for (const [w, h] of [
    [1024, 768],
    [1280, 800],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`/?debug&pool=inplace-${w}-${run}`);
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    // The right column (Eric's mockup, Nov 7): its top slot empty off the town, then FRIENDS; no pawn at the top right any more
    // (Profile is the side menu's).
    await expect(panel.getByRole("button", { name: /^FRIENDS/ })).toBeVisible();
    await expect(panel.getByRole("button", { name: "View profile", exact: true })).toHaveCount(0);
    // Below 1280 px (one column) your card starts at the top, level with the logo. From 1280 px the card and the play column are one
    // block centered down the window (Eric, Nov 29: "center the whole center stuff on desktop"): the same room above and under it.
    if (w < 1280) expect((await page.locator(".fd-hero").boundingBox())!.y).toBeLessThan(40);
    else {
      const block = (await page.locator(".fd-home-main").boundingBox())!;
      expect(Math.abs(block.y - (h - block.y - block.height)), `home ${w}: centered (${block.y.toFixed(0)} above)`).toBeLessThanOrEqual(6);
    }
    expect(await sideways(page), `home ${w}`).toBe(0);

    await pickMode(page);
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    await expect(page.locator(".fd-seats .fd-seat")).toHaveCount(100);
    await expect(page.getByText("You're in · seat 1")).toBeVisible();
    await expect(page.locator(".fd-queue-line")).toContainText(/Finding players · \d+ s, then bots fill the rest/);
    // The frame stays: the side menu (on Play) and the live panel, with the lobby between them.
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("button", { name: "Main menu", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(panel.getByRole("status")).toContainText(/played today|any time/, { timeout: 20_000 });
    const m = (await menu.boundingBox())!;
    const pn = (await panel.boundingBox())!;
    const seats = (await page.locator(".fd-seats").boundingBox())!;
    expect(seats.x).toBeGreaterThanOrEqual(m.x + m.width);
    expect(seats.x + seats.width).toBeLessThanOrEqual(pn.x);
    // The whole lobby fits the window, its way out included ("Keep me in the queue" and Exit where Cancel was, Nov 10).
    const cancel = (await page.locator(".fd-exit-row").boundingBox())!;
    expect(cancel.y + cancel.height).toBeLessThanOrEqual(h);
    expect((await page.getByRole("button", { name: "Exit", exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // (Exit is right there: no back arrow in the lobby.)
    await expect(page.getByRole("button", { name: /^Exit, / })).toBeHidden();
    // From 1280 px your card shrinks to the top of the left column, the lobby's chat under it, the lobby beside them.
    const card = page.locator(".fd-wait-side .fd-hero");
    const chat = page.locator(".fd-wait-chat .qchat-lobby");
    await expect(chat).toBeVisible();
    // (One chat: the queue screen's own spot, a phone's, is empty here.)
    await expect(page.locator(".qchat-lobby")).toHaveCount(1);
    const ch = (await chat.boundingBox())!;
    expect(ch.height).toBeGreaterThanOrEqual(120);
    if (w >= 1280) {
      await expect(card).toBeVisible();
      await expect(card).toContainText("Placed");
      const c = (await card.boundingBox())!;
      expect(c.x + c.width).toBeLessThanOrEqual(seats.x);
      expect(c.y).toBeLessThan(40);
      expect(c.height).toBeLessThan(140);
      // The chat: under your card, in the same column, down to the bottom of the box.
      expect(ch.y).toBeGreaterThanOrEqual(c.y + c.height);
      expect(Math.abs(ch.x - c.x)).toBeLessThan(2);
      expect(ch.y + ch.height).toBeLessThanOrEqual(h);
    } else {
      await expect(card).toBeHidden();
      // (1024-1279: left of the seats, over Exit; it was under the lobby, past the window's bottom, until Dec 22.)
      expect(ch.x + ch.width).toBeLessThanOrEqual(seats.x);
      expect(ch.y + ch.height).toBeLessThanOrEqual(cancel.y);
    }
    expect(await sideways(page), `queue ${w}`).toBe(0);

    await leaveQueue(page);
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    await expect(menu).toBeVisible();
    await expect(panel).toBeVisible();
    // (Out of the lobby: its connection closed, the address home again.)
    expect(await page.evaluate(() => (window as any).match?.closed)).toBe(true);
    expect(new URL(page.url()).pathname).toBe("/");
    expect(await sideways(page), `home again ${w}`).toBe(0);
  }

  // Into a match from the lobby in place: the bots fill (8 s here), then the match's own screen.
  await page.goto(`/?debug&pool=inplace-go-${run}`);
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.locator(".fd-seats")).toBeVisible();
  await expect(page.locator(".fd-count-n")).toHaveText("100", { timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind), { timeout: 20_000 }).toBe("vote");
  await expect(page.locator(".fd-seats")).toHaveCount(0);
  // (The match's own screen: the side menu stays, icons only below 1800 px, so a player can always leave by it; the live panel goes.
  // Eric, Nov 1: docs/decisions/2026-11-01-game-screens-computer.md.)
  await expect(menu).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test("computer: in the queue, your profile opens over it; another menu item goes there still queued (Keep me in the queue, Nov 10) or, unchecked, leaves the queue first", async ({ page }) => {
  test.skip(!desktop(), "the computer's menu");
  await named(page, "Wanderer");
  const menu = page.getByRole("navigation", { name: "Menu" });
  await page.goto(`/?debug&pool=inplace-menu-${run}`);
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.locator(".fd-seats")).toBeVisible();
  // Your profile: over the queue, which carries on underneath.
  await menu.getByRole("button", { name: "Profile" }).click();
  await expect(page.locator(".fd-overlay").getByRole("heading", { name: "Wanderer" })).toBeVisible();
  await page.locator(".fd-overlay").getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.locator(".fd-seats")).toBeVisible();
  expect(await page.evaluate(() => (window as any).match?.phase.kind)).toMatch(/loading|lobby/);
  // Settings, "Keep me in the queue" checked: Settings, still queued (the bar), as 1 v 1's search; Play: home's rows say it.
  await menu.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.locator(".dq-bar .dq-text")).toHaveText("Searching 50 v 50");
  await menu.getByRole("button", { name: "Main menu", exact: true }).click();
  await expect(page.locator(".fd-search")).toBeVisible();
  // Back in the lobby (Lobby), unchecked: Settings leaves the queue first, then Settings.
  await page.locator(".fd-search-acts").getByRole("button", { name: /^Lobby/ }).click();
  await page.getByRole("checkbox", { name: "Keep me in the queue" }).uncheck();
  await menu.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  expect(await page.evaluate(() => (window as any).match?.closed)).toBe(true);
  await expect(page.locator(".dq-bar")).toHaveCount(0);
  await menu.getByRole("button", { name: "Main menu", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeEnabled();
});

test("phone: the queue takes the whole screen; the count, the grid and its way out (Keep me in the queue, Exit) are in view on common phones, the chat under them; back and Exit, unchecked, leave", async ({ page }) => {
  test.skip(desktop(), "the phone's layout");
  await named(page, "Pocket");
  // (Signed in with chat on: a guest sends nothing since Dec 3.)
  await page.goto(`/?debug`);
  await chatTyper(page);
  for (const [w, h] of [
    [390, 664],
    [375, 667],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`/?debug&pool=phonefit-${w}-${run}`);
    await pickMode(page);
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    await expect(page.locator(".fd-seats .fd-seat")).toHaveCount(100);
    const chat = page.locator(".fd-queue .qchat-lobby");
    await expect(chat).toBeVisible();
    const inView = async (sel: string) => {
      const b = (await page.locator(sel).first().boundingBox())!;
      return b.y >= 0 && b.y + b.height <= h;
    };
    for (const sel of [".fd-queue-count", ".fd-seats", ".fd-exit-row"]) expect(await inView(sel), `${sel} at ${w} x ${h}`).toBe(true);
    await expect(page.getByText("You're in · seat 1")).toBeVisible();
    // The chat: under Exit's row, its header on screen, the rest a scroll away at most.
    const cancel = (await page.locator(".fd-exit-row").boundingBox())!;
    const c = (await chat.boundingBox())!;
    expect(c.y).toBeGreaterThanOrEqual(cancel.y + cancel.height);
    expect(c.y + 26).toBeLessThanOrEqual(h);
    await chat.scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => (window as any).match.chat.enabled)).toBe(true);
    await quickLine(page, ".fd-queue .qchat-lobby", "Good luck!");
    await expect(chat.locator(".qline.you", { hasText: "Good luck!" })).toBeVisible();
    expect(await sideways(page)).toBe(0);
    // The back arrow leaves the queue too, "Keep me in the queue" unchecked (checked, it keeps you queued: search-home.spec.ts).
    await page.getByRole("checkbox", { name: "Keep me in the queue" }).uncheck();
    await page.getByRole("button", { name: "Exit, leave the queue" }).click();
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    expect(await page.evaluate(() => (window as any).match?.closed)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(`/?debug&pool=phonequeue-${run}`);
  await expect(page.locator(".fd-hero").getByRole("button", { name: "View profile", exact: true })).toBeVisible();
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.locator(".fd-seats .fd-seat")).toHaveCount(100);
  const vw = page.viewportSize()!.width;
  const q = (await page.locator(".fd-queue").boundingBox())!;
  expectSameBoxes(q.x, 0);
  expectSameBoxes(q.width, vw);
  expectSameBoxes(q.y, 0);
  // Its own header (the back arrow, the mode, the sound), nothing of home around it, and no menu or panel.
  await expect(page.getByRole("button", { name: "Exit, leave the queue" })).toBeVisible();
  await expect(page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50");
  await expect(page.locator(".fd-top")).toHaveCount(0);
  await expect(page.locator(".fd-hero")).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Menu" })).toBeHidden();
  await expect(page.getByRole("complementary", { name: "Live" })).toBeHidden();
  // The grid fills the panel's width (about 30 px pawns).
  const seat = (await page.locator(".fd-seat").first().boundingBox())!;
  expect(seat.width).toBeGreaterThan(26);
  expect(seat.width).toBeLessThan(40);
  expect(await sideways(page)).toBe(0);
  await leaveQueue(page);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page.locator(".fd-hero").getByRole("button", { name: "View profile", exact: true })).toBeVisible();
  expect(await sideways(page)).toBe(0);
});

test("phone: home fits the screen with no scrolling from 360×640 up, in every mode, Chess Town's button under PLAY and the Boss Battle and Auto chess cards at the bottom; the shop, Friends and the chat are in the top bar, and your profile is on your card", async ({ page }) => {
  test.skip(desktop(), "a phone's screen (Eric, Oct 18: \"should never have to be scrolling down on the phone\")");
  await named(page, LONG_NAME);
  for (const [width, height] of [[360, 640], [375, 667], [390, 664], [390, 844], [430, 932]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    for (const mode of ["", "50 v 50", "1 v 1", "Squads"]) {
      if (mode) await pickMode(page, mode);
      const fit = await page.evaluate(() => ({
        scroll: document.documentElement.scrollHeight - innerHeight,
        // (The last card, Auto chess, home's last box, on screen, under PLAY.)
        foot: [...document.querySelectorAll(".rd-card")].pop()!.getBoundingClientRect().bottom <= innerHeight,
        order: [...document.querySelectorAll(".rd-card")].pop()!.getBoundingClientRect().top >= document.querySelector(".fd-play")!.getBoundingClientRect().bottom,
        pawn: document.querySelector(".fd-hero .fd-pawn")!.getBoundingClientRect().height,
      }));
      expect(fit.scroll, `${width}×${height}, ${mode || "no mode"}: scrolling`).toBeLessThanOrEqual(0);
      expect(fit.foot, `${width}×${height}, ${mode || "no mode"}: the Auto chess card on screen`).toBe(true);
      expect(fit.order, `${width}×${height}: the cards under PLAY`).toBe(true);
      expect(fit.pawn, `${width}×${height}, ${mode || "no mode"}: your pawn`).toBeGreaterThanOrEqual(48);
    }
    await expect(page.getByRole("main").getByRole("button", { name: "Play with friends" })).toHaveCount(0);
    await expect(page.locator(".fd-top").getByRole("button", { name: "Shop & crates" })).toBeVisible();
    await expect(page.locator(".fd-top").getByRole("button", { name: /^Friends/ })).toBeVisible();
    await expect(page.locator(".fd-top").getByRole("button", { name: "Chat", exact: true })).toBeVisible();
    await expect(page.locator(".fd-hero").getByRole("button", { name: "View profile", exact: true })).toBeVisible();
    // (The top bar built like Chess Town's, Nov 21: pinned, solid from the screen's very top, its row 10 px down as before.)
    const bar = await page.evaluate(() => {
      const b = document.querySelector(".fd-top")!;
      const s = getComputedStyle(b);
      return { pos: s.position, top: Math.round(b.getBoundingClientRect().top), pad: parseFloat(s.paddingTop) };
    });
    expect(bar, `${width}×${height}: the top bar`).toEqual({ pos: "sticky", top: 0, pad: 10 });
  }
});

test("the shell (index.html: what shows before the app's script has run) is the splash: the HunChess logo centered, on a phone and a computer, even on a device that has seen home", async ({ page }) => {
  // (Eric, Nov 10: "You load the game, hun chess in the middle ... it doesn't start putting in the containers until everything is
  // able to load at once." Home's outline in the shell was dropped.)
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page.locator("#shell")).toHaveCount(0);
  await page.route(/\/assets\/.*\.js$/, (r) => r.abort());
  await page.reload();
  await expect(page.locator("#shell .fd-splash")).toHaveCount(1);
  await expect(page.locator("#shell .fd-root, #shell .fd-hero, #shell .fd-play")).toHaveCount(0);
  const logo = await page.locator("#shell .fd-logo").boundingBox();
  const vp = page.viewportSize()!;
  expect(Math.abs(logo!.x + logo!.width / 2 - vp.width / 2)).toBeLessThan(3);
  expect(Math.abs(logo!.y + logo!.height / 2 - vp.height / 2)).toBeLessThan(vp.height * 0.1);
});

test("the splash's logo (Eric, Dec 2): about half the window's width at 1920 × 1080, the bar under it, and the app's splash the same box", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.route(/\/assets\/.*\.js$/, (r) => r.abort());
  await page.goto("/");
  // (The script that won't load shows the bar at once, with "Try again".)
  await expect(page.locator("#shell .hc-load.on")).toBeVisible();
  const boxes = await page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect().toJSON();
    const logo = box(document.querySelector("#shell .fd-logo")!), track = box(document.querySelector("#shell .hc-load-track")!);
    // The app's own splash (styles.css), drawn over the whole window as App draws it.
    const app = document.createElement("div");
    app.className = "fd-splash";
    app.style.cssText = "position: fixed; inset: 0";
    app.innerHTML = '<div class="fd-logo">Hun<span>Chess</span><sup class="fd-tm">™</sup></div>';
    document.body.append(app);
    return { logo, track, app: box(app.querySelector(".fd-logo")!) };
  });
  expect(boxes.logo.width / 1920, "about half the window's width").toBeGreaterThan(0.45);
  expect(boxes.logo.width / 1920).toBeLessThan(0.55);
  expect(boxes.track.top, "the bar under the logo").toBeGreaterThanOrEqual(boxes.logo.bottom + 8);
  expect(boxes.track.top - boxes.logo.bottom, "the same small gap as before").toBeLessThan(30);
  for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(boxes.app[k] - boxes.logo[k]), k).toBeLessThan(1);
});

test("the loading bar (Eric, Nov 10): only past a 2-second hang; then a bar and what's loading, under the logo, and nothing else moves", async ({ page }) => {
  // (Every class the bar takes and when, from the very start of each load, and when the shell went.)
  await page.addInitScript(() => {
    const w = window as any;
    w.__bar = { shown: null, lines: [], gone: null };
    new MutationObserver(() => {
      const bar = document.querySelector("#shell .hc-load");
      if (bar?.classList.contains("on") && w.__bar.shown === null) w.__bar.shown = performance.now();
      const line = bar?.querySelector(".hc-load-line")?.textContent;
      if (bar?.classList.contains("on") && line && w.__bar.lines.at(-1) !== line) w.__bar.lines.push(line);
      if (!document.getElementById("shell") && document.getElementById("app") && w.__bar.gone === null) w.__bar.gone = performance.now();
    }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  const logo = () => page.locator("#shell .fd-logo").evaluate((el) => el.getBoundingClientRect().toJSON());
  // Your profile held 3 s: past 2 s the bar shows under the splash's logo, on the "account" line; then home, the shell (and bar) gone.
  await page.route("**/api/me*", async (r) => {
    await new Promise((d) => setTimeout(d, 3_000));
    await r.continue();
  });
  await page.goto("/");
  const before = await logo();
  const bar = page.locator("#shell .hc-load.on");
  await expect(bar).toBeVisible();
  await expect(bar.locator(".hc-load-line")).toHaveText("Loading your account…");
  expectSameBoxes(await logo(), before, "the logo stays put");
  const placed = await bar.evaluate((el) => {
    const b = el.querySelector(".hc-load-track")!.getBoundingClientRect(), l = document.querySelector("#shell .fd-logo")!.getBoundingClientRect();
    return { under: b.top >= l.bottom, centered: Math.abs(b.left + b.width / 2 - (l.left + l.width / 2)) <= 1, inside: b.left >= 0 && b.right <= innerWidth };
  });
  expect(placed).toEqual({ under: true, centered: true, inside: true });
  await expect(bar.getByRole("button", { name: "Try again", includeHidden: true })).toBeHidden();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page.locator("#shell")).toHaveCount(0);
  const held = await page.evaluate(() => (window as any).__bar);
  // (A timer's few hundredths of a millisecond of rounding.)
  expect(held.shown, "shown at 2 s, not before").toBeGreaterThanOrEqual(1_990);
  expect(held.lines.at(-1)).toBe("Loading your account…");
  // Nothing held: the bar shows only if the load really ran past 2 s (on a quick load, never).
  await page.unrouteAll();
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const quick = await page.evaluate(() => (window as any).__bar);
  expect(quick.gone).not.toBeNull();
  if (quick.gone < 1_990) expect(quick.shown, `shell gone at ${Math.round(quick.gone)} ms: no bar`).toBeNull();
  if (quick.gone > 2_100) expect(quick.shown, `shell gone at ${Math.round(quick.gone)} ms: the bar showed`).not.toBeNull();
});

/**
 * The phone's top bar, checked at a width: the logo, the chat (where the pawn was), the shop, Friends and the gear, and Quests when
 * `quests` (it's in the row from Nov 9; the row's count, order and fit include it then). Every button a full 44 px (40 below 360 px).
 */
async function topBarFits(page: Page, width: number, quests: boolean) {
  await page.setViewportSize({ width, height: 740 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const bar = page.locator(".fd-top");
  // No coins up here (Eric, Oct 18): the shop and your profile show them.
  await expect(bar.getByText(/coins/)).toHaveCount(0);
  // In order, apart, on one row, inside the bar.
  const sel = quests ? ".fd-logo, .fd-top-chat, .fd-top-quests, .fd-top-shop, .fd-top-friends, .fd-top-gear" : ".fd-logo, .fd-top-chat, .fd-top-shop, .fd-top-friends, .fd-top-gear";
  const fits = await bar.evaluate(
    (el, s) => {
      const right = el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight);
      const kids = [...el.querySelectorAll(s)].map((k) => k.getBoundingClientRect());
      return { count: kids.length, inOrder: kids.every((k, i) => i === 0 || k.left >= kids[i - 1]!.right), inside: kids.every((k) => k.right <= right + 0.5), oneRow: kids.every((k) => k.top < kids[0]!.bottom && k.bottom > kids[0]!.top) };
    },
    sel,
  );
  expect(fits, `${width} px`).toEqual({ count: quests ? 6 : 5, inOrder: true, inside: true, oneRow: true });
  for (const name of ["Chat", ...(quests ? ["Quests"] : []), "Shop & crates", "Friends", "Settings"]) {
    const b = (await bar.getByRole("button", { name, exact: true }).boundingBox())!;
    expect(Math.min(b.width, b.height), `${name} at ${width}`).toBeGreaterThanOrEqual(width < 375 ? 40 : 44);
  }
  // The chat is the shop's square (same size and corners, nothing animating in it).
  const shop = await bar.getByRole("button", { name: "Shop & crates", exact: true }).evaluate((el) => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, r: getComputedStyle(el).borderRadius }));
  const chat = await bar.getByRole("button", { name: "Chat", exact: true }).evaluate((el) => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, r: getComputedStyle(el).borderRadius, animations: el.getAnimations({ subtree: true }).length }));
  expect(chat, `chat at ${width}`).toEqual({ ...shop, animations: 0 });
  // The icons are outlines like the gear (Eric, Nov 10: "just black and empty on the inside"): no fill, the gear's color.
  const looks = await bar.locator(".fd-top-chat svg, .fd-top-quests svg, .fd-top-shop svg, .fd-top-friends svg, .fd-top-gear svg").evaluateAll((els) => els.map((el) => ({ fill: getComputedStyle(el).fill, stroke: getComputedStyle(el).stroke })));
  expect(looks, `icons at ${width}`).toEqual(Array(5).fill({ fill: "none", stroke: looks.at(-1)!.stroke }));
  expect(await sideways(page), `${width} px`).toBe(0);
}

test("phone: the top bar (logo, the chat, Quests, the shop, Friends, the gear) fits in one row at 320, 360, 375, 390, 414 and 430 px, with no coins in it", async ({ page }) => {
  test.skip(desktop(), "the phone's top bar");
  for (const width of [320, 360, 375, 390, 414, 430]) await topBarFits(page, width, true);
});

test("phone: the top bar's chat button opens the global chat as a sheet over home; its × closes it, and home is as it was", async ({ page }) => {
  test.skip(desktop(), "a phone's top bar (a computer has the chat in its side menu)");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  await expect(play).toBeVisible();
  const home = await page.locator(".fd-home").boundingBox();
  await page.locator(".fd-top").getByRole("button", { name: "Chat", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Chat" });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator(".gchat")).toBeVisible();
  await sheet.getByRole("button", { name: "Close chat" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(play).toBeVisible();
  expectSameBoxes(await page.locator(".fd-home").boundingBox(), home);
});

test("computer: no pawn and no chat button in the top area (the side menu has Profile and the chat)", async ({ page }) => {
  test.skip(!desktop(), "the computer's layout");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("main").getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page.locator(".fd-ring, .fd-top-right, .fd-top-chat")).toHaveCount(0);
});

test("the day streak on home (Dec 4): the flame and the day count on the Quests entry, greyed with no number until you have a streak, and nothing on home moves with it", async ({ page }) => {
  await named(page, "Streaker");
  await page.setViewportSize(desktop() ? { width: 1440, height: 900 } : { width: 390, height: 844 });
  // (A phone's top-bar button; a computer's side-menu row.)
  const entry = desktop() ? ".fd-side [data-tour=quests]" : ".fd-top-quests";
  const read = () =>
    page.evaluate((entry) => [".fd-hero", ".fd-ranked", ".fd-play", entry].map((s) => { const b = document.querySelector(s)!.getBoundingClientRect(); return [s, Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }), entry);
  let first: unknown = null;
  // (`?streak=` sets what the server would send: none yet, 4 days, 12 with today played, a streak not read; "" is home without the switch.)
  for (const [q, days] of [["", ""], ["0", ""], ["4", "4"], ["12t", "12"], ["none", ""]] as const) {
    await page.goto(q ? `/?streak=${q}` : "/");
    await expect(page.getByRole("main").getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    const badge = page.locator(entry).locator(".fd-streak-badge");
    await expect(badge).toHaveText(days);
    await expect(badge).toHaveClass(days ? "fd-streak-badge" : "fd-streak-badge off");
    // (The badge is inside its entry: a phone's on the button's corner, a computer's at the row's end.)
    const [e, b] = [(await page.locator(entry).boundingBox())!, (await badge.boundingBox())!];
    expect(b.x + b.width, `?streak=${q}: the badge's right edge`).toBeLessThanOrEqual(e.x + e.width + 5.5);
    expect(b.x, `?streak=${q}: the badge's left edge`).toBeGreaterThanOrEqual(e.x);
    const boxes = await read();
    if (first) expect(boxes, `?streak=${q}: the same boxes`).toEqual(first);
    first ??= boxes;
  }
});

test("the card's View profile sits right under your rank, lined up with it, 44 px tall, and opens your profile (Eric, Dec 24)", async ({ page }) => {
  await named(page, "Columned");
  for (const [w, h] of desktop() ? [[1440, 900], [900, 700]] as const : [[390, 844], [440, 786], [360, 640]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    const link = page.locator(".fd-hero").getByRole("button", { name: "View profile", exact: true });
    await expect(link).toHaveText("View profile");
    const rank = (await page.locator(".fd-hero-sub").boundingBox())!;
    const words = (await link.locator(".fd-hero-profile-text").boundingBox())!;
    expect(Math.abs(words.x - rank.x), `${w}×${h}: lined up with the rank`).toBeLessThanOrEqual(1);
    expect(words.y - (rank.y + rank.height), `${w}×${h}: under the rank`).toBeGreaterThanOrEqual(0);
    expect(words.y - (rank.y + rank.height), `${w}×${h}: right under it`).toBeLessThanOrEqual(10);
    expect((await link.boundingBox())!.height, "tap height").toBeGreaterThanOrEqual(44);
  }
  await page.locator(".fd-hero").getByRole("button", { name: "View profile", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit name & icon" })).toBeVisible();
});

test("the card's Tutorial button fills its bottom right corner and covers none of your name, rank or View profile, whatever mode is picked (Eric, Dec 24)", async ({ page }) => {
  // (A 16-letter name: the layout watch's phones 720 to 780 px tall, where it took three lines and "View profile" went under the button.)
  await named(page, "Maximilian Wolfe");
  for (const [w, h] of desktop() ? [[1440, 900], [900, 700]] as const : [[390, 844], [440, 786], [390, 760], [390, 740], [360, 760], [360, 720], [390, 664], [360, 640]] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const at of ["/?nolanding", "/?nolanding&mode=crowd"]) {
      await page.goto(at);
      await expect(page.getByTestId("home-tutorials")).toBeVisible({ timeout: 30_000 });
      const r = await page.evaluate(() => {
        const T = (s: string) => { const g = document.createRange(); g.selectNodeContents(document.querySelector(s)!); return g.getBoundingClientRect(); };
        const card = document.querySelector(".fd-hero")!.getBoundingClientRect();
        const tut = document.querySelector(".tl-home")!.getBoundingClientRect();
        const hit = (q: DOMRect) => tut.left < q.right && q.left < tut.right && tut.top < q.bottom && q.top < tut.bottom;
        return { right: Math.round(card.right - tut.right), bottom: Math.round(card.bottom - tut.bottom), over: [".fd-hero-name", ".fd-hero-sub", ".fd-hero-profile-text"].filter((s) => hit(T(s))) };
      });
      expect(r, `${w}×${h} ${at}`).toEqual({ right: 0, bottom: 0, over: [] });
    }
  }
});

/**
 * Nov 11 (the director's calls): on a card under 110 px (a 360 × 640 phone) the link's words never touch the name's words, and its
 * 44 px box may overlap the name's box by up to 14 px (the link on top). Every other card: the link's box touches no part of the
 * name, icon or level. A phone's pawn is checked by pixels (the link sits over the empty part of its box, not its drawing).
 */
test("phone: View profile never covers your name, its icon or its level (small cards: its words never touch the name's words)", async ({ page }) => {
  test.skip(desktop(), "a phone's card");
  await named(page, "Columned");
  for (const [w, h] of [[360, 640], [390, 664], [390, 844], [428, 746]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    const r = await page.evaluate(() => {
      type R = { x: number; y: number; r: number; b: number };
      const B = (e: Element | null) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom } as R; };
      const T = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom } as R; };
      const hit = (p: R, q: R) => p.x < q.r && q.x < p.r && p.y < q.b && q.y < p.b;
      const link = B(document.querySelector(".fd-hero-profile"))!;
      const words = T(document.querySelector(".fd-hero-profile-text")!);
      const card = B(document.querySelector(".fd-hero"))!;
      const others = { name: B(document.querySelector(".fd-hero-name")), icon: B(document.querySelector(".fd-hero-icon")), level: B(document.querySelector(".fd-level")) };
      return { small: card.b - card.y < 110, link, words, nameWords: T(document.querySelector(".fd-hero-name")!), others, boxHits: Object.entries(others).filter(([, o]) => o && hit(link, o)).map(([k]) => k), wordHit: hit(words, T(document.querySelector(".fd-hero-name")!)) };
    });
    const label = `${w}×${h}`;
    expect(r.wordHit, `${label}: the words over your name's words`).toBe(false);
    if (r.small) {
      // (A small card's box may reach the name's box by up to 14 px, the link on top.)
      for (const k of r.boxHits) {
        const o = (r.others as any)[k] as { y: number; b: number };
        expect(Math.min(r.link.b, o.b) - Math.max(r.link.y, o.y), `${label}: ${k} overlap`).toBeLessThanOrEqual(14);
      }
    } else expect(r.boxHits, `${label}: the link's box over your name, icon or level`).toEqual(expect.not.arrayContaining(["name", "icon", "level"]));
  }
});

test("a phone held sideways is covered by the 'turn upright' panel; a tablet or a computer at 768 px tall or more is not, nor a computer window as short (Dec 17)", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  const panel = page.getByRole("dialog", { name: "Turn your phone upright" });
  // (A computer's window 390 px tall (a mouse, no touch): the game, never the phone's panel over a running clock.)
  if (desktop()) {
    await expect(page.getByRole("button", { name: "PLAY", exact: true }).first()).toBeVisible();
    await expect(panel).toBeHidden();
    return;
  }
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("Turn your phone upright to play");
  // Covering the app: the middle of the screen is the panel's, so nothing under it can be tapped.
  expect(await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("#rotate-lock"))).toBe(true);
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(panel).toBeHidden();
});

test("a tablet held sideways (Dec 8, Eric: \"reuse the same dimensions that we do for a normal laptop\"): the laptop's layout scaled to fit, side menu and all; upright again, the phone's", async ({ browser }) => {
  test.skip(!desktop(), "opens its own tablet window");
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Menu" });
  await expect(menu).toBeVisible();
  expect(await page.evaluate(() => innerWidth)).toBe(1366);
  expect(await sideways(page)).toBe(0);
  await expect(page.getByRole("dialog", { name: "Turn your phone upright" })).toBeHidden();
  // Home fits the laptop's 768 px frame (Dec 13) with no scrolling, the cards at the bottom inside it: your pawn gives back the height
  // (Dec 18; it scrolled 111 px).
  await expect(page.locator("html")).toHaveClass(/tablet-across/);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollHeight - document.body.clientHeight)).toBeLessThanOrEqual(1);
  const cardsFoot = await page.locator(".fd-events-card").evaluate((el) => el.getBoundingClientRect().bottom - document.body.getBoundingClientRect().top);
  expect(cardsFoot).toBeLessThanOrEqual(768);
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(768);
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await ctx.close();
});

test("a small window on a computer with touch and no mouse (a Windows tablet without its keyboard, Dec 23): its browser ignores the tablet's viewport, so the page keeps the window's own height, nothing cut off", async ({ browser }) => {
  test.skip(!desktop(), "opens its own touch window");
  const ctx = await browser.newContext({ viewport: { width: 900, height: 700 }, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(await page.evaluate(() => matchMedia("(pointer: coarse) and (hover: none)").matches), "a touch screen").toBe(true);
  await expect(page.locator("html")).not.toHaveClass(/tablet-across/);
  expect(await page.evaluate(() => [document.body.getBoundingClientRect().top, document.body.getBoundingClientRect().bottom, innerHeight])).toEqual([0, 700, 700]);
  await ctx.close();
});

test("the lobby on a tablet held sideways (Dec 22): 50 v 50's chat is whole beside the seats; Squads', with no chat, has the whole width (it was squeezed into the chat's column)", async ({ browser }) => {
  test.skip(!desktop(), "opens its own tablet window");
  for (const mode of ["50 v 50", "Squads"] as const) {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await named(page, "Tablet");
    const box = (sel: string) => page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().toJSON() as { left: number; right: number; bottom: number; width: number });
    await page.goto(`/?nolanding&debug&pool=tab${Math.random().toString(36).slice(2, 8)}`);
    await pickMode(page, mode);
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    await expect(page.locator(".fd-queue")).toBeVisible();
    await expect(page.locator(".fd-queue .fd-seats")).toBeVisible();
    const [lobby, main] = [await box(".fd-queue"), await box(".fd-home-main")];
    if (mode === "Squads") {
      expect(lobby.width, "Squads: the whole column").toBeGreaterThanOrEqual(main.width - 1);
    } else {
      const chat = await box(".fd-wait-chat");
      expect(lobby.width, "50 v 50: the lobby beside its chat").toBeGreaterThanOrEqual(500);
      expect(chat.right, "the chat left of the seats").toBeLessThanOrEqual(lobby.left);
      expect(chat.bottom, "the chat's foot on screen").toBeLessThanOrEqual(await page.evaluate(() => document.body.getBoundingClientRect().bottom));
    }
    await ctx.close();
  }
});

test("a computer window 1024 to 1279 px wide (Dec 22): the 50 v 50 lobby's chat is beside the seats and whole in the window, not under them", async ({ page }) => {
  test.skip(!desktop(), "a computer's window");
  await page.setViewportSize({ width: 1024, height: 768 });
  await named(page, "Middle");
  await page.goto(`/?nolanding&debug&pool=mid${Math.random().toString(36).slice(2, 8)}`);
  await pickMode(page, "50 v 50");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.locator(".fd-queue .fd-seats")).toBeVisible();
  for (const [width, height] of [[1024, 768], [1100, 768], [1200, 768], [1279, 768], [1024, 600]] as const) {
    await page.setViewportSize({ width, height });
    const [chat, seats, exit] = await Promise.all([".fd-wait-chat", ".fd-queue .fd-seats", ".fd-queue .fd-exit-row"].map(async (s) => (await page.locator(s).boundingBox())!));
    const at = `${width} × ${height}`;
    expect(chat!.height, `${at}: the chat's height`).toBeGreaterThanOrEqual(260);
    expect(chat!.x + chat!.width, `${at}: the chat left of the seats`).toBeLessThanOrEqual(seats!.x);
    expect(seats!.width, `${at}: the seats' width`).toBeGreaterThanOrEqual(220);
    expect(exit!.y, `${at}: Exit under both`).toBeGreaterThanOrEqual(Math.max(chat!.y + chat!.height, seats!.y + seats!.height));
    expect(exit!.y + exit!.height, `${at}: Exit in the window`).toBeLessThanOrEqual(height);
    // (The field's words, whole: they were cut at 1024 and 1100 px. The header's line beside "Lobby" went on Dec 24.)
    const cut = await page.locator(".fd-wait-chat .qtype-lock").evaluate((el) => Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight));
    expect(cut, `${at}: the field's words are whole`).toBeLessThanOrEqual(0);
  }
});

/** A full-length name (the server keeps 16 characters) in the widest letters. */
const LONG_NAME = "MMMMMMMMMMMMMMMM";

test("phone: the top bar's shop and gear open the shop and Settings in one tap (Back is home)", async ({ page }) => {
  test.skip(desktop(), "the phone's top bar (a computer has them in its side menu)");
  await named(page, LONG_NAME);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  // One tap: the shop (its balance at the top); Back is home.
  await page.locator(".fd-top").getByRole("button", { name: "Shop & crates" }).click();
  // (The shop's own "Shop" title is gone, Eric, Nov 7: its tab row says where you are.)
  await expect(page.getByRole("heading", { name: "Shop" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Shop", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).first().click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  // One tap: Settings, as Profile → Settings opens it; Back is home.
  await page.locator(".fd-top").getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("radiogroup", { name: "Theme" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).first().click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
});

test("every page is a step in the history (Dec 3): Profile → Settings, the back gesture is Profile, again home; a reload on Settings stays there and its Back is Profile; a town layer's back gesture closes it, the town stays", async ({ page }) => {
  await named(page, "Stepper");
  await page.goto("/");
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  await expect(play).toBeVisible();
  const path = () => new URL(page.url()).pathname;
  const settings = page.getByRole("radiogroup", { name: "Theme" });
  const profile = page.locator(".fd-center").getByRole("button", { name: "Settings", exact: true });
  // Your profile (/profile), then its gear: Settings (/settings).
  await page.locator(".fd-hero").getByRole("button", { name: "View profile", exact: true }).click();
  await expect(profile).toBeVisible();
  expect(path()).toBe("/profile");
  await profile.click();
  await expect(settings).toBeVisible();
  expect(path()).toBe("/settings");
  // The back gesture: the page before, then home.
  await page.goBack();
  await expect(profile).toBeVisible();
  expect(path()).toBe("/profile");
  await page.goBack();
  await expect(play).toBeVisible();
  expect(path()).toBe("/");
  // Forward to Settings again, and a reload: still Settings, and its Back is still Profile, whose Back is home.
  await page.goForward();
  await page.goForward();
  await expect(settings).toBeVisible();
  await page.reload();
  await expect(settings).toBeVisible();
  expect(path()).toBe("/settings");
  await page.locator(".fd-center").getByRole("button", { name: "Back", exact: true }).first().click();
  await expect(profile).toBeVisible();
  await page.locator(".fd-center").getByRole("button", { name: "Back", exact: true }).first().click();
  await expect(play).toBeVisible();
  expect(path()).toBe("/");
  // Chess Town's shop over the town (a computer's side menu, a phone's bar): the back gesture closes it, no "Leave Chess Town?".
  await page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true }).click();
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await (desktop() ? page.getByRole("navigation", { name: "Menu" }) : page.locator("body")).getByRole("button", { name: "Shop & crates", exact: true }).first().click();
  const layer = page.getByTestId("town-layer");
  await expect(layer).toBeVisible();
  await page.goBack();
  await expect(layer).toHaveCount(0);
  await expect(page.getByRole("alertdialog", { name: "Leave Chess Town?" })).toHaveCount(0);
  await expect(page.locator("canvas.town-canvas")).toBeVisible();
  expect(path()).toBe("/town");
});

test("a computer's side menu: Inventory under Shop & crates opens the shop's page on its Inventory tab, each row lit on its own tabs, over the town too; Back is home; the whole menu fits (Eric, Dec 30)", async ({ page }) => {
  test.skip(!desktop(), "a computer's side menu");
  test.setTimeout(3 * 60_000);
  await asSignedIn(page, "menuinv");
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Menu" });
  const row = (name: string) => menu.getByRole("button", { name, exact: true });
  const tab = (name: string) => page.getByRole("tab", { name, exact: true });
  const lit = async (name: string) => {
    await expect(menu.locator("[aria-current=page]")).toHaveCount(1);
    await expect(row(name)).toHaveAttribute("aria-current", "page");
  };
  const rows = async () => {
    await row("Inventory").click();
    await expect(tab("Inventory")).toHaveAttribute("aria-selected", "true");
    await lit("Inventory");
    for (const name of ["Shop", "Crates", "Champions"]) {
      await tab(name).click();
      await lit("Shop & crates");
    }
    // From another tab of the same page, and back again; Shop & crates on its own tabs stays where it is.
    await row("Shop & crates").click();
    await expect(tab("Champions")).toHaveAttribute("aria-selected", "true");
    await row("Inventory").click();
    await expect(tab("Inventory")).toHaveAttribute("aria-selected", "true");
    await lit("Inventory");
    await row("Shop & crates").click();
    await expect(tab("Shop")).toHaveAttribute("aria-selected", "true");
    await lit("Shop & crates");
    await row("Inventory").click();
    await lit("Inventory");
  };
  await rows();
  await page.goBack();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await lit("Main menu");
  // Over the town, the town still under it.
  await row("Chess Town").click();
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await rows();
  await page.goBack();
  await expect(page.getByTestId("town-layer")).toHaveCount(0);
  await expect(page.locator("canvas.town-canvas")).toBeVisible();
  await lit("Chess Town");
  // Every row whole and none over another, Settings at the bottom, in each language: the shortest windows the menu opens in.
  // (A game's too: the same menu in its own frame.)
  const windows = [[1024, 768], [1366, 768], [1536, 730], [1366, 701], [1315, 650], [1600, 650], [1920, 1080]] as const;
  for (const [path, lang] of [...["en", "de", "es", "fr", "pt-BR", "ru"].map((l) => ["/?nolanding", l]), ["/?scene=duel-play", "en"]] as const) {
    await page.goto(`${path}&lang=${lang}`);
    await expect(page.locator(".fd-side .fd-menu-item")).toHaveCount(12);
    for (const [width, height] of windows) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(200);
      const bad = await page.evaluate(() => {
        const out: string[] = [];
        const side = document.querySelector(".fd-side")!.getBoundingClientRect();
        let last = document.querySelector(".fd-side .fd-logo")!.getBoundingClientRect().bottom;
        for (const e of document.querySelectorAll<HTMLElement>(".fd-side .fd-menu-item")) {
          const r = e.getBoundingClientRect();
          if (r.top < last - 0.5) out.push(`${e.textContent} is over the row above it`);
          if (r.bottom > Math.min(side.bottom, innerHeight) + 0.5) out.push(`${e.textContent} is cut off`);
          if (e.scrollWidth > e.clientWidth + 1) out.push(`${e.textContent} spills out`);
          last = r.bottom;
        }
        return out;
      });
      expect(bad, `${path} ${lang} ${width} x ${height}`).toEqual([]);
    }
  }
});

test("Back is one screen back (Eric, Dec 21): home → Shop → Crates → a crate's page, Back is the Crates list, again home; Profile → Open inventory → Crates → a crate, Back is the list, then Profile; a crate's page is a step of the back gesture too", async ({ page }) => {
  await asSignedIn(page, "oneback");
  await page.goto("/");
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  await expect(play).toBeVisible();
  const path = () => new URL(page.url()).pathname;
  const back = page.locator(".fd-center").getByRole("button", { name: "Back", exact: true }).first();
  const list = page.getByRole("region", { name: "More crates" });
  const crate = page.locator('.series-crate-row[data-crate="mythic"]');
  const cratePage = page.locator(".crate-page");
  // A crate's page from the Crates tab (tabs aren't steps): Back closes it to the list, the next Back is home.
  const openCrate = async () => {
    await page.getByRole("tab", { name: "Shop", exact: true }).click();
    await page.getByRole("tab", { name: "Crates", exact: true }).click();
    const unowned = page.getByRole("checkbox", { name: "Show unowned" });
    if (!(await unowned.isChecked())) await unowned.check();
    await crate.click();
    await expect(cratePage).toBeVisible();
    await expect(list).toHaveCount(0);
  };
  await (desktop() ? page.getByRole("navigation", { name: "Menu" }) : page.locator(".fd-top")).getByRole("button", { name: "Shop & crates", exact: true }).first().click();
  await openCrate();
  await back.click();
  await expect(cratePage).toHaveCount(0);
  await expect(list).toBeVisible();
  expect(path()).toBe("/shop");
  await back.click();
  await expect(play).toBeVisible();
  expect(path()).toBe("/");
  // From a page that isn't home: Profile → Open locker (the shop on its Inventory tab) → Crates → a crate. Back: the list, then Profile.
  const profile = page.locator(".fd-center").getByRole("button", { name: "Open inventory", exact: true });
  await page.locator(".fd-hero").getByRole("button", { name: "View profile", exact: true }).click();
  await profile.click();
  await openCrate();
  // (The back gesture takes the crate's step as Back does: the list, the shop still on screen.)
  await page.goBack();
  await expect(cratePage).toHaveCount(0);
  await expect(list).toBeVisible();
  await crate.click();
  await expect(cratePage).toBeVisible();
  await back.click();
  await expect(list).toBeVisible();
  await back.click();
  await expect(profile).toBeVisible();
  expect(path()).toBe("/profile");
  await back.click();
  await expect(play).toBeVisible();
});

// (Forced: closed in the same moment it's drawn, before anything home does after its first paint. It opened again each time, whichever the
// close, so on a slow phone a tap could be undone; the test after this one met it once in CI.)
test("the /bosses picker closed the moment it appears stays closed: its X, a tap outside, Escape (Dec 30)", async ({ page }) => {
  await page.addInitScript(() => {
    let done = false;
    new MutationObserver(() => {
      const back = document.querySelector<HTMLElement>(".boss-menu-overlay");
      if (done || !back) return;
      done = true;
      const how = new URLSearchParams(location.search).get("how");
      if (how === "x") back.querySelector<HTMLElement>('button[aria-label="Close"]')!.click();
      else if (how === "outside") back.click();
      else window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      document.documentElement.dataset.closed = how!;
    }).observe(document, { childList: true, subtree: true });
  });
  for (const how of ["x", "outside", "escape"]) {
    await page.goto(`/bosses?nolanding&debug&noevents&how=${how}`);
    await expect(page.locator(`html[data-closed="${how}"]`)).toBeAttached();
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    await page.waitForTimeout(600);
    await expect(page.getByRole("dialog"), how).toHaveCount(0);
  }
});

/**
 * Eric, Dec 30: "it keeps bringing up a pop-up of the friend code … I had already X'd out of it." A window home was asked to open (the side
 * menu's Play with friends and Daily Quests, a phone's Private lobby, /bosses) opens once: closed, no way back to home opens it again.
 */
for (const kind of ["friends", "quests", "boss"] as const)
  test(`a window you closed stays closed (Eric, Dec 30): ${{ friends: "Play with friends", quests: "Daily Quests", boss: "the /bosses picker" }[kind]}, closed by its X, a tap outside or Back; then Auto chess, the shop, the town or a battle and home again opens nothing`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("brc.rush", "0"));
    await asAdmin(page);
    await asSignedIn(page, `closed-${kind}`);
    await page.goto("/?nolanding&debug&noevents");
    const play = page.getByRole("button", { name: "PLAY", exact: true });
    const main = page.getByRole("main");
    const dialogs = page.getByRole("dialog");
    const quests = page.getByRole("dialog", { name: "Daily Quests" });
    const back = page.locator(".fd-center").getByRole("button", { name: "Back", exact: true }).first();
    const shop = () => (desktop() ? page.getByRole("navigation", { name: "Menu" }) : page.locator(".fd-top")).getByRole("button", { name: "Shop & crates", exact: true }).first().click();
    const entry = page.getByRole("button", { name: /^(Daily )?Quests$/ });
    await expect(play).toBeVisible();
    // (The day's quests may open by themselves after a first game: opened and closed here, they wait their 48 hours.)
    await expect(entry).toBeEnabled({ timeout: 20_000 });
    await entry.click();
    await quests.getByRole("button", { name: "Close" }).click();

    const openIt = async () => {
      if (kind === "quests") await entry.click();
      else if (kind === "friends") await openPlayWithFriends(page);
      else await page.goto("/bosses?nolanding&debug&noevents");
      await expect(dialogs).toHaveCount(1);
    };
    const home = async (after: string) => {
      await expect(play, after).toBeVisible({ timeout: 60_000 });
      // (Anything that opens by itself does it as home shows.)
      await page.waitForTimeout(600);
      expect(await dialogs.count(), `nothing opened by itself after ${after}`).toBe(0);
    };
    const autoChess = async () => {
      await main.getByRole("button", { name: /^Auto chess/ }).click();
      await expect(play).toHaveCount(0);
      await page.getByRole("button", { name: "Back", exact: true }).first().click();
    };
    const scrim = { friends: ".fd-sheet-scrim", quests: ".qo-back", boss: ".boss-menu-overlay" }[kind];
    for (const how of ["its X", "a tap outside", "Back"]) {
      // (A computer: asked for from the shop, so the browser's Back has a page of the site to go to.)
      if (how === "Back" && kind === "friends" && desktop()) await shop();
      await openIt();
      if (how === "its X") await dialogs.getByRole("button", { name: "Close" }).click();
      else if (how === "a tap outside") await page.locator(scrim).click({ position: { x: 4, y: 4 } });
      // (The first step of the site, a page opened by /bosses, has no Back of its own: Escape.)
      else if (kind === "boss") await page.keyboard.press("Escape");
      else await page.goBack();
      await expect(dialogs).toHaveCount(0);
      // (Back is the page it was asked for from: the shop, or Friends for a phone's Private lobby.)
      while (!(await play.isVisible())) (await back.click(), await page.waitForTimeout(300));
      await home(how);
      await autoChess();
      await home(`${how}, then Auto chess`);
      await shop();
      await expect(page.getByRole("tab", { name: "Crates", exact: true })).toBeVisible();
      await back.click();
      await home(`${how}, then the shop`);
    }
    // The town, and a battle.
    await openIt();
    await dialogs.getByRole("button", { name: "Close" }).click();
    await main.getByRole("button", { name: "Chess Town", exact: true }).click();
    await townReady(page);
    await page.goBack();
    await page.getByRole("alertdialog", { name: "Leave Chess Town?" }).getByRole("button", { name: "Leave", exact: true }).click();
    await home("the town");
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null), { timeout: 90_000 }).toBe("play");
    await page.getByRole("button", { name: "Match options" }).click();
    await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave the match)$/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /^(Resign|Leave)$/ }).click();
    // (Resigned, its result's Home; left before a move, home at once or the Boss Battle screen it came from.)
    const out = page.getByRole("button", { name: "Home", exact: true }).last();
    await expect(out.or(play).or(back).first()).toBeVisible({ timeout: 60_000 });
    if (await out.isVisible()) await out.click();
    else if (!(await play.isVisible())) await back.click();
    await home("a battle");
  });

test("phone: no sideways scroll on home at 320, 360 and 390 px with a 16-character name; the name whole in its card", async ({ page }) => {
  test.skip(desktop(), "a phone's widths");
  await named(page, LONG_NAME);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 740 });
      await page.goto("/");
      const name = page.locator(".fd-hero-name");
      await expect(name).toHaveText(LONG_NAME);
      expect(await sideways(page), `${width} px, ${scheme}`).toBe(0);
      const cut = await name.evaluate((el) => {
        const card = el.closest(".fd-hero")!.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        // (Dec 2, the layout audit's item 14: it was cut, "Layout St…", beside the pawn at 360 px. Now it wraps there and shows whole.)
        // (And "View profile"'s words clear of the name's and the rank line's words, however many lines the name takes.)
        const T = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
        const hit = (p: DOMRect, q: DOMRect) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
        const link = T(document.querySelector(".fd-hero-profile-text")!);
        return {
          cut: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
          inCard: box.left >= card.left && box.right <= card.right && box.top >= card.top && box.bottom <= card.bottom,
          // (The name's own box, which clips it: its text's range would count a line hidden under the "…".)
          linkClear: !hit(link, box) && !hit(link, T(document.querySelector(".fd-hero-sub")!)),
        };
      });
      // (Whole at every width, 320 too since Dec 24: a long name is in smaller letters beside the pawn.)
      expect(cut, `${width} px, ${scheme}`).toEqual({ cut: false, inCard: true, linkClear: true });
    }
  }
});

test("computer at a laptop's window (1280×600, 1366×768): no gear on home (Settings is the side menu's), the name whole, nothing sideways", async ({ page }) => {
  test.skip(!desktop(), "the computer's layout");
  await named(page, "Columned");
  for (const [w, h] of [
    [1280, 600],
    [1366, 768],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    const play = page.getByRole("main").getByRole("button", { name: "PLAY", exact: true });
    await expect(play).toBeVisible();
    await expect(page.locator(".fd-top-gear")).toBeHidden();
    await expect(page.locator(".fd-side").getByRole("button", { name: "Settings" })).toBeVisible();
    // (The right column's pawn went with Eric's mockup, Nov 7: Profile is the side menu's. Nov 11: no pawn or chat up top on a computer either.)
    await expect(page.locator(".fd-right .fd-ring, .fd-top .fd-ring, .fd-top-chat")).toHaveCount(0);
    const name = page.locator(".fd-hero-name");
    await expect(name).toHaveText("Columned");
    expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth), `${w}×${h}`).toBe(true);
    // PLAY whole in the window, as before.
    const p = (await play.boundingBox())!;
    expect(p.y + p.height, `${w}×${h}`).toBeLessThanOrEqual(h);
    expect(await sideways(page), `${w}×${h}`).toBe(0);
  }
});

test("Chess Town's button and Other modes: Chess Town under PLAY at PLAY's width, then Boss Battle, Auto chess and Events side by side at a third of the width each (Dec 3); Chess Town opens the town square and Back is home; Boss Battle opens its screen with START; ?mode=raid opens the full Boss raid screen with all five (Eric, Oct 26 and Nov 1)", async ({ page }) => {
  await named(page, "Arena");
  await page.goto("/");
  const main = page.getByRole("main");
  const cards = main.locator(".rd-card");
  const town = main.getByRole("button", { name: "Chess Town", exact: true });
  // (Three cards since the Weekly Cup, Dec 3: Events at the far right, each a third wide with its name under its picture.)
  await expect(cards).toHaveCount(3);
  await expect(town).toHaveText("Chess Town");
  await expect(cards.nth(0)).toHaveText(/^Boss Battle$/);
  await expect(cards.nth(1)).toHaveText(/^Auto chess$/);
  // Chess Town as wide as the row; Boss Battle, Auto chess and Events side by side below it, a third wide each, the same size.
  const t = (await town.boundingBox())!;
  const s = (await cards.nth(0).boundingBox())!;
  const a = (await cards.nth(1).boundingBox())!;
  const e = (await cards.nth(2).boundingBox())!;
  expect(s.y, "the row under Chess Town").toBeGreaterThanOrEqual(t.y + t.height);
  expect(Math.abs(s.y - a.y) + Math.abs(a.y - e.y), "Boss Battle, Auto chess and Events side by side").toBeLessThan(1);
  expect(Math.abs(s.width - a.width) + Math.abs(a.width - e.width), "the three cards the same width").toBeLessThan(1);
  expect(Math.abs(s.height - a.height) + Math.abs(a.height - e.height), "the three cards the same height").toBeLessThan(1);
  expect(Math.abs(s.width * 3 + 16 - t.width), "three cards and their gaps are Chess Town's width").toBeLessThan(1);
  // Chess Town: the town square (/town), drawn; Back is home (a computer has no Back since Nov 7: the side menu's Play).
  await town.click();
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  expect(new URL(page.url()).pathname).toBe("/town");
  // (Back asks first: "Leave Chess Town?", Leave goes home; e2e/town-leave.spec.ts. A computer has no Back since Nov 7: the side menu's
  // Play, which asks the same.)
  if (test.info().project.name === "desktop") await page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Main menu", exact: true }).click();
  else await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("alertdialog", { name: "Leave Chess Town?" }).getByRole("button", { name: "Leave", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  // Boss Battle: its screen, titled so, with START (no list of options). Back is home.
  await cards.nth(0).click();
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  await expect(main.locator(".rd-option")).toHaveCount(0);
  await expect(main.getByRole("button", { name: "START" })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("radiogroup", { name: "RANKED" })).toBeVisible();
  // ?mode=raid (the test link): the full Boss raid screen, all five choices.
  await page.goto("/?mode=raid");
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  await expect(main.locator(".rd-option")).toHaveCount(5);
  // A computer's side menu: Boss Battle opens its screen (highlighted there), Chess Town the town square.
  if (desktop()) {
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "Menu" });
    await menu.getByRole("button", { name: "Boss Battle" }).click();
    await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
    await expect(menu.getByRole("button", { name: "Boss Battle" })).toHaveAttribute("aria-current", "page");
    await menu.getByRole("button", { name: "Chess Town" }).click();
    await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    expect(new URL(page.url()).pathname).toBe("/town");
  }
});

test("quests (Nov 9, phase 3; real quests set by ?quests=): the Quests entry opens the overlay over home, 2 dailies and the weekly, one reroll a day per daily, Got it and × close it, the entry reopens it; a phone's entry is in the top bar, a computer's in the side menu (Daily Quests); at 320 px the top bar holds it in one row, every button 40 px, and the card fits", async ({ page }) => {
  await named(page, "Christopher Wallace");
  await page.goto("/?quests=boss-hunter,squad-up,regular:3");
  const quests = page.getByRole("dialog", { name: "Daily Quests" });
  // (A guest's day doesn't open it by itself: the entry does, once the quests are set.)
  const entry = page.getByRole("button", { name: /^(Daily )?Quests$/ });
  await expect(entry).toBeEnabled({ timeout: 20_000 });
  await expect.poll(async () => ((await (await page.request.get("/api/quests")).json()) as { quests: { name: string }[] }).quests.map((q) => q.name), { timeout: 20_000 }).toEqual(["Boss Hunter", "Squad Up", "Regular"]);
  await entry.click();
  await expect(quests).toBeVisible();
  await expect(quests.locator(".qo-name")).toHaveText(["Boss Hunter", "Squad Up", "Regular"]);
  await expect(quests.locator(".qo-row.weekly .qo-name")).toHaveText("Regular");
  await expect(quests.getByText(/^New quests in \d+[hm]$/)).toBeVisible();
  await expect(quests.getByText(/^Resets in \d+[dhm]$/)).toBeVisible();
  // Each daily its own free reroll a day (Eric, Nov 10): reroll the first, only the first greys and only its quest changes; the
  // second still works; then both grey (still there).
  const rerolls = quests.locator(".qo-reroll");
  await expect(rerolls).toHaveCount(2);
  await rerolls.first().click();
  await expect(rerolls.first()).toBeDisabled();
  await expect(quests.locator(".qo-name").first()).not.toHaveText("Boss Hunter");
  await expect(quests.locator(".qo-name").nth(1)).toHaveText("Squad Up");
  await expect(rerolls.nth(1)).toBeEnabled();
  await rerolls.nth(1).click();
  await expect(quests.locator(".qo-name").nth(1)).not.toHaveText("Squad Up");
  for (const r of await rerolls.all()) await expect(r).toBeDisabled();
  await quests.getByRole("button", { name: "Got it" }).click();
  await expect(quests).toHaveCount(0);
  // The entry: in the top bar on a phone (1 px from the shop's row); on a computer (1024 px and up) "Daily Quests" in the side menu,
  // between Play with friends and Shop & crates (the season ladder's Ladder and the Weekly Cup's Events above it since Nov 25 and Dec 3), and nothing on your card (Eric, Nov 10).
  const computer = await page.evaluate(() => innerWidth >= 1024);
  await expect(page.locator(".fd-hero button.fd-quests-btn, .fd-hero [aria-label=Quests]")).toHaveCount(0);
  if (computer) {
    await expect(page.locator(".fd-top .fd-top-quests")).toHaveCount(0);
    await expect(page.locator(".fd-side .fd-menu-item")).toHaveText(["Main menu", "Handbook", "Chess Town", "Boss Battle", "Play with friends", "Ladder", "Events", "Daily Quests", "Shop & crates", "Inventory", "Profile", "Settings"]);
  } else await expect(page.locator(".fd-top .fd-top-quests")).toHaveCount(1);
  await entry.click();
  await expect(quests).toBeVisible();
  await quests.getByRole("button", { name: "Close" }).click();
  await expect(quests).toHaveCount(0);

  // A 320 px phone (the Quests entry in the top bar, Nov 9 round 2): the top bar's items in one row, none over another, none
  // cut; the entry is the same square as the shop's; the card fits in the window, no row's words cut, nothing sideways.
  if (computer) return;
  await page.setViewportSize({ width: 320, height: 568 });
  const bar = await page.evaluate(() => {
    const top = document.querySelector(".fd-top")!;
    const shop = document.querySelector(".fd-top-shop")!.getBoundingClientRect();
    const questsBtn = document.querySelector(".fd-top-quests")!.getBoundingClientRect();
    // (Every button and the logo in the bar, the pawn's button included: its wrapper can be squeezed narrower than what it holds.)
    const items = [...top.querySelectorAll(":scope > .fd-logo, .fd-top-end button")].map((e) => ({ name: (e as HTMLElement).className || e.tagName, r: e.getBoundingClientRect() }));
    const overlaps: string[] = [];
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        const p = items[i]!, q = items[j]!;
        const a = p.r, b = q.r;
        if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) overlaps.push(`${p.name} / ${q.name}`);
      }
    const cut = [...top.querySelectorAll(":scope > .fd-logo, .fd-top-end *")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible").map((e) => e.className);
    const edge = Math.max(...items.map((i) => i.r.right)) - innerWidth;
    return {
      overlaps,
      cut,
      edge,
      rows: [...new Set(items.filter((i) => i.name.includes("fd-icon-btn") || i.name.includes("fd-ring")).map((i) => Math.round(i.r.top)))],
      outside: items.filter((i) => i.r.left < top.getBoundingClientRect().left - 0.5 || i.r.right > top.getBoundingClientRect().right + 0.5).map((i) => i.name),
      entry: { w: questsBtn.width, h: questsBtn.height, sameAsShop: Math.abs(questsBtn.width - shop.width) < 1 && Math.abs(questsBtn.height - shop.height) < 1 && Math.abs(questsBtn.top - shop.top) < 1 },
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(bar.overlaps).toEqual([]);
  expect(bar.outside).toEqual([]);
  expect(bar.cut).toEqual([]);
  expect(bar.edge).toBeLessThanOrEqual(0);
  expect(bar.rows).toHaveLength(1);
  expect(bar.entry.sameAsShop).toBe(true);
  // (Phase 3: no squeeze under 40 px; the logo steps down to its icon instead.)
  expect(Math.min(bar.entry.w, bar.entry.h)).toBeGreaterThanOrEqual(40);
  expect(bar.sideways).toBe(0);
  await entry.click();
  await expect(quests).toBeVisible();
  const fit = await page.evaluate(() => {
    const card = document.querySelector(".qo-card")!.getBoundingClientRect();
    const cut = [...document.querySelectorAll(".qo-name, .qo-count, .qo-xp")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
    return { left: card.left, right: card.right, width: innerWidth, cut, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  expect(fit.left).toBeGreaterThanOrEqual(0);
  expect(fit.right).toBeLessThanOrEqual(fit.width);
  expect(fit.cut).toEqual([]);
  expect(fit.sideways).toBe(0);
});
