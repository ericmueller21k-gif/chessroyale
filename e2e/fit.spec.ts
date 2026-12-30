import { expect, type Browser, type Page, type Route } from "@playwright/test";
import { FIT_WINDOWS } from "../packages/core/src/settings.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { phase, play, squareAt, yourMove, yourTurn } from "./boss-battle.ts";
import { BOARD_SEL, asSignedIn, bossAloneFromHome, named, soloFromHome, test } from "./helpers.ts";
import { openCard, till } from "./stripe-form.ts";

/**
 * A computer window that isn't a real size shows one of them in a frame (Eric, Dec 29 and 30; packages/app/src/fit/,
 * docs/decisions/2026-12-30-fit-screens.md). The e2e's build fits a window only where the device asks (FIT_ASKED), as these do.
 */
test.beforeEach(({}, info) => test.skip(info.project.name === "phone", "computer windows"));
// (Not a test switched off to go green: with the switch off no window is fitted, so nothing here applies. Unit test: "off: a window …".)
test.skip(!FIT_WINDOWS.on, "fitting is turned off (FIT_WINDOWS.on)");

/** A computer window, `asked` as a player's: fitted unless it's a real size or close to one. */
async function windowOf(browser: Browser, width: number, height: number, asked = true, deviceScaleFactor = 1): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: "light", deviceScaleFactor });
  if (asked) await ctx.addInitScript(() => {
    try {
      localStorage.setItem("hunchess.test.fit", "1");
    } catch {
      // (A page of another site's, or a blank one: no storage.)
    }
  });
  return ctx.newPage();
}

/** The game in the window's frame, once it has started there: its locators and `evaluate` are the frame's, its mouse and keys the page's. */
async function gameIn(page: Page): Promise<Page> {
  const el = await page.locator("iframe#fit").elementHandle({ timeout: 30_000 });
  const frame = (await el!.contentFrame())!;
  await frame.waitForFunction(() => !!document.querySelector("#app")?.childElementCount && !document.getElementById("shell"), null, { timeout: 30_000 });
  return new Proxy(page, {
    get: (p, k) => {
      const from = (k in frame && k !== "page" ? frame : p) as unknown as Record<PropertyKey, unknown>;
      const v = from[k];
      return typeof v === "function" ? v.bind(from) : v;
    },
  });
}

