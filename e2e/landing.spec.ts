import { expect, type Page } from "@playwright/test";
import { test, readsProfile, settled } from "./helpers.ts";
import { asSignedIn, openSoloBoss, pickMode, playAsGuest, submitMove } from "./helpers.ts";
import { FRONT_DOOR, GUEST, GUEST_LINES, SIGN_IN, SIGN_UP_LINES, SIGN_UP_PROMPT, TRIAL_ENDED, guestBosses, guestMayCall, playableBosses } from "@chessroyale/core";
import { CHESS_FIRST } from "../packages/app/src/handbook/chess-first.ts";
import WORDS from "../packages/app/src/i18n/landing/en.json" with { type: "json" };
import { LANDING_SLIDES } from "../packages/app/src/landing-slides.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

// The landing page shows only where sign-in is set up; locally there are no Google or Resend secrets, so the config is faked.
/** Each slide's line, in the carousel's order. */
const BLURBS = [
  "100 players share one board, and your team of 50 picks every move together.",
  "Ranked 1 v 1 is a full game of true chess against one opponent on a real clock.",
  "8 squads of 4 play a knockout, and you pick moves with your teammates.",
  "Every boss bends the rules with powers of its own, and good chess still wins.",
  "Walk around town, meet other players and find the bosses at home.",
];
const signInOn = { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 };

/**
 * The sign-in box's size and where the footer under it sits (from the box's top, so a tap that scrolls the page doesn't count),
 * read a few painted frames apart once they hold still.
 */
async function boxes(page: Page) {
  const read = () =>
    page.evaluate(() => {
      const box = document.querySelector(".landing-signin")!.getBoundingClientRect();
      // (What's under the box: the footer, on a phone and a computer; the guest line is inside the box since Dec 3.)
      const guest = document.querySelector(".lp-foot")!.getBoundingClientRect();
      const r = Math.round;
      // (On a computer the box's height sets the page's: the demo and the promises' place on the page too. The review of #1225, M3.)
      const tops = [".lp-slides", ".lp-chess"].map((s) => r(document.querySelector(s)!.getBoundingClientRect().top + scrollY));
      return JSON.stringify({ box: [r(box.width), r(box.height)], guest: [r(guest.x - box.x), r(guest.y - box.y), r(guest.width), r(guest.height)], tops });
    });
  let last = "";
  for (let i = 0; i < 20; i++) {
    await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
    const now = await read();
    if (now === last) return JSON.parse(now) as { guest: number[]; box: number[]; tops: number[] };
    last = now;
  }
  throw new Error(`boxes kept moving: ${last}`);
}

