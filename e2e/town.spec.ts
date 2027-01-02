import { expect, type Page } from "@playwright/test";
import { BOTS, STATUES, TABLES, TOWN_LINES } from "../packages/app/src/town/world.ts";
import { BOARD_SEL, aDeployLanded, tapInTown, test, townTap, townTapPoint, watchFor } from "./helpers.ts";

/**
 * The person cards' look, rides and an item that plays: town-looks.spec.ts (split Dec 14 so the two run side by side in CI).
 *
 * The town square (/town; hidden: docs/areas/town-square.md), on a phone and a computer: the page loads, its world is
 * drawn (not blank), a tap a few rows ahead walks you toward it, the zoom pair works (it opens zoomed out), back goes
 * home, and `?sky=` picks the sky's look whatever the clock says.
 * Slice 4: a boss's card ("Challenge alone", its confirm, Leave to the Boss raid screen with that boss's tile picked)
 * and a home's (its shop greyed, "Coming soon"). Slice 5: the Colosseum's (a tap on its gate walks you to the apron in
 * front of it; "Raids with people" greyed, "Coming soon"). Slice 6: the park's chess tables (a tap on one walks you to a
 * free stool, you sit, its card shows "Casual" and "Ranked" greyed and "Coming soon"; a tap elsewhere closes it and you
 * stand), on the bigger map round the bigger Colosseum. The lights (Oct 27): at `?sky=night` a park lamp's glass and Babur's
 * Circus's lit doorway are clearly warmer and brighter than at `?sky=day`.
 * Test hooks: the canvas carries `data-you="c,r"` (your square) and `data-ready="1"` once its first frame is drawn;
 * `window.__townAt("boss" | "home" | "coliseum", id)` says where to tap a boss, a home or the Colosseum's gate (with the
 * test switches on, as here); `__townAt("lamp", i)` where a park lamp's glass is, `__townAt("light", id)` a lit pixel of a
 * home's light with nothing in front of it.
 */
test.use({ actionTimeout: 15_000 });

// The chat log's box (Oct 28; shown where the test switches are on, as here) lies over a corner of the map and takes taps there (v4: every
// touch on its own area while it shows, the empty part too; before, its text field only); on the phone project's short screen that corner
// holds the Colosseum's gate and the marble statue. These tests aim at the map, so the box lets taps through (e2e/town-chat-box.spec.ts tests the
// box itself). The helper's rule widened from the field (`.tc-form`) to the whole box; no check changed.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
});

/** Every page error and console error of a test: none may happen. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

const canvas = (p: Page) => p.locator("canvas.town-canvas");
const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!.split(",").map(Number) as [number, number];

/** How many distinct colors a sample of the canvas holds (a blank or one-color canvas has one or two). */
const colors = (p: Page) =>
  canvas(p).evaluate((cv: HTMLCanvasElement) => {
    const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
    return seen.size;
  });

/** A small fingerprint of what the canvas shows now. */
const fingerprint = (p: Page) =>
  canvas(p).evaluate((cv: HTMLCanvasElement) => {
    const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 4 * 211) h = (Math.imul(h, 31) + d[i]! + d[i + 1]! * 7 + d[i + 2]! * 13) | 0;
    return h;
  });

test("the town square at /town: the world is drawn and fills its box under the bar; a tap a few rows ahead walks you there; the zoom pair works; back goes home", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  expect(await colors(page), "the world is drawn, not blank").toBeGreaterThan(40);
  // No "Save image as" on the world (Eric, Dec 2): a right-click on the canvas is the game's, never the browser's image menu.
  expect(await canvas(page).evaluate((el) => !el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })))).toBe(true);

  // The world fills the rest of the screen under the bar: the whole screen's width on a phone, the front door's center column's on a
  // computer (Oct 29: the town sits in the frame, between the menu and the live panel; its box is tested in town-desktop.spec.ts).
  const vp = page.viewportSize()!;
  const computer = test.info().project.name === "desktop";
  // (A computer has no bar since Nov 7, its tools in the right column's top slot: its world starts at the window's top.)
  const bar = computer ? null : (await page.locator(".town-bar").boundingBox())!;
  const cv = (await canvas(page).boundingBox())!;
  const wide = computer ? (await page.locator(".fd-center").boundingBox())!.width : vp.width;
  expect(Math.abs(cv.y - (computer ? 0 : bar!.y + bar!.height)), computer ? "the world starts at the window's top" : "the world starts right under the bar").toBeLessThanOrEqual(1.5);
  expect(Math.abs(cv.width - wide), "as wide as the screen (a computer's: its center column)").toBeLessThanOrEqual(1);
  expect(Math.abs(cv.y + cv.height - vp.height), "down to the screen's foot").toBeLessThanOrEqual(1);

  // A tap straight ahead, a third of the way down the world (several rows up from your pawn on either shape of box),
  // walks you that way: your row grows (to a square, or next to a bot or a home standing there).
  const [, r0] = await you(page);
  await page.mouse.click(cv.x + cv.width / 2, cv.y + cv.height / 3);
  await expect.poll(async () => (await you(page))[1], { message: "you walk ahead", timeout: 5000 }).toBeGreaterThanOrEqual(r0 + 2);

  // The zoom pair (the street town's, everyone's since Nov 13: steps, opening at the default step, the third of five, with − and + both
  // live (Dec 4: each greys only at its end, e2e/town-controls.spec.ts; the look round and the steps are tested in full there and in
  // e2e/town-fixed.spec.ts).
  const zoomOut = page.getByRole("button", { name: "Zoom out" });
  const zoomIn = page.getByRole("button", { name: "Zoom in" });
  await expect(zoomIn).toBeEnabled();
  await expect(zoomOut).toBeEnabled();
  await page.waitForTimeout(1200); // (the walk and the camera settle)
  const before = await fingerprint(page);
  await zoomOut.click();
  await expect(zoomOut).toBeEnabled();
  await expect(zoomIn).toBeEnabled();
  await expect.poll(() => fingerprint(page), { message: "the view zooms out" }).not.toBe(before);
  await zoomIn.click();
  await expect(zoomIn).toBeEnabled();
  // The controls stay put whatever the zoom (nothing shifts).
  const focus = page.getByRole("button", { name: "Back to me" });
  await expect(focus).toBeVisible();
  // What it does (moved from the old town's drag, Nov 13 review m3): the camera glided away (as a chip's tap glides it), a tap on it
  // brings the camera's focus back onto you, within about 2 squares.
  const fromYou = () =>
    page.evaluate(() => {
      const w = window as unknown as { __townCam: () => { focus: [number, number] }; __townYou: () => { c: number; r: number } };
      const [x, y] = w.__townCam().focus;
      const me = w.__townYou();
      return Math.hypot(x - me.c, y - me.r);
    });
  await page.evaluate(() => {
    const me = (window as unknown as { __townYou: () => { c: number; r: number } }).__townYou();
    (window as unknown as { __townGlide: (to: readonly [number, number]) => void }).__townGlide([me.c + 8, me.r - 6]);
  });
  await expect.poll(fromYou, { message: "the camera glides away" }).toBeGreaterThan(6);
  await focus.click();
  await expect.poll(fromYou, { message: "back on you", timeout: 15_000 }).toBeLessThan(2);

  // The buttons (Eric, Oct 28): one row in the map's bottom right corner, the −/+ pair on the left and the round focus button to its
  // right (an icon, no words; its name, "Back to me", is for screen readers), 14 px in from the corner, as high as the pair.
  const mapBox = (await page.locator(".town-box").boundingBox())!;
  const pair = (await page.locator(".town-zoom").boundingBox())!;
  const fb = (await focus.boundingBox())!;
  expect(pair.x + pair.width, "the pair is left of the focus button").toBeLessThanOrEqual(fb.x);
  expect(Math.abs(pair.y + pair.height / 2 - (fb.y + fb.height / 2)), "one row").toBeLessThanOrEqual(1.5);
  expect(mapBox.x + mapBox.width - (fb.x + fb.width), "14 px from the right edge").toBeCloseTo(14, 0);
  expect(mapBox.y + mapBox.height - (fb.y + fb.height), "14 px from the foot").toBeCloseTo(14, 0);
  expect(fb.width, "round").toBeCloseTo(fb.height, 0);
  expect(fb.height, "as high as the −/+ buttons").toBeCloseTo(pair.height, 0);
  expect(await focus.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("50%");
  await expect(focus, "an icon, no words").toHaveText("");
  await expect(focus.locator("svg")).toHaveCount(1);

  // Back asks first ("Leave Chess Town?", e2e/town-leave.spec.ts), and Leave goes home, with the address back to /. (A computer's is the
  // side menu's Play since Nov 7, no bar: it asks the same.)
  if (computer) await page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Main menu", exact: true }).click();
  else await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("alertdialog", { name: "Leave Chess Town?" }).getByRole("button", { name: "Leave", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  expect(errors).toEqual([]);
});

/**
 * The sky's average color across a strip at the top of the canvas, its left and right sixths (CSS pixels 2 to 8 down).
 * (Slices 1 to 5 sampled its middle third; slice 6's bigger Colosseum rises out of the box's top there on a computer, so
 * the strip is either side of it, where the top is sky on a phone and a computer.)
 */
const skyTop = (p: Page) =>
  canvas(p).evaluate((cv: HTMLCanvasElement) => {
    const k = cv.width / cv.clientWidth;
    const g2 = cv.getContext("2d")!;
    const w = Math.round(cv.width / 6);
    const left = g2.getImageData(0, Math.round(2 * k), w, Math.round(6 * k)).data;
    const right = g2.getImageData(cv.width - w, Math.round(2 * k), w, Math.round(6 * k)).data;
    const d = new Uint8ClampedArray(left.length + right.length);
    d.set(left);
    d.set(right, left.length);
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = 0; i < d.length; i += 4) ((r += d[i]!), (g += d[i + 1]!), (b += d[i + 2]!));
    const n = d.length / 4;
    return [r / n, g / n, b / n];
  });