const inner = (g: Page) => g.evaluate(() => `${innerWidth}x${innerHeight}`);
/** The frame as the window shows it: whole, in the middle. */
async function expectWholeAndCentered(page: Page) {
  const b = (await page.locator("iframe#fit").boundingBox())!;
  const vp = page.viewportSize()!;
  expect(b.x).toBeGreaterThanOrEqual(-1);
  expect(b.y).toBeGreaterThanOrEqual(-1);
  expect(b.width).toBeLessThanOrEqual(vp.width + 1);
  expect(b.height).toBeLessThanOrEqual(vp.height + 1);
  expect(Math.abs(b.x * 2 + b.width - vp.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(b.y * 2 + b.height - vp.height)).toBeLessThanOrEqual(2);
}

for (const [w, h, real] of [[2560, 1300, "1920x1080"], [1280, 720, "1366x768"], [1100, 900, "900x700"]] as const)
  test(`a boss battle at ${w} x ${h}: ${real} in a frame, and a click and a drag land where they look`, async ({ browser }) => {
    const page = await windowOf(browser, w, h);
    await page.goto("/?nolanding&debug");
    let g = await gameIn(page);
    expect(await inner(g)).toBe(real);
    await expectWholeAndCentered(page);
    // (Its canvases are drawn at the size they're shown: the frame's pixel ratio carries the scale.)
    const [rw] = real.split("x").map(Number) as [number];
    expect(await g.evaluate(() => devicePixelRatio)).toBeCloseTo((await page.locator("iframe#fit").boundingBox())!.width / rw, 2);
    await page.goto("/boss?nolanding&debug");
    g = await gameIn(page);
    await g.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name: "Ginger", exact: true }).click();
    await g.getByRole("button", { name: "START" }).first().click();
    const moved = (move: string) => expect.poll(() => g.evaluate(() => (window as any).match.boss?.board?.history?.[0] ?? (window as any).match.phase.kind), { message: move, timeout: 15_000 }).not.toBe("play");
    await yourMove(g);
    const white = (await g.evaluate(() => (window as any).match.boss.crowdSide)) !== "b";
    const [from, to] = white ? ["e2", "e4"] : ["e7", "e5"];
    // By click.
    let a = await squareAt(g, from!), b = await squareAt(g, to!);
    await page.mouse.click(a.x, a.y);
    await page.mouse.click(b.x, b.y);
    await moved("the click");
    // By drag.
    await yourMove(g);
    const before = await g.evaluate(() => (window as any).match.phase.board.fen as string);
    const at = await g.evaluate(() => (window as any).match.boss?.powers?.allowed ?? null);
    const drag = ["g1f3", "b1c3", "g8f6", "b8c6", "d2d3", "d7d6", "a2a3", "a7a6"].find((m) => (white ? /[123]/ : /[678]/).test(m[1]!) && (!at || at.includes(m)));
    expect(drag, `a move to drag in ${before}`).toBeTruthy();
    [a, b] = [await squareAt(g, drag!.slice(0, 2)), await squareAt(g, drag!.slice(2, 4))];
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 });
    await page.mouse.move(b.x, b.y, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => phase(g), { timeout: 15_000 }).not.toBe("play");
  });

// (A laptop's window, its pixels 1.25 a dot: drawn as it is. And one that's fitted.)
for (const [w, h, framed] of [[1536, 730, false], [1280, 720, true]] as const)
  test(`a 1 v 1 at ${w} x ${h}, ${framed ? "in a frame" : "as it is"}: castling by drag, the red glow on the king's square, and the tab's title`, async ({ browser }) => {
    test.setTimeout(120_000);
    type Duel = { snapshot(): { you: "w" | "b"; moves: string[] } | undefined; move(m: string): void };
    const at = `fit${Math.random().toString(36).slice(2, 9)}`;
    const [page, other] = [await windowOf(browser, w, h, true, 1.25), await windowOf(browser, 1366, 768, false)];
    for (const [p, name] of [[page, "Ann Fitted"], [other, "Bo Plain"]] as const) {
      await named(p, name);
      await p.goto(`/1v1?nolanding&debug&pool=${at}`);
    }
    const g = framed ? await gameIn(page) : page;
    for (const p of [g, other]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 60_000 });
    const snap = (p: Page) => p.evaluate(() => (window as unknown as { duel: Duel }).duel.snapshot()!);
    const white = (await snap(g)).you === "w";
    // The middle of a square, as the page shows it.
    const squares = (await g.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
    const size = squares.width / 8;
    const middle = (sq: string) => {
      const [f, r] = [sq.charCodeAt(0) - 97, Number(sq[1]) - 1];
      return { x: squares.x + ((white ? f : 7 - f) + 0.5) * size, y: squares.y + ((white ? 7 - r : r) + 0.5) * size };
    };
    const [king, rook, there] = white ? ["e1", "h1", "g1"] : ["e8", "h8", "g8"];
    const line = white ? "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 castle g8f6 d2d3 c5f2" : "e2e4 e7e5 g1f3 g8f6 f1c4 f8c5 b1c3 castle h2h3 d7d6 c4f7";
    for (const [i, m] of line.split(" ").entries()) {
      if (m === "castle") {
        // The king dropped on its own rook.
        const [a, b] = [middle(king!), middle(rook!)];
        await page.mouse.move(a.x, a.y);
        await page.mouse.down();
        await page.mouse.move((a.x + b.x) / 2, a.y, { steps: 5 });
        await page.mouse.move(b.x, b.y, { steps: 5 });
        await page.mouse.up();
      } else await ((i % 2 === 0) === white ? g : other).evaluate((m) => (window as unknown as { duel: Duel }).duel.move(m), m);
      for (const p of [g, other]) await expect.poll(async () => (await snap(p)).moves.length, { message: m }).toBe(i + 1);
    }
    expect((await snap(g)).moves).toContain(`${king}${there}`);
    const red = (await g.locator(".board-area square.check").boundingBox())!;
    const on = middle(there!);
    for (const [what, off] of [["x", red.x + red.width / 2 - on.x], ["y", red.y + red.height / 2 - on.y], ["its size", red.width - size]] as const) expect(Math.abs(off), `the glow: ${what}`).toBeLessThan(0.75);
    // In another tab, the tab itself says it's your move: the page's title, never only the frame's.
    const title = await page.title();
    const away = (hidden: boolean) =>
      g.evaluate((hidden) => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
        document.dispatchEvent(new Event("visibilitychange"));
      }, hidden);
    await away(true);
    await expect.poll(() => page.title()).toBe("Your move");
    await away(false);
    await expect.poll(() => page.title()).toBe(title);
  });