/** To the emailed code's step for `address`: "I already have an account", "Email me a code", the address, and the code asked for. */
async function emailCode(page: Page, address: string) {
  await page.getByRole("button", { name: "I already have an account" }).click();
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("Email", { exact: true }).fill(address);
  await page.getByRole("button", { name: "Email me a code" }).click();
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

test("landing on a computer (Dec 3): everything in the window with no page scroll; the 16:9 demo on the left, the wordmark level with its top and the sign-in under it, the promises just under the caption, the clips the computer's", async ({ page }) => {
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
    // The slide: 16:9 (Eric, Dec 3: "a desktop size for desktop"), at least 600 px wide, wholly on screen, left of the sign-in box; its
    // still and clip the computer's (`-wide`).
    const slide = (await page.locator(".lp-slides").boundingBox())!;
    expect(Math.abs(slide.width / slide.height - 16 / 9), `${w}x${h}`).toBeLessThan(0.01);
    expect(slide.width, `${w}x${h}`).toBeGreaterThanOrEqual(600);
    await expect(page.locator(".lp-slides video source").first()).toHaveAttribute("src", /\/media\/landing\/crowd-(dark|light)-wide\.mp4$/);
    // The wordmark's top level with the demo's (Eric: "in line at the top with the video"), within a few pixels of its letters' inset; the
    // promises' rule just under the mode's caption (Eric: "bring it up just a bit"), or under the links where the sign-up ends lower (Dec 24).
    const logo = (await page.locator(".lp-logo").boundingBox())!;
    expect(Math.abs(logo.y + 20 - slide.y), `${w}x${h}: the wordmark's letters at the demo's top`).toBeLessThanOrEqual(8);
    const rule = (await page.locator(".lp-promises").boundingBox())!.y;
    const caption = (await page.locator(".lp-blurbs").boundingBox())!;
    const foot = (await page.locator(".lp-foot").boundingBox())!;
    expect(rule - Math.max(caption.y + caption.height, foot.y + foot.height), `${w}x${h}: the promises under the caption or the links`).toBeLessThanOrEqual(30);
    expect(slide.y + slide.height + 44, `${w}x${h}: the slide and its dots`).toBeLessThanOrEqual(h);
    const box = (await page.locator(".landing-signin").boundingBox())!;
    expect(slide.x + slide.width, `${w}x${h}`).toBeLessThan(box.x);
    // The ways in are on screen: Google in the card, and the guest link under it.
    for (const b of [page.getByRole("button", { name: "Continue with Google" }), page.getByRole("button", { name: "Play as a guest" })]) {
      const r = (await b.boundingBox())!;
      expect(r.y + r.height, `${w}x${h}`).toBeLessThanOrEqual(h);
    }
    // Nothing runs past the window (Dec 3: every layout fits): each section whole on screen.
    const past = await page.evaluate(() => [...document.querySelectorAll(".lp-head, .lp-carousel, .lp-signin, .lp-chess, .lp-anticheat, .lp-rank, .lp-foot")].filter((e) => e.getBoundingClientRect().bottom > innerHeight + 0.5).map((e) => e.className));
    expect(past, `${w}x${h}`).toEqual([]);
    // One box (Eric, Dec 24): Create your account, with signing in behind its link.
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  }
  // A window too short for it all (the review of #1225, M1: a 1366 × 768 laptop's browser window is about 650 px tall): the page scrolls,
  // laid out as at the height it needs, and nothing is cut off. The links and the credit never sit on the promises (M2: 1024 × 768).
  for (const [w, h] of [
    [1366, 650],
    [1280, 650],
    [1100, 620],
    [1024, 768],
    [1024, 600],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await expect(page.locator(".lp-carousel")).toBeVisible();
    await boxes(page);
    const m = await page.evaluate(() => {
      const doc = document.documentElement;
      const at = (e: Element) => {
        const r = e.getBoundingClientRect();
        return { top: r.top + scrollY, bottom: r.bottom + scrollY, right: r.right };
      };
      const one = (sel: string) => at(document.querySelector(sel)!);
      const seen = [...document.querySelectorAll(".lp-head, .lp-carousel, .lp-signin, .lp-points li, .lp-more, .lp-foot, .lp-credit")].filter((e) => !e.closest("[aria-hidden=true]"));
      return {
        size: [doc.scrollWidth, doc.scrollHeight],
        cut: seen.filter((e) => at(e).bottom > doc.scrollHeight + 0.5 || at(e).right > doc.scrollWidth + 0.5).map((e) => e.className || e.textContent),
        foot: one(".lp-foot"),
        caption: one(".lp-blurbs"),
        promises: one(".lp-promises"),
      };
    });
    expect(m.size[0], `${w}x${h}: no sideways scroll`).toBe(w);
    expect(m.size[1], `${w}x${h}`).toBeGreaterThanOrEqual(h);
    expect(m.cut, `${w}x${h}: nothing past the page's end`).toEqual([]);
    expect(m.promises.top - m.foot.bottom, `${w}x${h}: the promises under the links and credit`).toBeGreaterThanOrEqual(8);
    expect(m.promises.top - m.caption.bottom, `${w}x${h}: the promises under the caption`).toBeGreaterThanOrEqual(8);
    // The last Read more and the credit come into view by scrolling the page itself (a wheel, as a mouse does).
    await page.mouse.move(w / 2, h / 2);
    await page.mouse.wheel(0, 2000);
    await expect(page.locator(".lp-rank .lp-more"), `${w}x${h}`).toBeInViewport({ ratio: 1 });
    await page.mouse.wheel(0, -2000);
    await expect(page.locator(".lp-credit"), `${w}x${h}`).toBeInViewport({ ratio: 1 });
  }
  // The logo at its font's one weight, on the landing (in an h1, whose 700 the browser drew as a fake bold) and at home (Dec 24).
  const logo = page.locator(".fd-logo").filter({ visible: true });
  await expect(logo).toHaveCSS("font-weight", "400");
  await page.unroute("**/api/auth/config");
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(logo).toHaveCSS("font-weight", "400");
});

/** (Eric, Dec 25, of the slide on his iPhone: "This board looks like, this looks too small". It was 156 px there.) */
test("a phone's opening screen: the slide takes the room there is, the mode's name and the dots share a row that never moves, and the way in for someone with an account is on the first screen", { tag: "@phone-only" }, async ({ page }) => {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  for (const [w, h, least] of [[440, 786, 220], [390, 844, 260], [390, 664, 150], [360, 640, 130]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const read = () =>
      page.evaluate(() => {
        const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const [slide, dots, names, other] = [r(".lp-slides"), r(".lp-dots"), r(".lp-blurbs"), r(".signin-other")];
        return { slide: Math.round(slide.width), dots: [dots.left, dots.width].map(Math.round), row: Math.abs(dots.top + dots.height / 2 - names.top - names.height / 2), apart: dots.left - names.right, foot: other.bottom, sideways: document.documentElement.scrollWidth - innerWidth };
      });
    const at = await read();
    expect(at.slide, `${w}x${h}: the slide`).toBeGreaterThanOrEqual(least);
    expect(at.row, `${w}x${h}: the name level with the dots`).toBeLessThanOrEqual(2);
    expect(at.apart, `${w}x${h}: the name beside the dots`).toBeGreaterThanOrEqual(0);
    expect(at.foot, `${w}x${h}: I already have an account`).toBeLessThanOrEqual(h + 1);
    expect(at.sideways, `${w}x${h}`).toBeLessThanOrEqual(0);
    await page.locator(".lp-dot").nth(3).click();
    expect((await read()).dots, `${w}x${h}: a longer name moves no dot`).toEqual(at.dots);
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
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  // Top to bottom (Eric, Dec 3): the wordmark, the carousel, the sign-up box and the guest link in it, Chess first, AntiCheat, Rank
  // Protection, the links.
  const tops = await page.evaluate(() =>
    [".lp-logo", ".lp-carousel", ".landing-signin", ".lp-guest", ".lp-chess", ".lp-anticheat", ".lp-rank", ".lp-foot"].map((s) => document.querySelector(s)!.getBoundingClientRect().top),
  );
  expect(tops, "in order").toEqual([...tops].sort((a, b) => a - b));
  const vp = page.viewportSize()!;
  // One way in (Eric, Dec 3: "why is there 2 sign in buttons"): the card's. Nothing else on the page signs in, and the head has no buttons.
  await expect(page.locator(".lp-head").getByRole("button")).toHaveCount(0);
  expect(await page.getByRole("button", { name: /sign in|sign up/i }).evaluateAll((b) => b.every((x) => !!x.closest(".landing-signin")))).toBe(true);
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
  expect(await dots.evaluateAll((d) => d.map((x) => x.getAttribute("aria-label")))).toEqual(["50 v 50", "1 v 1", "Squads", "Boss Battle", "Chess Town"]);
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
  // (Within the box, which is smaller on a phone since Dec 24: a mouse let go outside it is no swipe; a finger is followed out of it.)
  await drag(-50, 5);
  expect((await carousel(page)).at, "swipe left").toBe(4);
  await drag(50, -5);
  expect((await carousel(page)).at, "swipe right").toBe(3);
  await drag(5, -50);
  expect((await carousel(page)).at, "a drag up").toBe(3);
  // Every slide's blurb in the same box (the tallest's): no slide moves anything below.
  for (let i = 0; i < LANDING_SLIDES.length; i++) {
    await dots.nth(i).click();
    await expect(page.locator(".lp-blurb.on")).toContainText(BLURBS[i]!);
    expect({ ...(await carousel(page)), at: 0 }, LANDING_SLIDES[i]!.id).toEqual(start);
  }
  // 1 v 1's blurb says it's a full game of true chess (Eric, Dec 3: "emphasizing 1v1 is a full fledged true chess").
  expect(BLURBS[1]).toContain("a full game of true chess");
  // The promises (Eric, Dec 3: "3 bullet points"): each three points from the one source (handbook/chess-first.ts), and Read more, a link
  // to its place in the Handbook (a link, not an expander, so nothing on the page grows).
  for (const [sel, p] of [
    [".lp-chess", CHESS_FIRST],
    [".lp-anticheat", CHESS_FIRST.antiCheat],
    [".lp-rank", CHESS_FIRST.rankProtection],
  ] as const) {
    await expect(page.locator(`${sel} .lp-points li`)).toHaveText([...p.bullets]);
    await expect(page.locator(`${sel} .lp-more`)).toHaveAttribute("href", `/handbook#hb-${p.anchor}`);
  }
  expect((await page.locator(".lp-anticheat").textContent())!.toLowerCase(), "never \"proprietary model\" (Maia-3 is open source)").not.toContain("proprietary");
  // AntiCheat's Read more opens the Handbook at its heading, and Back comes home to the landing.
  await page.getByRole("link", { name: "Read more about HunChess AntiCheat" }).click();
  await expect(page.getByRole("heading", { name: "HunChess AntiCheat" })).toBeInViewport();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  // No birthday is asked (Eric, Dec 24); nothing sideways at this phone's width, the 428 x 746 baseline and 320.
  await expect(page.getByLabel("Birth month")).toHaveCount(0);
  for (const size of [vp, { width: 428, height: 746 }, { width: 320, height: 640 }]) {
    await page.setViewportSize(size);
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
  // The sound credit (Eric, Dec 3), word for word, the page's last line.
  await expect(page.locator(".lp-foot .lp-credit")).toHaveText(WORDS["landing.soundCredit"]);
  expect(await page.evaluate(() => [...document.querySelectorAll(".lp-head, .lp-carousel, .lp-signin, .lp-chess, .lp-anticheat, .lp-rank")].every((e) => e.getBoundingClientRect().bottom <= document.querySelector(".lp-credit")!.getBoundingClientRect().top))).toBe(true);
  // The links at the foot: the Handbook, then the legal pages: its privacy policy (Dec 1).
  await expect(page.locator(".lp-foot").getByRole("link", { name: "Handbook" })).toHaveAttribute("href", "/handbook");
  await page.locator(".lp-foot").getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Privacy policy" })).toBeInViewport();
  await expect(page.locator(".legal-updated").first()).toHaveText(/^Last updated [A-Z][a-z]+ \d+, \d{4}\.$/);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  // A guest plays only the first few bosses (Dec 14); the rest asks you to sign up. No mode is picked until you tap one (Eric, Oct 18).
  // The tap is counted for the day on the server (funnel.ts).
  const counted = page.waitForRequest((r) => r.url().endsWith("/api/auth/guest-start") && r.method() === "POST");
  const taps: string[] = [];
  page.on("request", (r) => void (r.url().endsWith("/api/auth/guest-start") && taps.push(r.method())));
  await playAsGuest(page);
  await counted;
  // (Its answer leaves the guest mark, so a sign-up on this browser later counts as one after a guest trial: funnel.ts, Dec 14.)
  await expect.poll(async () => (await page.context().cookies()).find((c) => c.name === "hc_guest")?.value).toBe("1");
  await expect(page.getByRole("radiogroup", { name: "RANKED" }).locator('[aria-checked="true"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeDisabled();
  await pickMode(page, "50 v 50");
  // (One tap, one count: the review of #1225, S4.)
  expect(taps, "one tap sends one count").toEqual(["POST"]);
  // 50 v 50 (Dec 14): its line says to sign up, PLAY and every way to be matched greyed, Bots too, each tap the sign-up prompt.
  await expect(page.locator(".fd-hint")).toHaveText(GUEST_LINES.mode);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toHaveClass(/guest-locked/);
  const bots = page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ });
  await expect(bots).toHaveClass(/\boff\b/);
  await bots.click();
  await promptShown(page, "Bots");
  // Play with friends (a phone's Friends button): greyed, the prompt.
  const friendsWay = page.locator(".fd-top-friends");
  await expect(friendsWay).toHaveClass(/guest-locked/);
  await friendsWay.click();
  await promptShown(page, "Play with friends");
  // (The line's link opens the sign-up prompt; "Have an account? Sign in" there opens the box at Sign in.)
  await page.locator(".fd-hint").getByRole("button", { name: GUEST_LINES.mode }).click();
  await page.getByRole("dialog", { name: SIGN_UP_PROMPT.title }).getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
  // An old link to a lobby that has closed: the landing says so, and doesn't offer to join it.
  await page.goto("/lobby/ZZZZ9");
  await expect(page.getByRole("status").filter({ hasText: "That match has ended." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  // An invite link (to a lobby that's open: the server's answer, faked) asks a guest to sign in to join, and Google
  // brings them back to the lobby.
  await page.route("**/api/lobby/ABCDE", (r) => r.fulfill({ json: { open: true, phase: "waiting" } }));
  await page.goto("/lobby/ABCDE");
  await expect(page.getByRole("heading", { name: "Create your account to join lobby ABCDE" })).toBeVisible();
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
  await playAsGuest(page);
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

test("a guest where sign-in is set up (Dec 2; Dec 14): Chess Town, the shop, the profile's edit, coin line and Purchases, every mode but the bosses, Auto chess, Events and the bosses past a guest's show greyed, each opening the sign-up prompt; its Sign up opens the landing's box (one way in, Dec 3)", async ({ page }) => {
  await guestHome(page);
  const computer = test.info().project.name === "desktop";
  // Auto chess and the Weekly Cup's card (Dec 14): greyed, the prompt.
  for (const card of [page.locator(".fd-auto-card"), page.locator(".fd-events-card")]) {
    await expect(card).toHaveClass(/guest-locked/);
    await card.click();
    await promptShown(page, "an Other modes card");
  }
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
  // Your profile's Edit name & icon (Dec 14) and Open locker (the #1130 review's 8): greyed, the prompt. (The page is made on the device.)
  await page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first().click();
  const edit = page.getByRole("button", { name: "Edit name & icon" });
  await expect(edit).toHaveClass(/guest-locked/);
  await edit.click();
  await promptShown(page, "Edit name & icon");
  const locker = page.getByRole("button", { name: "Open inventory" });
  await expect(locker).toHaveClass(/guest-locked/);
  await locker.click();
  await promptShown(page, "Open inventory");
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
  // Sign up: the landing's box (one way in since Dec 3).
  await prompt(page).getByRole("button", { name: "Sign up", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  // Back as a guest, on the Boss Battle screen as it was: the locked boss on the stage, START greyed with its line (the prompt closed first).
  await playAsGuest(page);
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  await page.locator(`.bs-tile[data-boss="${beyond.id}"]`).click();
  await promptShown(page, "the locked boss again");
  await expect(page.locator(".bs-line")).toHaveText(GUEST_LINES.boss);
  await expect(page.getByRole("main").getByRole("button", { name: "START" })).toBeDisabled();
});

test("signed in, an address that opens the town (/town?report) keeps you there with no sign-up prompt, though the options answer before your profile (Eric, Dec 6)", { tag: "@phone-only" }, async ({ page }) => {
  await asSignedIn(page);
  await page.route("**/api/auth/config", async (r) => {
    try {
      const res = await r.fetch();
      await r.fulfill({ response: res, json: { ...((await res.json()) as object), ...signInOn } });
    } catch {
      // The page is gone: nothing to answer.
    }
  });
  // (Your profile answers well after the options: until it did, a signed-in player looked like a guest and was sent home.)
  await page.route("**/api/me*", async (r) => {
    if (!readsProfile(r.request())) return r.continue();
    await new Promise((done) => setTimeout(done, 1500));
    try {
      await r.continue();
    } catch {
      // The page is gone: nothing to answer.
    }
  });
  await page.goto("/town?report");
  await expect(page.locator("canvas.town-canvas")).toBeVisible({ timeout: 40_000 });
  await page.waitForTimeout(2500);
  expect(new URL(page.url()).pathname).toBe("/town");
  await expect(prompt(page)).toHaveCount(0);
});

/**
 * A guest where sign-in is set up plays a boss on the device alone (Eric, Dec 14): every request the app makes is one a guest may make
 * (core's guestMayCall; the server refuses the rest), the end screen is wiped to one line and the ways in, and the trial's end (its
 * test switch, `?trial=SECONDS`) takes over mid-battle, its Sign up opening the landing's box and "Play as a guest" coming back to it.
 */
test("a guest plays a boss on the device alone (Dec 14): only a guest's requests, the end screen wiped, and the trial's end mid-battle", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  test.setTimeout(4 * 60_000);
  const [mine] = guestBosses();
  const asked: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) asked.push(`${r.method()} ${u.pathname}`);
  });
  await guestHome(page, `/?debug&pace=quick&win=1&boss=${mine}`);
  // (From here, home known to be a guest's: before the options answer, the app can't know it's a guest's.)
  asked.length = 0;
  // A guest's boss, won at once (?win=1: Qxf7 mates him from h5): the end screen has one line and the ways in, nothing of the result.
  await openSoloBoss(page);
  await page.getByRole("main").getByRole("button", { name: "START" }).click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await submitMove(page, "h5f7");
  const wiped = page.locator(".results-wiped");
  await expect(wiped).toBeVisible({ timeout: 120_000 });
  await expect(wiped.locator(".results-guest-line")).toHaveText(GUEST_LINES.results);
  for (const name of ["Sign up", "Sign in", "Home", "Play again"]) await expect(wiped.getByRole("button", { name, exact: true })).toBeVisible();
  for (const gone of [".es-head, .end-headline", ".end-rewards, .es-rewards", ".results-review", ".results-duo", ".team-result"]) await expect(page.locator(gone), gone).toHaveCount(0);
  // (Every box on the end screen one width, `--es-col` (Eric, Dec 13: docs/rules/eric.md): the ways in as wide as Play again, to 1 px.)
  const edges = await page.evaluate(() =>
    ["Sign up", "Sign in", "Play again"].map((n) => {
      const r = [...document.querySelectorAll(".results-wiped button")].find((b) => b.textContent?.trim() === n)!.getBoundingClientRect();
      return [r.left, r.right];
    }),
  );
  for (const [l, r] of edges.slice(0, 2)) expect([Math.abs(l! - edges[2]![0]!), Math.abs(r! - edges[2]![1]!)].every((d) => d <= 1), JSON.stringify(edges)).toBe(true);
  // Every request so far is a guest's: nothing recorded, timed, refreshed or searched on our servers.
  expect(asked.filter((r) => !guestMayCall(r.split(" ")[0]!, r.split(" ")[1]!)), asked.join(", ")).toEqual([]);
  // The trial's end, mid-battle: a trial that ends a little after this page opens (counted from the first guest visit, above).
  const started = Number(await page.evaluate(() => localStorage.getItem("brc.guestTrial")));
  expect(started).toBeGreaterThan(0);
  const secs = Math.ceil((Date.now() - started) / 1000) + 25;
  await page.goto(`/?debug&pace=quick&boss=${mine}&trial=${secs}`);
  await openSoloBoss(page);
  await page.getByRole("main").getByRole("button", { name: "START" }).click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  const ended = page.getByRole("heading", { name: TRIAL_ENDED.title });
  await expect(ended).toBeVisible({ timeout: 60_000 });
  for (const line of TRIAL_ENDED.body) await expect(page.getByText(line)).toBeVisible();
  await expect(page.locator(".board, .bs-start")).toHaveCount(0);
  // Sign up: the landing's box. Back as a guest: the trial's end again.
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await playAsGuest(page);
  await expect(ended).toBeVisible();
});



test("the sign-up box (Eric, Dec 24): at every key size Play, the age and terms under it and \"I already have an account\" are on screen with no scrolling; its three views, an error in each and a busy server move nothing", async ({ page }) => {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  await page.route("**/api/auth/signup", (r) => r.fulfill({ status: 409, json: { message: SIGN_UP_LINES.taken, field: "name" } }));
  await page.route("**/api/auth/password", (r) => r.fulfill({ status: 429, json: { message: SIGN_UP_LINES.tooMany } }));
  await page.route("**/api/auth/email/start", (r) => r.fulfill({ json: { ok: true } }));
  await page.route("**/api/auth/email/verify", (r) => r.fulfill({ json: { claim: true } }));
  await page.route("**/api/auth/claim", (r) => r.fulfill(r.request().postDataJSON().name === "Knightrider12345" ? { status: 400, json: { message: SIGN_UP_LINES.claimWrong } } : { status: 429, json: { message: SIGN_UP_LINES.claimCapped, capped: true } }));
  const line = page.locator(".signin-line");
  const button = (name: string) => page.locator(".landing-signin").getByRole("button", { name, exact: true });
  const mobile = test.info().project.name === "phone";
  // (A phone's sizes, and two more the director asked for; a computer's windows on the computer.)
  const sizes = [...KEY_SIZES.filter((s) => s.mobile === mobile && s.width < 900), ...(mobile ? [{ width: 390, height: 664 }, { width: 440, height: 786 }] : [...KEY_SIZES.filter((s) => !s.mobile), { width: 1536, height: 730 }])];
  for (const { width, height } of sizes) {
    const at = `${width}x${height}`;
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const before = await boxes(page);
    const onScreen = async (names: string[]) => {
      const low = await page.evaluate(() => [".signin-box > .btn-primary", ".signin-age", ".signin-other"].map((s) => document.querySelector(s)!.getBoundingClientRect().bottom + scrollY));
      expect(Math.max(...low), `${at}: ${names.join(", ")}`).toBeLessThanOrEqual(height + 0.5);
    };
    await onScreen(["Play", "the age and terms", "I already have an account"]);
    // Every form's main button is in one place, and a laptop's window shows the whole page.
    const main = () => page.evaluate(() => document.querySelector(".signin-box > .btn-primary")!.getBoundingClientRect().top + scrollY);
    const top = await main();
    const samePlace = async (form: string) => {
      expect(Math.abs((await main()) - top), `${at}: the button, ${form}`).toBeLessThanOrEqual(2);
      if (width >= 1200) expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${at}: ${form}`).toBeLessThanOrEqual(0);
    };
    await samePlace("signing up");
    // Play with nothing typed, then a short password, then a name that's taken: each in the line's place.
    for (const [name, password, says] of [
      ["", "", SIGN_UP_LINES.noName],
      ["Knightrider12345", "short", SIGN_UP_LINES.short],
      ["Knightrider12345", "a longer password", SIGN_UP_LINES.taken],
    ] as const) {
      await page.getByLabel(SIGN_UP_LINES.username, { exact: true }).fill(name);
      await page.getByLabel(SIGN_UP_LINES.password, { exact: true }).fill(password);
      await button("Play").click();
      await expect(line, at).toHaveText(says);
      expect(await boxes(page), `${at}: ${says}`).toEqual(before);
    }
    // Signing in: the longest line, two lines at a phone's width.
    await button(SIGN_UP_LINES.have).click();
    await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
    expect(await boxes(page), `${at}: signing in`).toEqual(before);
    await onScreen(["Sign in", "the age and terms", "Create an account"]);
    await samePlace("signing in");
    await page.getByLabel(SIGN_UP_LINES.who, { exact: true }).fill("Knightrider12345");
    await page.getByLabel("Password", { exact: true }).fill("not this one");
    await button("Sign in").click();
    await expect(line, at).toHaveText(SIGN_UP_LINES.tooMany);
    expect(await boxes(page), `${at}: too many`).toEqual(before);
    // By a code: the way back in for a forgotten password.
    await button("Email me a code").click();
    await expect(page.getByLabel("6-digit code")).toBeDisabled();
    // (An address as long as they come: cut after two lines, and nothing moves.)
    const long = `${"w".repeat(40)}@${"mailbox".repeat(8)}.example.com`;
    await page.getByLabel("Email", { exact: true }).fill(long);
    await button("Email me a code").click();
    await expect(line, at).toContainText(`We sent a code to ${long}.`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), at).toBeLessThanOrEqual(0);
    await samePlace("by code");
    await expect(page.getByLabel("6-digit code")).toBeEnabled();
    expect(await boxes(page), `${at}: by code`).toEqual(before);
    // An account gave that address and never confirmed it: its username is asked for (the one typed before comes along), then the day's are used.
    await page.getByLabel("6-digit code").fill("123456");
    await button("Sign in").click();
    await expect(page.getByRole("heading", { name: SIGN_UP_LINES.claimTitle })).toBeVisible();
    await expect(page.getByLabel(SIGN_UP_LINES.username, { exact: true })).toHaveValue("Knightrider12345");
    expect(await boxes(page), `${at}: whose it is`).toEqual(before);
    await onScreen(["Sign in", SIGN_UP_LINES.claimNew, "the age and terms"]);
    await samePlace("whose it is");
    await button("Sign in").click();
    await expect(line, at).toHaveText(SIGN_UP_LINES.claimWrong);
    expect(await boxes(page), `${at}: a wrong username`).toEqual(before);
    await page.getByLabel(SIGN_UP_LINES.username, { exact: true }).fill("Another");
    await button("Sign in").click();
    await expect(line, at).toHaveText(SIGN_UP_LINES.claimCapped);
    await expect(button("Sign in")).toBeDisabled();
    await expect(button(SIGN_UP_LINES.claimNew)).toBeEnabled();
    expect(await boxes(page), `${at}: too many usernames`).toEqual(before);
    await button(SIGN_UP_LINES.usePassword).click();
    await button(SIGN_UP_LINES.none).click();
    expect(await boxes(page), `${at}: back`).toEqual(before);
  }
  // A server with no key for passwords: their fields and Play greyed with why, and the other ways still work.
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { ...signInOn, passwords: undefined } }));
  await page.reload();
  await expect(line).toHaveText(SIGN_UP_LINES.off);
  await expect(page.getByLabel(SIGN_UP_LINES.username, { exact: true })).toBeDisabled();
  await expect(button("Play")).toBeDisabled();
  await expect(button("Continue with Google")).toBeEnabled();
});

test("a friend's invite link (Dec 26): at every key size and 320 x 568 the page is no wider than the window, the heading is whole at 14 px or more, and changing the form moves nothing", async ({ page }) => {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  await page.route("**/api/lobby/WWMWW", (r) => r.fulfill({ json: { open: true, phase: "waiting" } }));
  // (The longest heading the translations have, French's for a code: on main before the languages are.)
  const LONGEST = "Connectez-vous par code pour rejoindre le salon WWMWW";
  const mobile = test.info().project.name === "phone";
  for (const { width, height } of [...KEY_SIZES.filter((s) => s.mobile === mobile), ...(mobile ? [{ width: 320, height: 568 }] : [])]) {
    await page.setViewportSize({ width, height });
    await page.goto("/lobby/WWMWW");
    const title = page.locator(".signin-title");
    await expect(title).toHaveText("Create your account to join lobby WWMWW");
    await page.evaluate(() => document.fonts.ready);
    const read = () =>
      page.evaluate(() => {
        const title = document.querySelector(".signin-title")!;
        const words = document.createRange();
        words.selectNodeContents(title);
        const [box, text] = [title.getBoundingClientRect(), words.getBoundingClientRect()];
        const parts = [...document.querySelectorAll(".signin-box > *, .lp-guest-link")].map((e) => e.getBoundingClientRect());
        return {
          wide: Math.max(document.documentElement.scrollWidth, ...parts.map((r) => r.right)) - innerWidth,
          left: Math.min(...parts.map((r) => r.left)),
          past: Math.max(box.left - text.left, text.right - box.right, box.top - text.top, text.bottom - box.bottom),
          font: parseFloat(getComputedStyle(title).fontSize),
          button: document.querySelector(".signin-box > .btn-primary")!.getBoundingClientRect().top + scrollY,
        };
      });
    const first = await read();
    const holds = async (what: string) => {
      const now = await read();
      const at = `${width}x${height}, ${what}: ${JSON.stringify(now)}`;
      expect(now.wide, at).toBeLessThanOrEqual(0.5);
      expect(now.left, at).toBeGreaterThanOrEqual(0);
      expect(now.past, at).toBeLessThanOrEqual(1);
      expect(now.font, at).toBeGreaterThanOrEqual(14);
      expect(Math.abs(now.button - first.button), at).toBeLessThanOrEqual(2);
    };
    await holds("signing up");
    await page.getByRole("button", { name: SIGN_UP_LINES.have, exact: true }).click();
    await expect(title).toHaveText("Sign in to join lobby WWMWW");
    await holds("signing in");
    await page.locator(".landing-signin").getByRole("button", { name: "Email me a code", exact: true }).click();
    await expect(title).toHaveText("Sign in with a code to join lobby WWMWW");
    await holds("by code");
    // (Measured again as after a window's resize.)
    await title.evaluate((e, words) => {
      e.textContent = words;
      dispatchEvent(new Event("resize"));
    }, LONGEST);
    await page.waitForTimeout(300);
    await holds("the longest words");
  }
});

test("a slow connection (the review of #1225, S3): a clip that hasn't started when its slide's time is up is dropped, and the slides after it show stills without starting another download; a tap on a dot asks again", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  // No clip ever arrives (the request is left waiting, as on a connection too slow for it).
  const clips: string[] = [];
  await page.route(
    (url) => /\/media\/landing\/[^/]+\.(mp4|webm)$/.test(url.pathname),
    (r) => void clips.push(new URL(r.request().url()).pathname.replace(/^.*\/([a-z]+)-.*$/, "$1")),
  );
  await page.goto("/");
  await expect.poll(() => clips).toEqual(["crowd"]);
  // Two slides on (about 10 s): the first clip was dropped, and no slide since asked for one.
  await expect.poll(async () => (await carousel(page)).at, { timeout: 2 * FRONT_DOOR.landingSlideMs + 5000 }).toBe(2);
  expect(clips, "only the first slide's clip was asked for").toEqual(["crowd"]);
  await expect(page.locator(".lp-slides video")).toHaveCount(0);
  await expect(page.locator(".lp-slide").nth(2).locator("img")).toBeVisible();
  // A tap on a dot is the visitor's own ask: that slide's clip is tried again.
  await page.getByRole("tab").nth(3).click();
  await expect.poll(() => clips).toEqual(["crowd", LANDING_SLIDES[3]!.id]);
});

test("a slide's clip is asked for on a busy device, where \"not in view yet\" and \"in view\" are reported together (Dec 22)", { tag: "@phone-only" }, async ({ page }) => {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  await page.addInitScript(() => {
    const Real = window.IntersectionObserver;
    window.IntersectionObserver = class extends Real {
      constructor(told: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        let kept: IntersectionObserverEntry[] = [];
        super((entries, io) => {
          if (!kept.length) setTimeout(() => (told(kept, io), (kept = [])), 1000);
          kept.push(...entries);
        }, options);
      }
    };
  });
  const clips: string[] = [];
  await page.route(/\/media\/landing\/boss-[^/]+\.(mp4|webm)$/, (r) => void clips.push(r.request().url()));
  await page.goto("/");
  await page.getByRole("tab", { name: "Boss Battle" }).click();
  await expect.poll(() => clips.length).toBeGreaterThan(0);
});

test("a sign-in whose account the busy servers can't read yet (Dec 22): the box says you're in line, signing up, by password and by code, and nothing in it moves", { tag: "@phone-only" }, async ({ page }) => {
  const LINE = "Servers are busy. You're in line…";
  const BUSY = { status: 503, json: { busy: true, message: "Servers are busy. Try again in a moment.", retryMs: 2000 } };
  let busy = false;
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  await page.route("**/api/auth/email/start", (r) => r.fulfill({ json: { ok: true } }));
  for (const way of ["signup", "password", "email/verify"]) await page.route(`**/api/auth/${way}`, (r) => ((busy = true), r.fulfill(BUSY)));
  await page.route("**/api/me*", (r) => (busy ? r.fulfill(BUSY) : r.fallback()));
  const line = page.getByRole("status").filter({ hasText: LINE });
  /** Where each thing in the box is (from its top). */
  const places = () =>
    page.evaluate(() => {
      const box = document.querySelector(".signin-box")!;
      const top = box.getBoundingClientRect().top;
      return [box.getBoundingClientRect().height, ...[...box.querySelectorAll("button, input, p")].map((e) => e.getBoundingClientRect().top - top)].map(Math.round);
    });
  await page.goto("/");
  await playAsGuest(page);
  for (const [path, width] of [["/", 390], ["/", 320], ["/settings", 390], ["/settings", 320]] as const)
    for (const way of ["up", "in", "code"] as const) {
      const at = `${path} at ${width}, ${way}`;
      busy = false;
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate((home) => (home ? localStorage.removeItem("brc.guest") : localStorage.setItem("brc.guest", "1")), path === "/");
      await page.goto(path);
      const box = page.locator(".signin-box");
      if (way !== "up") await box.getByRole("button", { name: "I already have an account" }).click();
      if (way === "code") {
        await box.getByRole("button", { name: "Email me a code" }).click();
        await box.getByLabel("Email", { exact: true }).fill("ann@example.com");
        await box.getByRole("button", { name: "Email me a code" }).click();
        await box.getByLabel("6-digit code").fill("123456");
      } else {
        await box.getByLabel(/^Username/).fill("Ann");
        await box.getByLabel(/^Password/).fill("a long password");
      }
      const before = await places();
      await box.locator(".btn-primary").click();
      await expect(line, at).toBeVisible();
      await page.evaluate(() => new Promise((f) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(f)), 100)));
      expect(await places(), at).toEqual(before);
    }
});

test("a long code (the review of #1193: past the address's wrong codes for the day): the field asks for it and takes it pasted, dash and all", { tag: "@phone-only" }, async ({ page }) => {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  await page.route("**/api/auth/email/start", (r) => r.fulfill({ json: { ok: true, long: true } }));
  const checks: unknown[] = [];
  await page.route("**/api/auth/email/verify", (r) => (checks.push(r.request().postDataJSON()), r.fulfill({ status: 400, json: { message: "That code didn't work." } })));
  await page.goto("/");
  await emailCode(page, "ivy@example.com");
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
  await emailCode(page, "ivy@example.com");
  const field = page.getByLabel("6-digit code");
  const signIn = page.getByRole("button", { name: "Sign in", exact: true });
  const again = page.getByRole("button", { name: "Send a new code" });
  // Just sent: Send a new code shows greyed.
  await expect(again).toBeDisabled();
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

test("the two kinds of email start off and live in Settings (Dec 24): greyed for a guest, a signed-in account's to change, as the privacy policy says", { tag: "@phone-only" }, async ({ page }) => {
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

test("a guest's boss battle resigned: the end screen wiped too, and no sign-up prompt after it (Dec 14: the end screen has the ways in)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await guestHome(page);
  // A Boss Battle (a guest's boss: random is one of them), resigned at once: a finished game.
  await openSoloBoss(page);
  await page.getByRole("main").getByRole("button", { name: "START" }).click();
  await expect(page.getByRole("button", { name: "Match options" })).toBeVisible({ timeout: 90_000 });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /^Resign/ }).click();
  await expect(page.locator(".results-wiped .results-guest-line")).toHaveText(GUEST_LINES.results, { timeout: 60_000 });
  await expect(page.locator(".results h1")).toHaveCount(0);
  await expect(prompt(page), "never over the result").toHaveCount(0);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("radiogroup", { name: "RANKED" })).toBeVisible();
  await expect(prompt(page)).toHaveCount(0);
});

test("Play as a guest opens a pop-up first (Dec 15): it says the trial's minutes; Escape closes it and sends nothing, the landing stays; I understand takes the guest in and sends the one request", async ({ page }) => {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  const sent: string[] = [];
  page.on("request", (r) => void (r.url().endsWith("/api/auth/guest-start") && sent.push(r.method())));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.getByRole("button", { name: "Play as a guest" }).click();
  const box = page.getByRole("dialog", { name: GUEST_LINES.popup.title });
  await expect(box).toBeVisible();
  await expect(box).toContainText(`${GUEST.trialMinutes} minutes`);
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  expect(sent, "Escape sends nothing").toEqual([]);
  await page.getByRole("button", { name: "Play as a guest" }).click();
  await page.getByRole("button", { name: GUEST_LINES.popup.ok, exact: true }).click();
  await expect(page.getByRole("radiogroup", { name: "RANKED" })).toBeVisible();
  await expect.poll(() => sent).toEqual(["POST"]);
});


// Cloudflare's script stood in for: it keeps what the page gave it, and the test says what happens next.
const CHECK_SCRIPT = `window.turnstile = { render(el, o) { window.__check = o; const d = document.createElement("div"); d.style.cssText = "height:68px;background:#888"; d.hidden = true; el.append(d); window.__box = d; return "1"; }, remove() { window.__box.remove(); } };`;
const CHECK_URL = "https://challenges.cloudflare.com/turnstile/**";
const checkSays = (page: Page, name: string, arg?: string) => page.evaluate(([n, a]) => (window as any).__check[n!](a), [name, arg]);
const checkAsks = async (page: Page) => {
  await page.evaluate(() => void ((window as any).__box.hidden = false));
  await checkSays(page, "before-interactive-callback");
};
const STUCK = "We couldn't check your browser. Reload the page, or continue with Google.";

test("Turnstile's check takes no room: unseen when it passes by itself, over Play when it asks for a tap, never over the line, and never in the way of a password", async ({ page }) => {
  await page.route(CHECK_URL, (r) => r.fulfill({ contentType: "text/javascript", body: CHECK_SCRIPT }));
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  await page.goto("/");
  const box = page.locator(".signin-box");
  const play = box.getByRole("button", { name: "Play", exact: true });
  const line = box.locator(".signin-line");
  await expect(play).toBeEnabled();
  const places = () => page.evaluate(() => [".lp-slides", ".signin-box", ".signin-box > *", ".signin-age"].flatMap((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.height].map(Math.round); })));
  const without = await settled(page, places);

  await page.unroute("**/api/auth/config");
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { ...signInOn, turnstile: "a-site-key" } }));
  await page.reload();
  await page.waitForFunction(() => (window as any).__check);
  await expect(play, "greyed until the check has passed").toBeDisabled();
  expect(await settled(page, places), "the check takes no room").toEqual(without);

  await checkAsks(page);
  await expect(play, "the check is where Play was").toBeHidden();
  await expect(line, "the line stays").toBeVisible();
  expect(await settled(page, places), "nothing moves as it asks").toEqual(without);
  const over = await page.evaluate(() => {
    const c = (window as any).__box.getBoundingClientRect(), a = document.querySelector(".signin-age")!.getBoundingClientRect(), l = document.querySelector(".signin-line")!.getBoundingClientRect();
    return { line: c.top - l.bottom, age: a.bottom - c.bottom };
  });
  expect(over.line, "clear of the line").toBeGreaterThanOrEqual(0);
  expect(over.age, "over Play and the age line, no further than its links' row").toBeGreaterThanOrEqual(-6);

  // A password signs in without it: the button stays.
  await box.getByRole("button", { name: "I already have an account" }).click();
  await expect(box.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.locator(".signin-turnstile")).toHaveCSS("opacity", "0");
  await box.locator(".signin-other").click();
  await expect(play, "and back in the sign-up it asks again").toBeHidden();

  await checkSays(page, "callback", "a-token");
  await expect(play, "passed: Play is back").toBeEnabled();

  // A refusal, and a new check after it that asks: the refusal can still be read.
  await page.route("**/api/auth/signup", (r) => r.fulfill({ status: 409, json: { message: SIGN_UP_LINES.taken, field: "name" } }));
  await box.getByPlaceholder("Username").fill("Somebody");
  await box.getByPlaceholder(/^Password/).fill("a long enough one");
  await play.click();
  await expect(line).toHaveText(SIGN_UP_LINES.taken);
  await checkAsks(page);
  await expect(play).toBeHidden();
  await expect(line).toHaveText(SIGN_UP_LINES.taken);
  // It can't run: that's why Play is greyed now, so that's what the line says.
  await checkSays(page, "error-callback");
  await expect(play).toBeDisabled();
  await expect(line).toHaveText(STUCK);
  expect(await settled(page, places), "nothing moves for the line").toEqual(without);
  // Cloudflare tries again by itself, and passes.
  await checkSays(page, "callback", "a-token");
  await expect(play).toBeEnabled();
});

test("Turnstile's check that can't run says so: a blocked script, another in its place, a browser it doesn't know, and one that never answers", { tag: "@phone-only" }, async ({ context }) => {
  const ways: [string, (page: Page) => Promise<void>, ((page: Page) => Promise<void>)?][] = [
    ["blocked", (p) => p.route(CHECK_URL, (r) => r.abort())],
    ["another script", (p) => p.route(CHECK_URL, (r) => r.fulfill({ contentType: "text/javascript", body: "" }))],
    ["not a browser it knows", (p) => p.route(CHECK_URL, (r) => r.fulfill({ contentType: "text/javascript", body: CHECK_SCRIPT })), async (p) => {
      await p.waitForFunction(() => (window as any).__check);
      await checkSays(p, "unsupported-callback");
    }],
    ["no answer", (p) => p.route(CHECK_URL, () => {})],
  ];
  await Promise.all(
    ways.map(async ([way, set, then]) => {
      const page = await context.newPage();
      await page.route("**/api/auth/config", (r) => r.fulfill({ json: { ...signInOn, turnstile: "a-site-key" } }));
      await set(page);
      await page.goto("/");
      await then?.(page);
      await expect(page.locator(".signin-line"), way).toHaveText(STUCK, { timeout: SIGN_IN.checkWaitMs + 10_000 });
      await expect(page.locator(".signin-box").getByRole("button", { name: "Play", exact: true }), way).toBeDisabled();
    }),
  );
});

test("Turnstile's check beside a code or a password: shown once a refusal makes it matter, and what was refused is never lost", { tag: "@phone-only" }, async ({ page }) => {
  await page.clock.install();
  await page.route(CHECK_URL, (r) => r.fulfill({ contentType: "text/javascript", body: CHECK_SCRIPT }));
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { ...signInOn, turnstile: "a-site-key" } }));
  await page.route("**/api/auth/email/start", (r) => r.fulfill({ json: { sent: true } }));
  await page.route("**/api/auth/email/verify", (r) => r.fulfill({ status: 400, json: { message: "That code didn't work. Check it, or send a new one." } }));
  await page.route("**/api/auth/password", (r) => r.fulfill({ status: 401, json: { message: SIGN_UP_LINES.wrong } }));
  await page.goto("/");
  const box = page.locator(".signin-box");
  const line = box.locator(".signin-line");
  const check = page.locator(".signin-turnstile");
  const signIn = box.getByRole("button", { name: "Sign in", exact: true });
  const later = (ms: number) => page.clock.fastForward(ms);
  await page.waitForFunction(() => (window as any).__check);

  // A password: nothing in its way until one is refused, as passing the check allows more tries an hour.
  await box.getByRole("button", { name: "I already have an account" }).click();
  await checkAsks(page);
  await expect(signIn).toBeVisible();
  await signIn.click();
  await expect(line, "nothing typed: no refusal of a password").toHaveText("Enter your username or email.");
  await expect(signIn).toBeVisible();
  await box.locator("input").nth(0).fill("Somebody");
  await box.locator("input").nth(1).fill("not the right one");
  await signIn.click();
  await expect(line).toHaveText(SIGN_UP_LINES.wrong);
  await checkAsks(page);
  await expect(check).toHaveCSS("opacity", "1");
  await expect(line).toHaveText(SIGN_UP_LINES.wrong);
  await box.locator("input").nth(1).fill("the right one");
  await expect(signIn, "typed again: the button is back, though the check still asks").toBeVisible();
  await expect(line).not.toHaveText(SIGN_UP_LINES.wrong);
  await checkSays(page, "callback", "a-token");
  // (Cloudflare says the tap is over right after its answer, or just before it: either way the answer counts.)
  await checkSays(page, "after-interactive-callback");
  await later(SIGN_IN.checkWaitMs + 1000);

  // A code: sent, typed, refused. A new one needs the check, so it shows, under the refusal.
  await box.getByRole("button", { name: "Email me a code" }).click();
  await box.locator('input[type="email"]').fill("somebody@example.com");
  await box.getByRole("button", { name: "Email me a code" }).click();
  await expect(line).toContainText("somebody@example.com");
  await later(SIGN_IN.resendSeconds * 1000 + 1000);
  // (Its check can't run, and the code never came: said once a new one could be asked for.)
  await checkSays(page, "error-callback");
  await expect(line).toHaveText(STUCK);
  const code = box.locator('input[autocomplete="one-time-code"]');
  await code.fill("123456");
  await expect(line, "a code typed whole works without the check: no word to reload the page").not.toHaveText(STUCK);
  await signIn.click();
  await expect(line, "the code's own refusal, though the check is stuck").toHaveText("That code didn't work. Check it, or send a new one.");
  await checkAsks(page);
  await expect(check).toHaveCSS("opacity", "1");
  await expect(line).toHaveText("That code didn't work. Check it, or send a new one.");

  await code.fill("654321");
  await expect(signIn, "a corrected code works without the check").toBeVisible();

  // Tapped, and then nothing: back in the sign-up it's said after the same wait as the first time.
  await box.locator(".signin-other").click();
  await box.locator(".signin-other").click();
  await expect(box.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await checkSays(page, "after-interactive-callback");
  await expect(line).not.toHaveText(STUCK);
  await later(SIGN_IN.checkWaitMs + 1000);
  await expect(line).toHaveText(STUCK);
});
