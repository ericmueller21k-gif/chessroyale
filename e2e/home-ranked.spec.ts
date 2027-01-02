import { expect, type Page } from "@playwright/test";
import { LADDER, LEAVES, PLAYER_COUNTS, RANKED_1V1, rankView } from "@chessroyale/core";
import { localSql, named, openBossRaid, switchesOff, test, watchFor, pickMode } from "./helpers.ts";

/**
 * Home's RANKED row and the Boss raid's own card and screen (Eric, Oct 16;
 * docs/decisions/2026-10-16-home-ranked-row-and-boss-raid.md): the row's three ranked modes, 1 v 1's queue, the card
 * opening the Boss raid screen and each of its choices reaching the flow it always had, and the hidden /bosses.
 */

const desktop = () => test.info().project.name === "desktop";
const run = Date.now().toString(36).slice(-5);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const box = async (p: Page, sel: string) => (await p.locator(sel).first().boundingBox())!;

test("the RANKED row: a label over 50 v 50, 1 v 1 and Squads, three equal buttons whole at every width; PLAY under it, then Chess Town's button, PLAY's size, then Other modes (a phone and a computer alike)", async ({ page }) => {
  await named(page, "Ranked");
  const widths = desktop() ? [[1280, 800], [1024, 768]] : [[320, 640], [360, 740], [390, 844]];
  for (const [w, h] of widths) {
    await page.setViewportSize({ width: w!, height: h! });
    await page.goto("/");
    const row = page.getByRole("radiogroup", { name: "RANKED" });
    await expect(row).toBeVisible();
    // Every text, exactly.
    await expect(page.locator(".fd-ranked .fd-label")).toHaveText("RANKED");
    await expect(row.getByRole("radio")).toHaveText(["50 v 50Crowd chess", "1 v 1Classic chess", "Squads8 squads of 4"]);
    const card = page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true });
    await expect(card).toHaveText("Chess Town");
    // The label sits right above the row; the three buttons are the same size, side by side, their words whole.
    const label = await box(page, ".fd-ranked .fd-label");
    const r = (await row.boundingBox())!;
    expect(label.y + label.height, `${w}`).toBeLessThanOrEqual(r.y + 1);
    expect(r.y - (label.y + label.height), `${w}`).toBeLessThan(12);
    // (Centered over the three buttons, Oct 24: the label's own text, its middle over the row's.)
    const labelMid = await page.locator(".fd-ranked .fd-label").evaluate((e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      const b = range.getBoundingClientRect();
      return b.x + b.width / 2;
    });
    expect(Math.abs(labelMid - (r.x + r.width / 2)), `${w}: RANKED centered over the row`).toBeLessThan(2);
    const buttons = await row.getByRole("radio").evaluateAll((els) =>
      els.map((e) => {
        const b = e.getBoundingClientRect();
        const sub = e.querySelector("span")!;
        return { x: b.x, w: b.width, h: b.height, spill: e.scrollWidth - e.clientWidth, subSpill: sub.scrollWidth - sub.clientWidth, font: parseFloat(getComputedStyle(sub).fontSize), lines: Math.round(e.scrollHeight / parseFloat(getComputedStyle(e).lineHeight)) };
      }),
    );
    for (const b of buttons) {
      expect(Math.abs(b.w - buttons[0]!.w), `${w}: equal widths`).toBeLessThan(1);
      expect(b.h, `${w}: a full tap target`).toBeGreaterThanOrEqual(44);
      expect(b.spill, `${w}: nothing cut`).toBeLessThanOrEqual(0);
      expect(b.subSpill, `${w}: the line under it whole`).toBeLessThanOrEqual(0);
      expect(b.font).toBeGreaterThanOrEqual(11);
    }
    expect(buttons.map((b) => b.x)).toEqual([...buttons.map((b) => b.x)].sort((a, b) => a - b));
    // Chess Town's button is PLAY's size and width (Eric, Nov 1), plus the Other modes heading's room since Nov 22: its words whole.
    const c = (await card.boundingBox())!;
    const play = (await page.getByRole("button", { name: "PLAY", exact: true }).boundingBox())!;
    expect(c.height - play.height, `${w}: Chess Town taller than PLAY by the Other modes heading's room (Nov 22)`).toBeGreaterThan(15);
    expect(Math.abs(c.width - play.width), `${w}: Chess Town as wide as PLAY`).toBeLessThan(0.5);
    expect(Math.abs(c.width - r.width), `${w}: full width`).toBeLessThan(2);
    // (Whole in the page's own font: while Archivo is loading, the fallback font's wider words can run past their box.)
    await page.evaluate(() => document.fonts.ready);
    expect(await card.locator(".fd-town-label").evaluate((e) => e.scrollWidth <= e.clientWidth + 0.5 && e.getBoundingClientRect().width <= e.closest("button")!.clientWidth), `${w}`).toBe(true);
    // The row, then PLAY, then Chess Town, then "Other modes" and its cards (Eric, Oct 19: chess first; Nov 1: Chess Town's
    // button under PLAY, the old Boss Arena card gone), on a phone and a computer alike.
    expect(play.y, `${w}`).toBeGreaterThan(r.y + r.height);
    expect(c.y, `${w}: Chess Town under PLAY`).toBeGreaterThanOrEqual(play.y + play.height);
    const solo = await box(page, ".rd-card");
    expect(solo.y, `${w}: the cards under Chess Town (no Other modes heading, Nov 22)`).toBeGreaterThanOrEqual(c.y + c.height);
    expect(await sideways(page), `${w}`).toBe(0);
  }
});

test("1 v 1: picked, your rank and what it is in the panel under the row, kept until the app reloads; PLAY queues at once (/1v1)", async ({ page }) => {
  await named(page, "Duel");
  await page.goto(`/?pool=home1v1-${test.info().project.name}-${run}`);
  await page.getByRole("radio", { name: /^1 v 1/ }).click();
  await expect(page.getByRole("radio", { name: /^1 v 1/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radiogroup", { name: "Matchmaking" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Party/ })).toHaveCount(0);
  // Your rank (the server's: a new account is in its placements) in the panel under the row, as the end page's row (Eric, Dec 13, mockup B):
  // the emblem, "Placement" and its bar, games played of five. (Was "Your rank: Placement 0/5" over "Win to climb, lose to drop".)
  await expect(page.locator(".fd-mode-panel")).toHaveText(/^Placement0 of 5 games$/);
  // (What 1 v 1 is: the line above PLAY, one line, since Nov 9.)
  await expect(page.locator(".fd-hint")).toHaveText("Ranked chess vs one player near your level");
  const row = (await page.getByRole("radiogroup", { name: "RANKED" }).boundingBox())!;
  const rank = (await page.locator(".fd-rank1v1").boundingBox())!;
  const play = (await page.getByRole("button", { name: "PLAY", exact: true }).boundingBox())!;
  expect(rank.y).toBeGreaterThanOrEqual(row.y + row.height);
  expect(rank.y + rank.height).toBeLessThanOrEqual(play.y);
  // (A reload is the app opening again: nothing picked, Eric, Oct 18.)
  await page.reload();
  await expect(page.getByRole("radio", { name: /^1 v 1/ })).toHaveAttribute("aria-checked", "false");
  await pickMode(page, "1 v 1");
  expect(await sideways(page)).toBe(0);
  // PLAY: the 1 v 1 queue at once (startRanked1v1), its address /1v1; Cancel is home.
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.locator(".dv-st-finding")).toContainText("Finding opponent");
  expect(new URL(page.url()).pathname).toBe("/1v1");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("radio", { name: /^1 v 1/ })).toHaveAttribute("aria-checked", "true");
});

test("1 v 1's rank line at its widest (a top tier with four-digit points, its emblem beside it) stays one whole line from 320 px", async ({ page }) => {
  test.skip(desktop(), "the phone's widths");
  await named(page, "Apex");
  await page.route("**/api/me*", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    const rank = rankView({ games: 40, ladder: RANKED_1V1.topFloor + 1234, place: 1 });
    if (body?.user) body.ranked1v1 = { ...(body.ranked1v1 ?? {}), rank };
    await route.fulfill({ response: res, json: body });
  });
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/?mode=1v1");
    const line = page.locator(".fd-rank1v1");
    await expect(line).toHaveText("Transcendent");
    await expect(page.locator(".fd-rank-plate [data-testid=es-now-rp]")).toHaveText("1,234 RP");
    await expect(page.locator(".fd-rank-words .re-box")).toHaveAttribute("data-emblem", "transcendent");
    expect(await line.evaluate((e) => e.scrollWidth - e.clientWidth), `${width}`).toBeLessThanOrEqual(0);
    expect((await line.boundingBox())!.height, `${width}: one line`).toBeLessThan(26);
    expect(await sideways(page), `${width}`).toBe(0);
  }
});