test.describe("a deploy landed", () => {
  // (No service worker: once it controls the page, it answers the town's styles from its own cache, past the route, so the refusal
  // never came and the page never loaded again: the flaky "the page loaded again: 1" (Nov 2). The service worker installs on the
  // page's "load" and takes over at once, so on a quick run it was in charge before the town's chunk asked for its styles.)
  test.use({ serviceWorkers: "block" });
test("a deploy landed while the page was open: the town square's files are gone, so the page loads again, once, and the town opens", { tag: "@phone-only" }, async ({ page }) => {
  // (After a deploy the old version's files are gone: the first ask for the town's styles fails as it would then.)
  await aDeployLanded(page);
  let asked = 0;
  // (Its styles are town-<hash>.css, from town.css, and Town-<hash>.css while the build gives its chunk a second file: the dungeon shares
  // the town's chat tools since Dec 22, so there's only the first.)
  await page.route(/\/assets\/[Tt]own-[^/]*\.css$/, (route) => (asked++ === 0 ? route.fulfill({ status: 404, body: "" }) : route.continue()));
  // (Counted as the page's documents arrive, not by "load": on a slow run the town's chunk is asked for, refused and the page
  // loads again before the first page's own "load" ever fires, Oct 30.)
  // (Documents only: since Nov 14 the town pushes a history step of its own as it shows (App.tsx `TOWN_STEP`, "Leave Chess Town?" on
  // back), and Playwright's framenavigated fires for a pushState too.)
  let loads = 0;
  page.on("request", (r) => r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++);
  await page.goto("/town?sky=day");
  await expect.poll(() => asked, { message: "the town's styles were asked for by that name, and refused", timeout: 20_000 }).toBeGreaterThanOrEqual(1);
  // (After the server's answer that a deploy landed: stale.ts asks /version.json first, Nov 25.)
  await expect.poll(() => loads, { message: "the page loaded again", timeout: 20_000 }).toBe(2);
  // (The second load fetches the town's chunk again, from the network now: a busy runner took over 5 s.)
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  expect(loads, "the page loaded again, once").toBe(2);
  expect(await colors(page), "the world is drawn, not blank").toBeGreaterThan(40);
});

// (Nov 15, the fallback: a page no service worker answers.) Eric's tap: a challenge whose room's code is gone.
test("a deploy landed and a challenge's room code is gone: the page loads again, once, and the challenge goes on (Babur's Circus opens)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(180_000);
  await aDeployLanded(page);
  let asked = 0;
  await page.route(/\/assets\/ShopRoom-[^/]*\.js$/, (route) => (asked++ === 0 ? route.fulfill({ status: 404, body: "" }) : route.continue()));
  let loads = 0;
  page.on("request", (r) => r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const card = await tapInTown(page, "boss", "tiger", page.getByRole("dialog", { name: "Babur", exact: true }));
  await card.getByRole("button", { name: "Challenge alone" }).click();
  await page.getByRole("dialog", { name: "Challenge Babur?" }).getByRole("button", { name: "Fight" }).click();
  await expect.poll(() => loads, { message: "the page loaded again", timeout: 30_000 }).toBe(2);
  await expect(page.locator("canvas.town-shop-canvas")).toHaveAttribute("data-room", "tiger", { timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "Babur's Circus" })).toBeVisible();
  expect(loads, "once").toBe(2);
  // (No "reading 'loadRoom'" of undefined as the page went: the import that got nothing just stopped. The refused file's own 404 is the browser's.)
  expect(errors.filter((e) => !e.includes("404"))).toEqual([]);
});});

test.describe("a deploy landed, the service worker in charge", () => {
  test.use({ serviceWorkers: "allow" });
  // (Eric, Nov 15: a tab left open across a deploy, "challenged Wrangler the Pig ... And then it reloaded the town and put me back in
  // the center". The new version's worker deleted the old version's files as it took over, and the server had them no more.)
  test("an old tab after a deploy (a new worker in charge, the old files gone from the server): a challenge opens its room from the tab's own version, no reload", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(180_000);
    let loads = 0;
    page.on("request", (r) => r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++);
    // (Music off, Nov 29: after its first frame the town fetches its own music in the background, a piece at a time (music.ts
    // preloadMusic; every boss's too, about 44 MB, until Nov 29), each from the network through the worker in charge. Chromium lets a next worker that called skipWaiting() take over
    // only once the old one has no reply still streaming to the page, so on a busy runner the next worker sat "installed" behind a theme
    // on its way: the flaky poll below. This test is about a version's files across a deploy; the music isn't one of them.)
    await page.addInitScript(() => localStorage.setItem("brc.music", "0"));
    // (The page's requests still on their way, for the poll's failure: what the old worker may still be answering.)
    const open = new Map<object, string>();
    page.on("request", (r) => open.set(r, new URL(r.url()).pathname));
    page.on("requestfinished", (r) => open.delete(r));
    page.on("requestfailed", (r) => open.delete(r));
    // (And the browser's own view of each worker, for the same message: Dec 2, a heartbeat that came and went had started the old one
    // again as Chrome stopped it, which the page's requests can't show.)
    const runs: string[] = [];
    const cdp = await page.context().newCDPSession(page);
    cdp.on("ServiceWorker.workerVersionUpdated", (e) => {
      for (const v of e.versions) runs.push(`${new URL(v.scriptURL).pathname}:${v.runningStatus}/${v.status}`);
    });
    await cdp.send("ServiceWorker.enable");
    await page.goto("/town?sky=day");
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    // (The worker is in charge once it has every file of this version: it takes over only after its precache.)
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 60_000 }).toBe(true);
    const sw = await (await page.request.get("/sw.js")).text();
    const version = /const VERSION = "([^"]+)"/.exec(sw)![1]!;
    // The deploy: the next version's worker (the e2e server's /api/e2e/sw.js: its files' names under /assets/ all new, none of this
    // version's, and its network refusing this version's scripts and styles there, gone from the server), in /sw.js's place, as an update.
    // (Not a route: the browser fetches a worker's script itself, past them.)
    const next = version.endsWith("f") ? "brc-eeeeeeeeeeee" : "brc-ffffffffffff";
    const url = `/api/e2e/sw.js?key=${process.env.E2E_SQL_KEY ?? ""}&version=${next}`;
    expect((await page.request.get(url)).headers()["content-type"], "the next worker is on the server").toContain("javascript");
    // (Awaited, and the next worker's states kept as they change: a register refused, or a worker gone redundant, says so below.)
    await page.evaluate(async (u) => {
      const reg = await navigator.serviceWorker.register(u, { scope: "/" });
      const sw = reg.installing ?? reg.waiting ?? reg.active;
      const states = ((window as any).__nextStates = [sw?.state]);
      sw?.addEventListener("statechange", () => states.push(sw.state));
    }, url);
    const refused: string[] = [];
    page.on("response", (r) => r.status() === 404 && refused.push(new URL(r.url()).pathname));
    // The new worker takes over and keeps the old version's files: this tab runs it.
    const now = () =>
      page.evaluate(async () => {
        const sw = navigator.serviceWorker.controller;
        return { next: !!sw?.scriptURL.includes("/api/e2e/sw.js") && sw.state === "activated", caches: await caches.keys() };
      });
    await expect
      .poll(now, { timeout: 60_000 })
      .toEqual({ next: true, caches: expect.arrayContaining([version, next]) })
      .catch(async (e: Error) => {
        // (Nov 19: twice on CI the next worker never took over, never locally. Which stage it stopped at, for the next one.)
        const at = await page.evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          const w = (s: ServiceWorker | null | undefined) => (s ? `${new URL(s.scriptURL).pathname}:${s.state}` : "none");
          return `the next worker's states ${JSON.stringify((window as any).__nextStates)}; now installing ${w(reg?.installing)}, waiting ${w(reg?.waiting)}, active ${w(reg?.active)}, in charge ${w(navigator.serviceWorker.controller)}`;
        });
        throw new Error(`${e.message}\n${at}; the page's requests still on their way ${JSON.stringify([...open.values()])}; the workers' runs ${JSON.stringify(runs.filter((r, i) => r !== runs[i - 1]).slice(-20))}`);
      });
    // Babur's challenge: his room's code and his intro's art, chunks of the tab's version, from its version's cache.
    const card = await tapInTown(page, "boss", "tiger", page.getByRole("dialog", { name: "Babur", exact: true }));
    await card.getByRole("button", { name: "Challenge alone" }).click();
    await page.getByRole("dialog", { name: "Challenge Babur?" }).getByRole("button", { name: "Fight" }).click();
    await expect(page.locator("canvas.town-shop-canvas")).toHaveAttribute("data-room", "tiger", { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "Babur's Circus" })).toBeVisible();
    expect(loads, "the page never loaded again").toBe(1);
    expect(refused, "nothing it asked for was missing").toEqual([]);
  });
});