for (const [w, h, framed] of [[1536, 730, false], [1280, 720, true]] as const)
  test(`the promotion picker at ${w} x ${h}, ${framed ? "in a frame" : "as it is"}: each piece on its square, and a click takes the one under it`, async ({ browser }) => {
    const page = await windowOf(browser, w, h, true, 1.25);
    await page.goto("/?nolanding&debug&mode=classic");
    const g = framed ? await gameIn(page) : page;
    await soloFromHome(g);
    await g.waitForFunction(() => (window as any).match?.phase.kind === "play", null, { timeout: 20_000 });
    await g.evaluate(() => {
      const m = (window as any).match;
      clearTimeout(m.timer);
      (window as any).picked = [];
      m.submit = (mv: string) => (window as any).picked.push(mv);
      m.hint = [];
      const fen = "1k6/7P/8/8/8/8/8/6K1 w - - 0 40";
      m.set({ kind: "play", board: { id: 60, generation: 0, ply: 78, fen, lastMove: null, openingName: "Promotion test", recent: [], recentFrom: fen, history: [] }, startsAt: Date.now() - 1, deadline: Date.now() + 60_000, allowedMs: 60_000 });
    });
    await page.waitForTimeout(400);
    const b = (await g.locator(`.board-area ${BOARD_SEL.squares}`).first().boundingBox())!;
    const size = b.width / 8;
    // (The h-file, at the board's far edge, where any difference in size adds up.)
    const middle = (rank: number) => ({ x: b.x + 7.5 * size, y: b.y + (8 - rank + 0.5) * size });
    for (const r of [7, 8]) await page.mouse.click(middle(r).x, middle(r).y);
    const picks = g.locator(".board-area .promo-piece");
    await expect(picks).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      const r = (await picks.nth(i).boundingBox())!, on = middle(8 - i);
      for (const [what, off] of [["x", r.x + r.width / 2 - on.x], ["y", r.y + r.height / 2 - on.y], ["its size", r.width - size]] as const) expect(Math.abs(off), `piece ${i}: ${what}`).toBeLessThan(0.75);
    }
    await page.mouse.click(middle(6).x, middle(6).y);
    await expect.poll(() => g.evaluate(() => (window as any).picked)).toEqual(["h7h8r"]);
  });