test("ranked's leave rules (L1): a lockout greys 1 v 1's PLAY with its countdown in the line above it, one line from 320 px; the delayed queue leaves PLAY on", async ({ page }) => {
  await named(page, "Dodger");
  // (The server's standing, faked: a dodge's lockout ending `lockFor` ms after the page asks, or the delayed queue.)
  let leaves: (() => Record<string, unknown>) | null = null;
  await page.route("**/api/me*", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    if (body?.user && leaves) body.leaves = leaves();
    await route.fulfill({ response: res, json: body });
  });
  const standing = { marks: 2, level: 2, lock: "dodge", delaySec: 0, nextDodge: { rp: 10, lockoutMin: 30 }, dodged: null };
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  const line = page.locator(".fd-go > .fd-hint");
  for (const width of desktop() ? [1280] : [390, 320]) {
    if (!desktop()) await page.setViewportSize({ width, height: 740 });
    leaves = () => ({ ...standing, lockedUntil: Date.now() + 4 * 60_000 + 30_000 });
    await page.goto("/?mode=1v1&nolanding");
    await expect(line).toHaveText(/^You left early: 1 v 1 opens in 4:[23]\d$/);
    await expect(play).toBeDisabled();
    const shown = await line.textContent();
    await expect.poll(() => line.textContent(), { timeout: 3_000 }).not.toBe(shown);
    const words = line.locator(".fd-leaves");
    expect(await words.evaluate((e) => e.scrollWidth - e.clientWidth), `${width}`).toBeLessThanOrEqual(0);
    expect((await words.boundingBox())!.height, `${width}: one line`).toBeLessThan(20);
    expect(await sideways(page), `${width}`).toBe(0);
  }
  // The widest line (the 24-hour lock, in hours) and the delayed queue's: one line too (at 320 px on a phone).
  for (const [make, text] of [
    [() => ({ ...standing, marks: 8, lock: "leaves", lockedUntil: Date.now() + 23 * 3_600_000 + 59 * 60_000 + 50_000 }), /^Too many leaves: 1 v 1 opens in 23:59:\d\d$/],
    [() => ({ ...standing, marks: 7, lock: null, lockedUntil: null, delaySec: 300 }), /^7 leaves in your last 20: \+5 min queue$/],
  ] as const) {
    leaves = make;
    await page.goto("/?mode=1v1&nolanding");
    await expect(line).toHaveText(text);
    const words = line.locator(".fd-leaves");
    expect(await words.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    expect((await words.boundingBox())!.height, "one line").toBeLessThan(20);
  }
  // Another mode's PLAY isn't locked.
  await page.getByRole("radio", { name: /^50 v 50/ }).click();
  await expect(play).toBeEnabled();
  // A lockout ending in 2 s: PLAY comes back on its own, the line 1 v 1's usual one.
  leaves = () => ({ ...standing, lockedUntil: Date.now() + 2_000 });
  await page.goto("/?mode=1v1&nolanding");
  await expect(play).toBeDisabled();
  await expect(play).toBeEnabled({ timeout: 6_000 });
  await expect(line).toHaveText("Ranked chess vs one player near your level");
  // The delayed queue: its line, PLAY on (the wait starts with the search).
  leaves = () => ({ ...standing, marks: 3, lock: null, lockedUntil: null, delaySec: 120 });
  await page.goto("/?mode=1v1&nolanding");
  await expect(line).toHaveText("3 leaves in your last 20: +2 min queue");
  await expect(play).toBeEnabled();
});

test("home's note after leaving a game shows once (Eric, Jan 1): three seconds on the screen or its X, and it's gone after a reload and after another screen; sooner, it's still there next time; a new leave shows a new one", async ({ page }) => {
  await named(page, "Leaver");
  // (The server's standing, faked: a leave made at `at`, the "You left" note's for its first half hour.)
  const clean = { marks: 0, level: 0, lock: null, lockedUntil: null, delaySec: 0, nextDodge: { rp: 10, lockoutMin: 5 }, dodged: null, lastAt: null };
  let at = Date.now() - 60_000;
  let fresh = true;
  await page.route("**/api/me*", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    if (body?.user) Object.assign(body, { leaves: { ...clean, marks: LEAVES.noteAt, delaySec: 120, lastAt: at, dodged: fresh ? { at, rp: 10 } : null }, modeLeaves: { crowd: clean, squads: clean } });
    await route.fulfill({ response: res, json: body });
  });
  const note = page.locator(".fd-notice");
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  const open = async () => {
    await page.goto("/?mode=1v1&nolanding");
    // (Your account is in: the line above PLAY reads from the same answer.)
    await expect(page.locator(".fd-go > .fd-hint")).toHaveText(/leaves in your last 20/);
  };
  const seen = () => expect.poll(() => page.evaluate((id) => (localStorage.getItem("hunchess.seenOnce") ?? "").includes(id), `leave:1v1:${at}`), { timeout: 15_000 }).toBe(true);
  const gone = async (why: string) => {
    await expect(play).toBeVisible();
    await page.waitForTimeout(500);
    await expect(note, why).toHaveCount(0);
  };

  // Reloaded before three seconds: still there. Then it's seen, and stays where it is, another mode picked too.
  await open();
  await expect(note).toHaveText(/You left before the game started: −10 RP/);
  await open();
  await expect(note).toBeVisible();
  const box = await note.boundingBox();
  await seen();
  await page.getByRole("radio", { name: /^50 v 50/ }).click();
  await page.waitForTimeout(1_000);
  expect(await note.boundingBox(), "nothing closes by itself, nothing moves").toEqual(box);
  await open();
  await gone("after a reload");
  // The same leave in other words (half an hour on): not a new notice.
  fresh = false;
  await open();
  await gone("the same leave, reworded");

  // A new leave: a new notice. Seen, then another screen and back: gone.
  [at, fresh] = [at + 1_000, true];
  await open();
  await expect(note).toBeVisible();
  await seen();
  await page.getByRole("button", { name: "Settings" }).first().click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.goBack();
  await gone("after another screen");

  // Its X at once: gone for good.
  at += 1_000;
  await open();
  await note.getByRole("button", { name: "Dismiss" }).click();
  await expect(note).toHaveCount(0);
  await open();
  await gone("after its X");
});

