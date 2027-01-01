import { expect, type Locator, type Page } from "@playwright/test";
import { backStays, historyGo, createLobbyFromHome, asAdmin, asSignedIn, bossAloneFromHome, giveItems, named, openBossRaid, switchesOff, test, openPlayWithFriends, pickMode, leaveQueue } from "./helpers.ts";

const live = (p: import("@playwright/test").Page) => p.evaluate(() => fetch("/api/live").then((r) => r.json()));

// (Dec 17, the outside review of #1451.) A path under /admin/ that isn't an admin page reaches the Worker first (wrangler.jsonc), which
// hands on the app's page under the app's own policy (packages/server/src/security-headers.ts `appFile`), never the API's
// `default-src 'none'`: that page would be blank. (The fixture `cspHolds` fails this test on anything the policy refuses.)
test("a path under /admin/ that isn't an admin page is the app, under the app's policy", async ({ page }) => {
  await named(page, "Eric");
  const res = (await page.goto("/admin/nothing-here"))!;
  expect(res.status()).toBe(200);
  const csp = res.headers()["content-security-policy"] ?? "";
  expect(csp).toMatch(/^default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'sha256-/);
  expect(res.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  // The app drew: the logo you can see and your name.
  await expect(page.locator(".fd-logo").filter({ visible: true })).toHaveText("HunChess™");
  await expect(page.locator(".fd-hero-name")).toHaveText("Eric");
  // A page the browser kept and asks about again: the page and its policy again, never a 304 under another policy.
  const again = await page.request.get("/admin/nothing-here", { headers: { "if-none-match": res.headers()["etag"] ?? "" } });
  expect(again.status()).toBe(200);
  expect(again.headers()["content-security-policy"]).toBe(csp);
});

test("the page's letters never answer: the first screen comes in the device's after LETTERS_WAIT_MS, and Archivo takes over when it lands", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Eric");
  let land = () => {};
  const held = new Promise<void>((done) => (land = done));
  await page.route("**/fonts/archivo-game.woff2", async (r) => (await held, r.continue()));
  const here = () => page.evaluate(() => document.fonts.check('16px "Archivo Game"', "A"));
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator(".fd-hero-name")).toHaveText("Eric");
  expect(await here()).toBe(false);
  land();
  await expect.poll(here).toBe(true);
});