test("a real size, a window close to one, a sizes page and a phone get no frame; every other computer window does", async ({ browser }) => {
  test.setTimeout(180_000);
  for (const [w, h] of [...KEY_SIZES.filter((s) => !s.mobile).map((s) => [s.width, s.height]), [1440, 900], [1536, 730]] as [number, number][]) {
    const page = await windowOf(browser, w, h);
    await page.goto("/?nolanding");
    await page.locator(".fd-home").waitFor();
    await expect(page.locator("iframe#fit"), `${w} x ${h}`).toHaveCount(0);
    await page.context().close();
  }
  // (Firefox makes no phone.)
  if (browser.browserType().name() === "firefox") return;
  const phone = await (await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true })).newPage();
  await phone.addInitScript(() => localStorage.setItem("hunchess.test.fit", "1"));
  await phone.goto("/?nolanding");
  await phone.locator(".fd-home").waitFor();
  await expect(phone.locator("iframe#fit")).toHaveCount(0);
});

test("Back, Forward, the address and a reload are the page's own; a resize fits again without a reload", async ({ browser }) => {
  const page = await windowOf(browser, 1280, 720);
  await page.goto("/?nolanding");
  let g = await gameIn(page);
  // (Pixel art is a whole number of screen pixels: by the frame's own ratio the crest was 43 px here, over its label at 1280 x 600.)
  expect(await g.evaluate(() => getComputedStyle(document.querySelector(".fd-menu-crest")!).width), "the menu's crest, the size it is on the laptop").toBe("40px");
  const steps = await page.evaluate(() => history.length);
  await g.getByRole("button", { name: "Handbook" }).or(g.getByRole("link", { name: "Handbook" })).first().click();
  await expect(page).toHaveURL(/\/handbook/);
  expect(await page.evaluate(() => history.length), "one step, not two").toBe(steps + 1);
  // (Every step back is heard once.)
  await g.evaluate(() => {
    (window as any).pops = 0;
    addEventListener("popstate", () => (window as any).pops++);
  });
  await page.goBack();
  await expect(g.locator(".fd-home")).toBeVisible();
  await expect(page).toHaveURL(/\/\?nolanding$/);
  expect(await g.evaluate(() => (window as any).pops)).toBe(1);
  await page.goForward();
  await expect(page).toHaveURL(/\/handbook/);
  await expect(g.locator(".fd-faq")).toBeVisible();
  expect(await g.evaluate(() => (window as any).pops)).toBe(2);
  await page.reload();
  g = await gameIn(page);
  await expect(g.locator(".fd-faq")).toBeVisible();
  await expect(page).toHaveURL(/\/handbook/);
  await page.goBack();
  await expect(g.locator(".fd-home")).toBeVisible();
  await g.evaluate(() => void ((window as any).same = true));
  await page.setViewportSize({ width: 2560, height: 1300 });
  await expect.poll(() => inner(g)).toBe("1920x1080");
  await expectWholeAndCentered(page);
  expect(await g.evaluate(() => (window as any).same), "the same page, never loaded again").toBe(true);
});

test("the browser's own zoom (Ctrl +) makes the game bigger, and the page scrolls to the rest of it; a reload keeps it", async ({ browser }) => {
  test.skip(browser.browserType().name() !== "chromium", "only Chromium's tools can zoom a page");
  const page = await windowOf(browser, 1280, 720);
  await page.addInitScript(() => Object.defineProperty(window, "outerWidth", { get: () => 1280 }));
  await page.goto("/?nolanding");
  let g = await gameIn(page);
  const cdp = await page.context().newCDPSession(page);
  const zoom = (z: number) => cdp.send("Emulation.setDeviceMetricsOverride", { width: Math.round(1280 / z), height: Math.round(720 / z), deviceScaleFactor: z, mobile: false });
  const drawn = () => page.evaluate(() => document.querySelector("iframe#fit")!.getBoundingClientRect().width * devicePixelRatio);
  await zoom(1.5);
  await expect.poll(drawn).toBeCloseTo(1920, -1);
  expect(await inner(g), "the same real size").toBe("1366x768");
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => scrollY), { message: "the wheel over the game scrolls the page" }).toBeGreaterThan(50);
  await page.reload();
  g = await gameIn(page);
  await expect.poll(drawn).toBeCloseTo(1920, -1);
  await zoom(1);
  await expect.poll(drawn).toBeCloseTo(1280, -1);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).toBe("hidden");
});