test("50 v 50's and Squads' ranks on home (R2, Dec 5): the line under your name reads the picked mode's rank; each mode's own leaves warn above PLAY, then lock it with a countdown, one line from 320 px", async ({ page }) => {
  await named(page, "Moder");
  // (The server's answer, faked: a Gold II 50 v 50 rank, Squads in placements; each mode's leave standing.)
  const gold = rankView({ games: 10, ladder: (2 * RANKED_1V1.divisions + 3) * RANKED_1V1.pointsPerDivision + 45 }, RANKED_1V1);
  const placing = rankView({ games: 1, ladder: null }, { ...RANKED_1V1, placements: { ...RANKED_1V1.placements, games: 3 } });
  const clean = { marks: 0, level: 0, lock: null, lockedUntil: null, delaySec: 0, nextDodge: { rp: 0, lockoutMin: 0 }, dodged: null };
  let modeLeaves: Record<string, unknown> = { crowd: clean, squads: clean };
  await page.route("**/api/me*", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    if (body?.user) Object.assign(body, { crowdRank: { rank: gold, games: 12, wins: 1, peak: gold }, squadsRank: { rank: placing, games: 1, wins: 0, peak: null }, modeLeaves });
    await route.fulfill({ response: res, json: body });
  });
  const sub = page.locator(".fd-hero-sub");
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  const line = page.locator(".fd-go > .fd-hint");
  await page.goto("/?mode=crowd&nolanding");
  await expect(sub).toHaveText("50 v 50 · Gold II – 45");
  await page.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio", { name: /^Squads/ }).click();
  await expect(sub).toHaveText("Squads · Placement 1/3");
  // (1 v 1 picked: its own rank, as ever.)
  await page.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio", { name: /^1 v 1/ }).click();
  await expect(sub).not.toContainText("·");
  // From LEAVES.noteAt marks: how many more lock it (PLAY on); at the lock, its countdown (PLAY greyed). Bots never lock.
  modeLeaves = { crowd: { ...clean, marks: LEAVES.lockAt - 2 }, squads: { ...clean, marks: LEAVES.lockAt, lock: "leaves", lockedUntil: Date.now() + 23 * 3_600_000 + 59 * 60_000 + 50_000 } };
  for (const width of desktop() ? [1280] : [390, 320]) {
    if (!desktop()) await page.setViewportSize({ width, height: 740 });
    await page.goto("/?mode=crowd&nolanding");
    await expect(line).toHaveText(`2 more leaves lock 50 v 50 for ${LEAVES.lockHours} h`);
    await expect(play).toBeEnabled();
    await page.goto("/?mode=squads&nolanding");
    await expect(line).toHaveText(/^Too many leaves: Squads opens in 23:59:\d\d$/);
    await expect(play).toBeDisabled();
    const words = line.locator(".fd-leaves");
    expect(await words.evaluate((e) => e.scrollWidth - e.clientWidth), `${width}`).toBeLessThanOrEqual(0);
    expect((await words.boundingBox())!.height, `${width}: one line`).toBeLessThan(20);
    expect(await sub.evaluate((e) => e.scrollWidth - e.clientWidth), `${width}: the rank line whole`).toBeLessThanOrEqual(0);
    expect(await sideways(page), `${width}`).toBe(0);
  }
  await page.goto("/?mode=crowd&nolanding");
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await expect(line).toHaveText(/^Start at once with \d+ bots$/);
  await expect(play).toBeEnabled();
});

test("the Boss raid screen (?mode=raid, every choice): each choice reaches its flow (a raid's queue, people only, a Solo raid, Boss alone's menu, a raid with friends); Back is home", async ({ page }) => {
  // (Its character select, the tiles and the stage: boss-select.spec.ts. Home's Boss Battle card opens the solo form:
  // home-layout.spec.ts.)
  test.setTimeout(2 * 60_000);
  await named(page, "Raider");
  const home = `/?debug&pool=raidscreen-${test.info().project.name}-${run}`;
  await page.goto(home);
  await openBossRaid(page);
  const main = page.getByRole("main");
  // The choices, in order, every word.
  await expect(main.locator(".rd-option")).toHaveText([
    /^Join a Boss BattleRandom boss · up to 50 players · bots after \d+ s$/,
    /^People onlyRandom boss · no bots · starts at 50, or 10 after \d+ s$/,
    "Play with botsYou and 49 bots · starts at once",
    "Boss aloneJust you vs a random boss",
    "Play with friendsMake a Boss Battle and share its code, or join one",
  ]);
  await expect(main.locator(".rd-about")).toHaveText("Up to 50 of you pick the crowd's moves together against a boss. The most popular pick is played.");
  await expect(main.locator(".bs-tile canvas.bs-art").first()).toBeVisible();
  for (const b of await main.locator(".rd-option").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await sideways(page)).toBe(0);

  // Join a raid: the raid's queue (Default); Cancel comes back to this screen.
  await main.getByRole("button", { name: /^Join a Boss Battle/ }).click();
  await expect(page.locator(".fd-queue-mode")).toHaveText("Boss Battle");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  // People only: the raid's queue without bots, still in this test's own pool after Cancel put the address back to "/"
  // (Nov 9: it went to the server's shared queue, meeting whatever other tests had left there).
  const peopleOnly = page.waitForRequest((r) => r.method() === "POST" && r.url().includes("/api/play?") && r.url().includes("type=botsoff"));
  await main.getByRole("button", { name: /^People only/ }).click();
  expect(new URL((await peopleOnly).url()).searchParams.get("pool")).toBe(`raidscreen-${test.info().project.name}-${run}`);
  await expect(page.locator(".fd-queue-mode")).toHaveText("Boss Battle · Bots off");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  // Boss alone: its menu, the difficulty and the boss picked on the tiles (here "?": a random one).
  await main.getByRole("button", { name: /^Boss alone/ }).click();
  const menu = page.getByRole("dialog", { name: "Boss alone" });
  await expect(menu.locator(".boss-row")).toHaveCount(1);
  await expect(menu.getByRole("button", { name: /Random boss/ })).toBeVisible();
  await expect(menu.getByText(/^Your rating/)).toBeVisible();
  await menu.getByRole("button", { name: "Close" }).click();
  // Play with friends: a raid's lobby (and joining one by code).
  await main.getByRole("button", { name: /^Play with friends/ }).click();
  const sheet = page.getByRole("dialog", { name: "Play with friends" });
  await expect(sheet.getByRole("button", { name: "Create a Boss Battle" })).toBeVisible();
  await expect(sheet.getByLabel("Lobby code")).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  // Back: home, the RANKED row.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("radiogroup", { name: "RANKED" })).toBeVisible();
  // Raid with bots: you and 49 bots, in your browser (Solo), against a boss. (Its queue shows for a moment only:
  // watched for from before the tap.)
  await openBossRaid(page);
  const solo = await watchFor(page, { queue: { selector: ".fd-queue-mode", text: /^Boss Battle · Solo$/ } });
  await main.getByRole("button", { name: /^Play with bots/ }).click();
  await expect.poll(async () => (await solo.seen()).queue, { timeout: 30_000 }).toBe(true);
});

test("the hidden /bosses opens the solo boss picker straight away (a player too); ?mode=raid opens the Boss raid screen", async ({ page }) => {
  await named(page, "Hidden");
  await page.goto("/bosses");
  const menu = page.getByRole("dialog", { name: "Choose your boss" });
  await expect(menu).toBeVisible();
  // The solo picker: its difficulty, not a raid's.
  await expect(menu.getByText(/^For your raid/)).toHaveCount(0);
  await expect(menu.locator(".boss-row")).toHaveCount(15);
  await menu.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await page.goto("/?mode=raid");
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("radiogroup", { name: "RANKED" })).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
});

