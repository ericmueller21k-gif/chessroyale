import { devices, expect, type Browser, type Page } from "@playwright/test";
import { named, test, asSignedIn, bossAloneFromHome, createLobbyFromHome, endGaps, openBossRaid, openPlayWithFriends, pickMode, pickMove, soloFromHome, startBotLevel, submitMove } from "./helpers.ts";
import { phase } from "./boss-battle.ts";

/**
 * Resign in every mode (Eric, Oct 13; DECISIONS.md, "Resign: leaving a match in every mode"): the gear in the top line
 * opens a list (Sound, Animations, Resign or Leave; Eric, Oct 24 and 25), and a second step says what happens, in the
 * middle of the screen over the match, which is faded and blurred (docs/decisions/2026-10-24-match-menu.md and
 * 2026-10-25-gear-everywhere.md). Solo stops at once; online, a bot takes your seat and the others play on; Squads'
 * squad plays on with a bot in your seat.
 */

const path = (p: Page) => new URL(p.url()).pathname;
const run = Date.now().toString(36).slice(-5);
const pool = (name: string) => `${name}-${test.info().project.name[0]}${run}`;
const phone = () => test.info().project.name === "phone";

/**
 * An end page under Eric's spacing rule (Nov 25, round 2c; docs/decisions/2026-11-25-end-screens-2.md): one gap between every container
 * (to 2 px), nothing stretched or spread, the buttons stacked with the next game on top, and a stack shorter than the screen centered as
 * one block (the room above and under it within 30 px).
 */
async function endPage(page: Page, at: string) {
  const g = await endGaps(page, ".screen.es-screen");
  for (const x of g.gaps) expect(Math.abs(x.px - g.token), `${at}: ${x.between}: ${x.px.toFixed(1)} px, not the one gap (${g.token} px)`).toBeLessThanOrEqual(2);
  expect(g.spread, `${at}: nothing spread apart`).toEqual([]);
  expect(g.grow, `${at}: nothing grows to fill`).toEqual([]);
  const m = await page.evaluate(() => {
    const t = document.querySelector(".es-screen .es-head")!.getBoundingClientRect();
    const [home, again] = [...document.querySelectorAll(".es-screen .actions .btn")].map((b) => b.getBoundingClientRect());
    // (The page's last thing: words can follow the buttons since Dec 21, when they moved up under the rewards.)
    const last = Math.max(...[...document.querySelectorAll(".es-screen .results-top > *, .es-screen > *:not(.results-top)")].filter((e) => e.getBoundingClientRect().height > 0 && !/absolute|fixed/.test(getComputedStyle(e).position)).map((e) => e.getBoundingClientRect().bottom));
    return { above: t.top, under: innerHeight - last, scroll: document.documentElement.scrollHeight - innerHeight, stacked: again!.bottom <= home!.top && Math.abs(again!.left - home!.left) < 1 };
  });
  expect(m.stacked, `${at}: the buttons stacked, the next game on top`).toBe(true);
  if (m.scroll <= 0) expect(Math.abs(m.above - m.under), `${at}: centered (${m.above.toFixed(0)} above, ${m.under.toFixed(0)} under)`).toBeLessThanOrEqual(30);
}

/**
 * Opens the match's gear, then Resign or Leave in its list, and checks the confirm says `title` and `note`: Cancel has the
 * focus, and the confirm sits in the middle, over the match, which is faded and blurred behind it (the same on a phone and
 * a computer: docs/decisions/2026-10-25-gear-everywhere.md).
 */