test("a reload in the middle of a battle comes back to it", async ({ browser }) => {
  const page = await windowOf(browser, 1280, 720);
  // (An account's battle is kept from its first move.)
  await asSignedIn(page);
  await page.goto("/?nolanding&debug");
  let g = await gameIn(page);
  await bossAloneFromHome(g, "Ginger");
  await play(g, (await yourMove(g), (await yourTurn(g)).fen.includes(" w ") ? "d2d3" : "d7d6"));
  await page.reload();
  g = await gameIn(page);
  await expect(g.getByRole("button", { name: "Resume" })).toBeVisible({ timeout: 20_000 });
});

test("a press on the blank keeps the game's focus, so it's no look away; the wheel there scrolls the game", async ({ browser }) => {
  const page = await windowOf(browser, 2560, 1000);
  await page.goto("/handbook");
  const g = await gameIn(page);
  await expect(g.locator(".fd-faq")).toBeVisible();
  const b = (await page.locator("iframe#fit").boundingBox())!;
  expect(b.x, "blank at the sides").toBeGreaterThan(20);
  await g.evaluate(() => {
    (window as any).blurs = 0;
    addEventListener("blur", () => (window as any).blurs++);
  });
  for (const x of [5, b.x - 1, b.x, b.x + b.width, b.x + b.width + 2]) {
    await page.mouse.click(x, 500);
    expect(await g.evaluate(() => document.hasFocus()), `a press at ${x}`).toBe(true);
  }
  expect(await g.evaluate(() => (window as any).blurs)).toBe(0);
  await page.mouse.move(5, 500);
  await page.mouse.wheel(0, 400);
  await expect.poll(() => g.evaluate(() => scrollY)).toBeGreaterThan(100);
});

test("Google's sign-in and Stripe's Checkout open in the page itself, and Back from Stripe comes back to the shop", async ({ browser }) => {
  const page = await windowOf(browser, 1280, 720);
  const ctx = page.context();
  await ctx.route("**/api/auth/google/start**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>Google</p>" }));
  await ctx.route("https://checkout.stripe.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", headers: { "x-frame-options": "DENY" }, body: "<p>Stripe</p>" }));
  await ctx.route("**/api/buy", async (r) => {
    const res = await r.fetch();
    const buy = (await res.json()) as { packs: object[] };
    await r.fulfill({ response: res, json: { ...buy, line: null, askBand: false, headsUp: false, checkout: "stripe", testMode: false, packs: buy.packs.map((p) => ({ ...p, line: null })) } });
  });
  await ctx.route("**/api/buy/purchases", (r) => r.fulfill({ json: { coins: 1234, refundable: 0, purchases: [], returns: { left: 2, items: [] } } }));
  await ctx.route("**/api/buy/checkout", (r) => r.fulfill({ json: { url: "https://checkout.stripe.com/c/pay/cs_test_1", session: "cs_test_1" } }));
  await page.goto("/shop");
  let g = await gameIn(page);
  await g.locator(".shop-coins-buy").click();
  await g.locator(".coins-buy").first().click();
  await g.locator("#coin-checkout .fd-btn.primary, .refund-card .fd-btn.primary").first().click();
  await expect(page).toHaveURL(/^https:\/\/checkout\.stripe\.com\//);
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.goBack();
  g = await gameIn(page);
  await expect(page).toHaveURL(/\/shop/);
  await expect(g.locator(".shop-cards")).toBeVisible();
  await ctx.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 } }));
  await page.goto("/");
  g = await gameIn(page);
  await g.getByRole("button", { name: /Google/ }).first().click();
  await expect(page).toHaveURL(/\/api\/auth\/google\/start/);
  await expect(page.getByText("Google")).toBeVisible();
});