test("Other modes under Chess Town (no heading since Nov 22): Boss Battle (the rotating boss faces), Auto chess (the army picture) and Events side by side at a third of the width each (Dec 3), the card's look; Auto chess opens /autochess, and its gear's Leave is home (no back button since Nov 8)", async ({ page }) => {
  // A player's home (this server lets everyone use the test switches, and so play Auto chess against people: hunchess.com's players can't yet).
  await switchesOff(page);
  await named(page, "Knight");
  await page.goto("/");
  const main = page.getByRole("main");
  const town = main.getByRole("button", { name: "Chess Town", exact: true });
  const solo = main.getByRole("button", { name: /^Boss Battle/ });
  const auto = main.getByRole("button", { name: /^Auto chess/ });
  await expect(auto).toHaveText(/^Auto chess$/);
  // Auto chess's picture is the drawn army (a canvas at its own size, with pixels on it), no longer the board's knight.
  await expect(auto.locator("svg.fd-knight")).toHaveCount(0);
  const army = auto.locator(".rd-face canvas");
  await expect(army).toBeVisible();
  expect(await army.evaluate((c: HTMLCanvasElement) => c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0)), "the army is drawn").toBe(true);
  // Boss Battle's picture is the rotating boss faces (from the old Boss Arena card), no longer the crown.
  await expect(solo.locator(".rd-face .rd-face-stack")).toHaveCount(1);
  await expect(solo.locator("svg.fd-crown")).toHaveCount(0);
  const at = async (l: import("@playwright/test").Locator) => (await l.boundingBox())!;
  const play = await at(main.getByRole("button", { name: "PLAY", exact: true }));
  const events = main.locator(".fd-events-card");
  const [t, s, a, e] = [await at(town), await at(solo), await at(auto), await at(events)];
  expect(t.y, "Chess Town under PLAY").toBeGreaterThanOrEqual(play.y + play.height);
  expect(s.y, "the cards under Chess Town").toBeGreaterThanOrEqual(t.y + t.height);
  // (Eric, Oct 26: Boss Battle and Auto chess sit side by side, the same size, and the row is as wide as Chess Town's button, PLAY's
  // width. Dec 3: Events joins them at the far right, a third wide each.)
  expect(Math.abs(t.width - (e.x + e.width - s.x)), "Chess Town as wide as the row").toBeLessThan(2);
  expect(Math.abs(s.width - a.width) + Math.abs(a.width - e.width), "the three cards the same width").toBeLessThan(2);
  expect(Math.abs(s.height - a.height) + Math.abs(a.height - e.height), "the three cards the same height").toBeLessThan(2);
  expect(Math.abs(s.y - a.y) + Math.abs(a.y - e.y), "the three cards side by side").toBeLessThan(2);
  expect(s.x + s.width, "Boss Battle left of Auto chess").toBeLessThanOrEqual(a.x + 1);
  expect(a.x + a.width, "Auto chess left of Events").toBeLessThanOrEqual(e.x + 1);
  await auto.click();
  await expect(page.locator(".ac-title strong")).toHaveText("Auto chess");
  expect(new URL(page.url()).pathname).toBe("/autochess");
  await expect(page.getByRole("button", { name: "Find a player" })).toHaveCount(0);
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: "Leave", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  // An admin's opens on the choice of a bot or a player.
  await page.unroute("**/api/auth/config");
  await page.reload();
  await auto.click();
  await expect(page.getByRole("button", { name: "Find a player" })).toBeEnabled();
});

test("home keeps still: no click on a mode or an option moves or resizes the board preview, the line above PLAY, PLAY, Chess Town's button, the panel or the cards (phone and computer)", async ({ page }) => {
  // (Eric, Oct 18: "nothing should actually be forced moving around the size of the board or where the play button
  // is"; docs/decisions/2026-10-18-home-steady-layout.md.)
  await named(page, "Still");
  const sizes = desktop() ? [[1280, 800], [1440, 900], [1920, 1080]] : [[390, 844], [320, 640]];
  const radio = (name: RegExp) => page.getByRole("radio", { name });
  const steps: [string, () => Promise<unknown>][] = [
    ["Solo queue (50 v 50)", () => radio(/^Solo queue/).click()],
    ["Bots (50 v 50)", () => radio(/^Bots/).click()],
    ["Solo queue again", () => radio(/^Solo queue/).click()],
    ["1 v 1", () => radio(/^1 v 1/).click()],
    ["Squads", () => radio(/^Squads/).click()],
    ["Party", async () => {
      await radio(/^Party/).click();
      await expect(page.getByRole("dialog", { name: "Squads party" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }],
    ["Solo queue", () => radio(/^Solo queue/).click()],
    ["50 v 50", () => radio(/^50 v 50/).click()],
  ];
  // (The panel last: what moves is checked before what's new.)
  const parts = { board: ".fd-livewin", ranked: ".fd-ranked", hint: ".fd-hint", play: ".fd-play", town: ".fd-town", boss: ".rd-card", panel: ".fd-mode-panel" };
  const measure = async () => {
    const out: Record<string, { x: number; y: number; width: number; height: number }> = {};
    for (const [k, s] of Object.entries(parts)) if ((k !== "board" || desktop()) && (await page.locator(s).count())) out[k] = await box(page, s);
    return out;
  };
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w!, height: h! });
    await page.goto("/");
    await expect(radio(/^50 v 50/)).toHaveAttribute("aria-checked", "false");
    // (The live window's board: on screen at these computer sizes, a real square. Waited for: the window can still be
    // settling as the page loads, a live match from the home's live poll replacing the recording, and a board not yet
    // laid out has no box: boundingBox's null, which read as a TypeError in a shard where another spec's match was live.)
    if (desktop()) {
      await expect(page.locator(".fd-livewin-sq").first()).toBeVisible();
      expect((await box(page, ".fd-livewin-sq")).width, `${w}`).toBeGreaterThan(150);
    }
    // The panel is there from the first view, greyed (Eric, Oct 25). The first pick wakes it and moves nothing: the RANKED
    // row, PLAY, the cards, the panel and the board stay where they were.
    // (The web fonts in first: home's own render asks for Archivo after the page's load (so goto doesn't wait), and it comes in
    // with font-display: swap about 2 s later, every line a px or two shorter: 1 px here, 3 px on CI's fallback font. On the first
    // size only (cached after). Main run 1155: "390×844, the first pick: ranked's y", 3 px, the swap between the two measures.)
    await page.evaluate(() => document.fonts.ready);
    const before = await measure();
    expect(before.panel, `${w}: the panel is there before a pick`).toBeDefined();
    await radio(/^50 v 50/).click();
    const first = await measure();
    for (const k of Object.keys(before)) for (const d of ["x", "y", "width", "height"] as const) expect(Math.abs(first[k]![d] - before[k]![d]), `${w}×${h}, the first pick: ${k}'s ${d}`).toBeLessThanOrEqual(1);
    for (const [step, act] of steps) {
      await act();
      const now: Awaited<ReturnType<typeof measure>> = {};
      for (const [k, sel] of Object.entries(parts)) {
        if (!(k in first)) continue;
        now[k] = await box(page, sel);
        for (const d of ["x", "y", "width", "height"] as const) expect(Math.abs(now[k]![d] - first[k]![d]), `${w}×${h}, after ${step}: ${k}'s ${d}`).toBeLessThanOrEqual(1);
      }
      // What the panel holds, every box in it, fits inside it. (Squads' choices once hung out of its foot while their own box
      // fitted: Eric's phone, Oct 18.)
      const spill = await page.evaluate(() => {
        const e = document.querySelector(".fd-mode-panel");
        if (!e) return 0;
        const p = e.getBoundingClientRect();
        const boxes = [...e.querySelectorAll("*")].map((c) => c.getBoundingClientRect());
        return Math.max(0, ...boxes.map((c) => Math.max(c.bottom - p.bottom, p.top - c.top, c.right - p.right, p.left - c.left)));
      });
      expect(spill, `${w}×${h}, after ${step}: inside the panel`).toBeLessThanOrEqual(0.5);
      // The line above PLAY fits its fixed room (one line, phone and computer, since Nov 9), whatever it says.
      expect(await page.locator(".fd-hint").evaluate((e) => e.scrollHeight - e.clientHeight), `${w}×${h}, after ${step}: the line above PLAY`).toBeLessThanOrEqual(1);
    }
    // (The panel: there all along.)
    expect(Object.keys(first), `${w}`).toContain("panel");
    expect(await sideways(page), `${w}`).toBe(0);
  }
});