async function openConfirm(page: Page, title: RegExp, note: RegExp) {
  const resign = title.source.replace(/^\^/, "").startsWith("Resign");
  await page.getByRole("button", { name: "Match options" }).click();
  const sheet = page.getByRole("dialog", { name: "Match options" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("switch", { name: /Sound/ })).toBeVisible();
  await sheet.getByRole("button", { name: resign ? /^Resign$/ : /^Leave the match$/ }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  await expect(confirm.locator(".mm-confirm-title")).toHaveText(title);
  await expect(confirm.locator(".mm-confirm-note")).toHaveText(note);
  // (Cancel has the focus: Enter never resigns by itself.)
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
  const c = (await confirm.boundingBox())!;
  const view = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  expect(Math.abs(c.x + c.width / 2 - view.w / 2), "centered across").toBeLessThanOrEqual(8);
  expect(Math.abs(c.y + c.height / 2 - view.h / 2), "centered down").toBeLessThanOrEqual(8);
  expect(await page.locator(".mm-scrim").evaluate((el) => getComputedStyle(el).backdropFilter), "blurred behind").toContain("blur");
  return confirm;
}

test("Boss alone: Cancel keeps playing; Resign ends the game at once, a loss (\"You resigned\", the boss won), and nothing goes on after it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=60&boss=gingerbread");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  // The confirm stays up while the game moves on under it (the screen is drawn afresh each turn): a move, the boss's
  // reply. Then Cancel: the game goes on.
  const first = await openConfirm(page, /^Resign\?$/, /^It counts as a loss\.$/);
  const plies0 = await page.evaluate(() => (window as any).match.runner.boards.get((window as any).match.runner.state.boards[0]).history.length);
  const move: string = await page.evaluate(async () => {
    const m = (window as any).match;
    const [top] = await m.runner.topMovesFor(m.phase.board.fen);
    return top.move;
  });
  await page.evaluate((mv) => (window as any).match.submit(mv), move);
  await expect
    .poll(() => page.evaluate(() => (window as any).match.runner.boards.get((window as any).match.runner.state.boards[0]).history.length), { timeout: 30_000 })
    .toBeGreaterThanOrEqual(plies0 + 2);
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("play");
  await expect(first).toBeVisible();
  await first.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(await phase(page)).toBe("play");
  // Resign on the next move.
  const confirm = await openConfirm(page, /^Resign\?$/, /^It counts as a loss\.$/);
  await confirm.getByRole("button", { name: /Resign/ }).click();
  await expect.poll(() => phase(page), { timeout: 5_000 }).toBe("results");
  await expect(page.locator(".results h1")).toHaveText("You resigned");
  // (The end screen, Nov 20: who won in the headline's line.)
  await expect(page.getByTestId("es-line")).toHaveText("Ginger wins");
  // (A boss battle's result says no record, win or loss, in words: Eric, Nov 7; its counts just move.)
  await expect(page.locator(".results")).not.toContainText("It counts as a loss.");
  // The boss battle's result page (Nov 2): no stage table or best and worst boards, no "Your game, move by move" button; the
  // review is on the page, one board with its stepper (◀ ▶, round 2), and the stepper and board are the same width, centered
  // (the top part's way). (The board as drawn: in whole squares of the screen's own pixels, so up to 8 of them, 2.7 px here, under the review's width.)
  await expect(page.locator(".results")).not.toContainText("Lower is better");
  await expect(page.locator(".stage-table, .best-worst")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Your game, move by move" })).toHaveCount(0);
  const [review, board, bar] = await Promise.all([
    page.locator(".breakdown.inline").boundingBox(),
    page.locator(".breakdown.inline .hb-container").boundingBox(),
    page.locator(".breakdown.inline .bm-step").boundingBox(),
  ]);
  expect(board!.width).toBeCloseTo(bar!.width, 0);
  expect(bar!.width).toBeLessThanOrEqual(review!.width + 0.5);
  expect(bar!.width).toBeGreaterThan(review!.width - 3);
  expect(bar!.x + bar!.width / 2).toBeCloseTo(board!.x + board!.width / 2, 0);
  const left = await page.evaluate(() => (window as any).match.phase);
  expect(left).toMatchObject({ kind: "results", left: { how: "resigned" }, bossResult: "boss", placement: 1 });
  // Stopped: no timer, no engine answer brings anything back (the boss doesn't move, the phase stays).
  const plies = await page.evaluate(() => (window as any).match.runner.boards.get((window as any).match.runner.state.boards[0]).history.length);
  await page.waitForTimeout(4_000);
  expect(await phase(page)).toBe("results");
  expect(await page.evaluate(() => (window as any).match.runner.boards.get((window as any).match.runner.state.boards[0]).history.length)).toBe(plies);
  // A clear way home.
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("solo 50 v 50: Leave in the votes goes home with nothing recorded; Resign mid-match stops it there, out last of 100", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await named(page, "Quitter");
  // The votes (before move 1): Leave.
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=30");
  await pickMode(page);
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await startBotLevel(page);
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("vote");
  const leave = await openConfirm(page, /^Leave the match\?$/, /^Nothing goes on your record\.$/);
  await leave.getByRole("button", { name: "Leave" }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page.locator(".vote-screen")).toHaveCount(0);

  // Again, past the votes: Resign.
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=30&augments=0");
  await pickMode(page);
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await startBotLevel(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toMatch(/^(play|watching)$/);
  const confirm = await openConfirm(page, /^Resign\?$/, /^It counts as a loss\.$/);
  await confirm.getByRole("button", { name: /Resign/ }).click();
  await expect.poll(() => phase(page), { timeout: 5_000 }).toBe("results");
  await expect(page.locator(".results h1")).toHaveText("You resigned");
  await expect(page.locator(".results .left-line")).toHaveText("Out in 100th place of 100.");
  // (The confirm has just said it counts as a loss.)
  await expect(page.locator(".results")).not.toContainText("It counts as a loss.");
  await page.waitForTimeout(2_000);
  expect(await phase(page)).toBe("results");
  // (Its end page: one gap (no blank line under "You resigned"), and nothing judged is one line, never an empty table: round 2c.)
  await expect(page.getByTestId("es-quests")).toHaveText("Quests No quests this game.", { timeout: 20_000 });
  if ((await page.locator(".stage-table tbody tr").count()) === 0) {
    await expect(page.getByTestId("no-judged")).toHaveText("No moves judged this game.");
    await expect(page.locator(".stage-table")).toHaveCount(0);
    // (One story, Dec 17: nothing judged shows no best move and no "move by move".)
    await expect(page.locator(".best-worst")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Your game, move by move" })).toHaveCount(0);
  }
  await endPage(page, "50 v 50, phone 390×844");
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
});

test("Squads (a test lobby): Resign leaves the lobby, a bot plays your seat, and the lobby, with nobody left, closes", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await named(page, "Tess");
  await page.goto("/squads/test/relay?nolanding&debug&clock=90,0,3,0");
  await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Skip votes" }).click();
  await expect.poll(() => page.evaluate(() => (window as any).squads?.lobby?.phase ?? null), { timeout: 20_000 }).toBe("bracket");
  const code: string = await page.evaluate(() => (window as any).squads.code);
  const squad: string = await page.evaluate(() => {
    const s = (window as any).squads;
    return ["Rooks", "Knights", "Bishops", "Queens", "Kings", "Pawns", "Towers", "Crowns"][s.mySquad.id]!;
  });
  // In a match: the board's screen.
  await expect(page.locator(".sq-game")).toBeVisible({ timeout: 30_000 });
  const confirm = await openConfirm(page, /^Resign\?$/, new RegExp(`^It counts as a loss\\. A bot plays your seat for the ${squad}\\.$`));
  await confirm.getByRole("button", { name: /Resign/ }).click();
  await expect(page.locator(".sq-resigned h1")).toHaveText("You resigned");
  await expect(page.locator(".sq-resigned")).toContainText(`Test lobby: nothing goes on your record. A bot plays your seat for the ${squad}.`);
  await endPage(page, "Squads, phone 390×844");
  // Nobody is left in it: it has ended and closed (its code no longer works).
  await expect
    .poll(() => page.evaluate((c) => fetch(`/api/squads/lobby/${c}`).then((r) => r.json()).then((b: { open?: boolean }) => b.open), code), { timeout: 15_000 })
    .toBe(false);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(await page.evaluate((c) => localStorage.getItem(`brc.squads.${c}`), code)).toBeNull();
});

test("Squads, a computer's side menu: its question opened in the votes and left open into the bracket says Resign, and resigns", async ({ page }) => {
  test.skip(phone(), "a computer's side menu");
  test.setTimeout(3 * 60_000);
  await named(page, "Tess Side");
  await page.goto("/squads/test/relay?nolanding&debug&clock=90,0,3,0");
  const skip = page.getByRole("button", { name: "Skip votes" });
  await expect(skip).toBeVisible({ timeout: 30_000 });
  await page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Settings" }).click();
  const ask = page.getByRole("alertdialog");
  await expect(ask).toContainText("Leave the match? A bot takes your seat.");
  // (The votes skipped under the question, as their clock would end them.)
  await skip.evaluate((b) => (b as HTMLElement).click());
  await expect.poll(() => page.evaluate(() => (window as any).squads?.lobby?.phase ?? null), { timeout: 20_000 }).toBe("bracket");
  await page.evaluate(() => {
    const [w, s] = [window as any, (window as any).squads];
    const resign = s.resign.bind(s);
    w.__resigned = 0;
    s.resign = () => (w.__resigned++, resign());
  });
  await expect(ask).toContainText(/Resign\? It counts as a loss\./);
  await ask.getByRole("button", { name: "Resign" }).click();
  await expect(page.locator(".fd-root.fd-on-settings"), "the page it asked for").toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => (window as any).__resigned), "it resigned").toBe(1);
});

/** A second device, the same kind as the project's. */
const device = (browser: Browser) =>
  browser.newContext(phone() ? ({ ...devices["iPhone 13"], browserName: undefined } as never) : { viewport: { width: 1280, height: 800 } });

test("the 50 v 50's and Squads' end pages on a laptop 1536×730 (125%): one gap, the buttons stacked, the block centered, the stage table the column's width", async ({ browser }) => {
  test.skip(phone(), "opens its own laptop window");
  test.setTimeout(4 * 60_000);
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 });
  const page = await ctx.newPage();
  await named(page, "Tess");
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=30&augments=0");
  await pickMode(page);
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await startBotLevel(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toMatch(/^(play|watching)$/);
  await (await openConfirm(page, /^Resign\?$/, /^It counts as a loss\.$/)).getByRole("button", { name: /Resign/ }).click();
  await expect(page.getByTestId("es-quests")).toHaveText("Quests No quests this game.", { timeout: 20_000 });
  await endPage(page, "50 v 50, laptop 1536×730");
  // (A table, when there is one, no wider than the column: the XP bar's width.)
  const w = await page.evaluate(() => [".stage-table", ".es-track"].map((q) => document.querySelector(q)?.getBoundingClientRect().width ?? 0));
  expect(w[0], "the stage table the column's width").toBeLessThanOrEqual(w[1]! + 1);
  // (Your judged moves with no word from the server, as after a resign online (the 50 v 50's scene, Dec 17): one story, the table read
  // from your moves under the best and worst boards, each board at most 200 px, the pair centered under the column.)
  await page.goto("/?scene=crowd-unranked");
  await expect(page.locator(".best-worst > div")).toHaveCount(2, { timeout: 30_000 });
  await expect(page.getByTestId("no-judged")).toHaveCount(0);
  await expect(page.locator(".stage-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".results-unranked")).toHaveText("This match was unranked, so your rank didn't change.");
  const bw = await page.evaluate(() => {
    const boards = [...document.querySelectorAll(".best-worst > div")].map((d) => d.getBoundingClientRect());
    const t = document.querySelector(".stage-table")!.getBoundingClientRect();
    return { widths: boards.map((b) => b.width), mid: (boards[0]!.left + boards[1]!.right) / 2, col: t.left + t.width / 2 };
  });
  for (const x of bw.widths) expect(x, "a best or worst board at most 200 px").toBeLessThanOrEqual(200.5);
  expect(Math.abs(bw.mid - bw.col), "the boards centered under the column").toBeLessThanOrEqual(1);

  await page.goto("/squads/test/relay?nolanding&debug&clock=90,0,3,0");
  await page.getByRole("button", { name: "Skip votes" }).click({ timeout: 30_000 });
  await expect(page.locator(".sq-game")).toBeVisible({ timeout: 30_000 });
  await (await openConfirm(page, /^Resign\?$/, /^It counts as a loss\./)).getByRole("button", { name: /Resign/ }).click();
  await expect(page.locator(".sq-resigned h1")).toHaveText("You resigned");
  await endPage(page, "Squads, laptop 1536×730");
  await ctx.close();
});

test("online boss raid: one resigns, a bot takes the seat, the other plays on (and now runs the boss); the one who left isn't put back", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(5 * 60_000);
  const q = pool("resign");
  const [ca, cb] = [await device(browser), await device(browser)];
  const a = await ca.newPage();
  const b = await cb.newPage();
  await named(a, "Resigner");
  await named(b, "Stayer");
  for (const p of [a, b]) {
    await p.goto(`/?debug&pool=${q}`);
    await openBossRaid(p);
  }
  // Both join back to back: bots fill this raid 8 s after its first join, and a page load in between can outlast that.
  for (const p of [a, b]) await p.getByRole("button", { name: /^Join a Boss Battle/ }).click();
  // Bots fill at 8 s here; the boss's intro, then the crowd's first move.
  await expect.poll(() => phase(a), { timeout: 60_000 }).toBe("play");
  await expect.poll(() => phase(b), { timeout: 30_000 }).toMatch(/^(play|scoring)$/);
  const code: string = await a.evaluate(() => (window as any).match.code);
  expect(await b.evaluate(() => (window as any).match.code)).toBe(code);
  const names = (p: Page) => p.evaluate(() => (window as any).match.standings().map((s: any) => s.name) as string[]);
  expect(await names(b)).toContain("Resigner");

  const confirm = await openConfirm(a, /^Resign\?$/, /^It counts as a loss\. A bot takes your seat\.$/);
  await confirm.getByRole("button", { name: /Resign/ }).click();
  await expect(a.locator(".results h1")).toHaveText("You resigned", { timeout: 10_000 });
  await expect(a.locator(".results .left-line")).toHaveText(/^Out in \d+(st|nd|rd|th) place of 50\.$/);
  // This device forgot the seat: the app opened again lands home, not back in the match.
  expect(await a.evaluate((c) => localStorage.getItem(`brc.lobby.${c}`), code)).toBeNull();
  await a.getByRole("button", { name: "Home", exact: true }).click();
  await a.goto("/?debug");
  await expect(a.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await a.waitForTimeout(1_000);
  expect(path(a)).toBe("/");

  // The other plays on: the seat is a bot's (the crowd still 50), and the match moves on (their device now hosts it).
  await expect.poll(() => names(b), { timeout: 60_000 }).not.toContain("Resigner");
  expect((await names(b)).length).toBe(50);
  // (Nobody picks: each move times out, and the next comes.)
  const key = await b.evaluate(() => (window as any).match.key);
  await expect.poll(() => b.evaluate((k) => (window as any).match.key !== k, key), { timeout: 120_000, intervals: [1000] }).toBe(true);
  expect(await phase(b)).not.toBe("results");
  expect(await b.evaluate(() => (window as any).match.isHost)).toBe(true);
});

test("cut from a bots' 50 v 50, a double tap on Skip to your result shows the result: Play again comes up under it and takes no tap yet (Dec 31)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  // (One move of yours, then none, so an early cut takes you: with a judged move the result fills the screen, Play again where Skip was.)
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=1&clock=6&afk=0&augments=0");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  await submitMove(page, pickMove(await page.evaluate(() => (window as any).match.phase.board.fen as string)));
  const skip = page.getByRole("button", { name: "Skip to your result" });
  await skip.waitFor({ timeout: 2 * 60_000 });
  const b = (await skip.boundingBox())!;
  // (The second tap, the moment the result's buttons are on the page, whatever is there then.)
  await page.evaluate(([x, y]) => {
    const w = window as unknown as { __tapped: string | null };
    w.__tapped = null;
    const look = () => {
      if (!document.querySelector(".results .actions")) return void requestAnimationFrame(look);
      const on = document.elementFromPoint(x, y)?.closest("button");
      on?.click();
      w.__tapped = on?.textContent ?? "";
    };
    look();
  }, [b.x + b.width / 2, b.y + b.height / 2] as const);
  await skip.click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __tapped: string | null }).__tapped), "the second tap is on Play again, or this checks nothing").toBe("Play again");
  await page.waitForTimeout(300);
  await expect(page.getByTestId("es-title")).toHaveText(/^Out at move \d+$/);
  // A moment later it's a button like any other.
  await page.locator(".results .actions").getByRole("button", { name: "Play again" }).click();
  await expect(page.getByTestId("es-title")).toHaveCount(0);
});

