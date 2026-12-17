import { expect, type Page } from "@playwright/test";
import { BOARD_SEL, matchScreens, named, test, pickMode } from "./helpers.ts";

/**
 * The computer's live window at the top of the home's play column (DECISIONS.md, "The live window"): a bot match
 * played back from a recording ("Bot match"), or a real match when one is running ("Live", no "Bot match").
 */
const desktop = () => test.info().project.name === "desktop";
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/**
 * No real match in the live line (other tests' matches would otherwise be shown): the window plays a bot match. (By
 * path: the live line's request carries the global chat's query.)
 */
const noRealMatch = (p: Page) =>
  p.route((u) => u.pathname === "/api/live", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, featured: null } });
  });

/** Move, capture and castling sounds played so far (window.__soundLog, from sound.ts). */
const knocks = (p: Page) => p.evaluate(() => ((window as any).__soundLog as string[]).filter((l) => /^(move|capture|castle):/.test(l)));

test("computer: a bot match plays in the live window above the buttons, labeled as one, silent; light on the page; none below 1280 px or on a phone", async ({ page }) => {
  await named(page, "Watcher");
  await page.addInitScript(() => ((window as any).__soundLog = []));
  if (!desktop()) {
    // A phone (Eric, Oct 12: "it shouldn't be on mobile"): no window, no board, the replays aren't even fetched, and
    // nothing knocks. Not even a phone or tablet whose screen is a computer's width (a touch screen, no mouse).
    let fetched = false;
    page.on("request", (r) => r.url().includes("/replays/") && (fetched = true));
    for (const size of [null, { width: 1366, height: 1024 }]) {
      if (size) await page.setViewportSize(size);
      await page.goto("/");
      await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
      await page.waitForTimeout(size ? 1500 : 12_000);
      await expect(page.locator(".fd-livewin")).toHaveCount(0);
      await expect(page.locator(".board-wrap")).toHaveCount(0);
      expect(fetched).toBe(false);
      expect(await knocks(page)).toEqual([]);
    }
    return;
  }
  test.setTimeout(2 * 60_000);
  await noRealMatch(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page.locator(".fd-livewin")).toHaveCount(0);
  for (const [w, h] of [
    [1280, 800],
    [1440, 900],
    [1280, 680],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    const win = page.getByRole("region", { name: "Bot match, a recording" });
    await expect(win).toBeVisible();
    await expect(win.locator(".fd-livewin-tag")).toHaveText(/Bot match/i);
    await expect(win.locator(".fd-livewin-mode")).toHaveText("Crowd · 50 v 50");
    await expect(win.locator(".fd-livewin-line")).toHaveText(/crowd: |Final · .+ plays |wins · 1st |A draw|A new match is starting/);
    // A square board, as big as the room allows, inside the window; the window above the RANKED row, level with the
    // top of your card; the column's foot (the Boss raid card, under PLAY: Eric, Oct 19) level with the card's.
    const box = (await win.boundingBox())!;
    const board = (await win.locator(".board-wrap").boundingBox())!;
    expect(Math.abs(board.width - board.height), `${w}x${h}`).toBeLessThan(2);
    // (230 at 800 px tall: home's options panel is always there from the first view, Oct 25, so the board is about 238.)
    expect(board.width, `${w}x${h}`).toBeGreaterThan(h >= 800 ? 230 : 150);
    expect(board.x).toBeGreaterThanOrEqual(box.x);
    expect(board.x + board.width).toBeLessThanOrEqual(box.x + box.width + 0.5);
    const card = (await page.locator(".fd-hero").boundingBox())!;
    expect(Math.abs(box.y - card.y)).toBeLessThan(2);
    const ranked = (await page.getByRole("radiogroup", { name: "RANKED" }).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(ranked.y);
    // (The column's last card: Auto chess, under the Boss raid card, Oct 24.)
    const foot = (await page.locator(".rd-card").last().boundingBox())!;
    expect(Math.abs(foot.y + foot.height - (card.y + card.height)), `${w}x${h}: the column's foot`).toBeLessThan(12);
    // Its words fit on their lines (cut short with "…" at worst, never spilling out).
    for (const sel of [".fd-livewin-head", ".fd-livewin-line"]) {
      const over = await win.locator(sel).evaluate((el) => el.getBoundingClientRect().right - el.parentElement!.getBoundingClientRect().right);
      expect(over, sel).toBeLessThanOrEqual(0.5);
    }
    expect(await sideways(page)).toBe(0);
  }
  // Light on the page: a move changes about every 6-9 s; over two changes nothing piles up (nodes, animations, timers).
  // And silent (Eric, Oct 12): with the sound on and unlocked by a tap, its moves make no sound.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const win = page.getByRole("region", { name: "Bot match, a recording" });
  await expect(win).toBeVisible();
  await win.click();
  await expect.poll(() => page.evaluate(() => (window as any).__soundLog !== undefined)).toBe(true);
  const look = () =>
    page.evaluate((squares) => ({
      nodes: document.getElementsByTagName("*").length,
      animations: document.getAnimations().length,
      fen: (document.querySelector(`.fd-livewin ${squares}`)?.innerHTML.length ?? 0) > 0,
    }), BOARD_SEL.squares);
  // (Counted once the match's code is in, as home loads it a moment after it shows: its pieces add their own preload tags to the head,
  // Dec 11, match-load.ts, which isn't the live window piling up.)
  await matchScreens(page);
  const first = await look();
  const line0 = await win.locator(".fd-livewin-line").textContent();
  const meta0 = await win.locator(".fd-livewin-meta").textContent();
  await expect.poll(async () => `${await win.locator(".fd-livewin-meta").textContent()} ${await win.locator(".fd-livewin-line").textContent()}`, { timeout: 25_000 }).not.toBe(`${meta0} ${line0}`);
  const line1 = await win.locator(".fd-livewin-line").textContent();
  const meta1 = await win.locator(".fd-livewin-meta").textContent();
  await expect.poll(async () => `${await win.locator(".fd-livewin-meta").textContent()} ${await win.locator(".fd-livewin-line").textContent()}`, { timeout: 25_000 }).not.toBe(`${meta1} ${line1}`);
  await page.waitForTimeout(1000);
  const later = await look();
  expect(later.fen).toBe(true);
  expect(later.nodes - first.nodes).toBeLessThan(40);
  expect(later.animations).toBeLessThanOrEqual(first.animations + 2);
  expect(await knocks(page)).toEqual([]);
});

test("computer: a real match running shows in the live window as Live (no Bot match label), with the crowd's votes; back to a bot match after", async ({ page, browser }) => {
  test.skip(!desktop(), "the computer's home");
  test.setTimeout(3 * 60_000);
  // Someone plays: PLAY (Crowd), the bots fill after 8 s.
  const player = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await named(player, "Real Rita");
  // (`?debug`: her match on `window`, for its code and phase.)
  await player.goto(`/?debug&pool=livewin-${Date.now().toString(36)}`);
  await pickMode(player);
  await player.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(player.locator(".fd-seats")).toBeVisible();
  // (Her match alone in the window, `?watch=` (a test switch): the window shows the matchmade match with the most people, and
  // another spec's on this server (lobby-chat's, two people) took it on main's run 44396356591, the line flipping between theirs.)
  await expect.poll(() => player.evaluate(() => (window as any).match?.code ?? "")).not.toBe("");
  const lobby: string = await player.evaluate(() => (window as any).match.code);
  await named(page, "Watcher");
  // (The switch back is the window's: a route takes the real match off the live line on cue.)
  let hide = false;
  await page.route((u) => u.pathname === "/api/live", async (route) => {
    const url = new URL(route.request().url());
    url.searchParams.set("watch", lobby);
    // (The route's fetch is Node's, on a connection of its own: never a kept-alive one the local server is closing, which came back
    // ECONNRESET on main run 43478703204. playwright.config.ts, noIdleReuse.)
    const res = await route.fetch({ url: url.href });
    const body = await res.json();
    await route.fulfill({ response: res, json: hide ? { ...body, featured: null } : body });
  });
  await page.goto("/");
  const real = page.getByRole("region", { name: "Live match" });
  await expect(real).toBeVisible({ timeout: 60_000 });
  await expect(real.locator(".fd-livewin-tag")).toHaveText(/Live/);
  await expect(page.getByText("Bot match", { exact: false })).toHaveCount(0);
  // The first move: the crowd's votes on it, once her match has played it (its pace is the match's: the pre-game votes, a round).
  await expect.poll(() => player.evaluate(() => (window as any).match?.phase.kind), { timeout: 120_000 }).toBe("reveal");
  await expect(real.locator(".fd-livewin-line")).toHaveText(/^(White|Black)'s crowd: \S+ \d+/, { timeout: 15_000 });
  await expect(real.locator(".fd-livewin-meta")).toHaveText(/^Move \d+ · \d+ left$/);
  await expect(real.locator(".board-wrap piece").first()).toBeVisible();
  hide = true;
  await expect(page.getByRole("region", { name: "Bot match, a recording" })).toBeVisible({ timeout: 15_000 });
  await player.close();
});