// Changing this test needs Eric's OK (docs/rules/eric.md).
test("Eric's rule (Oct 18, Oct 25): home's options panel is always there, greyed until a mode is picked, and home never moves", async ({ page }) => {
  // (Oct 25, Eric: "the menu buttons should never be like invisible… they're just not selectable until you select the
  // mode"; Oct 18: "nothing should… move around… where the play button is." docs/decisions/2026-10-25-home-panel-back.md.)
  await named(page, "Rule");
  const sizes: [number, number][] = [
    [1280, 800],
    [1440, 900],
    [390, 844],
    [360, 640],
    [320, 568],
  ];
  const ranked = page.getByRole("radiogroup", { name: "RANKED" });
  const matchmaking = page.getByRole("radiogroup", { name: "Matchmaking" });
  const play = page.getByRole("button", { name: "PLAY", exact: true });
  // (The options' names since Nov 9, Eric: Solo queue, Party, Bots. Only the names changed here.)
  const options = [/^Solo queue/, /^Party/, /^Bots/];
  const parts: Record<string, string> = { board: ".fd-livewin", hint: ".fd-hint", play: ".fd-play", boss: ".rd-card", auto: ".fd-auto-card", panel: ".fd-mode-panel" };
  const measure = async () => {
    const out: Record<string, { x: number; y: number; width: number; height: number }> = {};
    for (const [k, s] of Object.entries(parts)) if (await page.locator(s).count()) out[k] = await box(page, s);
    return out;
  };
  const same = (a: Awaited<ReturnType<typeof measure>>, b: Awaited<ReturnType<typeof measure>>, where: string) => {
    expect(Object.keys(b).sort(), `${where}: the same boxes are there`).toEqual(Object.keys(a).sort());
    for (const k of Object.keys(a)) for (const d of ["x", "y", "width", "height"] as const) expect(Math.abs(b[k]![d] - a[k]![d]), `${where}: ${k}'s ${d}`).toBeLessThanOrEqual(1);
  };
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await expect(play).toBeVisible();
    // (The computer's live window: on screen at these sizes, waited for as in the keeps-still test.)
    if (desktop() && w >= 1280) await expect(page.locator(".fd-livewin-sq").first()).toBeVisible();
    // First view: the panel is there, greyed, its options shown, none selected and none tappable.
    await expect(page.locator(".fd-mode-panel.idle"), `${w}×${h}: the panel in the first view`).toBeVisible();
    for (const name of options) {
      const option = matchmaking.getByRole("radio", { name });
      await expect(option, `${w}×${h}: ${name} shown`).toBeVisible();
      await expect(option, `${w}×${h}: ${name} not tappable`).toBeDisabled();
      await expect(option, `${w}×${h}: ${name} not selected`).toHaveAttribute("aria-checked", "false");
    }
    await expect(matchmaking.getByRole("radio", { checked: true }), `${w}×${h}: nothing in the options row selected`).toHaveCount(0);
    await expect(page.locator(".fd-mode-panel .on"), `${w}×${h}: no selected look in the panel`).toHaveCount(0);
    const before = await measure();
    expect(before.panel, `${w}×${h}: the panel has its box`).toBeDefined();
    // Tapping one does nothing: a forced tap reaches the handler, which ignores it.
    for (const name of options) await matchmaking.getByRole("radio", { name }).click({ force: true });
    await expect(matchmaking.getByRole("radio", { checked: true }), `${w}×${h}: still nothing selected`).toHaveCount(0);
    await expect(page.locator(".fd-mode-panel.idle")).toBeVisible();
    await expect(play).toBeDisabled();
    same(before, await measure(), `${w}×${h}, after the taps on the greyed options`);
    // The first pick wakes the options with their usual default selected, and moves nothing: the line above PLAY, PLAY, the
    // label, both cards, the panel and (computer) the board stay put after each mode.
    const steps: [string, () => Promise<unknown>][] = [
      ["50 v 50", () => ranked.getByRole("radio", { name: /^50 v 50/ }).click()],
      ["1 v 1", () => ranked.getByRole("radio", { name: /^1 v 1/ }).click()],
      ["Squads", () => ranked.getByRole("radio", { name: /^Squads/ }).click()],
    ];
    for (const [step, act] of steps) {
      await act();
      if (step === "50 v 50") {
        await expect(matchmaking.getByRole("radio", { name: /^Solo queue/ }), `${w}×${h}: Solo queue selected once a mode is picked`).toHaveAttribute("aria-checked", "true");
        await expect(matchmaking.getByRole("radio", { name: /^Solo queue/ })).toBeEnabled();
        await expect(page.locator(".fd-mode-panel.idle")).toHaveCount(0);
      }
      same(before, await measure(), `${w}×${h}, after ${step}`);
    }
    expect(await sideways(page), `${w}×${h}`).toBe(0);
  }
});

type Rect = { x: number; y: number; width: number; height: number };