test("cut from an online 50 v 50, then Leave: the confirm says what you earned comes when the match ends, and home shows it once it's paid", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await page.goto("/");
  await asSignedIn(page);
  // (A lobby of one with bots where you never pick, so an early cut takes you: crowd.spec's. `xpgame`: it pays as a game of 12 minutes.)
  await page.goto("/?debug&pace=quick&mode=crowd&format=team&rounds=1&clock=4&afk=0&xpgame=12");
  await createLobbyFromHome(page);
  await page.getByRole("button", { name: /Start with 1 player/ }).click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.youOut === true), { timeout: 3 * 60_000, intervals: [200] }).toBe(true);
  const place = (await page.locator(".crowd-cut .co-title").textContent())!.replace("You're out: ", "");
  const confirm = await openConfirm(page, /^Leave the match\?$/, /^You're already out, so your result stands\. You'll go home, and anything you earned will come when the match ends\.$/);
  await confirm.getByRole("button", { name: "Leave" }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  // (Nobody is left in the match, so it ends at once and pays; home asks 10 s after you left.)
  const card = page.getByRole("dialog", { name: "50 v 50 finished" });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText(`You finished ${place}.`);
  await expect(card).toContainText(/You earned [\d,]+ XP and \d+ coins?\./);
  await expect(card.getByRole("button")).toHaveText(["OK"]);
  await card.getByRole("button", { name: "OK" }).click();
  await expect(card).toHaveCount(0);
});

