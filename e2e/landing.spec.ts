import { expect, type Page } from "@playwright/test";
import { test, readsProfile } from "./helpers.ts";
import { asSignedIn, openPlayWithFriends, openSoloBoss, pickMode } from "./helpers.ts";
import { AGE_STEP_LINE, GUEST_LINES, SIGN_IN, SIGN_UP_PROMPT, guestBosses, playableBosses } from "@chessroyale/core";

// The landing page shows only where sign-in is set up; locally there are no Google or Resend secrets, so the config is faked.
const signInOn = { accounts: true, google: true, email: true, onlineNeedsSignIn: true };

/**
 * The sign-in box's size and where the guest button sits below it (from the box's top, so a tap that scrolls the page doesn't
 * count), read a few painted frames apart once they hold still.
 */
async function boxes(page: Page) {
  const read = () =>
    page.evaluate(() => {
      const box = document.querySelector(".landing-signin")!.getBoundingClientRect();
      const guest = document.querySelector(".landing-actions > .btn-wide")!.getBoundingClientRect();
      const r = Math.round;
      return JSON.stringify({ box: [r(box.width), r(box.height)], guest: [r(guest.x - box.x), r(guest.y - box.y), r(guest.width), r(guest.height)] });
    });
  let last = "";
  for (let i = 0; i < 20; i++) {
    await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
    const now = await read();
    if (now === last) return JSON.parse(now) as { guest: number[]; box: number[] };
    last = now;
  }
  throw new Error(`boxes kept moving: ${last}`);
}