test("home, said once (Eric, Oct 28): no ⓘ; the three options are titles only and fill the row; the line above PLAY keeps its box through every pick; the cards' pictures sit above their names (three cards since Dec 3), the cards are shorter and PLAY is taller; home still fits", async ({ page }) => {
  // ("3 times in this screen it says the same thing": docs/decisions/2026-10-28-home-said-once.md.)
  await named(page, "Once");
  const sizes: [number, number, number][] = desktop()
    ? [[1280, 800, 68], [1440, 900, 72], [1280, 680, 56]]
    : [[390, 844, 90], [320, 640, 78]];
  for (const [w, h, playMin] of sizes) {
    const at = `${w}×${h}`;
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    const play = page.getByRole("button", { name: "PLAY", exact: true });
    await expect(play).toBeVisible();
    // (The page's fonts in: a line of text is a pixel taller in the fallback font, and the card above gives it back.)
    await page.evaluate(() => document.fonts.ready);
    // The ⓘ is gone, with its pop-up.
    await expect(page.getByRole("button", { name: "About matchmaking" }), `${at}: no ⓘ`).toHaveCount(0);
    await expect(page.locator(".fd-info-btn, .fd-types-info"), `${at}: no ⓘ`).toHaveCount(0);
    // The line above PLAY: its box is there from the first view, empty with nothing picked, and the same box through every pick.
    const rect = async (sel: string): Promise<Rect> => (await page.locator(sel).first().boundingBox())!;
    // (The computer's live window: on screen, waited for as in the keeps-still test, so the boxes below are the settled ones.)
    if (desktop()) await expect(page.locator(".fd-livewin-sq").first()).toBeVisible();
    const hint0 = await rect(".fd-hint");
    // (Nov 9, Eric: "let's make that line always say something", one line.)
    await expect(page.locator(".fd-hint"), `${at}: nothing picked`).toHaveText("Tap a game mode to get started");
    await pickMode(page, "50 v 50");
    const group = page.getByRole("radiogroup", { name: "Matchmaking" });
    // Solo queue, Party and Bots, each its title only (Oct 28; the sub lines of Nov 9 went on Dec 24), side by side, equal, whole, tappable, and filling the
    // row: the group is as wide as the RANKED row, with the buttons' margins even on both sides.
    await expect(group.getByRole("radio"), `${at}: the three options`).toHaveText(["Solo queue", "Party", "Bots"]);
    for (const r of await group.getByRole("radio").all()) expect(await r.evaluate((e) => e.scrollWidth - e.clientWidth), `${at}: each option whole`).toBeLessThanOrEqual(0);
    const g = (await group.boundingBox())!;
    const ranked = await rect(".fd-ranked");
    expect(Math.abs(g.x - ranked.x), `${at}: the group as wide as the RANKED row`).toBeLessThanOrEqual(1);
    expect(Math.abs(g.width - ranked.width), `${at}: the group as wide as the RANKED row`).toBeLessThanOrEqual(1);
    const radios: Rect[] = [];
    for (const r of await group.getByRole("radio").all()) radios.push((await r.boundingBox())!);
    for (const r of radios) {
      expect(r.height, `${at}: a tap target`).toBeGreaterThanOrEqual(44);
      expect(Math.abs(r.width - radios[0]!.width), `${at}: equal widths`).toBeLessThanOrEqual(1);
    }
    expect(radios[0]!.x + radios[0]!.width, `${at}: side by side`).toBeLessThanOrEqual(radios[1]!.x + 0.5);
    expect(radios[1]!.x + radios[1]!.width, `${at}: side by side`).toBeLessThanOrEqual(radios[2]!.x + 0.5);
    const left = radios[0]!.x - g.x;
    const right = g.x + g.width - (radios[2]!.x + radios[2]!.width);
    expect(Math.abs(left - right), `${at}: the buttons fill the row`).toBeLessThanOrEqual(1);
    expect(left, `${at}: the buttons fill the row (their margin is the group's 5 px)`).toBeLessThanOrEqual(6);
    // Every pick says what PLAY does, in the one box above PLAY; nothing is said under PLAY.
    // (Every line one line, whole: Nov 9.)
    const oneLine = async (what: string) => {
      const e = page.locator(".fd-go > .fd-hint > span");
      expect(await e.evaluate((x) => x.scrollWidth - x.clientWidth), `${at}: ${what}: whole`).toBeLessThanOrEqual(0);
      expect((await e.boundingBox())!.height, `${at}: ${what}: one line`).toBeLessThan(20);
    };
    const says: [RegExp, RegExp | string][] = [
      [/^Solo queue/, /^(Starts within \d+ s; bots fill any empty seats|Usually about \d+ s to find a match)$/],
      [/^Bots/, "Start at once with 99 bots"],
      [/^Party/, "Queue with up to 7 friends"],
    ];
    for (const [pick, line] of says) {
      await group.getByRole("radio", { name: pick }).click();
      await expect(page.locator(".fd-hint"), `${at}: ${pick}`).toHaveText(line);
      await oneLine(String(pick));
    }
    await group.getByRole("radio", { name: /^Solo queue/ }).click();
    await page.getByRole("radio", { name: /^Squads/ }).click();
    await page.getByRole("radiogroup", { name: "Squads" }).getByRole("radio", { name: /^Party/ }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".fd-hint"), `${at}: Squads' Party`).toHaveText("Queue with up to 3 friends");
    await oneLine("Squads' Party");
    await page.getByRole("radiogroup", { name: "Squads" }).getByRole("radio", { name: /^Solo queue/ }).click();
    // Squads: Solo queue, Party, and Bots shown greyed ("Soon": its server part is a follow-up).
    const squads = page.getByRole("radiogroup", { name: "Squads" });
    await expect(squads.getByRole("radio"), `${at}: Squads' options`).toHaveText(["Solo queue", "Party", "BotsSoon"]);
    await expect(squads.getByRole("radio", { name: /^Bots/ }), `${at}: Squads' Bots greyed`).toBeDisabled();
    await expect(page.locator(".fd-hint"), `${at}: Squads`).toHaveText(/^Bots fill any empty seat after \d+ s$/);
    await oneLine("Squads");
    await page.getByRole("radio", { name: /^1 v 1/ }).click();
    await expect(page.locator(".fd-hint"), `${at}: 1 v 1`).toHaveText("Ranked chess vs one player near your level");
    await oneLine("1 v 1");
    await page.getByRole("radio", { name: /^50 v 50/ }).click();
    const hint = await rect(".fd-hint");
    const playBox = (await play.boundingBox())!;
    for (const d of ["x", "y", "width", "height"] as const) expect(Math.abs(hint[d] - hint0[d]), `${at}: the line's ${d} after the picks`).toBeLessThanOrEqual(1);
    expect(hint.y + hint.height, `${at}: the line above PLAY`).toBeLessThanOrEqual(playBox.y);
    expect(playBox.y - (hint.y + hint.height), `${at}: the line just above PLAY`).toBeLessThan(12);
    // (Nov 1: Chess Town's button is between PLAY and Other modes: PLAY's size, right under it. Nov 22: no heading, the cards right under it.)
    const town = await rect(".fd-town");
    expect(town.y, `${at}: Chess Town right under PLAY`).toBeLessThan(playBox.y + playBox.height + 20);
    expect(town.height - playBox.height, `${at}: Chess Town taller than PLAY by the Other modes heading's room (Nov 22)`).toBeGreaterThan(15);
    // (One line for what PLAY does, and it's the one above.)
    await expect(page.locator(".fd-hint")).toHaveCount(1);

    // The Other modes cards: the words whole and on one line, and the cards shorter (the pair was 84 px on a phone and 64 px on a
    // computer; Nov 1: the full-width Boss Arena card is gone, Chess Town's button above Other modes is PLAY's size). Since the
    // Weekly Cup (Dec 3) three cards share the row, each picture above its name and centered with it, at the same height as before.
    const cards = page.getByRole("main").locator(".rd-card");
    await expect(cards).toHaveCount(3);
    const heights: number[] = [];
    for (let i = 0; i < 2; i++) {
      const card = cards.nth(i);
      const c = (await card.boundingBox())!;
      const face = (await card.locator(".rd-face").boundingBox())!;
      const text = (await card.locator(".rd-card-text").boundingBox())!;
      expect(face.y + face.height, `${at}: card ${i}: the picture above the words`).toBeLessThanOrEqual(text.y + 0.5);
      expect(Math.abs(face.x + face.width / 2 - (c.x + c.width / 2)), `${at}: card ${i}: the picture centered in the card`).toBeLessThanOrEqual(1.5);
      expect(Math.abs(text.x + text.width / 2 - (c.x + c.width / 2)), `${at}: card ${i}: the words centered in the card`).toBeLessThanOrEqual(3);
      const whole = await card.evaluate((e) => [...e.querySelectorAll(".rd-card-text > *")].every((x) => x.scrollWidth <= x.clientWidth + 0.5 && x.getBoundingClientRect().height < 24));
      expect(whole, `${at}: card ${i}: the words whole, each on one line`).toBe(true);
      heights.push(c.height);
    }
    // (Nov 9: a phone's pair grew by the line's freed 16.9 px, to 72.9; a computer's is as it was.)
    for (const ht of heights) expect(Math.abs(ht - (desktop() ? 56 : 72.9)), `${at}: the pair's height (56 px; 72.9 on a phone since Nov 9)`).toBeLessThanOrEqual(1);

    // PLAY: taller than it was (64 px on a phone and on a computer; 48 px in a short window), and home as before: a phone
    // still fits with no scrolling and keeps its last card's foot where it was (25 px up from the screen's edge); a
    // computer's board keeps its size.
    expect(playBox.height, `${at}: PLAY taller (was ${h < 760 && w >= 1024 ? 48 : 64})`).toBeGreaterThanOrEqual(playMin);
    expect(await sideways(page), `${at}`).toBe(0);
    if (!desktop()) {
      const fit = await page.evaluate(() => ({ scroll: document.documentElement.scrollHeight - innerHeight, foot: innerHeight - [...document.querySelectorAll(".rd-card")].pop()!.getBoundingClientRect().bottom }));
      expect(fit.scroll, `${at}: home fits, no scrolling`).toBeLessThanOrEqual(0);
      expect(fit.foot, `${at}: the last card's foot no lower than it was`).toBeGreaterThanOrEqual(24);
      // (Nov 9: the cards grew upward only, their foot where it was: 25 px up from the screen's edge.)
      expect(fit.foot, `${at}: the last card's foot where it was`).toBeLessThanOrEqual(26);
    } else {
      await expect(page.locator(".fd-livewin-sq").first()).toBeVisible();
      expect((await rect(".fd-livewin-sq")).width, `${at}: the live window's board`).toBeGreaterThan(h >= 800 ? 230 : 150);
    }
  }
});