test("the sky by the time of day: ?sky=day and ?sky=night draw different skies (a day's top is light blue, a night's deep navy)", { tag: "@phone-only" }, async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const day = await skyTop(page);
  await page.goto("/town?sky=night");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const night = await skyTop(page);
  const lum = ([r, g, b]: number[]) => 0.3 * r! + 0.59 * g! + 0.11 * b!;
  expect(day[2]!, `day's sky is blue: ${day.map(Math.round)}`).toBeGreaterThan(200);
  expect(lum(night), `night's sky is dark: ${night.map(Math.round)}`).toBeLessThan(40);
  expect(lum(day) - lum(night), "day is far lighter than night").toBeGreaterThan(100);
  expect(errors).toEqual([]);
});

test("/town?fps: anyone sees the frame-rate pill with a number (no admin needed, Eric, Oct 30), and ?crowd=50 brings the crowd; without ?fps there is no pill", { tag: "@phone-only" }, async ({ page }) => {
  const pill = page.locator(".town-fps");
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await page.waitForTimeout(1500);
  await expect(pill).toHaveCount(0);
  await page.goto("/town?sky=day&fps&crowd=50");
  await expect(canvas(page)).toHaveAttribute("data-crowd", "50", { timeout: 10_000 });
  await expect(pill).toHaveText(/^\d+ fps · \d+\.\d ms$/, { timeout: 10_000 });
});

/** Where to tap Babur (or his circus; or another boss, `id`) now, in the page; null while he isn't drawn. */
async function tapPoint(p: Page, kind: "boss" | "home", id = "tiger") {
  const xy = await p.evaluate(([k, i]) => (window as unknown as { __townAt?: (k: string, id: string) => { x: number; y: number } | null }).__townAt?.(k, i) ?? null, [kind, id] as const);
  if (!xy) return null;
  const cv = (await canvas(p).boundingBox())!;
  return { x: cv.x + xy.x, y: cv.y + xy.y };
}
/**
 * Brings Babur's Circus into view: it's often there from the start; else its chip glides the camera to it. (The click goes to the
 * chip itself, in the page: the chips slide along the edge while the camera follows your walk (after a tap on a table, say), so a
 * click at where the chip was a moment before landed on the map, walked you there and called off the glide: the flaky "the circus
 * comes into view: null", Nov 2.)
 */
async function toBabur(p: Page, id = "tiger", home = "Babur's Circus") {
  if (await tapPoint(p, "home", id)) return;
  // (A home without its chip on the edge just now, as Folio's on a phone: the camera glides there, as the chip would.)
  // (Found and clicked in one step, Nov 23: counting the chip and then clicking it raced its slide off the edge as the camera moved,
  // and the click waited 15 s for a chip that was gone: the flaky town.spec:1244 on a computer.)
  await p.evaluate(
    ([name, i]) => {
      const chip = document.querySelector<HTMLElement>(`[aria-label="${name}"]`);
      if (chip) chip.click();
      else (window as unknown as { __townGlide?: (id: string) => void }).__townGlide?.(i);
    },
    [`Go to ${home}`, id] as const,
  );
  expect(await townTapPoint(p, "home", id, 20_000), `${home} comes into view (the glide landed)`).not.toBeNull();
}
/**
 * Taps Babur or his circus until its card opens (helpers.ts tapInTown: the view held still; he may stroll a step between the look and the
 * tap; a tap that met someone else first, Babur strolling in front of his home, opened their card: closed first).
 */
const openCard = (p: Page, kind: "boss" | "home", name: string, id = "tiger") => tapInTown(p, kind, id, p.getByRole("dialog", { name, exact: true }));

/**
 * The average color of the canvas round a test hook's point (`__townAt(kind, id)`: a lamp's glass, a home's lit pixel),
 * a CSS pixel each way, read in the same moment as the point; null while the hook has none (not drawn, or someone stands
 * in front of it).
 */
const glowAt = (p: Page, kind: "lamp" | "light", id: number | string) =>
  canvas(p).evaluate(
    (cv: HTMLCanvasElement, [kind, id]) => {
      const at = (window as unknown as { __townAt: (k: string, id: number | string) => { x: number; y: number } | null }).__townAt(kind, id);
      if (!at) return null;
      const k = cv.width / cv.clientWidth;
      const n = Math.max(1, Math.round(2 * k));
      const d = cv.getContext("2d")!.getImageData(Math.round((at.x - 1) * k), Math.round((at.y - 1) * k), n, n).data;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let i = 0; i < d.length; i += 4) ((r += d[i]!), (g += d[i + 1]!), (b += d[i + 2]!));
      return [r / (n * n), g / (n * n), b / (n * n)];
    },
    [kind, id] as const,
  );

test("the lights at dusk and night: at ?sky=night a park lamp's glass and Babur's Circus's lit doorway are clearly warmer and brighter than at ?sky=day", { tag: "@phone-only" }, async ({ page }) => {
  const errors = watchErrors(page);
  const lum = ([r, g, b]: number[]) => 0.3 * r! + 0.59 * g! + 0.11 * b!;
  const warm = ([r, , b]: number[]) => r! - b!;
  const look = async (sky: string) => {
    await page.goto(`/town?sky=${sky}`);
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    // The lamp ahead on your left as the page opens (a bot may stroll in front of it a moment: wait till it's clear).
    let lamp: number[] | null = null;
    await expect(async () => {
      // (The street town's first lamp drawn at the start: its park's and streets' lamps, the old park's ten gone with it.)
      lamp = await glowAt(page, "lamp", 1);
      expect(lamp, "the lamp's glass shows").not.toBeNull();
    }).toPass({ timeout: 20_000 });
    // Babur's Circus: its doorway (Babur and his balloons may stand in front of it a moment).
    await toBabur(page);
    let door: number[] | null = null;
    await expect(async () => {
      door = await glowAt(page, "light", "tiger");
      expect(door, "the circus's doorway shows").not.toBeNull();
    }).toPass({ timeout: 20_000 });
    return { lamp: lamp!, door: door! };
  };
  const day = await look("day");
  const night = await look("night");
  for (const k of ["lamp", "door"] as const) {
    const msg = `${k}: day ${day[k].map(Math.round)}, night ${night[k].map(Math.round)}`;
    expect(lum(night[k]) - lum(day[k]), `${msg}: brighter at night`).toBeGreaterThan(25);
    expect(warm(night[k]) - warm(day[k]), `${msg}: warmer at night`).toBeGreaterThan(25);
  }
  expect(errors).toEqual([]);
});