test("home: the live line comes from the server, the RANKED row changes the line above PLAY", async ({ page, browser }) => {
  await named(page, "Eric");
  await page.goto("/");
  // The logo you can see: the top bar's on a phone, the side menu's on a computer (both are in the page).
  await expect(page.locator(".fd-logo").filter({ visible: true })).toHaveText("HunChess™");
  // Your profile: the top bar's pawn on a phone, the side menu's Profile on a computer (the right column's pawn went, Nov 7).
  if (test.info().project.name === "desktop") await expect(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).toBeVisible();
  else await expect(page.getByRole("button", { name: "View profile", exact: true })).toBeVisible();
  await expect(page.locator(".fd-hero-name")).toHaveText("Eric");
  // The live line: the games played today (Eric, Nov 28: the online count hidden, LIVE_LINE.showOnline; the server still counts you).
  const line = page.getByRole("status").filter({ hasText: /played today|any time/ });
  await expect(line).toBeVisible({ timeout: 20_000 });
  const before = await live(page);
  expect(before.online).toBeGreaterThanOrEqual(1);
  // (Other tests' players come and go, so the number itself can move between two looks.)
  await expect(line).not.toContainText(/online/);
  // Someone else waiting in the queue shows up in the count within a few seconds. (Bots off, so they stay in it: with
  // bots they'd be in a match by the fill time, 8 s here, and the line, asked every 5 s, could miss the count between
  // two looks: docs/decisions/2026-10-15-flaky-e2e-batch.md.)
  const other = await (await browser.newContext()).newPage();
  await other.addInitScript(() => localStorage.setItem("brc.matchmaking", "botsoff"));
  await other.goto(`/?pool=home-${test.info().project.name}`);
  await pickMode(other);
  await other.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect.poll(async () => (await live(page)).queue, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
  await other.close();
  // The line itself (Eric, Nov 28): online and the games played in the last 24 hours, the server's count ("matches running" and the
  // queue left it), thousands with a comma; the same words read aloud.
  // Below LIVE_LINE.minGames (50) the count gives way to a line that's true, in the same box (Dec 3, the first-hour review).
  expect(typeof (await live(page)).gamesToday).toBe("number");
  const words = /^(\d{1,3}(,\d{3})* games played today|You can start a game any time)$/;
  await expect(line).toHaveText(words);
  await expect(line).toHaveAttribute("aria-label", words);
  const counted = async (n: number, text: string) => {
    const fake = async (r: import("@playwright/test").Route) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, json: { ...(await res.json()), gamesToday: n } });
    };
    await page.route("**/api/live*", fake);
    await page.reload();
    await expect(line).toHaveText(text, { timeout: 20_000 });
    const box = (await line.boundingBox())!;
    await page.unroute("**/api/live*", fake);
    return box;
  };
  const few = await counted(3, "You can start a game any time");
  const many = await counted(1234, "1,234 games played today");
  expect(Math.abs(few.height - many.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(few.y - many.y)).toBeLessThanOrEqual(1);
  // The line above PLAY (it was under it until Oct 28) follows the RANKED row's pick (50 v 50 · 1 v 1 · Squads; Eric, Oct 16). Squads: PLAY is its
  // solo queue or a party, picked in the panel in the Matchmaking row's place.
  await expect(page.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio")).toHaveText([/^50 v 50/, /^1 v 1/, /^Squads/]);
  await page.getByRole("radio", { name: /Squads/ }).click();
  await expect(page.locator(".fd-hint")).toHaveText(/^Bots fill any empty seat after \d+ s$/);
  await expect(page.getByRole("radiogroup", { name: "Squads" }).getByRole("radio")).toHaveText(["Solo queue", "Party", "BotsSoon"]);
  await expect(page.getByRole("radio", { name: /^Solo queue/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radiogroup", { name: "Matchmaking" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeEnabled();
  await page.getByRole("radio", { name: /^50 v 50/ }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeEnabled();
  // No sideways scrolling, and big tap targets. (Boss alone isn't on home any more: the Boss raid screen has it.)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await expect(page.getByRole("main").getByRole("button", { name: /^Boss alone/ })).toHaveCount(0);
  // (No buttons under PLAY: the shop, your profile and Play with friends are in a phone's top bar and a computer's side
  // menu, Eric, Oct 18.)
  await expect(page.getByRole("main").getByRole("button", { name: "Play with friends", exact: true })).toHaveCount(0);
  expect((await page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(64);
});

test("home: Play with friends offers lobbies (practice is Solo, on the home screen)", async ({ page }) => {
  await page.goto("/");
  await openPlayWithFriends(page);
  const sheet = page.getByRole("dialog", { name: "Play with friends" });
  await expect(sheet.getByRole("button", { name: "Get friend code" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Join lobby" })).toBeDisabled();
  await sheet.getByLabel("Lobby code").fill("abcde");
  await expect(sheet.getByLabel("Lobby code")).toHaveValue("ABCDE");
  await expect(sheet.getByRole("button", { name: "Join lobby" })).toBeEnabled();
  await expect(sheet.getByRole("button", { name: /Solo vs/ })).toHaveCount(0);
});

test("settings: the sections in order, the board's choices stick, and Testing (practice mode, the eval bar) only for admins", async ({ page }) => {
  // A player (this server has TEST_SWITCHES on: the app is told otherwise, as hunchess.com tells a player).
  await switchesOff(page);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  // (Friends and Account show once accounts are on, Friends right after Chat; the order is the same either way.)
  const labels = async () => (await page.locator(".fd-settings .fd-label").allTextContents()).filter((l) => l !== "ACCOUNT" && l !== "FRIENDS");
  // (SQUADS, Nov 5: Quick board jump, always there, after the board's choices.)
  // (CHAT, Nov 7: the chat's opt-in, then Quick chat under the same heading since Dec 24.)
  // (THE APP, Nov 20, Eric: "in the settings ... somewhere near the top": installing the app, first.)
  // (EMAIL, Dec 2: shown to a guest too, greyed, once the page knows who's there; "nothing hidden". The first look could come before that.)
  // (1 V 1, Dec 6: Show my flag and Country, after the board's choices.)
  // (LANGUAGE, Dec 18: the game's language, right after the app; docs/areas/languages.md.)
  await expect.poll(labels).toEqual(["THE APP", "LANGUAGE", "THEME", "SOUND", "BOARD", "1 V 1", "SQUADS", "CHAT", "HOW TO PLAY", "HELP", "EMAIL"]);
  // Gone (Eric, Oct 15): practice mode and the eval bar for players, the pre-game votes' and Classic's opening moves'
  // switches, the sound lab (its choice is the Reveal sound picker).
  await expect(page.getByRole("switch", { name: /Practice mode|Eval bar|Pre-game votes/ })).toHaveCount(0);
  await expect(page.getByText(/Opening moves|Sound lab/)).toHaveCount(0);
  // (The Reveal sound list is collapsed until its title is tapped, Oct 24.)
  await page.getByRole("button", { name: "Reveal sound" }).click();
  await expect(page.getByRole("radiogroup", { name: "Reveal sound" })).toBeVisible();
  // Board: animations off takes the motion trail with it; both stick.
  const anim = page.getByRole("switch", { name: /Animations/ });
  await expect(anim).toBeChecked();
  await anim.click();
  await expect(page.getByRole("switch", { name: /Motion trail/ })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("switch", { name: /Animations/ })).not.toBeChecked();
  await expect(page.getByRole("switch", { name: /Motion trail/ })).not.toBeChecked();

  // An admin: Testing, last, with practice mode (off until switched; it sticks) and the eval bar (off for everyone since Nov 1:
  // shown, switched off and not tappable).
  await asAdmin(page);
  await page.reload();
  // (EMAIL, Dec 2: the two email choices, before Testing.)
  // (TUTORIALS, Dec 23: at the bottom for good, an admin's alone until TUTORIAL.live; the player above has none.)
  await expect.poll(labels).toEqual(["THE APP", "LANGUAGE", "THEME", "SOUND", "BOARD", "1 V 1", "SQUADS", "CHAT", "HOW TO PLAY", "HELP", "EMAIL", "TUTORIALS", "TESTING"]);
  const practice = page.getByRole("switch", { name: /Practice mode/ });
  await expect(practice).not.toBeChecked();
  await expect(page.getByRole("switch", { name: /Eval bar/ })).not.toBeChecked();
  await expect(page.getByRole("switch", { name: /Eval bar/ })).toBeDisabled();
  await practice.click();
  await page.reload();
  await expect(page.getByRole("switch", { name: /Practice mode/ })).toBeChecked();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
});

test("the queue: your pawn first and ringed, others pop in, Cancel frees the seat, then bots fill the rest (rate-limited pops)", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const opts = test.info().project.use;
  const ann = await (await browser.newContext({ ...opts })).newPage();
  const bo = await (await browser.newContext({ ...opts })).newPage();
  await named(ann, "Ann");
  await named(bo, "Bo");
  await ann.addInitScript(() => ((window as any).__soundLog = []));
  // A queue of its own, so other tests' players don't land in it.
  for (const p of [ann, bo]) await p.goto(`/?debug&pool=queue-${test.info().project.name}`);
  // (Both at the PLAY button first: the lobby fills 8 s after the first one's tap.)
  await pickMode(bo);
  await pickMode(ann);
  await ann.getByRole("button", { name: "PLAY", exact: true }).click();
  // The queue screen, not a lobby: the count, the line, the grid.
  await expect(ann.locator(".fd-seats .fd-seat")).toHaveCount(100);
  await expect(ann.locator(".fd-queue-line")).toContainText(/Finding players · \d+ s, then bots fill the rest/);
  await expect(ann.getByText("You're in · seat 1")).toBeVisible();
  await expect(ann.locator(".fd-seat").first()).toHaveClass(/you/);
  await bo.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(ann.locator(".fd-count-n")).toHaveText("2");
  await expect(ann.locator(".fd-seat:not(.empty)")).toHaveCount(2);
  // Each sees themself in seat 1.
  await expect(bo.locator(".fd-seat.you")).toHaveCount(1);
  await expect(bo.locator(".fd-seat").first()).toHaveClass(/you/);
  // The small phone, 360 × 740 (Dec 2, the layout audit's item 15: the lobby scrolled 57 px): no scroll, the chat's last row on screen,
  // and a seat's pawn still square in its shorter seat.
  if (test.info().project.name === "phone") {
    const vp = ann.viewportSize()!;
    await ann.setViewportSize({ width: 360, height: 740 });
    await expect(ann.locator(".fd-queue-chat")).toBeVisible();
    const fit = await ann.evaluate(() => {
      const pawn = document.querySelector(".fd-seat.you .fd-pawn")!.getBoundingClientRect();
      return { scroll: document.documentElement.scrollHeight - innerHeight, chatFoot: document.querySelector(".fd-queue-chat")!.getBoundingClientRect().bottom <= innerHeight + 0.5, square: Math.abs(pawn.width - pawn.height) <= 1 };
    });
    expect(fit, "360 × 740: the lobby fits").toEqual({ scroll: 0, chatFoot: true, square: true });
    await ann.setViewportSize(vp);
  }
  // The mute switch in the queue's corner: the pops from here on are silent.
  const before: string[] = await ann.evaluate(() => (window as any).__soundLog);
  expect(before.some((l) => l.startsWith("pop:") && !l.endsWith(":muted"))).toBe(true);
  await ann.getByRole("button", { name: "Turn sound off" }).click();
  // Bo leaves the queue (Exit, "Keep me in the queue" unchecked: Nov 10): home again, and Ann's count drops.
  await leaveQueue(bo);
  await expect(bo.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(ann.locator(".fd-count-n")).toHaveText("1");
  const ofAt1 = (await ann.locator(".fd-count-of").boundingBox())!;
  // Time's up (8 s locally): bots pop into the empty seats, then the match begins. (The full lobby shows for 1.8 s, less than a busy machine may
  // take to answer one question about it, so the page notes it as it's drawn: Jan 1.)
  await ann.evaluate(() => {
    const look = () => {
      if (document.querySelector(".fd-count-n")?.textContent !== "100") return;
      (window as any).__full = { x: document.querySelector(".fd-count-of")!.getBoundingClientRect().x, line: document.querySelector(".fd-queue-line")?.textContent ?? "", bots: [...document.querySelectorAll<HTMLElement>(".fd-seat.bot")].filter((s) => s.style.getPropertyValue("--pop-delay")).length };
    };
    new MutationObserver(look).observe(document.body, { subtree: true, childList: true, characterData: true });
    look();
  });
  type Full = { x: number; line: string; bots: number } | undefined;
  const fullNow = () => ann.evaluate(() => (window as any).__full as Full);
  await expect.poll(fullNow, { timeout: 20_000 }).toBeTruthy();
  const full = (await fullNow())!;
  // (Nothing shifts, Dec 11: the count keeps the total's digits of room, so "/ 100" stays put from 1 to 100.)
  expect(Math.abs(full.x - ofAt1.x), "\"/ 100\" stays put as the count grows").toBeLessThanOrEqual(1);
  expect(full.line).toContain("Bots fill the rest");
  expect(full.bots, "every bot's seat has its pop").toBe(99);
  await expect.poll(() => ann.evaluate(() => (window as any).match?.phase.kind), { timeout: 20_000 }).toBe("vote");
  // Pops: one for each person at most, and the bots' 99 pops limited and quieter. (At most one each 70 ms of real time, so a busy machine plays
  // fewer: two on CI, none at a twelfth of the speed. How many a smooth one plays is queue-pops.test.ts's: Jan 1.)
  const log: string[] = await ann.evaluate(() => (window as any).__soundLog);
  const pops = log.filter((l) => l.startsWith("pop:")).length;
  const soft = log.filter((l) => l.startsWith("popSoft:")).length;
  expect(pops).toBeGreaterThanOrEqual(1);
  expect(pops, "no bot pops as loud as a person").toBeLessThanOrEqual(2);
  expect(soft).toBeLessThan(30);
  expect(log.filter((l) => l.startsWith("popSoft:")).every((l) => l.endsWith(":muted"))).toBe(true);
  await ann.evaluate(() => localStorage.setItem("brc.muted", "0"));
  // No sideways scroll; the grid fits.
  expect(await ann.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test("computer: a side menu, the center and a live panel; the phone keeps one column", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Menu" });
  const panel = page.getByRole("complementary", { name: "Live" });
  if (test.info().project.name !== "desktop") {
    await expect(menu).toBeHidden();
    await expect(panel).toBeHidden();
    return;
  }
  await expect(menu).toBeVisible();
  await expect(panel.getByRole("status")).toContainText(/played today|any time/, { timeout: 20_000 });
  // The menu goes where the home screen's buttons go.
  await menu.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Settings" })).toHaveAttribute("aria-current", "page");
  await menu.getByRole("button", { name: "Profile" }).click();
  await expect(page.locator(".fd-card")).toBeVisible();
  // Boss Battle (was Boss raid, Oct 26): its screen, the menu showing where you are; Play is home again.
  await menu.getByRole("button", { name: "Boss Battle" }).click();
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Boss Battle" })).toHaveAttribute("aria-current", "page");
  await expect(menu.getByRole("button", { name: "Boss alone" })).toHaveCount(0);
  await menu.getByRole("button", { name: "Main menu", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await menu.getByRole("button", { name: "Play with friends" }).click();
  await expect(page.getByRole("dialog", { name: "Play with friends" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  // Your pawn and PLAY side by side.
  const hero = (await page.locator(".fd-hero").boundingBox())!;
  const play = (await page.getByRole("button", { name: "PLAY", exact: true }).boundingBox())!;
  expect(play.x).toBeGreaterThan(hero.x + hero.width - 1);
  // The column's live line under FRIENDS (its "Playing now" list went, Nov 7): online and the games played today (Eric, Nov 28).
  await expect(panel.locator(".rc-online")).toHaveText(/^(\d{1,3}(,\d{3})* games played today|You can start a game any time)$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test("a window over a page is the first thing Escape and Back close: the page under it stays (Dec 24, the tapper)", async ({ page, isMobile }) => {
  await page.goto("/?nolanding");
  await asSignedIn(page, "windows");
  await page.goto("/?nolanding");
  const feedback = page.getByRole("dialog", { name: "We'd love your feedback" });
  await page.getByRole("button", { name: "Settings", exact: true }).first().click();
  await expect(page).toHaveURL(/\/settings/);
  const report = page.getByRole("button", { name: /feedback/i }).first();
  await report.click();
  await expect(feedback).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(feedback).toHaveCount(0);
  await expect(page).toHaveURL(/\/settings/);
  await report.click();
  await expect(feedback).toBeVisible();
  await page.goBack();
  await expect(feedback).toHaveCount(0);
  await expect(page).toHaveURL(/\/settings/);
  // (Closed by its ✕, its step goes with it: the next Back is the page's. What's typed is never lost to Escape.)
  await report.click();
  await feedback.getByRole("textbox").fill("The board froze");
  await page.keyboard.press("Escape");
  await expect(feedback.getByRole("textbox")).toHaveValue("The board froze");
  await feedback.getByRole("button", { name: "Close" }).click();
  await expect(feedback).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/(\?.*)?$/);

  await page.goto("/profile?nolanding");
  const edit = page.getByRole("dialog", { name: "Edit name & icon" });
  await page.getByRole("button", { name: "Edit name & icon" }).click();
  await expect(edit).toBeVisible();
  // (An unsaved name or drawing is never lost to Escape.)
  const name = edit.getByLabel("Your name");
  const was = await name.inputValue();
  await name.fill(`${was}x`);
  await page.keyboard.press("Escape");
  await expect(name).toHaveValue(`${was}x`);
  await name.fill(was);
  await edit.getByRole("button", { name: "Edit your icon" }).click();
  await edit.locator(".icon-canvas").click();
  await page.keyboard.press("Escape");
  await expect(edit.locator(".icon-canvas")).toBeVisible();
  await edit.getByRole("button", { name: "Undo" }).click();
  await page.keyboard.press("Escape");
  await expect(edit).toHaveCount(0);

  if (isMobile) return;
  // The right column's chat outlives the page beside it.
  await page.goto("/?nolanding");
  await page.getByRole("button", { name: "Events", exact: true }).first().click();
  await expect(page).toHaveURL(/\/events/);
  await page.getByRole("button", { name: "Turn on chat" }).click();
  const ask = page.getByRole("dialog", { name: "Turn on chat?" });
  await expect(ask).toBeVisible();
  await page.goBack();
  await expect(ask).toHaveCount(0);
  await expect(page).toHaveURL(/\/events/);
});

test("Back closes a window, and the page under it stays as you left it (Dec 30): home's, the shop's, the locker's and your profile's; the shop comes back on the tab you left, and no Back does nothing", async ({ page, isMobile }) => {
  await page.goto("/?nolanding&noevents");
  await asSignedIn(page, "closes");
  await giveItems(page, [{ def: "beanie", color: "red" }]);
  await page.goto("/?nolanding&noevents");
  const windows = page.getByRole("dialog");
  const path = () => new URL(page.url()).pathname;
  const tab = (name: string) => page.getByRole("tab", { name, exact: true });
  /** `open` shows a window: Back closes it and nothing else. */
  const closes = async (what: string, open: () => Promise<void>) => {
    const at = path();
    await open();
    await expect(windows, what).toHaveCount(1);
    await historyGo(page, -1);
    await expect(windows, `${what}, closed by Back`).toHaveCount(0);
    expect(path(), what).toBe(at);
  };
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  await expect(play).toBeVisible();
  await closes("the Weekly Cup", () => page.getByRole("main").getByRole("button", { name: /^Events/ }).click());
  await expect(play).toBeVisible();
  if (!isMobile) {
    await closes("Play with friends", () => openPlayWithFriends(page));
    await expect(play).toBeVisible();
  }

  // The shop: a price's pop-up; then the locker's preview, the tab kept through Back from another page and a reload.
  await page.getByRole("button", { name: "Shop & crates", exact: true }).first().click();
  await closes("a price's pop-up", () => page.locator(".shop-price").first().click());
  await tab("Crates").click();
  await closes("the gambling warning", () => page.getByRole("button", { name: "Gambling warning" }).click());
  await tab("Inventory").click();
  await closes("an item's preview", () => page.getByRole("button", { name: "Preview Beanie" }).click());
  await expect(tab("Inventory")).toHaveAttribute("aria-selected", "true");
  await page.reload();
  await expect(tab("Inventory")).toHaveAttribute("aria-selected", "true");
  if (!isMobile) {
    await page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page).toHaveURL(/\/settings/);
    await page.goBack();
    await expect(tab("Inventory")).toHaveAttribute("aria-selected", "true");
  }
  // (One Back from the shop is home: no window left a step behind.)
  await historyGo(page, -1);
  await expect(play).toBeVisible();

  await page.locator(".fd-hero").getByRole("button", { name: "View profile", exact: true }).click();
  await closes("your name and icon", () => page.getByRole("button", { name: "Edit name & icon" }).click());
  await historyGo(page, -1);
  await expect(play).toBeVisible();

  // A reload with a crate's page open is the Crates tab, and one Back from it is home (it took two).
  await page.getByRole("button", { name: "Shop & crates", exact: true }).first().click();
  await tab("Crates").click();
  await page.locator(".series-crate-row, .crate-row").first().click();
  await expect(page.locator(".crate-page")).toBeVisible();
  await page.reload();
  await expect(tab("Crates")).toHaveAttribute("aria-selected", "true");
  await historyGo(page, -1);
  await expect(play).toBeVisible();
  // Auto chess's first page: the browser's Back is home.
  await page.getByRole("main").getByRole("button", { name: /^Auto chess/ }).click();
  const bot = page.getByRole("button", { name: "Play a bot" });
  await expect(bot).toBeVisible();
  if (!isMobile) {
    // (A page opened over it by the side menu: Back is Auto chess.)
    await page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page).toHaveURL(/\/settings/);
    expect(page.url()).not.toContain("start");
    await page.getByRole("button", { name: /^Back/ }).first().click();
    await expect(bot).toBeVisible();
    expect(path()).toBe("/autochess");
  }
  await historyGo(page, -1);
  await expect(play).toBeVisible();
  // A link that opens a window opens it once.
  await page.goto("/?nolanding&events=open");
  await windows.getByRole("button", { name: "Close" }).click();
  await page.reload();
  await expect(play).toBeVisible();
  await expect(windows).toHaveCount(0);
});

test("Back in a queue begun on the site's first page is home with the search on, a lobby stays however often it's pressed, and a battle keeps its address and closes its gear first (Dec 30)", async ({ page }) => {
  const path = () => page.evaluate(() => location.pathname);
  const back = () => historyGo(page, -1);
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  // (A queue of its own: the other project's run is searching too.)
  await page.goto(`/?nolanding&debug&pool=back-${test.info().project.name}-${test.info().repeatEachIndex}`);
  await expect(play).toBeVisible();
  // A 1 v 1 queue: Back is home, the search going on (it left the site).
  await pickMode(page, "1 v 1");
  await play.click();
  await expect(page.locator(".dv-search")).toBeVisible();
  await back();
  await expect(page.locator(".fd-search-title")).toHaveText("Searching · 1 v 1");
  expect(await path()).toBe("/");
  await page.locator(".fd-search-acts").getByRole("button", { name: /^Cancel/ }).click();
  await page.locator(".fd-search-acts").getByRole("button", { name: /^Yes/ }).click();
  await expect(play).toBeEnabled();
  // A solo battle: Back stays and keeps its address; with the gear open, it closes the gear.
  await page.goto("/?nolanding&debug&boss=gingerbread");
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  const battle = await path();
  await page.getByRole("button", { name: "Match options" }).click();
  const gear = page.getByRole("dialog", { name: "Match options" });
  await expect(gear).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await back();
    await expect(gear).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).match?.phase?.kind)).toBe("play");
    expect(await path()).toBe(battle);
  }
  await page.getByRole("button", { name: "Match options" }).click();
  await gear.getByRole("button", { name: /^(Resign|Leave the match)$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /^(Resign|Leave)$/ }).click();
  await expect(gear).toHaveCount(0);
  // Over: Back leaves its end page for Boss Battle, where it began, and the next one is home.
  await expect(page.getByRole("heading", { name: "You resigned" })).toBeVisible({ timeout: 30_000 });
  await back();
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  expect(await path()).toBe("/boss");
  await back();
  await expect(play).toBeVisible();
  expect(await path()).toBe("/");
  // A lobby: Back twice, and it's still there. (Last: a load comes back to it.)
  await page.goto("/?nolanding");
  await openPlayWithFriends(page);
  await page.getByRole("button", { name: "Get friend code" }).click();
  await expect.poll(path).toMatch(/^\/lobby\/[A-Z2-9]{5}$/);
  const lobby = await path();
  for (let i = 0; i < 2; i++) {
    await back();
    await expect(page.locator(".screen.lobby")).toBeVisible();
    expect(await path()).toBe(lobby);
  }
});

test("a 1 v 1 opened by its link, nothing before it: Back stays in the game, and from its end page it's home; one found from the shop ends on the shop (Dec 30)", async ({ browser }) => {
  test.setTimeout(120_000);
  const path = (p: Page) => p.evaluate(() => location.pathname);
  const back = (p: Page) => historyGo(p, -1);
  const pool = `link-${test.info().project.name}-${test.info().repeatEachIndex}-${test.info().retry}`;
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext({ ...test.info().project.use })).newPage()));
  // (Ann from the link. Bo's search began at home, and the shop was open as the game was found.)
  await b!.goto(`/?nolanding&debug&pool=${pool}`);
  await pickMode(b!, "1 v 1");
  await b!.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(b!.locator(".dv-search")).toBeVisible();
  await back(b!);
  await b!.getByRole("button", { name: "Shop & crates" }).filter({ visible: true }).first().click();
  await expect.poll(() => path(b!)).toBe("/shop");
  await a!.goto(`/1v1?nolanding&debug&pool=${pool}`);
  const gear = (p: Page) => p.getByRole("button", { name: "Match options" });
  for (const p of [a!, b!]) {
    await expect(gear(p)).toBeVisible({ timeout: 40_000 });
    const game = await path(p);
    expect(game).toMatch(/^\/1v1\/\w+$/);
    for (let i = 0; i < 2; i++) {
      await back(p);
      expect(await path(p)).toBe(game);
      await expect(gear(p)).toBeVisible();
    }
  }
  await gear(a!).click();
  await a!.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave)/ }).click();
  await a!.getByRole("alertdialog").getByRole("button", { name: /^(Resign|Leave)/ }).click();
  for (const p of [a!, b!]) await expect(p.getByRole("button", { name: "Play again" })).toBeVisible({ timeout: 20_000 });
  await back(a!);
  await expect(a!.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(await path(a!)).toBe("/");
  await back(b!);
  await expect.poll(() => path(b!)).toBe("/shop");
  await expect(b!.getByRole("tab", { name: "Shop", exact: true })).toHaveAttribute("aria-selected", "true");
});

/** A page of another site, first in the tab: leaving ours is seen. */
const otherSite = (p: Page) => p.goto("data:text/html,<h1>Another site</h1>");

test("a running game reopened in a new tab, by the site's first page or its link: Back never leaves it (Dec 30)", async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  const pool = `tab-${test.info().project.name}-${test.info().repeatEachIndex}-${test.info().retry}`;
  const [ann, bo] = await Promise.all([0, 1].map(() => browser.newContext({ ...test.info().project.use })));
  const [a, b] = [await ann!.newPage(), await bo!.newPage()];
  const gear = (p: Page) => p.getByRole("button", { name: "Match options" }).filter({ visible: true }).first();
  for (const p of [a, b]) await p.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await expect(gear(a)).toBeVisible({ timeout: 40_000 });
  const duel = new URL(a.url()).pathname;
  // (Its page is kept a second into each phase: match-wait.tsx. The waiting page is then the first thing drawn, before any page of ours.)
  await a.waitForTimeout(1500);
  for (const at of ["/?nolanding&debug", duel]) {
    const tab = await ann!.newPage();
    await otherSite(tab);
    await tab.goto(at);
    await expect(gear(tab)).toBeVisible({ timeout: 40_000 });
    expect(new URL(tab.url()).pathname).toBe(duel);
    await backStays(tab);
    await tab.close();
  }
  // 50 v 50.
  await b.goto("/?nolanding&debug&pace=quick&mode=crowd&format=team&clock=60&afk=0");
  await gear(b).click({ timeout: 40_000 });
  await b.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave)/ }).click();
  await b.getByRole("alertdialog").getByRole("button", { name: /^(Resign|Leave)/ }).click();
  await b.getByRole("button", { name: "Home", exact: true }).filter({ visible: true }).last().click();
  await createLobbyFromHome(b);
  await b.getByRole("button", { name: /Start with 1 player/ }).click();
  await expect.poll(() => b.evaluate(() => (window as any).match?.phase?.kind), { timeout: 90_000 }).toMatch(/^(play|watching)$/);
  await b.waitForTimeout(1500);
  const tab = await bo!.newPage();
  await otherSite(tab);
  await tab.goto(b.url());
  await expect(gear(tab)).toBeVisible({ timeout: 40_000 });
  await backStays(tab);
});

test("a 50 v 50 party on a computer, the shop from its side menu: Back is the party again, and the next stays (Dec 30)", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "a phone has no side menu");
  await page.goto("/?nolanding");
  await asSignedIn(page, "party-back");
  await otherSite(page);
  await page.goto("/?nolanding");
  await pickMode(page, "50 v 50");
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const find = page.getByRole("button", { name: "Find match" });
  await expect(find).toBeVisible();
  await page.getByRole("button", { name: "Shop & crates", exact: true }).first().click();
  await expect.poll(() => page.evaluate(() => location.pathname)).toBe("/shop");
  for (let i = 0; i < 3; i++) {
    await historyGo(page, -1);
    await expect(find).toBeVisible();
    expect(await page.evaluate(() => location.pathname)).toBe("/");
  }
});

test("Forward onto a screen that's gone moves nothing: a window closed, a queue left, a battle over (Dec 30)", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const path = () => page.evaluate(() => location.pathname);
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  await otherSite(page);
  await page.goto(`/?nolanding&debug&boss=gingerbread&pool=fwd-${test.info().project.name}-${test.info().repeatEachIndex}`);
  await expect(play).toBeVisible();
  const quests = page.getByRole("dialog", { name: "Daily Quests" });
  await page.getByRole("button", { name: /Quests/ }).filter({ visible: true }).first().click();
  await expect(quests).toBeVisible();
  await historyGo(page, -1);
  await expect(quests).toHaveCount(0);
  await historyGo(page, 1);
  await expect(play).toBeVisible();
  // A page is still a page: Forward opens it again.
  await page.getByRole("button", { name: "Settings", exact: true }).filter({ visible: true }).first().click();
  await expect.poll(path).toBe("/settings");
  await historyGo(page, -1);
  await expect(play).toBeVisible();
  await historyGo(page, 1);
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await historyGo(page, -1);
  // A 1 v 1 queue: home, the search still on.
  await pickMode(page, "1 v 1");
  await play.click();
  await expect(page.locator(".dv-search")).toBeVisible();
  await historyGo(page, -1);
  await historyGo(page, 1);
  await expect(page.locator(".fd-search-title")).toHaveText("Searching · 1 v 1");
  expect(await path()).toBe("/");
  await page.locator(".fd-search-acts").getByRole("button", { name: /^Cancel/ }).click();
  await page.locator(".fd-search-acts").getByRole("button", { name: /^Yes/ }).click();
  await expect(play).toBeEnabled();
  // A battle, over.
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave the match)$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /^(Resign|Leave)$/ }).click();
  const end = page.getByRole("heading", { name: "You resigned" });
  await expect(end).toBeVisible({ timeout: 30_000 });
  // (A window over its end page, closed: Forward leaves the page as it is. A phone's: a computer's end page has no gear.)
  if (test.info().project.name === "phone") {
    await page.getByRole("button", { name: "Match options" }).click();
    await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: "Report a bug" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Report", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "We'd love your feedback" });
    await expect(sheet).toBeVisible();
    await historyGo(page, -1);
    await expect(sheet).toHaveCount(0);
    await historyGo(page, 1);
    await expect(end).toBeVisible();
  }
  const boss = page.getByRole("heading", { name: "Boss Battle", exact: true });
  await historyGo(page, -1);
  await expect(boss).toBeVisible();
  await historyGo(page, 1);
  await expect(boss).toBeVisible();
  expect(await path()).toBe("/boss");
  await historyGo(page, -1);
  await expect(play).toBeVisible();
});