test("test rank and level (Eric, Oct 28; the level real since Nov 9): an admin's home reads their ?rank= (\"Gold III – 45\"); everyone's has their real level, a green ring at 3/4 round the icon and LVL 38 over it (18,875 XP: levels of 500 since Nov 20); a player sees their real rank, and nothing moves", async ({ page }) => {
  await named(page, "Leveled");
  // A ranked account (Paragon IV – 30: reaching it takes many games, so the server's answer carries it), an admin once
  // `admin` is set (as /api/me says for an email in ADMIN_EMAILS). The admin's address asks for Gold 3.
  let isAdmin = false;
  const real = rankView({ games: 40, ladder: 3 * 400 + 80 + 30 });
  await page.route(/\/api\/me(\?|$)/, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, xp: 18_875, rating: 1580, ranked1v1: { ...(body.ranked1v1 ?? {}), rank: real, games: 40, wins: 20, losses: 20, draws: 0 }, ...(isAdmin ? { admin: true } : {}) } });
  });
  // (This server has TEST_SWITCHES on, which lets everyone use the test switches: the app is told otherwise, as hunchess.com
  // tells a player.)
  await switchesOff(page);
  const parts = [".fd-hero", ".fd-hero-id", ".fd-hero-icon", ".fd-hero-text", ".fd-pawn-hero", ".fd-ranked", ".fd-mode-panel", ".fd-hint", ".fd-play", ".rd-trio"];
  const measure = async () => {
    const out: Record<string, Rect> = {};
    for (const sel of parts) out[sel] = (await page.locator(sel).first().boundingBox())!;
    return out;
  };
  const sub = page.locator(".fd-hero-sub");
  // (The computer's live window: on screen before the boxes are read, as in the keeps-still test.)
  const settled = async () => {
    if (desktop()) await expect(page.locator(".fd-livewin-sq").first()).toBeVisible();
    // (And the page's fonts in: a line of text is a pixel taller in the fallback font, and the pawn's card gives it back.)
    await page.evaluate(() => document.fonts.ready);
  };

  // A player: their real rank (the ?rank= ignored) and their real level (Nov 9: from their XP); no rating rank's name (retired Oct 28).
  await page.goto("/?rank=gold-3");
  await expect(sub).toHaveText("Paragon IV – 30");
  await settled();
  await expect(page.locator(".fd-hero-sub .fd-rank")).toHaveText("Paragon IV");
  await expect(page.locator(".fd-level")).toHaveText("LVL 38");
  await expect(page.locator(".fd-level-ring")).toHaveCount(1);
  const player = await measure();

  // An admin: the same page, the test rank in the rank's place, the same ring and level; every box where it was.
  isAdmin = true;
  await page.reload();
  await expect(sub).toHaveText("Gold III – 45");
  await settled();
  await expect(page.locator(".fd-level")).toHaveCount(1);
  await expect(page.locator(".fd-level-ring")).toHaveCount(1);
  await expect(page.locator(".fd-hero-sub .fd-rank")).toHaveText("Gold III");
  const admin = await measure();
  // (The tag is as wide as its words and centered, so a different rank ("Gold 3" for "Paragon 4") moves it sideways by half
  // the difference, and your pawn too when it stands beside the tag on a short card: those sideways boxes aren't compared,
  // everything else is, the tag's height and top included. The bottom cards by their row: an admin has a fourth, Rush's, Jan 1.)
  const byWords = new Set([".fd-hero-id", ".fd-hero-icon", ".fd-hero-text", ".fd-pawn-hero"]);
  for (const sel of parts) for (const d of ["x", "y", "width", "height"] as const) if (!(byWords.has(sel) && (d === "x" || (d === "width" && sel !== ".fd-pawn-hero")))) expect(Math.abs(admin[sel]![d] - player[sel]![d]), `${sel}'s ${d}: the same for an admin and a player`).toBeLessThanOrEqual(1);

  // The level above the icon: "LVL 38", as wide as the icon, centered, in the rating's gray, tiny.
  const icon = (await page.locator(".fd-hero-icon").boundingBox())!;
  const level = page.locator(".fd-level");
  await expect(level).toHaveText("LVL 38");
  const lv = (await level.boundingBox())!;
  expect(Math.abs(lv.width - icon.width), "as wide as the icon").toBeLessThanOrEqual(1);
  const textWidth = await level.evaluate((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return r.getBoundingClientRect().width;
  });
  expect(textWidth / icon.width, "the words span the icon's width").toBeGreaterThan(0.85);
  expect(textWidth / icon.width, "the words no wider than the icon").toBeLessThan(1.03);
  expect(Math.abs(lv.x + lv.width / 2 - (icon.x + icon.width / 2)), "centered over the icon").toBeLessThanOrEqual(1);
  expect(lv.y + lv.height, "above the icon").toBeLessThanOrEqual(icon.y + 1);
  expect(icon.y - (lv.y + lv.height), "just above the icon").toBeLessThan(8);
  const look = await page.evaluate(() => {
    const l = getComputedStyle(document.querySelector(".fd-level")!);
    return { size: parseFloat(l.fontSize), color: l.color, rating: getComputedStyle(document.querySelector(".fd-hero-sub")!).color };
  });
  expect(look.size, "tiny").toBeLessThanOrEqual(12);
  expect(look.color, "the rating's gray").toBe(look.rating);

  // The ring: green, thin, round the icon, from the top clockwise, filled to 3/4 over a faint track.
  const ring = page.locator(".fd-level-ring");
  const rb = (await ring.boundingBox())!;
  expect(Math.abs(rb.x + rb.width / 2 - (icon.x + icon.width / 2)), "the ring round the icon").toBeLessThanOrEqual(1);
  expect(Math.abs(rb.y + rb.height / 2 - (icon.y + icon.height / 2)), "the ring round the icon").toBeLessThanOrEqual(1);
  expect(rb.width - icon.width, "the ring just outside the icon").toBeGreaterThanOrEqual(4);
  expect(rb.width - icon.width, "the ring just outside the icon").toBeLessThanOrEqual(12);
  const geo = await page.evaluate(() => {
    const svg = document.querySelector(".fd-level-ring") as SVGSVGElement;
    const fill = svg.querySelector(".fill") as SVGPathElement;
    const track = svg.querySelector(".track") as SVGPathElement;
    const len = fill.getTotalLength();
    const vb = svg.viewBox.baseVal;
    // (The path's points as fractions of the ring's box, from its start: the top's middle, then clockwise.)
    const at = (f: number) => {
      const p = fill.getPointAtLength(len * f);
      return [(p.x - vb.x) / vb.width, (p.y - vb.y) / vb.height].map((v) => Math.round(v * 100) / 100);
    };
    const dash = getComputedStyle(fill).strokeDasharray.split(/[ ,]+/).map(parseFloat);
    const green = (c: string) => {
      const [r, g, b] = c.match(/\d+(\.\d+)?/g)!.map(Number);
      return g! > r! + 40 && g! > b! + 40;
    };
    return {
      start: at(0),
      quarter: at(0.25),
      half: at(0.5),
      threeQuarters: at(0.75),
      filled: dash[0]! / len,
      sameLength: Math.abs(track.getTotalLength() - len) < 0.01,
      trackFilled: getComputedStyle(track).strokeDasharray,
      fillStroke: green(getComputedStyle(fill).stroke),
      trackStroke: green(getComputedStyle(track).stroke),
      trackOpacity: Number(getComputedStyle(track).opacity),
      width: parseFloat(getComputedStyle(svg).strokeWidth) * (svg.getBoundingClientRect().width / vb.width),
    };
  });
  expect(geo.start, "starts at the top, in the middle").toEqual([0.5, 0.02]);
  expect(geo.quarter, "a quarter of the way: the right").toEqual([0.98, 0.5]);
  expect(geo.half, "half: the bottom").toEqual([0.5, 0.98]);
  expect(geo.threeQuarters, "three quarters: the left (clockwise)").toEqual([0.02, 0.5]);
  expect(Math.abs(geo.filled - 0.75), "filled to 3/4").toBeLessThan(0.005);
  expect(geo.sameLength && geo.trackFilled === "none", "the faint track is the whole ring").toBe(true);
  expect(geo.fillStroke && geo.trackStroke, "green").toBe(true);
  expect(geo.trackOpacity, "a faint track").toBeLessThan(0.4);
  expect(geo.width, "thin").toBeLessThanOrEqual(3);

  // Room for the level under the card's top edge (Eric, Oct 28: it was cut off there on his phone), on phones tall and short.
  if (!desktop()) {
    for (const size of [{ width: 390, height: 844 }, { width: 430, height: 932 }, { width: 390, height: 664 }, { width: 360, height: 640 }]) {
      await page.setViewportSize(size);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const card = (await page.locator(".fd-hero").boundingBox())!;
      const top = (await level.boundingBox())!.y;
      expect(top - card.y, `LVL 38 clear of the card's top at ${size.width}×${size.height}`).toBeGreaterThanOrEqual(4);
      // (With the tag over the pawn: "squeeze it closer to the top of the pawn". It takes some of the room over the pawn's
      // head that a hat may use, and is drawn in front of the pawn.)
      if ((await page.locator(".fd-hero-in").evaluate((e) => getComputedStyle(e).flexDirection)) === "column") {
        const tag = (await page.locator(".fd-hero-id").boundingBox())!;
        const pawn = (await page.locator(".fd-pawn-hero").boundingBox())!;
        expect(tag.y + tag.height - pawn.y, `the tag over the top of the pawn's box at ${size.width}×${size.height}`).toBeGreaterThanOrEqual(4);
        expect(await page.locator(".fd-hero-id").evaluate((e) => Number(getComputedStyle(e).zIndex)), "the tag in front of the pawn").toBeGreaterThan(1);
      }
    }
  }
});