// (Sawyer's card. Every boss's home has an inside since Sawyer's and Moo's, Dec 18, so his challenge is his room's: the intro itself is
// e2e/boss-challenge.spec.ts's. Until then this test was a boss with no inside, its confirm 'Leave the town square?' and the Boss raid
// screen; Eric OK'd the move, Dec 18.)
test("a boss's card: 'Challenge alone', then 'Challenge Sawyer?'; Stay keeps you, Fight takes you into his Woodshed", { tag: "@phone-only" }, async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => ((window as any).__soundLog = []));
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await toBabur(page, "sawyer", "Sawyer's Woodshed");
  let card = await openCard(page, "boss", "Sawyer", "sawyer");
  // No line on his card (only Hollow's has lines: Oct 28).
  await expect(card.locator(".town-card-line")).toHaveCount(0);
  // He says something as his card opens (Eric, Oct 27: his town sound, Sawyer's select sound), once: its confirm opening is the same card.
  const said = () => page.evaluate(() => ((window as any).__soundLog as string[]).filter((l) => /^sawyerRev/.test(l)).length);
  await expect.poll(said).toBe(1);
  await card.getByRole("button", { name: "Challenge alone" }).click();
  let confirm = page.getByRole("dialog", { name: "Challenge Sawyer?" });
  await expect(confirm.getByRole("heading", { name: "Challenge Sawyer?" })).toBeVisible();
  expect(await said()).toBe(1);
  // Stay: the confirm closes, and you're still in the town square.
  await confirm.getByRole("button", { name: "Stay" }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  // Again, and Fight: into his Woodshed, where his intro starts (no Boss raid screen, no "Leave the town square?").
  card = await openCard(page, "boss", "Sawyer", "sawyer");
  await card.getByRole("button", { name: "Challenge alone" }).click();
  confirm = page.getByRole("dialog", { name: "Challenge Sawyer?" });
  await confirm.getByRole("button", { name: "Fight" }).click();
  await expect(page.locator("canvas.town-shop-canvas")).toHaveAttribute("data-room", "sawyer", { timeout: 20_000 });
  await expect(page.getByRole("dialog", { name: "Leave the town square?" })).toHaveCount(0);
  await expect(page.getByRole("radiogroup", { name: "Bosses" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a home you can go into (Babur's): its card is its name, then 'Go in' under it, both centered, nothing else (Eric, Nov 2: \"chop the Shop and Coming soon\"); a tap anywhere else closes it", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await toBabur(page);
  const card = await openCard(page, "home", "Babur's Circus");
  // Its name and Go in, nothing else (a home without a shop keeps "Shop" greyed and "Coming soon"; Hollow Peak's, below, keeps his line too).
  await expect(card.locator(":scope > *")).toHaveCount(2);
  await expect(card.getByRole("button")).toHaveText(["Go in"]);
  await expect(card.getByText("Coming soon", { exact: true })).toHaveCount(0);
  // Centered: the name's words and the button in the middle of the card (within a pixel), the button under the name.
  const mid = (b: { x: number; width: number }) => b.x + b.width / 2;
  // (All three in one look: the card follows its home on screen while the camera settles, so boxes read at different moments
  // can be a few px apart even when the card is centered.)
  const { box, go, name } = await card.evaluate((c) => {
    const r = document.createRange();
    const h = c.querySelector("h2")!;
    r.selectNodeContents(h);
    const t = r.getBoundingClientRect();
    const b = c.getBoundingClientRect();
    const g = [...c.querySelectorAll("button")].find((x) => x.textContent?.trim() === "Go in")!.getBoundingClientRect();
    return { box: { x: b.x, width: b.width }, go: { x: g.x, y: g.y, width: g.width }, name: { x: t.x, width: t.width, bottom: h.getBoundingClientRect().bottom } };
  });
  expect(Math.abs(mid(name) - mid(box)), "the name centered").toBeLessThan(1.5);
  expect(Math.abs(mid(go) - mid(box)), "Go in centered").toBeLessThan(1.5);
  expect(go.y).toBeGreaterThanOrEqual(name.bottom - 0.5);
  // A tap on the world elsewhere (low in the middle) closes it.
  const cv = (await canvas(page).boundingBox())!;
  await page.mouse.click(cv.x + cv.width * 0.3, cv.y + cv.height * 0.85);
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});

test("the Colosseum: a tap on its gate walks you to the apron in front of it and opens its card ('Raids with people' greyed, 'Coming soon'); a tap elsewhere closes it", { tag: "@phone-only" }, async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  // It stands just ahead of your start, in view from the first frame on a phone and a computer.
  const at = await page.evaluate(() => (window as unknown as { __townAt?: (k: string) => { x: number; y: number } | null }).__townAt?.("coliseum") ?? null);
  expect(at, "the Colosseum is drawn at the start").not.toBeNull();
  // (The tap on the frame its point came from: `townTap`, Nov 14.)
  expect(await townTap(page, "coliseum", "coliseum"), "the Colosseum's gate tapped").toBe(true);
  const card = page.getByRole("dialog", { name: "The Colosseum", exact: true });
  await expect(card.getByRole("heading", { name: "The Colosseum" })).toBeVisible();
  const raids = card.getByRole("button", { name: "Raids with people" });
  await expect(raids).toBeVisible();
  await expect(raids).toBeDisabled();
  await expect(card.getByText("Coming soon", { exact: true })).toBeVisible();
  // You end on the apron at the gate: the row just in front of its ground (the street town's Colosseum is at the north edge, its gate row
  // 41), one of its two middle columns.
  await expect.poll(async () => (await you(page)).join(","), { message: "you walk to the gate", timeout: 5000 }).toMatch(/^(22|23),41$/);
  // A tap on the world elsewhere (low on the left) closes it.
  const cv = (await canvas(page).boundingBox())!;
  await page.mouse.click(cv.x + cv.width * 0.3, cv.y + cv.height * 0.85);
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});

/** The camera now (the test hook): its zoom, its lens, where it looks, the statue it's close on and whether the quote shows. */
type Cam = {
  zoom: number;
  zoomTarget: number;
  mag: number;
  focus: [number, number];
  statue: string | null;
  close: number;
  closingIn: boolean;
  quote: boolean;
  /** The statue up close: its top and bottom as shares of the world's box. */
  box: [number, number] | null;
  /** The quote's letters' height, CSS pixels. */
  cap: number;
};
const cam = (p: Page) => p.evaluate(() => (window as unknown as { __townCam: () => Cam }).__townCam());

// (Their squares from the town's own layout, so they follow the Colosseum if it moves: in front of its ground's last and
// first columns.)
const statueSq = (id: "bronze" | "marble") => {
  const s = STATUES.find((x) => x.id === id)!;
  return [s.c, s.r] as const;
};
for (const st of [
  { id: "bronze", sq: statueSq("bronze"), quote: "Concrete considerations always take precedence over general principles", zoomIn: false },
  { id: "marble", sq: statueSq("marble"), quote: "Nothing is so healing as the human touch", zoomIn: true },
] as const) {
  test(`the ${st.id} statue: a tap on it walks you up to it, the camera glides in close on it and its quote shows word for word; a tap elsewhere glides back out to the zoom you had and clears it`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/town?sky=day");
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    const live = page.locator(".town-sr");
    await expect(live).toHaveText("");
    // (The marble one from the zoomed-in view: the camera comes back to whichever zoom you had.)
    if (st.zoomIn) {
      // (The street town's zoom is a step, everyone's since Nov 13: one click in from the default step (2) is step 1; the camera comes
      // back to whichever step you had.)
      await page.getByRole("button", { name: "Zoom in" }).click();
      // (Settled on the step, not mid-ease: the close-up's checks compare against this zoom; the review of #676's delta, B1.)
      await expect.poll(async () => { const c = await cam(page); return c.zoom === c.zoomTarget ? c.zoom : -1; }, { message: "zoomed in a step, settled" }).toBe(1);
    }
    const before = await cam(page);
    expect(before.mag, "no close-up yet").toBe(1);
    expect(before.statue).toBeNull();
    const cv = (await canvas(page).boundingBox())!;
    // The statues stand on the Colosseum's plaza at the north edge (the street town's, everyone's since Nov 13): glide to the one's
    // viewing square so it comes into view (the old town's stood in view from the start), and let the camera settle before the tap.
    await page.evaluate((sq) => (window as unknown as { __townGlide: (to: readonly [number, number]) => void }).__townGlide(sq), st.sq);
    await expect.poll(async () => (await page.evaluate((id) => (window as unknown as { __townAt: (k: string, id: string) => { x: number; y: number } | null }).__townAt("statue", id), st.id)) !== null, { message: "the statue comes into view", timeout: 20_000 }).toBe(true);
    let lastFocus = "";
    await expect.poll(async () => { const f = (await cam(page)).focus.map((v) => v.toFixed(2)).join(","); const same = f === lastFocus; lastFocus = f; return same; }, { message: "the camera settles on the statue", timeout: 20_000, intervals: [300] }).toBe(true);
    // (The tap on the frame its point came from: `townTap`, Nov 14.)
    expect(await townTap(page, "statue", st.id), "the statue is drawn").toBe(true);
    // You walk to the square right in front of it; the camera glides in close on it; the quote renders in.
    // (The street town's statues are at the Colosseum's north edge, a long walk from the start: everyone's town since Nov 13.)
    await expect.poll(async () => (await you(page)).join(","), { message: "you walk up to the statue", timeout: 25_000 }).toBe(st.sq.join(","));
    await expect.poll(async () => (await cam(page)).quote, { message: "the camera arrives and the quote shows", timeout: 8000 }).toBe(true);
    const close = await cam(page);
    expect(close.statue).toBe(st.id);
    expect(close.close).toBe(1);
    // Close: the statue and its pedestal fill most of the world's box, whole (from either zoom: the lens differs).
    expect(close.mag, "a longer lens").toBeGreaterThan(2);
    expect(close.box![1] - close.box![0], `the statue fills the box (${close.box})`).toBeGreaterThan(0.7);
    expect(close.box![0], "its head in view").toBeGreaterThanOrEqual(0);
    expect(close.box![1], "its pedestal's foot in view").toBeLessThanOrEqual(1);
    // (Dec 4: a touch screen's controls are 44 px, and the close-up fits above or beside them, so on this phone (390 × 664) the letters are
    // 10 px, a size down from 12. A computer's are unchanged. docs/decisions/2026-12-04-town-controls.md.)
    const floor = test.info().project.name === "phone" ? 10 : 12;
    expect(close.cap, `the quote's letters readable (${floor} px or more, on a pedestal of normal size)`).toBeGreaterThanOrEqual(floor);
    expect(Math.abs(close.focus[0] - st.sq[0]) + Math.abs(close.focus[1] - st.sq[1]), "the camera looks at the statue's square").toBeLessThan(0.1);
    expect(close.zoom, "the − / + zoom itself is untouched").toBe(before.zoom);
    await expect(live).toHaveText(st.quote, { useInnerText: true });
    expect(await live.textContent(), "the quote, word for word").toBe(st.quote);
    // The HUD stays put: the zoom pair and the focus button ("Back to me") are where they were.
    await expect(page.getByRole("button", { name: "Back to me" })).toBeVisible();
    // A tap elsewhere (high in the middle, over the statue's head: the Colosseum's wall) walks you away: the camera glides
    // back out to the zoom you had, and the quote is gone.
    await page.mouse.click(cv.x + cv.width / 2, cv.y + cv.height * 0.03);
    await expect(live).toHaveText("");
    await expect.poll(async () => (await cam(page)).statue, { message: "the close-up ends", timeout: 5000 }).toBeNull();
    const after = await cam(page);
    expect(after.mag, "the lens is back to none").toBe(1);
    expect(after.zoom, "back to the zoom you had").toBe(before.zoom);
    expect(after.quote).toBe(false);
    expect(errors).toEqual([]);
  });
}

// Walking up to a statue (no tap on it) brings the close-up too, drawn by the world engine (Eric, Dec 7, on the 3D preview: "walking up
// to the statue no longer zooms in on it like it should"): you stop on its square, the camera glides in close, your pawn nearer than the
// statue fades, and its quote shows.
test("walking up to a statue zooms in on it with the world engine, as a tap on it does: the longer lens, the statue filling the box, the quote", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(canvas(page)).toHaveAttribute("data-engine", "3d");
  const sq = statueSq("marble");
  await page.evaluate((s) => (window as unknown as { __townWalk: (s: readonly [number, number]) => boolean }).__townWalk(s), sq);
  await expect.poll(async () => (await you(page)).join(","), { message: "you walk up to the statue", timeout: 30_000 }).toBe(sq.join(","));
  await expect.poll(async () => (await cam(page)).quote, { message: "the camera arrives and the quote shows", timeout: 8000 }).toBe(true);
  const close = await cam(page);
  expect(close.statue).toBe("marble");
  expect(close.mag, "a longer lens").toBeGreaterThan(2);
  expect(close.box![1] - close.box![0], `the statue fills the box (${close.box})`).toBeGreaterThan(0.7);
  const me = (await page.evaluate(() => (window as unknown as { __townCam: () => { figures: { name: string; alpha: number }[] } }).__townCam().figures)).find((x) => x.name === "Player");
  expect(me?.alpha ?? 0, "your pawn, nearer than the statue, faded out").toBeLessThan(0.05);
  await expect(page.locator(".town-sr")).toHaveText("Nothing is so healing as the human touch", { useInnerText: true });
  expect(errors).toEqual([]);
});

