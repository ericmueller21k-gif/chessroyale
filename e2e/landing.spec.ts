import { expect, type Page } from "@playwright/test";
import { test, readsProfile } from "./helpers.ts";
import { asSignedIn, openPlayWithFriends, openSoloBoss, pickMode } from "./helpers.ts";
import { AGE_STEP_LINE, FRONT_DOOR, GUEST_LINES, RANK_PROTECTION_TEXT, SIGN_IN, SIGN_UP_PROMPT, guestBosses, playableBosses } from "@chessroyale/core";
import { CHESS_FIRST } from "../packages/app/src/handbook/chess-first.ts";
import { LANDING_SLIDES } from "../packages/app/src/landing-slides.ts";

// The landing page shows only where sign-in is set up; locally there are no Google or Resend secrets, so the config is faked.
const signInOn = { accounts: true, google: true, email: true, onlineNeedsSignIn: true };

/**
 * The sign-in box's size and where the guest line under it sits (from the box's top, so a tap that scrolls the page doesn't count),
 * read a few painted frames apart once they hold still.
 */
async function boxes(page: Page) {
  const read = () =>
    page.evaluate(() => {
      const box = document.querySelector(".landing-signin")!.getBoundingClientRect();
      const guest = document.querySelector(".lp-guest .landing-note")!.getBoundingClientRect();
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

/** The carousel's slide on show (its dot's index) and the box of each part that must hold still. */
async function carousel(page: Page) {
  return page.evaluate(() => {
    const r = (s: string) => {
      const b = document.querySelector(s)!.getBoundingClientRect();
      return [Math.round(b.x), Math.round(b.y + scrollY), Math.round(b.width), Math.round(b.height)];
    };
    const dots = [...document.querySelectorAll(".lp-dot")];
    return { at: dots.findIndex((d) => d.getAttribute("aria-selected") === "true"), slides: r(".lp-slides"), blurbs: r(".lp-blurbs"), signin: r(".landing-signin") };
  });
}

test("landing on a computer (Dec 3): everything in the window with no page scroll; the square carousel on the left, the sign-in box and the promises beside it", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's layout");
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  for (const [w, h] of [
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await expect(page.locator(".lp-carousel")).toBeVisible();
    // The page fills the window and never scrolls (Eric, Dec 3: "I think desktop can maybe fit it all?").
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]), `${w}x${h}`).toEqual([w, h]);
    // The slide: square (Dec 3, the director's call), at least 450 px, wholly on screen, left of the sign-in box.
    const slide = (await page.locator(".lp-slides").boundingBox())!;
    expect(Math.abs(slide.width - slide.height), `${w}x${h}`).toBeLessThanOrEqual(1);
    expect(slide.width, `${w}x${h}`).toBeGreaterThanOrEqual(450);
    expect(slide.y + slide.height + 44, `${w}x${h}: the slide and its dots`).toBeLessThanOrEqual(h);
    const box = (await page.locator(".landing-signin").boundingBox())!;
    expect(slide.x + slide.width, `${w}x${h}`).toBeLessThan(box.x);
    // The ways in are on screen: Google in the card, and the guest link under it.
    for (const b of [page.getByRole("button", { name: "Continue with Google" }), page.getByRole("button", { name: "Play as a guest" })]) {
      const r = (await b.boundingBox())!;
      expect(r.y + r.height, `${w}x${h}`).toBeLessThanOrEqual(h);
    }
    // From 1360 px, three columns and nothing scrolls, Chess first and AntiCheat whole on screen; narrower, the right column scrolls on
    // its own and the carousel stays where it was.
    if (w >= 1360) {
      expect(await page.locator(".lp-promises").evaluate((e) => e.scrollHeight - e.clientHeight), `${w}x${h}`).toBeLessThanOrEqual(0);
      for (const c of [".lp-chess", ".lp-anticheat", ".lp-rank"]) expect((await page.locator(c).boundingBox())!.y + (await page.locator(c).boundingBox())!.height, `${w}x${h} ${c}`).toBeLessThanOrEqual(h);
    } else {
      const side = page.locator(".lp-side");
      await side.evaluate((e) => (e.scrollTop = e.scrollHeight));
      await expect.poll(() => side.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
      expect(await page.locator(".lp-slides").boundingBox()).toEqual(slide);
    }
    // Sign up and back move nothing (Nov 12).
    const before = await boxes(page);
    await page.getByRole("button", { name: "Sign up", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Sign up: when were you born?" })).toBeVisible();
    expect(await boxes(page), `${w}x${h}: Sign up`).toEqual(before);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    expect(await boxes(page), `${w}x${h}: back`).toEqual(before);
  }
});

test("landing (Dec 3): the mode carousel (its dots, moving on by itself until a tap, a swipe, nothing shifting), the promises from their sources, sign-in, guests, legal pages, invite links", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  test.setTimeout(90_000);
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  let googleStart = "";
  await page.route("**/api/auth/google/start**", (r) => {
    googleStart = r.request().url();
    return r.fulfill({ status: 200, contentType: "text/html", body: "<p>Google</p>" });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in to play online" })).toBeVisible();
  // Top to bottom (Eric, Dec 3): the wordmark, the carousel, the sign-in card and the guest link under it, Chess first, AntiCheat, Rank
  // Protection, the links.
  const tops = await page.evaluate(() =>
    [".lp-logo", ".lp-carousel", ".landing-signin", ".lp-guest", ".lp-chess", ".lp-anticheat", ".lp-rank", ".lp-foot"].map((s) => document.querySelector(s)!.getBoundingClientRect().top),
  );
  expect(tops, "in order").toEqual([...tops].sort((a, b) => a - b));
  const vp = page.viewportSize()!;
  // One way in (Eric, Dec 3: "why is there 2 sign in buttons"): the card's. Nothing else on the page signs in, and the head has no buttons.
  await expect(page.locator(".lp-head").getByRole("button")).toHaveCount(0);
  expect(await page.getByRole("button", { name: /sign in|sign up/i }).evaluateAll((b) => b.every((x) => !!x.closest(".landing-signin")))).toBe(true);
  // On a 390 × 844 phone its Google button is on the first screen.
  await page.setViewportSize({ width: 390, height: 844 });
  const g = (await page.getByRole("button", { name: "Continue with Google" }).boundingBox())!;
  expect(g.y + g.height, "Google on a 390 × 844 phone's first screen").toBeLessThanOrEqual(844);
  await page.setViewportSize(vp);
  // "Play as a guest" is a quiet link under the card (Eric, Dec 3: "should not be encouraged ... it should be smaller option"): no fill,
  // the muted color, 44 px tall to tap.
  const guestLink = page.getByRole("button", { name: "Play as a guest" });
  const look = await guestLink.evaluate((e) => {
    const c = getComputedStyle(e);
    return { fill: c.backgroundColor, tall: e.getBoundingClientRect().height };
  });
  expect(look.fill, "no fill").toBe("rgba(0, 0, 0, 0)");
  expect(look.tall).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
  // The carousel: five slides in Eric's order, 50 v 50 first; a square box; the slide's dots and blurb on the first screen.
  const dots = page.getByRole("tab");
  await expect(dots).toHaveCount(LANDING_SLIDES.length);
  expect(await dots.evaluateAll((d) => d.map((x) => x.getAttribute("aria-label")))).toEqual(LANDING_SLIDES.map((s) => s.title));
  const start = await carousel(page);
  expect(start.at).toBe(0);
  expect(Math.abs(start.slides[2]! - start.slides[3]!)).toBeLessThanOrEqual(1);
  expect(start.blurbs[1]! + start.blurbs[3]!, "the blurb on the first screen").toBeLessThanOrEqual(vp.height);
  // Only the slide on show plays, its clip in the page's theme; the others are stills.
  const video = page.locator(".lp-slides video");
  await expect(video).toHaveCount(1);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentSrc)).toMatch(/\/media\/landing\/crowd-(dark|light)\.(mp4|webm)$/);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2);
  // It moves on by itself (FRONT_DOOR.landingSlideMs), and nothing around it moves.
  await expect.poll(async () => (await carousel(page)).at, { timeout: FRONT_DOOR.landingSlideMs + 3000 }).toBe(1);
  expect({ ...(await carousel(page)), at: 0 }).toEqual(start);
  // A tap on a dot shows its slide and stops it moving on.
  await dots.nth(3).click();
  expect((await carousel(page)).at).toBe(3);
  await page.waitForTimeout(FRONT_DOOR.landingSlideMs + 1000);
  expect((await carousel(page)).at, "stopped after a tap").toBe(3);
  // A swipe left shows the next slide, one right the one before; a drag up or down doesn't change it.
  const box = (await page.locator(".lp-slides").boundingBox())!;
  const drag = async (dx: number, dy: number) => {
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 });
    await page.mouse.move(x + dx, y + dy, { steps: 3 });
    await page.mouse.up();
  };
  await drag(-120, 10);
  expect((await carousel(page)).at, "swipe left").toBe(4);
  await drag(120, -10);
  expect((await carousel(page)).at, "swipe right").toBe(3);
  await drag(10, -100);
  expect((await carousel(page)).at, "a drag up").toBe(3);
  // Every slide's blurb in the same box (the tallest's): no slide moves anything below.
  for (let i = 0; i < LANDING_SLIDES.length; i++) {
    await dots.nth(i).click();
    await expect(page.locator(".lp-blurb.on")).toContainText(LANDING_SLIDES[i]!.blurb);
    expect({ ...(await carousel(page)), at: 0 }, LANDING_SLIDES[i]!.title).toEqual(start);
  }
  // 1 v 1's blurb says it's full, true chess (Eric, Dec 3).
  expect(LANDING_SLIDES[1]!.blurb).toContain("full, true chess");
  // The promises (Eric, Dec 3: "boiled down"): each one line from its source (the Handbook's Chess first, RANK_PROTECTION_TEXT), and Read
  // more, a link to its place in the Handbook (a link, not an expander, so nothing on the page grows).
  for (const [sel, p] of [
    [".lp-chess", CHESS_FIRST],
    [".lp-anticheat", CHESS_FIRST.antiCheat],
    [".lp-rank", CHESS_FIRST.rankProtection],
  ] as const) {
    await expect(page.locator(`${sel} .lp-lead`)).toHaveText(p.line);
    await expect(page.locator(`${sel} .lp-more`)).toHaveAttribute("href", `/handbook#hb-${p.anchor}`);
  }
  expect(CHESS_FIRST.rankProtection.line).toBe(RANK_PROTECTION_TEXT.promise);
  expect((await page.locator(".lp-anticheat").textContent())!.toLowerCase(), "never \"proprietary model\" (Maia-3 is open source)").not.toContain("proprietary");
  // AntiCheat's Read more opens the Handbook at its heading, and Back comes home to the landing.
  await page.getByRole("link", { name: "Read more about HunChess AntiCheat" }).click();
  await expect(page.getByRole("heading", { name: "HunChess AntiCheat" })).toBeInViewport();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in to play online" })).toBeVisible();
  // Sign in first, with no question (Eric, Nov 12): Google and the email code at once; Sign up below them.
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
  // The links at the foot: the Handbook, then the legal pages: its privacy policy (Dec 1).
  await expect(page.locator(".lp-foot").getByRole("link", { name: "Handbook" })).toHaveAttribute("href", "/handbook");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Privacy policy" })).toBeInViewport();
  await expect(page.locator(".legal-draft").first()).toContainText("Draft");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in to play online" })).toBeVisible();
  // A guest gets bots, a few bosses and one 50 v 50 a day (Dec 2); the rest asks you to sign up. No mode is picked until you tap one
  // (Eric, Oct 18). The tap is counted for the day on the server (funnel.ts).
  const counted = page.waitForRequest((r) => r.url().endsWith("/api/auth/guest-start") && r.method() === "POST");
  await page.getByRole("button", { name: "Play as a guest" }).click();
  await counted;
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
  await page.getByRole("button", { name: "Play as a guest" }).click();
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
  await page.getByRole("button", { name: "Play as a guest" }).click();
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
    // (Each scrolled into view first: on a phone the box is under the carousel since Dec 3.)
    for (const b of [page.getByRole("button", { name: "Continue" }), page.getByRole("checkbox").last(), page.getByRole("button", { name: "Sign up", exact: true })]) {
      await b.scrollIntoViewIfNeeded();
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