test("Forward after a window closed on Auto chess's first page, or in Chess Town, stays there and asks nothing (Dec 30)", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await page.goto("/?nolanding");
  await asSignedIn(page, "forward");
  await page.goto("/?nolanding");
  const windows = page.locator('[role="dialog"], [role="alertdialog"]').filter({ visible: true });
  const stays = async (open: string, there: Locator, at: string) => {
    await page.getByRole("button", { name: open, exact: true }).filter({ visible: true }).first().click();
    await expect(windows.first()).toBeVisible();
    await historyGo(page, -1);
    await expect(windows).toHaveCount(0);
    await historyGo(page, 1);
    await expect(there).toBeVisible();
    await expect(windows).toHaveCount(0);
    expect(await page.evaluate(() => location.pathname)).toBe(at);
  };
  await page.getByRole("main").getByRole("button", { name: /^Auto chess/ }).click();
  await stays("Invite a friend", page.getByRole("button", { name: "Play a bot" }), "/autochess");
  await page.goto("/town");
  const town = page.locator('[data-ready="1"]').first();
  await expect(town).toBeVisible({ timeout: 60_000 });
  await stays("Play with friends", town, "/town");
});

test("a 50 v 50 lobby on a computer, the queue not kept: Forward after its chat settings closed never leaves the queue (Dec 30)", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "a phone's lobby chat has no settings");
  await otherSite(page);
  await page.goto(`/?nolanding&debug&pool=fwdq-${test.info().project.name}-${test.info().repeatEachIndex}`);
  await pickMode(page, "50 v 50");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const exit = page.getByRole("button", { name: "Exit", exact: true });
  await expect(exit).toBeVisible({ timeout: 20_000 });
  await page.getByRole("checkbox", { name: "Keep me in the queue" }).uncheck();
  const at = new URL(page.url()).pathname;
  await page.getByRole("button", { name: "Chat settings" }).filter({ visible: true }).first().click();
  const settings = page.getByRole("switch", { name: /Chat/ }).filter({ visible: true });
  await expect(settings.first()).toBeVisible();
  await historyGo(page, -1);
  await expect(settings).toHaveCount(0);
  await historyGo(page, 1);
  await expect(exit).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(at);
});