test("a chess table in the park: a tap on one walks you to a free stool and you sit; its card (no title: Eric, Oct 27) shows 'Ranked' (Nov 27: live) and 'Casual' greyed and 'Coming soon'; a tap elsewhere closes it and you stand", { tag: "@phone-only" }, async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(canvas(page)).toHaveAttribute("data-sit", "0");
  // The park table nearest your start (the street town's, everyone's since Nov 13: table 7, square (19, 26), its stools (18, 26) and (20, 26)).
  // (The tap on the frame its point came from: `townTap`, Nov 14.)
  expect(await townTap(page, "table", 7), "the table is drawn at the start").toBe(true);
  const card = page.getByRole("dialog", { name: "Chess table", exact: true });
  await expect(card).toBeVisible();
  await expect(card.getByRole("heading")).toHaveCount(0);
  for (const name of ["Casual", "Ranked"]) await expect(card.getByRole("button", { name, exact: true })).toBeVisible();
  // (Ranked live since Nov 27, Eric: the 1 v 1 search from the table, town-ranked.spec.ts; Casual still to come.)
  await expect(card.getByRole("button", { name: "Ranked", exact: true })).toBeEnabled();
  await expect(card.getByRole("button", { name: "Casual", exact: true })).toBeDisabled();
  await expect(card.getByText("Coming soon", { exact: true })).toBeVisible();
  // You walk to its nearer stool (nobody on it at the start) and sit.
  await expect.poll(async () => (await you(page)).join(","), { message: "you walk to a stool", timeout: 5000 }).toMatch(/^(18|20),26$/);
  await expect(canvas(page)).toHaveAttribute("data-sit", "1");
  const stool = (await you(page)).join(",");
  // A tap on the world elsewhere (low on the left) closes it, and you stand up where you are.
  const cv = (await canvas(page).boundingBox())!;
  await page.mouse.click(cv.x + cv.width * 0.3, cv.y + cv.height * 0.85);
  await expect(card).toBeHidden();
  await expect(canvas(page)).toHaveAttribute("data-sit", "0");
  expect((await you(page)).join(","), "you stand on the stool's square").toBe(stool);
  expect(errors).toEqual([]);
});

test("Folio's Folded House: a tap walks you there and opens its card with its name; at ?sky=night its doorway's lamplight keeps its brightness, warm, as the town darkens", { tag: "@phone-only" }, async ({ page }) => {
  const errors = watchErrors(page);
  const name = "Folio's Folded House";
  const card = page.getByRole("dialog", { name, exact: true });
  /** Taps the house until its card opens (the camera glides there when it's off screen, as a chip would): you walk to it, the camera with you, till you stop. */
  const visit = async () => {
    await tapInTown(page, "home", "folio", card);
    const you = () => canvas(page).getAttribute("data-you");
    await expect(async () => {
      const a = await you();
      await page.waitForTimeout(600);
      expect(await you()).toBe(a);
    }).toPass({ timeout: 30_000 });
    await page.waitForTimeout(800);
  };
  const lum = ([r, g, b]: number[]) => 0.3 * r! + 0.59 * g! + 0.11 * b!;
  const door: Record<string, number[]> = {};
  for (const sky of ["day", "night"]) {
    await page.goto(`/town?sky=${sky}`);
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    await visit();
    await expect(card.getByRole("heading", { name })).toBeVisible();
    // (A home you can go into since Nov 5, its sanctuary: its name and Go in, no Coming soon.)
    await expect(card.getByRole("button")).toHaveText(["Go in"]);
    await expect(card.getByText("Coming soon", { exact: true })).toHaveCount(0);
    // Its lot (the street town's, everyone's since Nov 13: on Fountain Street, columns 25 to 28, its door square (26, 16)): you stop on
    // its door square or one either side.
    const [col, row] = await you(page);
    expect(row, "you stand before Folio's door").toBe(16);
    expect(Math.abs(col - 26), "on its door square or one either side").toBeLessThanOrEqual(1);
    // Folio's paper crane goes to his rest and stays (his picture's box is wide: strolling in front, it covered the doorway, Oct 27).
    await expect.poll(() => page.evaluate(() => (window as unknown as { __townBossBack: (id: string) => boolean }).__townBossBack("folio")), { timeout: 15_000 }).toBe(true);
    // The doorway seen from the side, off his lot's corner at (29, 14) (Nov 13): in the street town you stand right in front of the door, so
    // your pawn and your tag cover it from the camera behind you, and from straight on his rest square, beside the door, puts his wings over it.
    await page.keyboard.press("Escape");
    await page.evaluate(() => (window as unknown as { __townWalk: (s: readonly [number, number]) => boolean }).__townWalk([29, 14]));
    await expect.poll(() => you(page), { message: "at the corner", timeout: 15_000 }).toEqual([29, 14]);
    expect(await townTapPoint(page, "home", "folio", 10_000), "the view still on the house").not.toBeNull();
    await expect(async () => {
      const c = await glowAt(page, "light", "folio");
      expect(c, "its doorway shows").not.toBeNull();
      door[sky] = c!;
    }).toPass({ timeout: 20_000 });
  }
  // (Its doorway is lamplight in its art by day already. The night darkens every unlit pixel of the town by about a third (its tint,
  // 34%); its doorway, lit, keeps its brightness and stays warm.)
  const msg = `door day ${door.day}, night ${door.night}`;
  expect(lum(door.night!), `${msg}: as bright at night`).toBeGreaterThanOrEqual(lum(door.day!) - 10);
  expect(lum(door.night!), `${msg}: bright`).toBeGreaterThan(190);
  expect(door.night![0]! - door.night![2]!, `${msg}: warm`).toBeGreaterThan(40);
  expect(errors).toEqual([]);
});

/** Each table's state now (the test hook): "still", "waiting:<free stool>" or "playing". */
const tables = (p: Page) => p.evaluate(() => (window as unknown as { __townTables: () => string[] }).__townTables());
const seat = (p: Page, i: number, n: 1 | 2) => p.evaluate(([i, n]) => (window as unknown as { __townSeat: (i: number, n: number) => void }).__townSeat(i, n), [i, n] as const);