test("landing on a computer: two panes filling the window, the 16:9 reel big on the left and still, the sign-in and questions scrolling on the right", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's layout");
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  for (const [w, h] of [
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    const video = page.locator("video.demo-video");
    await expect(video).toBeVisible();
    // Only the computer's reel loads (Eric, Nov 11: "a wide rectangle on the computer… like a cinema").
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentSrc)).toMatch(/\/media\/hunchess-reel-wide\.(mp4|webm)$/);
    // The page fills the window and never scrolls, either way (Eric, Nov 11: "the left, the large part where the video plays, is not").
    const doc = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    expect(doc, `${w}x${h}`).toEqual([w, h]);
    // The reel: 16:9, at least 60% of the window's width (measured: 1280 816, 1440 976, 1920 1456), in the left pane, wholly on screen.
    const box = (await video.boundingBox())!;
    expect(Math.abs(box.width / box.height - 16 / 9), `${w}x${h}`).toBeLessThan(0.01);
    expect(box.width, `${w}x${h}`).toBeGreaterThanOrEqual(0.6 * w);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(h);
    const side = page.locator(".landing-side");
    const col = (await side.boundingBox())!;
    expect(box.x + box.width, `${w}x${h}`).toBeLessThan(col.x);
    // The sign-in (Sign in first, then Sign up) and the guest button are on screen, at the top of the right column.
    for (const b of [page.getByRole("button", { name: "Continue with Google" }), page.getByRole("button", { name: "Sign up", exact: true }), page.getByRole("button", { name: /Play vs \d+ bots as a guest/ })]) {
      const r = (await b.boundingBox())!;
      expect(r.x, `${w}x${h}`).toBeGreaterThanOrEqual(col.x);
      expect(r.y + r.height, `${w}x${h}`).toBeLessThanOrEqual(h);
    }
    // Sign up and back move nothing (Nov 12).
    const before = await boxes(page);
    await page.getByRole("button", { name: "Sign up", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Sign up: when were you born?" })).toBeVisible();
    expect(await boxes(page), `${w}x${h}: Sign up`).toEqual(before);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    expect(await boxes(page), `${w}x${h}: back`).toEqual(before);
    // With every answer open the questions run long: the right column scrolls on its own, and the reel stays where it was.
    for (const d of await page.locator(".faq details").all()) await d.evaluate((e: HTMLDetailsElement) => (e.open = true));
    expect(await side.evaluate((e) => e.scrollHeight > e.clientHeight), `${w}x${h}`).toBe(true);
    await side.evaluate((e) => (e.scrollTop = e.scrollHeight));
    await expect.poll(() => side.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
    expect(await video.boundingBox()).toEqual(box);
    expect(await page.evaluate(() => [window.scrollX, window.scrollY, document.documentElement.scrollHeight])).toEqual([0, 0, h]);
  }
});

test("landing: demo loop, sign-in, guests play bots only, FAQ and legal pages, invite links", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  let googleStart = "";
  await page.route("**/api/auth/google/start**", (r) => {
    googleStart = r.request().url();
    return r.fulfill({ status: 200, contentType: "text/html", body: "<p>Google</p>" });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in to play online" })).toBeVisible();
  // The demo loop is there and plays.
  const video = page.locator("video.demo-video");
  // The sign-in box first, the reel under the guest button (Eric, Dec 2, the layout sweep's Q3).
  expect((await video.boundingBox())!.y, "the reel under the sign-in and the guest button").toBeGreaterThan((await page.getByRole("button", { name: /as a guest$/ }).boundingBox())!.y);
  await expect(video).toBeVisible();
  expect((await page.request.get("/media/hunchess-reel.mp4")).status()).toBe(200);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2);
  // It's big (Eric, Nov 11): the phone's whole width, edge to edge, and no sideways scroll.
  const vp = page.viewportSize()!;
  const reel = (await video.boundingBox())!;
  expect([Math.round(reel.x), Math.round(reel.width)]).toEqual([0, vp.width]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
  // Sign in first, with no question (Eric, Nov 12): Google and the email code at once; Sign up below them.
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Birth month")).toHaveCount(0);
  const signUp = page.getByRole("button", { name: "Sign up", exact: true });
  expect((await signUp.boundingBox())!.y).toBeGreaterThan((await page.getByLabel("Email", { exact: true }).boundingBox())!.y);
  // Sign up asks the question in the same box, and back: nothing below moves, at this phone's width, the 428 x 746 baseline and 320.
  for (const size of [vp, { width: 428, height: 746 }, { width: 320, height: 640 }]) {
    await page.setViewportSize(size);
    const before = await boxes(page);
    await signUp.click();
    await expect(page.getByRole("heading", { name: "Sign up: when were you born?" })).toBeVisible();
    expect(await boxes(page), `${size.width}: Sign up`).toEqual(before);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Sign in to play online" })).toBeVisible();
    expect(await boxes(page), `${size.width}: back to Sign in`).toEqual(before);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${size.width}`).toBeLessThanOrEqual(0);
  }
  // An upright tablet, 1024 × 1366 (Dec 2, Eric: the phone's page "the same as mobile", just bigger, "not edge to edge"): the phone's column
  // zoomed to about three quarters of the width, centered, nothing sideways (every front-door page and short end screen takes the same zoom).
  await page.setViewportSize({ width: 1024, height: 1366 });
  const col = await page.locator(".screen.landing").evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { share: r.width / innerWidth, off: Math.abs(r.left + r.width / 2 - innerWidth / 2), across: document.documentElement.scrollWidth - innerWidth };
  });
  expect(col.share, "tablet: the column's share of the width").toBeGreaterThan(0.7);
  expect(col.share, "tablet: not edge to edge").toBeLessThan(0.8);
  expect(col.off, "tablet: centered").toBeLessThanOrEqual(2);
  expect(col.across, "tablet: nothing sideways").toBeLessThanOrEqual(0);
  await page.setViewportSize(vp);
  // FAQ answers open.
  await page.getByText("Why do I need an account to play online?").click();
  await expect(page.getByText(/ban sticks/i)).toBeVisible();
  // The FAQ says what's true (first hour review, Dec 3): what a guest plays, that coins can be bought, the emails we send.
  await expect(page.locator(".faq")).toContainText("the first 3 bosses and one 50 v 50 a day");
  await expect(page.locator(".faq")).toContainText("buy them");
  await expect(page.locator(".faq")).toContainText("only if you tick their box");
  await expect(page.locator(".faq")).not.toContainText(/never bought|newsletters|the whole game/);
  // Legal pages: the Handbook's privacy policy (Dec 1).
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Privacy policy" })).toBeInViewport();
  await expect(page.locator(".legal-draft").first()).toContainText("Draft");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in to play online" })).toBeVisible();
  // A guest gets bots, a few bosses and one 50 v 50 a day (Dec 2); the rest asks you to sign up. No mode is picked until you tap one
  // (Eric, Oct 18).
  await page.getByRole("button", { name: "Play vs 99 bots as a guest" }).click();
  await expect(page.getByRole("radiogroup", { name: "RANKED" }).locator('[aria-checked="true"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeDisabled();
  await pickMode(page, "50 v 50");
  // Solo queue to start with (today's game); Bots plays 99 bots; lobbies ask you to sign in.
  await expect(page.locator(".fd-hint")).not.toContainText("Solo vs 99 bots");
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await expect(page.locator(".fd-hint")).toContainText("Solo vs 99 bots");
  await openPlayWithFriends(page);
  await expect(page.getByRole("button", { name: "Get friend code" })).toHaveCount(0);
  await expect(page.getByRole("dialog").getByRole("button", { name: "Sign in to play online" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  // Remembered on this device.
  await page.reload();
  await pickMode(page);
  await expect(page.locator(".fd-hint")).toContainText("Solo vs 99 bots");
  // (Its link opens the sign-up prompt since Dec 2; "Have an account? Sign in" there opens the box at Sign in.)
  await page.getByRole("button", { name: "Sign in to play online" }).click();
  await page.getByRole("dialog", { name: SIGN_UP_PROMPT.title }).getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in to play online" })).toBeVisible();
  // An old link to a lobby that has closed: the landing says so, and doesn't offer to join it.
  await page.goto("/lobby/ZZZZ9");
  await expect(page.getByRole("status").filter({ hasText: "That match has ended." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sign in to play online" })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  // An invite link (to a lobby that's open: the server's answer, faked) asks a guest to sign in to join, and Google
  // brings them back to the lobby.
  await page.route("**/api/lobby/ABCDE", (r) => r.fulfill({ json: { open: true, phase: "waiting" } }));
  await page.goto("/lobby/ABCDE");
  await expect(page.getByRole("heading", { name: "Sign in to join lobby ABCDE" })).toBeVisible();
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect.poll(() => googleStart).toContain("next=%2Flobby%2FABCDE");
});

/** Home as a guest where sign-in is set up (the config faked, as above); `me` changes GET /api/me's answer (the server's own first). */
async function guestHome(page: Page, path = "/", me?: (body: Record<string, unknown>) => Record<string, unknown>) {
  await page.route("**/api/auth/config", async (r) => {
    try {
      const res = await r.fetch();
      await r.fulfill({ response: res, json: { ...((await res.json()) as object), ...signInOn } });
    } catch {
      // The page is gone: nothing to answer.
    }
  });
  if (me)
    await page.route("**/api/me*", async (r) => {
      if (!readsProfile(r.request())) return r.continue();
      try {
        const res = await r.fetch();
        await r.fulfill({ response: res, json: me((await res.json()) as Record<string, unknown>) });
      } catch {
        // The page is gone: nothing to answer.
      }
    });
  await page.goto(path);
  await page.getByRole("button", { name: "Play vs 99 bots as a guest" }).click();
  await pickMode(page);
}

const prompt = (page: Page) => page.getByRole("dialog", { name: SIGN_UP_PROMPT.title });
/** The prompt is up, with its words; closed again with Not now. */
async function promptShown(page: Page, why: string) {
  await expect(prompt(page), why).toBeVisible();
  await expect(prompt(page)).toContainText(SIGN_UP_PROMPT.body);
  await prompt(page).getByRole("button", { name: "Not now" }).click();
  await expect(prompt(page)).toHaveCount(0);
}

test("a guest where sign-in is set up (Dec 2): Chess Town, the shop, the profile's coin line and Purchases, Party, ranked and the bosses past a guest's show greyed, each opening the sign-up prompt; its Sign up opens the box at Sign up", async ({ page }) => {
  await guestHome(page);
  const computer = test.info().project.name === "desktop";
  // Chess Town (home's button, and a computer's side menu): greyed in place, the prompt.
  const town = page.locator(".fd-town");
  await expect(town).toHaveClass(/guest-locked/);
  await town.click();
  await promptShown(page, "Chess Town");
  expect(new URL(page.url()).pathname).toBe("/");
  // The shop: a phone's top bar, a computer's side menu.
  const shop = computer ? page.locator(".fd-side").getByRole("button", { name: "Shop & crates" }) : page.locator(".fd-top-shop");
  await expect(shop).toHaveClass(/guest-locked/);
  await shop.click();
  await promptShown(page, "the shop");
  if (computer) {
    await page.locator(".fd-side").getByRole("button", { name: "Chess Town" }).click();
    await promptShown(page, "the side menu's Chess Town");
  }
  // Your profile's Open locker: greyed too, the prompt (the #1130 review's 8).
  await page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first().click();
  const locker = page.getByRole("button", { name: "Open locker" });
  await expect(locker).toHaveClass(/guest-locked/);
  await locker.click();
  await promptShown(page, "Open locker");
  // The coin line beside it, and Settings → Purchases: greyed too, the prompt, no Purchases (payments PR 7's review, m1).
  const coinLine = page.locator(".profile-coin-line");
  await expect(coinLine).toHaveClass(/guest-locked/);
  await coinLine.click();
  await promptShown(page, "the profile's coin line");
  await page.goto("/settings");
  const purchases = page.locator(".settings-purchases");
  await expect(purchases).toHaveClass(/guest-locked/);
  await purchases.click();
  await promptShown(page, "Settings → Purchases");
  await expect(page.locator(".purchases-sheet")).toHaveCount(0);
  // An address that opens the shop or the town: home, with the prompt.
  await page.goto("/shop");
  await promptShown(page, "/shop");
  expect(new URL(page.url()).pathname).toBe("/");
  // 50 v 50's Party: greyed, the prompt.
  await pickMode(page, "50 v 50");
  const party = page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ });
  await expect(party).toHaveClass(/\boff\b/);
  await party.click();
  await promptShown(page, "Party");
  // Ranked 1 v 1: PLAY greyed, the prompt.
  await pickMode(page, "1 v 1");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toHaveClass(/guest-locked/);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await promptShown(page, "1 v 1");
  // Boss Battle: a guest's bosses as ever; the next one greyed, on the stage with START greyed and its line, and the prompt.
  await openSoloBoss(page);
  const [mine] = guestBosses();
  const beyond = playableBosses().find((b) => !guestBosses().includes(b.id))!;
  await page.locator(`.bs-tile[data-boss="${mine}"]`).click();
  await expect(prompt(page)).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("button", { name: "START" })).toBeEnabled();
  const tile = page.locator(`.bs-tile[data-boss="${beyond.id}"]`);
  await expect(tile).toHaveClass(/guest-locked/);
  await expect(page.locator(".bs-tile.guest-locked")).toHaveCount(playableBosses().length - guestBosses().length);
  await tile.click();
  await expect(prompt(page)).toBeVisible();
  // Sign up: the landing's box, at Sign up.
  await prompt(page).getByRole("button", { name: "Sign up", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign up: when were you born?" })).toBeVisible();
  // Back as a guest, on the Boss Battle screen as it was: the locked boss on the stage, START greyed with its line (the prompt closed first).
  await page.getByRole("button", { name: "Play vs 99 bots as a guest" }).click();
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  await page.locator(`.bs-tile[data-boss="${beyond.id}"]`).click();
  await promptShown(page, "the locked boss again");
  await expect(page.locator(".bs-line")).toHaveText(GUEST_LINES.boss);
  await expect(page.getByRole("main").getByRole("button", { name: "START" })).toBeDisabled();
});

test("a guest's one 50 v 50 a day (Dec 2): Solo queue first; once it's played, Solo queue and PLAY grey with their line and open the prompt; the server's refusal does the same", { tag: "@phone-only" }, async ({ page }) => {
  // Today's played (the server's word on the load's /api/me).
  await guestHome(page, "/", (body) => ({ ...body, guest: { crowdPlayed: true } }));
  await pickMode(page, "50 v 50");
  const solo = page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Solo queue/ });
  await solo.click();
  await promptShown(page, "Solo queue");
  await expect(solo).toHaveClass(/\boff\b/);
  await expect(page.locator(".fd-hint")).toHaveText(GUEST_LINES.crowdUsed);
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  await expect(play).toHaveClass(/guest-locked/);
  await play.click();
  await promptShown(page, "PLAY");
  // Bots still play.
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await expect(page.locator(".fd-hint")).toContainText("Solo vs 99 bots");
  await expect(play).not.toHaveClass(/guest-locked/);
});

test("a guest's 50 v 50 refused by the server (played today on this device): the prompt, and Solo queue greys at once", { tag: "@phone-only" }, async ({ page }) => {
  await guestHome(page);
  await page.route("**/api/play*", (r) => r.fulfill({ status: 403, json: { message: GUEST_LINES.crowdRefused, signUp: true } }));
  await pickMode(page, "50 v 50");
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Solo queue/ }).click();
  await expect(page.locator(".fd-hint")).not.toHaveText(GUEST_LINES.crowdUsed);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await promptShown(page, "PLAY refused");
  await expect(page.locator(".fd-error")).toHaveCount(0);
  await expect(page.locator(".fd-hint")).toHaveText(GUEST_LINES.crowdUsed);
});

test("Sign in's age question with the email boxes (an account new to us, by email or Google) keeps Sign in's box: nothing below moves, at 390 and 320 (the #1130 delta review)", async ({ page }) => {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  await page.route("**/api/auth/email/start", (r) => r.fulfill({ json: { ok: true } }));
  await page.route("**/api/auth/email/verify", (r) => r.fulfill({ status: 403, json: { message: AGE_STEP_LINE, askAge: true } }));
  const asked = page.getByRole("heading", { name: AGE_STEP_LINE });
  const sizes = [{ width: 390, height: 844 }, { width: 320, height: 640 }, ...(test.info().project.name === "desktop" ? [{ width: 1280, height: 800 }] : [])];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Sign in to play online" })).toBeVisible();
    const before = await boxes(page);
    // By email: the code's check asks the question, the boxes under it.
    await page.getByLabel("Email", { exact: true }).fill("new@example.com");
    await page.getByRole("button", { name: "Email me a code" }).click();
    await page.getByLabel("6-digit code").fill("123456");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(asked).toBeVisible();
    await expect(page.getByRole("checkbox")).toHaveCount(2);
    expect(await boxes(page), `${size.width}: by email`).toEqual(before);
    // Its Continue, the boxes and the switch are the ones on top (the room kept for it is never in the way).
    for (const b of [page.getByRole("button", { name: "Continue" }), page.getByRole("checkbox").last(), page.getByRole("button", { name: "Sign up", exact: true })]) {
      const r = (await b.boundingBox())!;
      expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest("button, label")?.textContent, [r.x + r.width / 2, r.y + r.height / 2]), `${size.width}`).toBe(await b.evaluate((e) => e.closest("button, label")!.textContent));
    }
    // By Google: back from Google with the question, "Then pick your Google account again." under the boxes.
    await page.goto("/?signin=age-google");
    await expect(asked).toBeVisible();
    await expect(page.getByText("Then pick your Google account again.").filter({ visible: true })).toBeVisible();
    expect(await boxes(page), `${size.width}: by Google`).toEqual(before);
    // And Sign up's question from there, as from Sign in.
    await page.getByRole("button", { name: "Sign up", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Sign up: when were you born?" })).toBeVisible();
    expect(await boxes(page), `${size.width}: Sign up`).toEqual(before);
  }
});

test("a long code (the review of #1193: past the address's wrong codes for the day): the field asks for it and takes it pasted, dash and all", { tag: "@phone-only" }, async ({ page }) => {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  await page.route("**/api/auth/email/start", (r) => r.fulfill({ json: { ok: true, long: true } }));
  const checks: unknown[] = [];
  await page.route("**/api/auth/email/verify", (r) => (checks.push(r.request().postDataJSON()), r.fulfill({ status: 400, json: { message: "That code didn't work." } })));
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("ivy@example.com");
  await page.getByRole("button", { name: "Email me a code" }).click();
  const field = page.getByLabel(`${SIGN_IN.longLength}-character code`);
  const signIn = page.getByRole("button", { name: "Sign in", exact: true });
  await field.focus();
  await page.keyboard.insertText("abcde");
  await expect(signIn).toBeDisabled();
  await page.keyboard.insertText("-fghjk");
  await expect(field).toHaveValue("ABCDEFGHJK");
  await signIn.click();
  await expect.poll(() => checks).toEqual([{ email: "ivy@example.com", code: "ABCDEFGHJK" }]);
});

test("the delta review of #1193, S1: the 6-digit field takes a long code pasted, a refusal saying the code is long switches it, and Send a new code greys for the resend gap", { tag: "@phone-only" }, async ({ page }) => {
  await page.clock.install();
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  const starts: unknown[] = [];
  await page.route("**/api/auth/email/start", (r) => (starts.push(r.request().postDataJSON()), r.fulfill({ json: { ok: true } })));
  const checks: unknown[] = [];
  await page.route("**/api/auth/email/verify", (r) => (checks.push(r.request().postDataJSON()), r.fulfill({ status: 400, json: { message: "That code didn't work. Check it, or send a new one.", long: true } })));
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("ivy@example.com");
  await page.getByRole("button", { name: "Email me a code" }).click();
  const field = page.getByLabel("6-digit code");
  const signIn = page.getByRole("button", { name: "Sign in", exact: true });
  const again = page.getByRole("button", { name: "Send a new code" });
  // Just sent: Send a new code shows greyed beside Use a different email.
  await expect(again).toBeDisabled();
  await expect(page.getByRole("button", { name: "Use a different email" })).toBeEnabled();
  // A stranger's wrong codes turned the next code long: pasted into the 6-digit field, it's taken whole.
  await field.focus();
  await page.keyboard.insertText("abcde-fghjk");
  await expect(field).toHaveValue("ABCDEFGHJK");
  await expect(signIn).toBeEnabled();
  // Typed as 6 digits instead, Sign in takes that too; the refusal says the code is long, and the field asks for one.
  await field.fill("123456");
  await expect(signIn).toBeEnabled();
  await signIn.click();
  await expect(page.getByLabel(`${SIGN_IN.longLength}-character code`)).toBeVisible();
  expect(checks).toEqual([{ email: "ivy@example.com", code: "123456" }]);
  // After the resend gap, Send a new code sends again.
  await page.clock.runFor(SIGN_IN.resendSeconds * 1000 + 500);
  await expect(again).toBeEnabled();
  await again.click();
  await expect.poll(() => starts.length).toBe(2);
  await expect(again).toBeDisabled();
});

test("the email boxes (Dec 2): Sign up's under its ways in, and the age question's when a new account signs in from Sign in; the first ticked only in the US; sent with the code's check", { tag: "@phone-only" }, async ({ page }) => {
  let config: object = { ...signInOn, updatesTicked: true };
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: config }));
  const starts: unknown[] = [];
  const checks: unknown[] = [];
  await page.route("**/api/auth/email/start", (r) => (starts.push(r.request().postDataJSON()), r.fulfill({ json: { ok: true } })));
  // (The code's check: from Sign in, the first asks the age question, as the server does for an email new to us; then it fails, which
  // keeps the page where it is.)
  let askFirst = false;
  await page.route("**/api/auth/email/verify", (r) => {
    checks.push(r.request().postDataJSON());
    return askFirst && checks.length === 1 ? r.fulfill({ status: 403, json: { message: AGE_STEP_LINE, askAge: true } }) : r.fulfill({ status: 400, json: { message: "That code didn't work." } });
  });
  const updates = page.getByRole("checkbox", { name: /^Email me about my account, fair play/ });
  const offers = page.getByRole("checkbox", { name: "Email me about events, sponsors and offers." });
  const born = async () => {
    await page.getByLabel("Birth month").selectOption({ label: "March" });
    await page.getByLabel("Birth year").selectOption(String(new Date().getFullYear() - 30));
  };
  const code = async (address: string, button: string) => {
    await page.getByLabel("Email", { exact: true }).fill(address);
    await page.getByRole("button", { name: "Email me a code" }).click();
    await page.getByLabel("6-digit code").fill("123456");
    await page.getByRole("button", { name: button, exact: true }).click();
  };
  // In the US: Sign in has none; Sign up asks the question, then shows them under its ways in, the first ticked.
  await page.goto("/");
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await born();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(updates).toBeChecked();
  await expect(offers).not.toBeChecked();
  await offers.check();
  await code("guest@example.com", "Sign up");
  await expect.poll(() => checks).toEqual([{ email: "guest@example.com", code: "123456", emails: { updates: true, offers: true } }]);
  expect(starts).toEqual([{ email: "guest@example.com" }]);
  // Elsewhere, from Sign in with an email new to us: the server asks the question, the boxes show with it, both unticked, and the
  // check goes again with them (the #1130 review's 2 and 3).
  config = { ...signInOn };
  askFirst = true;
  checks.length = 0;
  await page.context().clearCookies();
  await page.reload();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await code("new@example.com", "Sign in");
  await expect(page.getByRole("heading", { name: AGE_STEP_LINE })).toBeVisible();
  await expect(updates).not.toBeChecked();
  await expect(offers).not.toBeChecked();
  await updates.check();
  await born();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect.poll(() => checks).toEqual([
    { email: "new@example.com", code: "123456" },
    { email: "new@example.com", code: "123456", emails: { updates: true, offers: false } },
  ]);
  // Settings: greyed for a guest; a signed-in account changes them there, as the privacy policy says (the #1130 review's 5).
  await page.goto("/settings?nolanding");
  const offersRow = page.getByRole("switch", { name: /Events, sponsors and offers/ });
  await expect(offersRow).toBeDisabled();
  await asSignedIn(page);
  await page.reload();
  await expect(offersRow).toBeEnabled();
  await expect(offersRow, "never made: no").not.toBeChecked();
  await offersRow.check();
  await page.reload();
  await expect(offersRow).toBeChecked();
});

test("the sign-up prompt once after a guest's first finished game, then never again on this device", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await guestHome(page);
  for (const first of [true, false]) {
    // A Boss Battle (a guest's boss: random is one of them), resigned at once: a finished game.
    await openSoloBoss(page);
    await page.getByRole("main").getByRole("button", { name: "START" }).click();
    await expect(page.getByRole("button", { name: "Match options" })).toBeVisible({ timeout: 90_000 });
    await page.getByRole("button", { name: "Match options" }).click();
    await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /^Resign/ }).click();
    await expect(page.locator(".results h1")).toHaveText("You resigned", { timeout: 60_000 });
    await expect(prompt(page), "never over the result").toHaveCount(0);
    await page.getByRole("button", { name: "Home", exact: true }).click();
    if (first) await promptShown(page, "after the first game");
    else await expect(prompt(page)).toHaveCount(0);
  }
});