test("Stripe's form opens in its window inside the frame, which may ask for a wallet's payment; paid, the coins show there", async ({ browser }) => {
  const page = await windowOf(browser, 1280, 720);
  const at = await till(page.context());
  await page.goto("/shop");
  const g = await gameIn(page);
  await expect(page.locator("iframe#fit")).toHaveAttribute("allow", "payment");
  const { pay, box, form, reveal } = await openCard(g, true);
  await pay.click();
  await expect(box).toBeVisible();
  at.paid.add("cs_test_window1");
  await form.getByRole("button", { name: "Pay", exact: true }).click();
  await expect(reveal).toHaveAttribute("data-total", "200");
  await expect(page).toHaveURL(/\/shop$/);
});

test("the browser's offer to install reaches the game's own Install button", async ({ browser }) => {
  const page = await windowOf(browser, 1280, 720);
  await page.goto("/settings");
  const g = await gameIn(page);
  const install = g.locator(".install-card").getByRole("button", { name: "Install app" });
  await expect(install).toBeDisabled();
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(e, { prompt: async () => void ((window as any).prompted = true), userChoice: Promise.resolve({ outcome: "accepted" }) });
    dispatchEvent(e);
  });
  await expect(install).toBeEnabled();
  await install.click();
  await expect.poll(() => page.evaluate(() => (window as any).prompted)).toBe(true);
});

test("a light window is light from its first moment, the blank too", async ({ browser }) => {
  const page = await windowOf(browser, 1280, 600);
  await page.addInitScript(() => {
    if (window !== window.top) return;
    const seen = ((window as any).themes = [] as (string | undefined)[]);
    new MutationObserver(() => document.documentElement && seen.push(document.documentElement.dataset.theme)).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-theme"] });
    // And what each drawn frame shows round the game (none yet: the page before its styles).
    const grounds = ((window as any).grounds = new Set<string>());
    const look = () => {
      if (document.getElementById("fit")) grounds.add(getComputedStyle(document.body).backgroundColor);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto("/");
  await gameIn(page);
  expect(await page.evaluate(() => [...new Set(((window as any).themes as (string | undefined)[]).filter(Boolean))])).toEqual(["light"]);
  expect(await page.evaluate(() => [...((window as any).grounds as Set<string>)]), "the ground of every frame drawn").toEqual(["rgb(244, 242, 238)"]);
});

/** What the page's frame alone asks for, as `how` answers it: the page itself loads as ever. */
const inTheFrame = (page: Page, type: string, how: (r: Route) => Promise<void> | void) =>
  page.route("**/*", (r) => (r.request().resourceType() === type && r.request().frame().parentFrame() ? how(r) : r.fallback()));

test("a browser that refuses the frame gets the game without one, right away or by Try again", async ({ browser }) => {
  for (const how of [(r: Route) => r.abort("blockedbyclient"), (r: Route) => r.fulfill({ status: 200, contentType: "text/html", headers: { "x-frame-options": "DENY" }, body: "" })]) {
    const page = await windowOf(browser, 1280, 600);
    await inTheFrame(page, "document", how);
    await page.goto("/");
    await expect(page.locator(".fd-home")).toBeVisible();
    await expect(page.locator("iframe#fit")).toHaveCount(0);
    await page.context().close();
  }
  // One that never answers: the page's own loading bar is up, and its button.
  const page = await windowOf(browser, 1280, 600);
  await inTheFrame(page, "document", () => {});
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator("iframe#fit")).toBeAttached();
  await page.evaluate(() => document.querySelector<HTMLElement>(".hc-load-retry")!.click());
  await expect(page.locator(".fd-home")).toBeVisible();
  await expect(page.locator("iframe#fit")).toHaveCount(0);
});

test("the game's script failing in the frame shows one loading line, the frame's", async ({ browser }) => {
  const page = await windowOf(browser, 1280, 600);
  await inTheFrame(page, "script", (r) => r.abort());
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.frameLocator("iframe#fit").getByText("Couldn't load the game.")).toBeVisible();
  await expect(page.locator("#shell")).toHaveCount(0);
});

/** A game on each kind of board. `open` goes to a path and gives the game there: the page, or its frame. */
const BOARDS = {
  "1 v 1": async (open: (path: string) => Promise<Page>) => {
    const g = await open(`/1v1?nolanding&pool=fit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}&fewAfter=2`);
    await g.locator(".dv-search").getByRole("button", { name: /^Back/ }).click();
    await g.locator(".fd-search-acts").getByRole("button", { name: /^Start with bots/ }).click();
    await g.locator(".fd-search-acts").getByRole("button", { name: /^Yes/ }).click();
    await expect(g.locator(".dv-status")).toContainText(/first move|Your move|Their move/, { timeout: 30_000 });
    return g;
  },
  Squads: async (open: (path: string) => Promise<Page>) => {
    const g = await open("/squads/test/pairs?nolanding&debug&clock=90,0,3,0");
    await g.getByRole("button", { name: "Skip votes" }).click({ timeout: 40_000 });
    return g;
  },
  "Boss Battle": async (open: (path: string) => Promise<Page>) => {
    const g = await open("/boss?nolanding&debug");
    await g.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name: "Ginger", exact: true }).click();
    await g.getByRole("button", { name: "START" }).first().click();
    await yourMove(g);
    return g;
  },
};