test("the tables' boards (Eric, Oct 27): one bot sitting waits (a green ring under the free stool); two play (the pieces move, a clock over the board); a tap on a game offers 'Spectate', greyed, 'Coming soon', and you don't sit", { tag: "@phone-only" }, async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  expect((await tables(page)).every((s) => s === "still" || s.startsWith("waiting") || s === "playing")).toBe(true);
  // One bot on the west stool of the table on your left: it waits, the east stool free.
  await seat(page, 7, 1);
  await expect.poll(async () => (await tables(page))[7], { message: "a bot sits and waits", timeout: 15_000 }).toBe("waiting:1");
  // A second on the east stool: a game.
  await seat(page, 7, 2);
  await expect.poll(async () => (await tables(page))[7], { message: "two bots play", timeout: 15_000 }).toBe("playing");
  // The board changes as they play (its pixels over the table differ a couple of moves apart).
  const at = await page.evaluate(() => (window as unknown as { __townAt: (k: string, id: number) => { x: number; y: number } | null }).__townAt("table", 7));
  expect(at).not.toBeNull();
  const cv = (await canvas(page).boundingBox())!;
  const shot = async () => (await page.screenshot({ clip: { x: cv.x + at!.x - 40, y: cv.y + at!.y - 50, width: 80, height: 80 } })).toString("base64");
  const before = await shot();
  await expect.poll(shot, { message: "the pieces move", timeout: 5000 }).not.toBe(before);
  // A tap on it: you walk beside it (both stools taken) and don't sit; its card offers to watch, greyed. (The tap on the frame its point came from: `townTap`, Nov 14.)
  await tapAt(page, "table", 7);
  const card = page.getByRole("dialog", { name: "Chess table", exact: true });
  const watch = card.getByRole("button", { name: "Spectate", exact: true });
  await expect(watch).toBeVisible();
  await expect(watch).toBeDisabled();
  await expect(card.getByText("Coming soon", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Casual" })).toHaveCount(0);
  await expect(canvas(page)).toHaveAttribute("data-sit", "0");
  expect(errors).toEqual([]);
});

// ---------------- Playing a town bot (Oct 27, Eric; docs/areas/town-square.md, "Playing a bot") ----------------

type BotRow = { name: string; at: string; table: number; moving: boolean; home: boolean; anim: "idle" | "walk" | "sit" | "wave" | null };
const bots = (p: Page) => p.evaluate(() => (window as unknown as { __townBots: () => BotRow[] }).__townBots());
/** A tap on a bot or a table, on the frame its point was read from (`townTap`: a bot strolling past moved off a point read a few frames before). */
const tapAt = async (p: Page, kind: "bot" | "table", id: number) => {
  expect(await townTap(p, kind, id, 5000), `${kind} ${id} is drawn`).toBe(true);
};
const sideOf = async (p: Page) => (await p.locator(".dv-strip.dv-you").getAttribute("data-side")) as "w" | "b";
/** A move by two taps on the game's board. */
async function tapMove(p: Page, uci: string) {
  const box = (await p.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  const white = (await sideOf(p)) === "w";
  const at = (sq: string) => {
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]) - 1;
    return { x: box.x + (((white ? f : 7 - f) + 0.5) * box.width) / 8, y: box.y + (((white ? 7 - r : r) + 0.5) * box.height) / 8 };
  };
  for (const sq of [uci.slice(0, 2), uci.slice(2, 4)]) await p.mouse.click(at(sq).x, at(sq).y);
}
/** The game against the town bot: past Maia's loading step and the vote, one move each, then resign (the gear). */
async function playAndResign(p: Page, bot: string, opts: { offer?: boolean } = {}) {
  const game = p.locator(".duel-screen");
  await expect(game).toBeVisible({ timeout: 15_000 });
  // The gear (Eric's rule: on every screen with a chessboard).
  await expect(p.getByRole("button", { name: "Match options" })).toBeVisible();
  await expect(p.locator(".dv-strip.dv-them .dv-name")).toHaveText(bot);
  // Its rating on its pill (the number), and its whole name, never cut.
  await expect(p.locator(".dv-strip.dv-them .dv-rank")).toHaveText(String(BOTS.find((b) => `${b.name} (bot)` === bot)!.rating));
  expect(await p.locator(".dv-strip.dv-them .dv-name").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  // Yours says the game is casual: no placement, rank or rating of yours.
  await expect(p.locator(".dv-strip.dv-you .dv-rank")).toHaveText("Casual");
  await expect(p.locator(".dv-strip.dv-you")).not.toContainText(/Placement|RP|Rating|\d{3,4}/);
  await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 60_000 });
  if ((await sideOf(p)) === "b") await expect(p.locator(".dv-status")).toHaveText(/^Your first move/, { timeout: 30_000 });
  await tapMove(p, (await sideOf(p)) === "w" ? "e2e4" : "e7e5");
  await expect(p.locator(".dv-status")).toHaveText("Your move", { timeout: 30_000 });
  if (opts.offer) {
    // A draw offered to the bot (Eric, Dec 2: "locked out of the game while I wait for it to accept"; RANKED_1V1.bot.draw): it
    // answers within about a second, in the opening a decline, said in the offer's place until your next move; that move plays
    // (g1f3 / g8f6: legal after any first moves), and the offer is greyed for a few moves.
    await p.getByRole("button", { name: "Offer a draw" }).click();
    await expect(p.locator(".dv-draw-sent")).toHaveText("Draw offered");
    await expect(p.locator(".dv-draw-sent")).toHaveText(`${bot} declined the draw`, { timeout: 5000 });
    await expect(p.getByRole("button", { name: "Offer a draw" })).toHaveCount(0);
    await tapMove(p, (await sideOf(p)) === "w" ? "g1f3" : "g8f6");
    await expect(p.getByRole("button", { name: "Offer a draw" })).toBeDisabled();
    await expect(p.locator(".dv-draw-sent")).toHaveCount(0);
    await expect(p.locator(".dv-status")).toHaveText("Your move", { timeout: 30_000 });
  }
  await p.getByRole("button", { name: "Match options" }).click();
  await p.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Resign/ }).click();
  await p.getByRole("alertdialog").getByRole("button", { name: "Resign" }).click();
  await expect(p.locator(".dv-result-title")).toHaveText("You lost");
  await expect(p.locator(".dv-result-rank")).toHaveText("Casual game");
}

test("a town bot: a tap opens its card ('<name> (bot)', its rating, Play); Play walks you both to a free table; seated, the game against it opens; resign, then back at the table with the bot across", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors = watchErrors(page);
  // Maia's files: never fetched while you walk round the town (Eric's frame-rate rule), only as the game opens.
  const maia: string[] = [];
  page.on("request", (r) => r.url().includes("/engine/maia/") && maia.push(new URL(r.url()).pathname));
  await page.goto("/town?debug");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  // Tempo Tess comes to stand beside you, and every bot holds still.
  const i = BOTS.findIndex((b) => b.name === "Tempo Tess");
  await page.evaluate((i) => (window as unknown as { __townCall: (i: number) => void }).__townCall(i), i);
  await expect.poll(async () => (await bots(page))[i]!.moving, { timeout: 10_000 }).toBe(false);
  await page.waitForTimeout(400);
  await tapAt(page, "bot", i);
  const card = page.getByRole("dialog", { name: "Tempo Tess (bot)", exact: true });
  await expect(card).toBeVisible();
  await expect(card.getByRole("heading", { name: "Tempo Tess (bot)" })).toBeVisible();
  await expect(card.getByText(`Rating ${BOTS[i]!.rating}`, { exact: true })).toBeVisible();
  // A pawn's card says nothing more (a sidekick's says whose it is).
  await expect(card.getByText(/sidekick/)).toHaveCount(0);
  const play = card.getByRole("button", { name: "Play", exact: true });
  await expect(play).toBeEnabled();
  // The bot holds still while its card is open.
  const held = (await bots(page))[i]!.at;
  await page.waitForTimeout(800);
  expect((await bots(page))[i]!.at).toBe(held);
  expect(maia, "nothing of Maia's in the town").toEqual([]);
  // (You get White, so the loading card's pawn is the bot's black one: its light outline shows it on the dark card, Dec 22.)
  await page.evaluate(() => {
    const w = window as unknown as { __random: () => number };
    w.__random = Math.random;
    Math.random = () => 0.3;
  });
  const loading = await watchFor(page, { outlined: { selector: ".boss-loading-icon .default-black" }, plain: { selector: ".boss-loading-icon piece" } });
  await play.click();
  await expect(card).toBeHidden();
  // You both walk to a table and sit; then the game opens (the town closes).
  await expect(page.locator(".duel-screen")).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => (Math.random = (window as unknown as { __random: () => number }).__random));
  await expect.poll(() => loading.seen()).toEqual({ outlined: true, plain: false });
  // The loading step (Boss alone's): Maia's worker starts on this device, at the bot's rating.
  await expect.poll(() => maia.some((f) => f.endsWith("maia-worker.js")), { timeout: 30_000 }).toBe(true);
  await expect(page).toHaveURL(/\/town\?.*at=\d+\.[01]\.\d+/);
  const seat = new URL(page.url()).searchParams.get("at")!.split(".").map(Number) as [number, number, number];
  expect(seat[2]).toBe(i);
  await playAndResign(page, "Tempo Tess (bot)", { offer: true });
  // Back to town: at that table, on your stool, the bot across; its card closed.
  await page.getByRole("button", { name: "Back to town" }).click();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page).toHaveURL(/\/town(\?debug)?$/);
  const t = TABLES[seat[0]]!;
  expect((await you(page)).join(",")).toBe(`${t.stools[seat[1]]!.c},${t.stools[seat[1]]!.r}`);
  await expect(canvas(page)).toHaveAttribute("data-sit", "1");
  const across = t.stools[1 - seat[1]]!;
  expect((await bots(page))[i]).toMatchObject({ at: `${across.c},${across.r}`, table: t.i });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // After a short while the bot gets up and wanders off.
  await expect.poll(async () => (await bots(page))[i]!.at, { timeout: 15_000 }).not.toBe(`${across.c},${across.r}`);
  expect(errors).toEqual([]);
});