test("the season ladder (Eric, Nov 25): home's LADDER › on a phone, the side menu's Ladder on a computer; tabs in the RANKED row's order, 1 v 1 picked, 50 v 50's own a tap away (R2); the top 200 in one scroll; your row pinned with your place below them", async ({ page }) => {
  await named(page, "Laddie");
  // (Home first: its account, and the server's tables, made before the test writes to them.)
  await page.goto("/");
  await expect(page.getByRole("radiogroup", { name: "RANKED" })).toBeVisible();
  // 230 players above anyone the other specs place (ids ld-e2e-…, made once per local database, the same every run).
  const values = Array.from({ length: 230 }, (_, i) => `('ld-e2e-${i}', 'Ladder ${i}', 1, 1)`).join(", ");
  const ranks = Array.from({ length: 230 }, (_, i) => `('ld-e2e-${i}', 2000, 60, 40, 24, 15, 1, ${9000 - i}, 1, 2)`).join(", ");
  await localSql(page, `INSERT OR IGNORE INTO users (id, name, created_at, last_seen) VALUES ${values}; INSERT OR IGNORE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, streak) VALUES ${ranks}`);
  // You: placed, low on the ladder (Gold), so your place is under the list's 200.
  const me = ((await (await page.request.get("/api/me")).json()) as { user: { id: string } }).user.id;
  await localSql(page, `INSERT OR REPLACE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, streak) VALUES ('${me}', 1500, 80, 12, 7, 5, 0, 1000, 1, 0)`);
  const homeRow = (await page.getByRole("radiogroup", { name: "RANKED" }).boundingBox())!;
  // (Out of the flow at the end of the RANKED label's line: the row under it where it was, the label's gap (6 px) below the label.)
  const label = (await page.locator("#fd-ranked-label").boundingBox())!;
  expect(homeRow.y).toBeCloseTo(label.y + label.height + 6, 0);
  const ladderIn = page.getByTestId("home-ladder");
  await expect(ladderIn).toHaveText("LADDER");
  const b = (await ladderIn.boundingBox())!;
  expect(b.height, "a full tap target").toBeGreaterThanOrEqual(40);
  expect(b.x + b.width).toBeLessThanOrEqual(homeRow.x + homeRow.width + 1);
  // (Its box reaches over Squads' top edge: a tap there is still Squads', never the ladder's. Review m1, Nov 25.)
  const squads = (await page.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio", { name: /^Squads/ }).boundingBox())!;
  // (A point on Squads' top edge under LADDER's box, past the corners' 10 px round.)
  const [left, right] = [Math.max(b.x, squads.x + 12), Math.min(b.x + b.width, squads.x + squads.width - 12)];
  expect(right - left, "the case this guards: LADDER's box over Squads' edge").toBeGreaterThan(2);
  expect(b.y + b.height).toBeGreaterThan(squads.y + 1);
  const atEdge = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest("button")?.textContent ?? "", [(left + right) / 2, squads.y + 1]);
  expect(atEdge).toContain("Squads");
  if (desktop()) await page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Ladder", exact: true }).click();
  else await ladderIn.click();
  await expect(page).toHaveURL(/\/ladder$/);
  await expect(page.getByRole("heading", { name: "Ladder" })).toBeVisible();
  // The season's line: just "SEASON 1" while player counts are hidden (Eric, Nov 29: PLAYER_COUNTS), no "N ranked players".
  if (!PLAYER_COUNTS.show) {
    await expect(page.locator(".ld-season")).toHaveText(`Season ${LADDER.season}`);
    await expect(page.locator(".ld-season")).not.toContainText(/ranked player|Loading/);
  }
  // 50 v 50 · 1 v 1 · Squads, as home's row; 1 v 1 in the middle, picked (nothing picked on home).
  const tabs = page.getByRole("tablist", { name: "Ranked mode" }).getByRole("tab");
  await expect(tabs).toHaveText(["50 v 50Ranked", "1 v 1Ranked", "SquadsRanked"]);
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  // (R2, Dec 5: each mode its own ladder, picked by a tap and named in the address; 1st places of matches in W – L's place; your row
  // the placement matches left. Then 1 v 1 again, its kept list.)
  await tabs.nth(0).click();
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/\/ladder\?(.*&)?mode=50v50/);
  await expect(page.locator(".ld-cols .ld-c-rec")).toHaveText("1st");
  await expect(page.locator(".ld-mine")).toContainText(/Play \d more placement match(es)? to join the ladder/);
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".ld-cols .ld-c-rec")).toHaveText("W – L");
  // The top 200, one list: nothing in it but its rows (no "next" button), each a listitem holding the row's button, the places in order from 1.
  const rows = page.locator(".ld-list > [role=listitem]");
  await expect(rows).toHaveCount(LADDER.size);
  await expect(page.locator(".ld-list > :not([role=listitem])")).toHaveCount(0);
  await expect(page.locator(".ld-list > [role=listitem] > button")).toHaveCount(LADDER.size);
  await expect(rows.first()).toContainText("Ladder 0");
  const places = await rows.evaluateAll((els) => els.map((e) => Number(e.querySelector(".ld-place")!.textContent!.replace(/,/g, ""))));
  expect(places[0]).toBe(1);
  expect(places).toEqual([...places].sort((a, b) => a - b));
  // Your row, pinned at the foot: your place (past the 230 above you), You (its label too), your rank.
  const pin = page.locator(".ld-mine .ld-row.you");
  await expect(pin).toContainText("Laddie");
  await expect(pin).toHaveAttribute("aria-label", /^#[\d,]+ Laddie \(You\), Gold III/);
  await expect(pin.locator(".ld-tag")).toHaveText("You");
  await expect(pin.locator(".ld-rank")).toHaveText("Gold III – 40");
  expect(Number((await pin.locator(".ld-place").textContent())!.replace(/,/g, ""))).toBeGreaterThan(230);
  // Only the list scrolls: the page never does, and scrolling the list to its end keeps your row where it was.
  const pinBox = (await pin.boundingBox())!;
  expect(await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight)).toBeLessThanOrEqual(0);
  expect(await sideways(page)).toBe(0);
  await page.locator(".ld-list").evaluate((e) => (e.scrollTop = e.scrollHeight));
  await expect(rows.last()).toBeInViewport();
  expect((await pin.boundingBox())!.y).toBeCloseTo(pinBox.y, 0);
  // A row's tap: that player's profile; its Back, the same list again (the kept answer, not asked again), scrolled where it was (its end).
  const list = page.locator(".ld-list");
  const belowView = () => list.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop);
  let asked = 0;
  page.on("request", (r) => void (r.url().includes("/api/ladder") && asked++));
  await rows.last().click();
  await expect(page.getByText("Ladder 199", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Back" }).first().click();
  await expect(rows).toHaveCount(LADDER.size);
  // (Its address too: the ladder's, not home's, so a reload keeps it. The delta review's D1.)
  await expect(page).toHaveURL(/\/ladder(\?.*)?$/);
  await expect.poll(belowView).toBeLessThanOrEqual(2);
  expect(await list.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  expect(asked, "the kept answer").toBe(0);
  // Over a minute on the profile (review m5): Back asks again, and the list still comes back where it was.
  await rows.last().click();
  await expect(page.getByText("Ladder 199", { exact: true }).first()).toBeVisible();
  // (The page's time a minute on, its timers still running: `install` + `fastForward` faked the timers too, and Back's own timers
  // then waited on the fake clock, so the ladder sometimes never asked: main run 46206610628.)
  await page.clock.setFixedTime(Date.now() + 65_000);
  await page.getByRole("button", { name: "Back" }).first().click();
  await expect.poll(() => asked).toBe(1);
  await expect(rows).toHaveCount(LADDER.size);
  await expect.poll(belowView).toBeLessThanOrEqual(2);
  await expect(rows.last()).toBeInViewport();
});