for (const [mode, start] of Object.entries(BOARDS))
  test(`${mode}: a fitted window's board is the real size's, filling its box at every scale, after a resize too`, async ({ browser }) => {
    test.setTimeout(150_000);
    /** The squares' place in the game's own pixels, and what's left of their box to the right of them and under them. */
    const board = (g: Page) =>
      g.evaluate(() => {
        const wrap = document.querySelector(".board-area .board-row > .board-wrap")!;
        const box = wrap.getBoundingClientRect(), sq = wrap.querySelector(".hb-board")!.getBoundingClientRect();
        return { x: sq.x, y: sq.y, size: sq.width, right: box.right - sq.right, under: box.bottom - sq.bottom };
      });
    const ready = (g: Page) => expect(g.locator(".board-area .board-row > .board-wrap .hb-board").first()).toBeVisible({ timeout: 40_000 });
    // The real sizes themselves, in an ordinary window.
    const plain = await windowOf(browser, 1366, 768, false);
    await start(async (path) => (await plain.goto(path), plain));
    await ready(plain);
    const real: Record<string, Awaited<ReturnType<typeof board>>> = {};
    for (const [w, h] of [[1366, 768], [1920, 1080]] as const) {
      await plain.setViewportSize({ width: w, height: h });
      await plain.waitForTimeout(500);
      real[`${w}x${h}`] = await board(plain);
    }
    await plain.context().close();
    const page = await windowOf(browser, 1280, 720);
    const g = await start(async (path) => (await page.goto(path), gameIn(page)));
    await ready(g);
    for (const [w, h, size] of [[1280, 720, "1366x768"], [1600, 700, "1366x768"], [2560, 1440, "1920x1080"], [1366, 768, "1366x768"], [1280, 720, "1366x768"]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await expect.poll(() => inner(g), { message: `${w} x ${h}` }).toBe(size);
      await page.waitForTimeout(500);
      const b = await board(g), want = real[size]!;
      for (const k of ["right", "under"] as const) expect(Math.abs(b[k]), `${w} x ${h}: the gap ${k}`).toBeLessThan(0.5);
      for (const k of ["x", "y", "size", "right", "under"] as const) expect(Math.abs(b[k] - want[k]), `${w} x ${h}: ${k} as at ${size} (${b[k]} v ${want[k]})`).toBeLessThan(0.5);
    }
  });