test("a bot sitting at a table: a tap on the table walks you to the free stool; its card's first button plays it ('Play <name> (bot) · <rating>', Ranked and Casual greyed under it); a reload or the back button from the game lands you back at the table", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors = watchErrors(page);
  await page.goto("/town?debug&sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await seat(page, 7, 1);
  await expect.poll(async () => (await tables(page))[7], { message: "a bot sits and waits", timeout: 15_000 }).toBe("waiting:1");
  const sitter = (await bots(page)).find((b) => b.table === 7)!;
  const bot = BOTS.find((b) => `${b.name} (bot)` === sitter.name)!;
  await tapAt(page, "table", 7);
  const card = page.getByRole("dialog", { name: "Chess table", exact: true });
  const play = card.getByRole("button").first();
  await expect(play).toHaveText(`Play ${bot.name} (bot) · ${bot.rating}`);
  await expect(play).toBeEnabled();
  await expect(card.getByRole("button", { name: "Ranked", exact: true })).toBeEnabled();
  await expect(card.getByRole("button", { name: "Casual", exact: true })).toBeDisabled();
  // You walk to the free (east) stool and sit, across from it; it stays while the card is open.
  await expect.poll(async () => (await you(page)).join(","), { timeout: 5000 }).toBe("20,26");
  await expect(canvas(page)).toHaveAttribute("data-sit", "1");
  await page.waitForTimeout(600);
  expect((await bots(page)).find((b) => b.name === sitter.name)!.table).toBe(7);
  await play.click();
  await expect(page.locator(".duel-screen")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".dv-strip.dv-them .dv-name")).toHaveText(`${bot.name} (bot)`);
  await expect(page.locator(".dv-strip.dv-you .dv-rank")).toHaveText("Casual");
  // A reload: back in the town at the table, the bot across.
  // (Every bot holds still from the town's first frame, the one across too: it gets up `botLeaveAfterGameMs` (4 s) after that frame.
  // Held from the page as that frame is drawn, not after the test sees it ready: the attribute's poll and the evaluate took 1 to 1.3 s
  // locally, and on main's CI run of 5ff1663 more than 4, so it had stood up and walked to 20,24. The same after the back button.)
  await page.addInitScript(() => {
    const hold = () => {
      const c = document.querySelector("canvas.town-canvas");
      if (c?.getAttribute("data-ready") === "1") (window as unknown as { __townCall?: (i: number) => void }).__townCall?.(-1);
    };
    document.addEventListener("DOMContentLoaded", () => new MutationObserver(hold).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-ready"] }));
  });
  await page.reload();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page).toHaveURL(/\/town\?debug&sky=day$/);
  expect((await you(page)).join(",")).toBe("20,26");
  await expect(canvas(page)).toHaveAttribute("data-sit", "1");
  expect((await bots(page)).find((b) => b.name === sitter.name)).toMatchObject({ at: "18,26", table: 7 });
  // Again (the bot still there), and this time the back button.
  await tapAt(page, "table", 7);
  await card.getByRole("button", { name: `Play ${bot.name} (bot) · ${bot.rating}` }).click();
  await expect(page.locator(".duel-screen")).toBeVisible({ timeout: 15_000 });
  await page.goBack();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  expect((await you(page)).join(",")).toBe("20,26");
  await expect(canvas(page)).toHaveAttribute("data-sit", "1");
  expect((await bots(page)).find((b) => b.name === sitter.name)).toMatchObject({ at: "18,26", table: 7 });
  expect(errors).toEqual([]);
});

// ---------------- The bosses' sidekicks (Oct 28, Eric; docs/decisions/2026-10-28-sidekicks-in-town.md) ----------------