test("a 50 v 50 lobby that has filled: Back does nothing, and the match begins (Dec 30)", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await otherSite(page);
  await page.goto(`/?nolanding&debug&pace=quick&pool=full-${test.info().project.name}-${test.info().repeatEachIndex}`);
  await pickMode(page, "50 v 50");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.getByRole("button", { name: "Exit", exact: true })).toBeVisible({ timeout: 20_000 });
  // ("Keep me in the queue" off, where Back leaves the queue. The filled lobby lasts a moment, so Back is pressed from inside the page.)
  await page.getByRole("checkbox", { name: "Keep me in the queue" }).uncheck();
  const pressed = await page.evaluate(
    () =>
      new Promise<string>((ok) => {
        const tick = () => {
          const m = (window as any).match;
          if (!m || m.phase.kind !== "lobby" || !m.filledAt) return void requestAnimationFrame(tick);
          // (A frame for the screen to know it.)
          requestAnimationFrame(() => requestAnimationFrame(() => (history.back(), setTimeout(() => ok(location.pathname), 300))));
        };
        tick();
      }),
  );
  expect(pressed).toMatch(/^\/lobby\//);
  await expect(page.getByRole("button", { name: "Match options" }).filter({ visible: true }).first()).toBeVisible({ timeout: 40_000 });
});

