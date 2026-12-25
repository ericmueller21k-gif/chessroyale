import { expect } from "@playwright/test";
import { APP_CACHE, FRONT_DOOR } from "@chessroyale/core";
import { asSignedIn, pickMode, soloFromHome, test } from "./helpers.ts";

test.describe(() => {
  test.use({ serviceWorkers: "allow" }); // (the test is about the service worker: it registers and precaches the engine)
  test("installable: manifest, icons and a service worker that precaches the engine", async ({ page, request }) => {
    await page.goto("/");
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");
    const manifest = await (await request.get(href!)).json();
    expect(manifest.display).toBe("standalone");
    for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
    expect((await request.get("/icons/apple-touch-icon.png")).ok()).toBe(true);
    const sw = await (await request.get("/sw.js")).text();
    expect(sw).toContain("/engine/stockfish-19-lite-single.wasm");
    // Pictures and the demo video aren't precached (Nov 10, phone load): pictures are kept when first shown, the video streams.
    const files = JSON.parse(/const FILES = (\[.*?\]);/s.exec(sw)![1]!) as string[];
    expect(files.filter((f) => /\.(png|jpe?g|webp|gif|mp4|webm)$/.test(f))).toEqual([]);
    await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())), { timeout: 10_000 }).toBe(true);
    // A file outside /assets/ is kept with its contents' hash (Nov 10), so the next version copies it instead of downloading it again.
    const hashes = JSON.parse(/const HASHES = (\{.*?\});/s.exec(sw)![1]!) as Record<string, string>;
    const wasm = "/engine/stockfish-19-lite-single.wasm";
    expect(hashes[wasm]).toMatch(/^[0-9a-f]{12}$/);
    await expect.poll(() => page.evaluate(async (f) => (await caches.match(f))?.headers.get("x-brc-hash") ?? null, wasm), { timeout: 30_000 }).toBe(hashes[wasm]);
  });
});

test("Settings' first section is THE APP (Eric, Nov 20: 'in the settings ... somewhere near the top'): always shown; a browser with no install offer greys Install app and says how", async ({ page }, info) => {
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.locator(".fd-settings .fd-label").first()).toHaveText("THE APP");
  const install = page.locator(".install-card").getByRole("button", { name: "Install app" });
  await expect(install).toBeVisible();
  // (Playwright's browser never offers an install: the button greyed, the line says how: the phone project is an iPhone.)
  await expect(install).toBeDisabled();
  await expect(page.locator(".install-card .install-text")).toContainText(info.project.name === "phone" ? "Add to Home Screen" : "Chrome or Edge");
});

test.describe("never waiting for good (Dec 3, the app audit: review/fable-app's load.cjs and chunk-fail.cjs)", () => {
  test.use({ serviceWorkers: "allow" });

  test("a return visit on a connection that has stopped answering: the kept app opens, and home shows", { tag: "@phone-only" }, async ({ page, context }) => {
    await page.goto("/");
    await page.locator(".fd-home").waitFor();
    await expect.poll(() => page.evaluate(async () => !!navigator.serviceWorker.controller && !!(await caches.match("/"))), { timeout: 30_000 }).toBe(true);
    // (Silence: the page and every API request are taken and never answered, the service worker's own request for the page included.)
    await context.route((url) => url.pathname === "/" || url.pathname.startsWith("/api/"), () => undefined);
    const t = Date.now();
    await page.reload({ waitUntil: "commit", timeout: 20_000 });
    await page.locator(".fd-home").waitFor({ timeout: 20_000 });
    // (APP_CACHE.pageWaitMs, 3 s, then FRONT_DOOR.splashWaitMs, 4 s: home in about 8 s on a fast machine; before, nothing in 30 s.)
    const took = Date.now() - t;
    expect(took, "the silence held the page for its wait (the service worker's request taken too)").toBeGreaterThanOrEqual(APP_CACHE.pageWaitMs);
    expect(took).toBeLessThan(15_000);
    await context.unrouteAll({ behavior: "ignoreErrors" });
  });
});