test("a sidekick: a tap and it waves, then stands while its card is open ('Glim (bot)', 'Hollow's sidekick', its rating, Play); Play: both seated, the game against it with its face on its strip; resign, back at the table", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors = watchErrors(page);
  await page.goto("/town?debug&sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  // Glim, Hollow's critter (the top rung), comes to stand beside you, and every bot holds still.
  const i = BOTS.findIndex((b) => b.name === "Glim");
  await page.evaluate((i) => (window as unknown as { __townCall: (i: number) => void }).__townCall(i), i);
  await expect.poll(async () => (await bots(page))[i]!.moving, { timeout: 10_000 }).toBe(false);
  await page.waitForTimeout(400);
  expect((await bots(page))[i]!.anim).toBe("idle");
  // (What it does from here on, noted in the page as the tap lands and at every frame: a slow machine's first look from outside came after the
  // short wave. Main, Dec 27.)
  await page.evaluate((i) => {
    const w = window as unknown as { __townBots?: () => BotRow[]; __anims: (string | null)[] };
    w.__anims = [];
    const look = () => {
      const now = w.__townBots?.()[i]?.anim ?? null;
      if (now !== (w.__anims.at(-1) ?? null)) w.__anims.push(now);
    };
    addEventListener("pointerup", look);
    requestAnimationFrame(function frame() {
      look();
      requestAnimationFrame(frame);
    });
  }, i);
  await tapAt(page, "bot", i);
  // It waves (once), then stands again while its card stays open.
  const anims = () => page.evaluate(() => (window as unknown as { __anims: (string | null)[] }).__anims);
  await expect.poll(anims, { timeout: 10_000 }).toEqual(["idle", "wave", "idle"]);
  const card = page.getByRole("dialog", { name: "Glim (bot)", exact: true });
  await expect(card).toBeVisible();
  await expect(card.getByRole("heading", { name: "Glim (bot)" })).toBeVisible();
  await expect(card.getByText("Hollow's sidekick", { exact: true })).toBeVisible();
  await expect(card.getByText("Rating 2500", { exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await anims(), "one wave, then it stands").toEqual(["idle", "wave", "idle"]);
  await expect(card).toBeVisible();
  const play = card.getByRole("button", { name: "Play", exact: true });
  await expect(play).toBeEnabled();
  await play.click();
  // You both walk to a table and sit (it in its sit); then the game opens.
  await expect(page.locator(".duel-screen")).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/town\?.*at=\d+\.[01]\.\d+/);
  const seat = new URL(page.url()).searchParams.get("at")!.split(".").map(Number) as [number, number, number];
  expect(seat[2]).toBe(i);
  // Its strip shows its face (its idle's first frame) in place of the pawn.
  const face = page.locator(".dv-strip.dv-them img.dv-face");
  await expect(face).toBeVisible();
  expect(await face.getAttribute("src")).toMatch(/^data:image\/png/);
  expect(await face.evaluate((img: HTMLImageElement) => img.naturalWidth > 10 && img.naturalHeight > 10)).toBe(true);
  await playAndResign(page, "Glim (bot)", { offer: true });
  // Back to town: at that table, on your stool, Glim across in its sit.
  await page.getByRole("button", { name: "Back to town" }).click();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const t = TABLES[seat[0]]!;
  expect((await you(page)).join(",")).toBe(`${t.stools[seat[1]]!.c},${t.stools[seat[1]]!.r}`);
  await expect(canvas(page)).toHaveAttribute("data-sit", "1");
  const across = t.stools[1 - seat[1]]!;
  expect((await bots(page))[i]).toMatchObject({ at: `${across.c},${across.r}`, table: t.i, anim: "sit" });
  expect(errors).toEqual([]);
});

test("Hollow's card: one of his three lines (Eric's words), the next one each time it opens", { tag: "@phone-only" }, async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const lines = TOWN_LINES.hollow!;
  const at = async () => {
    const xy = await page.evaluate(() => (window as unknown as { __townAt?: (k: string, id: string) => { x: number; y: number } | null }).__townAt?.("home", "hollow") ?? null);
    if (!xy) return null;
    const cv = (await canvas(page).boundingBox())!;
    return { x: cv.x + xy.x, y: cv.y + xy.y };
  };
  // The camera glides to Hollow Peak (as its chip would), far across the world.
  await page.evaluate(() => (window as unknown as { __townGlide: (id: string) => void }).__townGlide("hollow"));
  await expect.poll(at, { message: "Hollow Peak comes into view", timeout: 10_000 }).not.toBeNull();
  // Hollow walks round behind his home and stays: a tap meant for the home that lands on him would open his card, which
  // says the next line too (his card and his home's take turns together).
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __townBossBack: (id: string) => boolean }).__townBossBack("hollow")), { message: "Hollow stands behind his home", timeout: 20_000 })
    .toBe(true);
  const card = page.getByRole("dialog", { name: "Hollow Peak", exact: true });
  /** Which card is open now, shown or not (a card stays hidden while its home is off screen: you walk there first). */
  const openCardName = () => page.locator(".town-card").evaluate((e: HTMLElement) => (e.style.display === "none" ? null : e.getAttribute("aria-label")));
  /** Taps the home until its card is open (only then: each opening says the next line), then waits for you to get there. */
  const open = async () => {
    await expect(async () => {
      const name = await openCardName();
      if (name === "Hollow Peak") return;
      if (name) await page.keyboard.press("Escape");
      // (The tap on the frame its point came from: `townTap`, Nov 14.)
      expect(await townTap(page, "home", "hollow"), "drawn").toBe(true);
      await expect.poll(openCardName, { timeout: 1500 }).toBe("Hollow Peak");
    }).toPass({ timeout: 30_000 });
    await expect(card).toBeVisible({ timeout: 20_000 });
  };
  await open();
  await expect(card.getByText(lines[0]!, { exact: true })).toBeVisible();
  // Under the line, "Go in" (Nov 3: his cave has an inside; its Shop and "Coming soon" went, as every home you can go into, and his
  // line stays: e2e/shop.spec.ts goes in).
  await expect(card.getByRole("button")).toHaveText(["Go in"]);
  await expect(card.getByText("Coming soon", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await open();
  await expect(card.getByText(lines[1]!, { exact: true })).toBeVisible();
  await expect(card.getByText(lines[0]!, { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

/**
 * The bots' turns (Oct 28, Eric: "10 out at a time, randomly one each minute starts to head home, is replaced by another…
 * they walk and fade into their respective house and then the new one walks out from their home"). A test hook speeds the
 * minute (`__townTurns(ms)`: the next turn now, then every `ms`); `__townBots()` says who's going home, where to, fading.
 */
test("the bots' turns: ten out; one walks home and fades out at its door, gone; the one home longest fades in at its own door and walks to the square", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  type Bot = { name: string; at: string; moving: boolean; home: boolean; going: boolean; trip: string | null; fading: "in" | "out" | null; door: string; inSquare: boolean; queue: number };
  const bots = () => page.evaluate(() => (window as unknown as { __townBots: () => Bot[] }).__townBots());
  expect((await bots()).filter((b) => !b.home)).toHaveLength(10);
  const next = (await bots()).find((b) => b.queue === 0)!;
  // Watch every frame from now: what the one going home and the one coming out do.
  await page.evaluate(() => {
    const w = window as unknown as { __townBots: () => Bot[]; __townTurns: (ms: number) => void; __rot: { going: string | null; fadedAt: string | null; trip: string | null; gone: boolean; came: string | null; cameAt: string | null; fadedIn: boolean; out: number[] } };
    w.__rot = { going: null, fadedAt: null, trip: null, gone: false, came: null, cameAt: null, fadedIn: false, out: [] };
    const r = w.__rot;
    const was = new Map(w.__townBots().map((b) => [b.name, b.home]));
    const look = () => {
      const all = w.__townBots();
      r.out.push(all.filter((b) => !b.home).length);
      for (const b of all) {
        if (!r.going && b.going) ((r.going = b.name), (r.trip = b.trip));
        if (b.name === r.going && b.fading === "out" && !r.fadedAt) r.fadedAt = b.at;
        if (b.name === r.going && b.home) r.gone = true;
        if (was.get(b.name) && !b.home && !r.came) ((r.came = b.name), (r.cameAt = b.at), (r.fadedIn = b.fading === "in"));
        was.set(b.name, b.home);
      }
      if (!r.gone || !r.came) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    // One turn now, then none for ten minutes.
    w.__townTurns(600_000);
  });
  const rot = () => page.evaluate(() => (window as unknown as { __rot: { going: string | null; fadedAt: string | null; trip: string | null; gone: boolean; came: string | null; cameAt: string | null; fadedIn: boolean; out: number[] } }).__rot);
  await expect.poll(async () => (await rot()).going, { message: "one starts home", timeout: 5000 }).not.toBeNull();
  await expect.poll(async () => (await rot()).gone && !!(await rot()).came, { message: "it gets home and another comes out", timeout: 60_000 }).toBe(true);
  const r = await rot();
  const all = await bots();
  const goer = all.find((b) => b.name === r.going)!;
  // It faded out at its door (a sidekick's boss's home, a pawn's the Colosseum's gate: where it was headed), and it's gone.
  expect(r.fadedAt, "it fades where it was headed").toBe(r.trip);
  const [dc, dr] = goer.door.split(",").map(Number) as [number, number];
  const [fc, fr] = r.fadedAt!.split(",").map(Number) as [number, number];
  expect(Math.abs(fc - dc) <= 1 && Math.abs(fr - dr) <= 1, `${goer.name} faded at ${r.fadedAt}, its door ${goer.door}`).toBe(true);
  expect(goer.home).toBe(true);
  // The one home longest came out, fading in at its own door, as the other got home; ten in the world all along.
  expect(r.came).toBe(next.name);
  expect(r.fadedIn).toBe(true);
  const [cc, cr] = r.cameAt!.split(",").map(Number) as [number, number];
  const [nc, nr] = next.door.split(",").map(Number) as [number, number];
  expect(Math.abs(cc - nc) <= 1 && Math.abs(cr - nr) <= 1, `${next.name} came out at ${r.cameAt}, its door ${next.door}`).toBe(true);
  expect(new Set(r.out)).toEqual(new Set([10]));
  // It walks to the square and stays there.
  await expect.poll(async () => (await bots()).find((b) => b.name === next.name)!, { message: "it reaches the square", timeout: 40_000 }).toMatchObject({ trip: null, moving: false, inSquare: true });
  expect(errors).toEqual([]);
});

// The arrow keys (Eric, Nov 4; docs/areas/town-square.md, "Arrow keys"): hold ArrowUp and you walk up the town, and the on-screen up key
// lights while it's held; the on-screen down arrow walks you back the same way (WASD does what the arrows do); a release stops you.
test("a home's door (Eric, Nov 5): a tap on Folio's house walks you to the square before its door; from there, the up arrow into it opens its card", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await page.waitForTimeout(800); // (the first walk settles)
  const name = "Folio's Folded House";
  const card = page.getByRole("dialog", { name, exact: true });
  // Its lot is columns 25 to 28, rows 17 to 19: the square before its door is (26, 16) (or one either side, if someone stands there). (The
  // camera glides there first, as a chip would; Folio strolling in front of his house may take the tap: his card is closed and the house
  // tapped again: helpers.ts tapInTown.)
  await tapInTown(page, "home", "folio", card);
  await expect.poll(async () => { const [c, r] = await you(page); return r === 16 && Math.abs(c - 26) <= 1; }, { message: "before its door", timeout: 30_000 }).toBe(true);
  await page.waitForTimeout(600);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  // Up into the house: you stay where you are and its card asks, as a tap on it would.
  const at = await you(page);
  await page.keyboard.down("ArrowUp");
  await expect(card, "the up arrow against the house opens its card").toBeVisible({ timeout: 5000 });
  await page.keyboard.up("ArrowUp");
  expect(await you(page), "you didn't walk into it").toEqual(at);
  expect(errors, "no page or console errors").toEqual([]);
});

test("the arrow keys: holding ArrowUp walks you up and the up key lights while it's held; the on-screen down arrow walks you back; a release stops you", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await page.waitForTimeout(800); // (the first walk settles)
  const up = page.locator(".town-key-up");
  // (The street town's start is just below the fountain; move onto a clear lane up to the gate before holding up: column 24, or 25
  // if someone stands there. Nov 13; Jan 2: with two more sidekicks in the town a bot stood at 24, 28, and you walk around people, never through.)
  // (The walks under way end first: one that ended in the lane after it was picked stopped you at its third square. Jan 2, main's run 53252246412.)
  await page.evaluate(() => (window as unknown as { __townStill: () => void }).__townStill());
  await expect.poll(() => page.evaluate(() => (window as unknown as { __townBots: () => { moving: boolean }[] }).__townBots().some((b) => b.moving)), { message: "nobody walking", timeout: 30_000 }).toBe(false);
  const lane = await page.evaluate(() => {
    const w = window as unknown as { __townBots: () => { at: string }[]; __townWalk: (s: readonly [number, number]) => boolean };
    const taken = new Set(w.__townBots().map((b) => b.at));
    const c = [24, 25].find((c) => [25, 26, 27, 28, 29].every((r) => !taken.has(`${c},${r}`))) ?? 24;
    w.__townWalk([c, 25]);
    return c;
  });
  await expect.poll(() => you(page), { message: "onto the clear lane", timeout: 10_000 }).toEqual([lane, 25]);
  const [, r0] = await you(page);
  await page.keyboard.down("ArrowUp");
  await expect(up, "the key lights while it's held").toHaveClass(/\bon\b/);
  await expect.poll(async () => (await you(page))[1], { message: "holding up walks you up", timeout: 8000 }).toBeGreaterThanOrEqual(r0 + 3);
  await page.keyboard.up("ArrowUp");
  await expect(up, "and goes dark on release").not.toHaveClass(/\bon\b/);
  await page.waitForTimeout(900); // (the step in progress ends)
  const stopped = await you(page);
  await page.waitForTimeout(600);
  expect(await you(page), "stops on release").toEqual(stopped);

  // The on-screen down arrow, held with a finger (a mouse here): it walks you back the way you came, and it lights while held.
  // (The Colosseum's wall stops an upward walk a few squares on, so the way back is the open one.)
  const down = page.locator(".town-key-down");
  const [, r1] = await you(page);
  const b = (await down.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await expect(down).toHaveClass(/\bon\b/);
  await expect.poll(async () => (await you(page))[1], { message: "the on-screen down arrow walks you down", timeout: 8000 }).toBeLessThanOrEqual(r1 - 2);
  await page.mouse.up();
  await expect(down).not.toHaveClass(/\bon\b/);
  expect(errors, "no page or console errors").toEqual([]);
});