test("Back in a lobby, in an Auto chess game or in the Colosseum moves nothing, its address included: a reload comes back to it (Dec 24, the tapper); from Auto chess's first page it's the page before (Dec 30)", async ({ page, isMobile }) => {
  const path = () => page.evaluate(() => location.pathname);
  const back = () => historyGo(page, -1);
  await page.goto("/?nolanding");
  await asSignedIn(page, "address");
  await page.goto("/?nolanding");
  const settings = page.getByRole("button", { name: "Settings", exact: true }).first();
  // (A computer's side menu opens both with Settings the step under them. A phone's lobby opens from Friends, over home.)
  if (!isMobile) {
    const menu = page.getByRole("navigation", { name: "Menu" });
    await settings.click();
    await menu.getByRole("button", { name: "Main menu", exact: true }).click();
    await page.getByRole("main").getByRole("button", { name: /^Auto chess/ }).click();
    await expect(page).toHaveURL(/\/autochess\?.*start/);
    // (Its first page: Back is home. In a game it stays.)
    await back();
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    await page.getByRole("main").getByRole("button", { name: /^Auto chess/ }).click();
    await page.getByRole("button", { name: "Play a bot" }).click();
    await expect(page.locator(".ac-root")).toBeVisible();
    await back();
    await expect(page.locator(".ac-root")).toBeVisible();
    await expect(page).toHaveURL(/\/autochess/);
    await page.goto("/?nolanding");
    await settings.click();
    await expect(page).toHaveURL(/\/settings/);
  }
  await openPlayWithFriends(page);
  await page.getByRole("button", { name: "Get friend code" }).click();
  await expect.poll(path).toMatch(/^\/lobby\/[A-Z2-9]{5}$/);
  const lobby = await path();
  await expect(page.locator(".screen.lobby")).toBeVisible();
  await back();
  expect(await path()).toBe(lobby);
  await page.reload();
  await expect(page.locator(".screen.lobby")).toBeVisible();
  expect(await path()).toBe(lobby);

  // The Colosseum (another page's step put under it: its own way in is the town's gate).
  await page.goto("/colosseum");
  await expect(page.getByRole("button", { name: "Match options" })).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => (history.replaceState(null, "", "/settings"), history.pushState(null, "", "/colosseum")));
  await back();
  expect(await path()).toBe("/colosseum");
});

test("a profile opened from the match's leaderboard: Escape is the profile's, and the leaderboard is still open under it (Dec 24)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await page.goto("/?debug&clock=60&boss=gingerbread&nolanding");
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind), { timeout: 60_000 }).toBe("play");
  const board = page.getByRole("dialog", { name: "Leaderboard" });
  await page.getByRole("button", { name: "Show the leaderboard" }).first().click();
  await expect(board).toBeVisible();
  await board.locator(".player-name").first().click();
  const profile = page.locator(".fd-overlay");
  await expect(profile).toBeVisible();
  await page.keyboard.press("Escape");
  await profile.getByRole("button", { name: "Back", exact: true }).first().click();
  await expect(profile).toHaveCount(0);
  await expect(board).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(board).toHaveCount(0);
  // The back gesture the same (Dec 30: it closed the leaderboard behind the profile, and the profile stayed).
  await page.getByRole("button", { name: "Show the leaderboard" }).first().click();
  await board.locator(".player-name").first().click();
  await expect(profile).toBeVisible();
  await historyGo(page, -1);
  await expect(profile).toHaveCount(0);
  await expect(board).toBeVisible();
  await historyGo(page, -1);
  await expect(board).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).match?.phase.kind)).toBe("play");
});