test("a cut 50 v 50's reward on home: asked for until it's there, never over a window you opened, and shown once", { tag: "@phone-only" }, async ({ page }) => {
  await page.goto("/");
  await asSignedIn(page);
  const left = (at: number) => page.evaluate((c) => localStorage.setItem("hunchess.cutLeave", JSON.stringify(c)), { code: "ABCDE", place: 84, of: 100, at });
  let paid = false;
  let asks = 0;
  await page.route("**/api/xp?game=ABCDE*", (r) => {
    asks++;
    const rewards = { crate: "winter-1", daily: 1, crates: 0, keys: 1, bossPicks: 0, levels: [2] };
    return r.fulfill({ json: { xp: paid ? { before: 400, after: 720, levelBefore: 1, levelAfter: 2, parts: [{ label: "12 min", xp: 120 }, { label: "Daily reward", xp: 200 }], rewards } : null } });
  });
  const card = page.getByRole("dialog", { name: "50 v 50 finished" });
  // Not paid yet: asked once, and not again on the next visit to home for a minute.
  await left(Date.now() - 60_000);
  await page.reload();
  await expect.poll(() => asks, { timeout: 20_000 }).toBe(1);
  await page.waitForTimeout(1_500);
  expect(asks).toBe(1);
  await expect(card).toHaveCount(0);
  // Paid, with Play with friends open as home would ask: it waits, then comes once the window is closed.
  paid = true;
  await left(Date.now());
  await page.reload();
  await openPlayWithFriends(page);
  await page.waitForTimeout(11_000);
  expect(asks, "never asked under a window").toBe(1);
  await page.keyboard.press("Escape");
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card).toContainText(/You left this match at \d+:\d\d [AP]M on [A-Z][a-z]{2} \d+\./);
  await expect(card).toContainText("You finished 84th of 100.");
  await expect(card).toContainText("You earned 320 XP.");
  await card.getByRole("button", { name: "OK" }).click();
  await expect(card).toHaveCount(0);
  // Never again: it's off the device.
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await page.waitForTimeout(1_500);
  await expect(card).toHaveCount(0);
  expect(asks).toBe(2);
  // Back two days later (Eric, Dec 26): told then, with the day it was left.
  const at = Date.now() - 2 * 86_400_000;
  const day = await page.evaluate((x) => new Date(x).toLocaleString("en-US", { month: "short", day: "numeric" }), at);
  await left(at);
  await page.reload();
  await expect(card).toContainText(`on ${day}.`, { timeout: 15_000 });
});