test.describe("never waiting for good, no service worker (a first visit, before it keeps the files)", () => {
  test.use({ serviceWorkers: "block" });
  // (Try again fetches the file again in a newer browser; an older one keeps the failure, so the tap loads the page again. The second case
  // takes that way in every browser: the file fails until the page is asked for again. Dec 23: that landed on home, the battle gone.)
  for (const again of ["the file fetched again", "the page loaded again"] as const) test(`the match's screens that won't load say so, never reloading to home by themselves, and Try again brings the battle in (${again})`, { tag: "@phone-only" }, async ({ page }) => {
    let failing = true;
    await page.route(/\/assets\/game-screens-.*\.js$/, (r) => (failing ? r.abort("connectionreset") : r.continue()));
    let loads = 0;
    // (Documents only, as problems.spec's town check: since Dec 3 (#1216) the front door writes each page's history step as it draws, in
    // place on the first one, and Playwright's framenavigated fires for a replaceState too. The check is the same: no reload.)
    page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && ++loads > 1 && (failing = false)));
    await page.goto("/");
    await page.locator(".fd-home").waitFor();
    await pickMode(page);
    await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    const box = page.getByRole("dialog", { name: "Bot level" });
    const ok = box.getByRole("button", { name: "OK", exact: true });
    if (await ok.isDisabled()) await box.getByRole("radio", { name: /^Medium/ }).click();
    await ok.click();
    const notice = page.getByRole("alert").filter({ hasText: "This screen didn't load" });
    await expect(notice).toBeVisible({ timeout: 30_000 });
    expect(loads, "no reload").toBe(1);
    if (again === "the file fetched again") failing = false;
    await notice.getByRole("button", { name: "Try again" }).click();
    await expect(notice).toHaveCount(0, { timeout: 30_000 });
    // (The battle asked for, on its board.)
    await expect(page.locator(".board-area .board-wrap").first()).toBeVisible({ timeout: 40_000 });
    await expect(box, "the Bot level isn't asked for again").toHaveCount(0);
    if (again === "the page loaded again") expect(loads, "loaded again by the tap, once").toBe(2);
  });

  test("solo's code won't load (Dec 23): home says so, and the next PLAY loads the page again and starts the battle", { tag: "@phone-only" }, async ({ page }) => {
    // (It fails until the page is asked for again, as in a browser that keeps a failed file: every PLAY said the same line for good.)
    let loads = 0;
    page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++));
    await page.route(/\/assets\/solo-[^/]*\.js$/, (r) => (loads === 1 ? r.abort("connectionreset") : r.continue()));
    await page.goto("/");
    await page.locator(".fd-home").waitFor();
    await soloFromHome(page);
    await expect(page.getByText("Couldn't load the game. Check your connection and try again.")).toBeVisible({ timeout: 30_000 });
    expect(loads, "no reload by itself").toBe(1);
    await soloFromHome(page);
    await expect(page.locator(".board-area .board-wrap").first()).toBeVisible({ timeout: 40_000 });
    expect(loads, "loaded again by the tap, once").toBe(2);
  });

  // (Dec 24, a review: the tap did nothing, nor did any tap after it. The words are a file of their own since the languages.)
  // (An older browser, CI's and Safari, keeps a failed file and never asks for it again: Try again did nothing there. The second case is
  // that browser in any browser: the file's own address stays failed.)
  for (const kept of [false, true]) test(`a sheet whose words won't load (Dec 24) says so over the screen, closes, says so at the next tap too, and Try again opens it, never loading the page again except as stale.ts does${kept ? " (a browser that keeps a failed file)" : ""}`, { tag: "@phone-only" }, async ({ page }) => {
    await asSignedIn(page, "words");
    let failing = true;
    await page.route(/\/assets\/english-coins-[^/]*\.js/, (r) => (failing || (kept && r.request().url().endsWith(".js")) ? r.abort("connectionreset") : r.continue()));
    let loads = 0;
    page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++));
    await page.goto("/settings");
    const notice = page.getByRole("dialog", { name: "This screen didn't load" });
    await page.locator(".settings-purchases").click();
    await expect(notice).toContainText("Check your connection and try again.", { timeout: 30_000 });
    await expect(page.locator(".fd-settings h1"), "the screen under it stays").toBeVisible();
    await notice.getByRole("button", { name: "Close" }).click();
    await expect(notice).toHaveCount(0);
    await page.locator(".settings-purchases").click();
    await expect(notice).toBeVisible({ timeout: 30_000 });
    // (Still not loading, by a tap or as the connection comes back: it says so again. The page loaded again, under a live 1 v 1 too.)
    const again = notice.getByRole("button", { name: "Try again" });
    for (const retry of [() => again.click(), () => page.evaluate(() => void dispatchEvent(new Event("online")))]) {
      await Promise.all([page.waitForResponse("**/version.json"), retry()]);
      await expect(again).toBeEnabled();
      expect(loads, "no reload").toBe(1);
    }
    failing = false;
    await again.click();
    await expect(page.locator(".purchases-sheet")).toBeVisible({ timeout: 30_000 });
    await expect(notice).toHaveCount(0);
    expect(loads, "no reload").toBe(1);
  });

  test("the Welcome Chest's page won't load (Dec 24): it says so, and a Try again that fails too loads the page again", { tag: "@phone-only" }, async ({ page }) => {
    // (An older browser: the file stays failed until the page loads again. Try again did nothing there.)
    let failing = true;
    await page.route(/\/assets\/ChestPage-[^/]*\.js/, (r) => (failing ? r.abort("connectionreset") : r.continue()));
    let loads = 0;
    page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++));
    await page.goto("/?chest=earned");
    const notice = page.getByRole("dialog", { name: "This screen didn't load" });
    await expect(notice).toBeVisible({ timeout: 30_000 });
    expect(loads, "no reload by itself").toBe(1);
    await Promise.all([page.waitForEvent("load"), notice.getByRole("button", { name: "Try again" }).click()]);
    failing = false;
    await expect(notice.or(page.locator(".crate-page")).first()).toBeVisible({ timeout: 30_000 });
    expect(loads, "one reload, by the tap").toBe(2);
  });

  test("words that won't load after a deploy (Dec 24) aren't taken from the newer build", { tag: "@phone-only" }, async ({ page }) => {
    await asSignedIn(page, "deploy");
    const again: string[] = [];
    page.on("request", (r) => void (r.url().includes("?again=") && again.push(r.url())));
    let failed = 0;
    await page.route(/\/assets\/english-coins-[^/]*\.js/, (r) => (failed++, r.abort("connectionreset")));
    await page.route("**/version.json", async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, json: { ...((await res.json()) as object), version: "another-build" } });
    });
    await page.goto("/settings");
    const heard = page.waitForResponse("**/version.json");
    await page.locator(".settings-purchases").click();
    await heard;
    await page.waitForTimeout(500);
    expect(failed).toBeGreaterThan(0);
    expect(again).toEqual([]);
  });

  test("Chess Town's words won't load (Dec 24): it says so, and the back gesture still asks and leaves", { tag: "@phone-only" }, async ({ page }) => {
    await page.route(/\/assets\/english-town-[^/]*\.js/, (r) => r.abort("connectionreset"));
    await page.goto("/");
    await page.locator(".fd-town").click();
    await expect(page.getByRole("alert").filter({ hasText: "This screen didn't load" })).toBeVisible({ timeout: 30_000 });
    await page.goBack();
    const ask = page.getByRole("alertdialog", { name: "Leave Chess Town?" });
    await expect(ask).toContainText("You'll head back to the main menu.");
    await ask.getByRole("button", { name: "Leave", exact: true }).click();
    await expect(page.locator(".fd-home")).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/");
  });

  test("a screen whose styles alone won't load (Dec 22) says so as one whose code won't, and Try again opens it with them", { tag: "@phone-only" }, async ({ page }) => {
    let failing = true;
    let refused = 0;
    await page.route(/\/assets\/DungeonTokens-[^/]*\.css$/, (r) => (failing ? (refused++, r.abort("connectionreset")) : r.continue()));
    let loads = 0;
    page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++));
    await page.goto("/dungeon-tokens");
    const notice = page.getByRole("alert").filter({ hasText: "This screen didn't load" });
    await expect(notice).toContainText("Check your connection and try again.", { timeout: 30_000 });
    await expect(page.locator(".dt-root")).toHaveCount(0);
    expect(refused).toBeGreaterThan(0);
    failing = false;
    await notice.getByRole("button", { name: "Try again" }).click();
    await expect(page.locator(".dt-root")).toBeVisible({ timeout: 30_000 });
    await expect(notice).toHaveCount(0);
    // (Its own style file is in: the maze's box is a size container. And the same page, never loaded again.)
    expect(await page.locator(".dt-root").evaluate((e) => getComputedStyle(e).containerName)).toBe("dungeon");
    expect(loads, "no reload").toBe(1);
  });

  // (The town's and the Colosseum's pages, Dec 22: an empty page for a failed code file, no look for a failed style file.)
  for (const { name, path, file, screen } of [
    { name: "Chess Town", path: "/town?sky=day", file: "[Tt]own", screen: ".town-screen" },
    { name: "the Colosseum", path: "/colosseum", file: "Colosseum", screen: ".col-screen .col-bar" },
  ] as const)
    for (const kind of ["js", "css"] as const)
      test(`${name}'s ${kind === "js" ? "code" : "styles alone"} won't load (Dec 22): it says so, and Try again opens it`, { tag: "@phone-only" }, async ({ page }) => {
        test.setTimeout(90_000);
        let failing = true;
        let refused = 0;
        await page.route(new RegExp(`/assets/${file}-[^/]*\\.${kind}$`), (r) => (failing ? (refused++, r.abort("connectionreset")) : r.continue()));
        let loads = 0;
        page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++));
        await page.goto(path);
        const notice = page.getByRole("alert").filter({ hasText: "This screen didn't load" });
        await expect(notice).toContainText("Check your connection and try again.", { timeout: 30_000 });
        await expect(page.locator(screen)).toHaveCount(0);
        expect(refused).toBeGreaterThan(0);
        expect(loads, "no reload").toBe(1);
        failing = false;
        await notice.getByRole("button", { name: "Try again" }).click();
        await expect(page.locator(screen)).toBeVisible({ timeout: 40_000 });
        await expect(notice).toHaveCount(0);
        // (Its own style file is in.)
        expect(await page.locator(screen).evaluate((e) => getComputedStyle(e).display)).toBe("flex");
        // (A code file an older browser won't ask for twice comes with the page loaded again by the tap: stale.ts.)
        if (kind === "css") expect(loads, "no reload").toBe(1);
      });

  // (Dec 24, seen live seconds after a deploy: a file's name answered with the app's page. Both stayed on their line until a tap. The app's
  // styles, Dec 24: it was drawn without them, and stayed so. The last is a screen's file in a browser that keeps a failed file, Safari and CI's: the page loads again once, at the address it was on.)
  for (const { name, file, says, kept, loads } of [
    { name: "the app's script", file: /\/assets\/index-[^/]*\.js$/, says: "Couldn't load the game.", kept: false, loads: [2, 2] },
    { name: "the app's styles", file: /\/assets\/index-[^/]*\.css$/, says: "Couldn't load the game.", kept: false, loads: [2, 2] },
    { name: "a screen's file", file: /\/assets\/Handbook-[^/]*\.js/, says: "This screen didn't load", kept: false, loads: [1, 2] },
    { name: "a screen's file, in a browser that keeps a failed one,", file: /\/assets\/Handbook-[^/]*\.js/, says: "This screen didn't load", kept: true, loads: [2, 2] },
  ])
    for (const back of [true, false])
      test(`${name} answered with the app's page (a deploy half way): ${back ? "right again seconds later, the page gets itself right with no tap" : "never right, loaded again once and no loop"}`, { tag: "@phone-only" }, async ({ page }) => {
        let first = 0;
        let seen = 0;
        page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && seen++));
        await page.route(file, (r) => {
          first ||= Date.now();
          return back && Date.now() - first > 3_000 && !(kept && seen === 1) ? r.continue() : r.fulfill({ status: 200, headers: { "content-type": "text/html; charset=utf-8", "x-content-type-options": "nosniff" }, body: "<!doctype html><title>HunChess</title>" });
        });
        await page.goto("/privacy");
        await expect(page.getByText(says)).toBeVisible({ timeout: 30_000 });
        if (back) await expect(page.getByRole("heading", { name: /Handbook/ }).first()).toBeVisible({ timeout: 25_000 });
        else {
          await page.waitForTimeout(4 * FRONT_DOOR.loadAgainMs);
          await expect(page.getByText(says)).toBeVisible();
        }
        expect(seen, "the page's loads").toBeGreaterThanOrEqual(loads[0]!);
        expect(seen, "the page's loads").toBeLessThanOrEqual(loads[1]!);
      });

  test("cut off while a screen loads (Dec 22): it says so, and back online it loads by itself, no tap", async ({ page, context }) => {
    let failing = true;
    await page.route(/\/assets\/Handbook-[^/]*\.js/, (route) => (failing ? route.abort() : route.fallback()));
    await page.goto("/handbook");
    const notice = page.getByRole("alert").filter({ hasText: "This screen didn't load" });
    await expect(notice).toBeVisible({ timeout: 30_000 });
    await context.setOffline(true);
    await expect(notice.getByRole("button", { name: "Try again" })).toBeEnabled();
    failing = false;
    await context.setOffline(false);
    await expect(notice).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: /Handbook/ }).first()).toBeVisible();
  });
});
