import { devices, expect, type Page } from "@playwright/test";
import { legalMoves } from "@chessroyale/chess";
import { MATCHMAKING, MODE_RANKS } from "@chessroyale/core";
import { named, test, watchFor, openBossRaid, pickMode, leaveQueue, localSql, pagesSeen, soloFromHome } from "./helpers.ts";

/**
 * Matchmaking types (DECISIONS.md, "Matchmaking types"): Default (bots after the fill time; 8 s locally), Bots off
 * (people only, until full; one tap switches to Default keeping your place) and Solo (you and bots, the seats fill
 * fast). Solo, or a 50 v 50 with nobody to compare your rank with: unranked, said in words. Opening the app from scratch during a live match puts
 * you back in it, unless you left on purpose.
 */

const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none").catch(() => "none");
const code = (p: Page) => p.evaluate(() => (window as any).match?.code as string | undefined).catch(() => undefined);
const seats = (p: Page) => p.evaluate(() => (window as any).match?.players.length ?? 0).catch(() => 0);
const path = (p: Page) => new URL(p.url()).pathname;
/**
 * A queue of this test's own, for this run only (a Bots off lobby keeps waiting after a test, so a fixed name would
 * meet an earlier run's). The server takes up to 24 characters.
 */
const run = Date.now().toString(36).slice(-5);
const pool = (name: string) => `${name}-${test.info().project.name[0]}${run}`;

test("home (Nov 9): Solo queue, Party and Bots, each its title only; the line above PLAY says what each does; Party is its own pick, never kept; Bots asks the bot level and starts", async ({ page }) => {
  await named(page, "Typer");
  await page.goto("/?debug");
  await pickMode(page, "50 v 50");
  const types = page.getByRole("radiogroup", { name: "Matchmaking" });
  await expect(types.getByRole("radio")).toHaveCount(3);
  await expect(types.getByRole("radio")).toHaveText(["Solo queue", "Party", "Bots"]);
  await expect(types.getByRole("radio", { name: /^Solo queue/ })).toHaveAttribute("aria-checked", "true");
  // Solo queue: bots after the server's fill time (8 s on the test server), said by the line above PLAY.
  await expect(page.locator(".fd-hint")).toHaveText(/^(Starts within 8 s; bots fill any empty seats|Usually about \d+ s to find a match)$/);
  await expect(page.getByRole("button", { name: "About matchmaking" })).toHaveCount(0);
  // Party (Eric, Nov 9 and 16: you and up to 7 friends into the public matchmaking): its line, and nothing opens until PLAY.
  await types.getByRole("radio", { name: /^Party/ }).click();
  await expect(types.getByRole("radio", { name: /^Party/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".fd-hint")).toHaveText("Queue with up to 7 friends");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await types.getByRole("radio", { name: /^Solo queue/ }).click();
  // Remembered on this device (the way of being matched; the mode is picked again after a reload, Eric, Oct 18).
  await types.getByRole("radio", { name: /^Bots/ }).click();
  await page.reload();
  await pickMode(page, "50 v 50");
  await expect(page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ })).toHaveAttribute("aria-checked", "true");
  // Big enough to tap, and nothing wider than the screen.
  for (const r of await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio").all()) expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);

  // Bots: the Bot level box (Eric, Nov 9): OK greyed until a level is picked; ✕ cancels and nothing starts.
  await expect(page.locator(".fd-hint")).toHaveText("Start at once with 99 bots");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const box = page.getByRole("dialog", { name: "Bot level" });
  await expect(box.getByRole("radio")).toHaveText([/^My level\d+$/, "Very easy700", /^Easy(900|950|1000)$/, /^Medium(1100|1150|1200)$/, /^Hard1[45]\d0$/, /^Very hard1[89]\d0$/, "RandomMixed"]);
  await expect(box.getByRole("button", { name: "OK", exact: true })).toBeDisabled();
  await box.getByRole("button", { name: "Close" }).click();
  await expect(box).toHaveCount(0);
  await expect(page.locator(".fd-seats")).toHaveCount(0);
  // Tapping the dim cancels too.
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await box.getByRole("radio", { name: /^Hard/ }).click();
  await expect(box.getByRole("button", { name: "OK", exact: true })).toBeEnabled();
  await page.mouse.click(5, 5);
  await expect(box).toHaveCount(0);
  // (Not remembered until OK: the next box opens with nothing picked.)
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(box.getByRole("button", { name: "OK", exact: true })).toBeDisabled();
  await box.getByRole("radio", { name: /^Very easy/ }).click();

  // OK: the queue screen, your bots fill the 100 seats in a couple of seconds, then the match begins, the bots at Very easy.
  // (Timed in the page, as it happens: when the queue screen is put in the page and when its count first reads 100.)
  await page.evaluate(() => {
    const w = window as any;
    const t = (w.__fill = { ok: performance.now(), seats: 0, full: 0 });
    new MutationObserver(() => {
      if (!t.seats && document.querySelector(".fd-seats")) t.seats = performance.now();
      if (!t.full && document.querySelector(".fd-count-n")?.textContent === "100") t.full = performance.now();
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await box.getByRole("button", { name: "OK", exact: true }).click();
  await expect(page.locator(".fd-seats")).toBeVisible();
  await expect(page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Solo");
  await expect(page.locator(".fd-queue-rank")).toHaveText("Unranked: solo games don't count for ranking");
  // Full at 100 over the fill's time (MATCHMAKING.soloFillMs, 2.2 s), give or take a busy frame, then the match starts. Timed from the
  // queue screen, not the OK tap: before it, the match's code, the opening library and the engines load (0.8 to 1 s locally with the
  // CPU slowed 4x, about 3 s on CI's busiest runners: matchmaking:22 took 5,289 and 5,727 ms against a 5 s budget from the tap, the
  // fill itself on time), which is the machine, not the queue: that part only has to come.
  await expect.poll(() => page.evaluate(() => (window as any).__fill.full > 0), { timeout: 15_000 }).toBe(true);
  const fill = (await page.evaluate(() => (window as any).__fill)) as { ok: number; seats: number; full: number };
  expect(fill.seats - fill.ok, "the queue screen comes within 10 s of OK").toBeLessThan(10_000);
  expect(fill.full - fill.seats, "the seats fill over the fill's time").toBeLessThan(MATCHMAKING.soloFillMs + 1_000);
  await expect.poll(() => phase(page), { timeout: 10_000 }).toBe("vote");
  // (Its bots are the match's: the same 99.)
  expect(await page.evaluate(() => (window as any).match.standings().length)).toBe(100);
  // (At the level picked, which this device keeps for the next box.)
  expect(await page.evaluate(() => (window as any).match.settings.botLevel)).toBe(700);
  expect(await page.evaluate(() => localStorage.getItem("hunchess.botLevel"))).toBe("very-easy");
});

// (Bots off has no button on home since Nov 9: this device's stored "botsoff", as a test's, still queues people only.)
test("Bots off: people only, it waits; one tap switches to Default, keeping your place; then bots fill: Unranked", { tag: "@phone-only" }, async ({ page, browser }) => {
  test.setTimeout(3 * 60_000);
  await named(page, "Patient");
  const q = pool("mm-off");
  await page.addInitScript(() => localStorage.setItem("brc.matchmaking", "botsoff"));
  await page.goto(`/?debug&pool=${q}`);
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Bots off");
  await expect(page.locator(".fd-queue-line")).toContainText("No bots");
  const first = (await code(page))!;
  const openedAt = Date.now();
  // Someone else with Bots off: the same lobby.
  const other = await (await browser.newContext()).newPage();
  await named(other, "Also patient");
  await other.addInitScript(() => localStorage.setItem("brc.matchmaking", "botsoff"));
  await other.goto(`/?debug&pool=${q}`);
  await pickMode(other);
  await other.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect.poll(() => code(other)).toBe(first);
  await expect(page.locator(".fd-count-n")).toHaveText("2");
  // Past the fill time (8 s here, MATCH_FILL_SECONDS in playwright.config.ts) since the lobby opened: still waiting, no bots.
  // (What's left of it, 2 s over: the second player's join took some of it already.)
  await page.waitForTimeout(Math.max(0, openedAt + 10_000 - Date.now()));
  expect(await phase(page)).toBe("lobby");
  expect(await seats(page)).toBe(2);
  // Someone with Default meanwhile gets a lobby of their own (never this one).
  const def = await (await browser.newContext()).newPage();
  const gone = new Promise<void>((done) => def.on("websocket", (ws) => ws.on("framesent", (f) => String(f.payload).includes('"t":"leave"') && done())));
  await def.goto(`/?debug&pool=${q}`);
  await pickMode(def);
  await def.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect.poll(() => code(def)).toBeTruthy();
  expect(await code(def)).not.toBe(first);
  // (Out of the queue, its seat free again: a seat kept would be someone to compare ranks with, and the match would count.)
  // (Its goodbye is sent, and the page stays open until the test ends: closed right after the tap on a slow machine, the seat was kept (main's
  // run of Dec 31). The connection's own close isn't waited for: it took 18 s on GitHub, and once more than the test's 3 minutes.)
  await leaveQueue(def);
  await gone;

  // One tap: Default, your place kept (you've waited more than a minute's worth here, so the bots come in moments).
  await page.getByRole("button", { name: /Switch to Default/ }).click();
  await expect.poll(() => code(page)).not.toBe(first);
  await expect(page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50");
  await expect(page.locator(".fd-seat.you")).toHaveCount(1);
  // (Its line's room is kept until then, so the seats don't move as it comes: Dec 21, 28 px.)
  const seatsTop = () => page.locator(".fd-seats").evaluate((e) => e.getBoundingClientRect().top);
  await expect(page.locator(".fd-count-n")).not.toHaveText("100");
  const kept = await seatsTop();
  // The bots fill in, and it says this one won't count.
  await expect(page.locator(".fd-count-n")).toHaveText("100", { timeout: 15_000 });
  await expect(page.locator(".fd-queue-rank")).toBeVisible();
  await expect(page.locator(".fd-queue-rank")).toHaveText("Unranked match");
  expect(Math.abs((await seatsTop()) - kept), "the seats where they were").toBeLessThanOrEqual(1);
  await expect.poll(() => phase(page), { timeout: 15_000 }).toBe("vote");
  // The other one is still waiting, people only, in their lobby.
  await expect(other.locator(".fd-count-n")).toHaveText("1");
  expect(await phase(other)).toBe("lobby");
});

test("the screen stays awake in a queue and in a match, and sleeps as usual on home (Dec 4, wake-lock.ts)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await named(page, "Awake");
  // A stand-in Wake Lock API that counts the locks held.
  await page.addInitScript(() => {
    const w = window as any;
    w.__wake = { held: 0, requests: 0 };
    const request = async () => {
      w.__wake.requests++;
      w.__wake.held++;
      let released = false;
      return {
        get released() {
          return released;
        },
        release: async () => {
          if (!released) w.__wake.held--;
          released = true;
        },
      };
    };
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
  });
  await page.addInitScript(() => localStorage.setItem("brc.matchmaking", "botsoff"));
  const held = () => page.evaluate(() => (window as any).__wake.held as number);
  await page.goto(`/?debug&pool=${pool("mm-wake")}`);
  await pickMode(page);
  expect(await held(), "home: asleep as usual").toBe(0);
  // The queue (Bots off: it keeps waiting): held.
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50 · Bots off");
  await expect.poll(held, { message: "the queue: awake" }).toBe(1);
  await leaveQueue(page);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect.poll(held, { message: "home again: released" }).toBe(0);
  // A match (with bots, its votes): held; leaving it for home: released.
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("vote");
  expect(await held(), "a match: awake").toBe(1);
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Leave the match$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect.poll(held, { message: "left the match: released" }).toBe(0);
});

test("Boss raid: its screen has the three types too (and Boss alone); a Solo raid is you and 49 bots against a boss, and its results say nothing of ranking", async ({ page }) => {
  test.setTimeout(6 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await page.goto("/?debug&pace=quick&clock=20&bossMoves=1");
  await openBossRaid(page);
  // Each way of being matched is a choice of its own, with its line.
  // (The public queues are always a random boss: the Boss raid screen's pick is for the rest. boss-select.spec.ts.)
  await expect(page.getByRole("button", { name: /^Join a Boss Battle/ })).toContainText(/Random boss · up to 50 players · bots after \d+ s/);
  await expect(page.getByRole("button", { name: /^People only/ })).toContainText("Random boss · no bots · starts at 50, or 10 after 8 s");
  await expect(page.getByRole("button", { name: /^Play with bots/ })).toContainText("You and 49 bots · starts at once");
  // Boss alone is still here (you against a boss you pick).
  await expect(page.getByRole("main").getByRole("button", { name: /^Boss alone/ })).toBeVisible();
  // The full count is on screen for only MATCHMAKING.soloHoldMs (0.9 s) before the match begins: less than the gap
  // between two of Playwright's looks (1 s), so it's watched for from before PLAY (.claude/LESSONS.md, "A melt the test
  // blinked through").
  const full = await watchFor(page, { fifty: { selector: ".fd-count-n", text: /^50$/ } });
  await page.getByRole("button", { name: /^Play with bots/ }).click();
  await expect(page.locator(".fd-queue-mode")).toHaveText("Boss Battle · Solo");
  await expect.poll(async () => (await full.seen()).fifty, { timeout: 6_000 }).toBe(true);
  await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).match.runner.state.players.filter((p: any) => p.isBot).length)).toBe(49);
  // A boss with a crowd strikes (every boss but the Hidden Boss): its card counts down to it, and the intro says so.
  await expect(page.locator(".boss-next")).toHaveText(/^Strikes (in \d+ moves|after this move)$/);
  await expect(page.locator(".boss-dock-status")).toContainText("Worst mover struck every 3 moves.");
  // Play it out (the engine's move each time).
  const stopAt = Date.now() + 5 * 60_000;
  while (Date.now() < stopAt && (await phase(page)) !== "results") {
    if ((await phase(page)) === "play") {
      await page
        .evaluate(async () => {
          const m = (window as any).match;
          if (m.phase.kind !== "play" || Date.now() < m.phase.startsAt) return;
          const fen = m.phase.board.fen;
          const [top] = await m.runner.topMovesFor(fen);
          if (m.phase.kind === "play" && m.phase.board.fen === fen) m.submit(top.move);
        })
        .catch(() => undefined);
    }
    await page.waitForTimeout(300);
  }
  expect(await phase(page)).toBe("results");
  // (Nov 8, Eric: no solo "Unranked" line on a boss battle's results; it says nothing of ranking.)
  await expect(page.locator(".results-unranked")).toHaveCount(0);
});

test("two people and 98 bots: the 50 v 50 moves both ranks, so the queue never says Unranked and the end page shows your rank (Dec 30)", { tag: "@phone-only" }, async ({ page, browser }) => {
  test.setTimeout(4 * 60_000);
  const q = pool("mm-two");
  const other = await (await browser.newContext()).newPage();
  for (const [p, name] of [[page, "Counted"], [other, "Also counted"]] as const) {
    await named(p, name);
    await p.goto(`/?debug&pool=${q}`);
    await pickMode(p);
    await p.getByRole("button", { name: "PLAY", exact: true }).click();
    await expect.poll(() => code(p)).toBeTruthy();
  }
  expect(await code(other)).toBe(await code(page));
  const seen = await watchFor(page, { unranked: { selector: ".fd-queue-rank", text: /Unranked match/ } });
  await expect(page.locator(".fd-count-n")).toHaveText("100", { timeout: 20_000 });
  await expect(page.locator(".fd-queue-rank"), "its room is kept, with nothing said").toBeHidden();
  await expect.poll(() => phase(page), { timeout: 90_000 }).toMatch(/^(play|watching)$/);
  expect((await seen.seen()).unranked, "never said on the way").toBe(false);
  // Leaving is a loss that moves the rank: the page shows it like any ranked game's, with no word of "Unranked".
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  await expect(page.locator(".results h1")).toHaveText("You resigned", { timeout: 30_000 });
  await expect(page.getByTestId("es-now-rp")).toHaveText(`1 of ${MODE_RANKS.crowd.placements} placement games`, { timeout: 20_000 });
  await expect(page.locator(".results-unranked")).toHaveCount(0);
});

test("opening the app from scratch during a live match puts you back in it; leaving on purpose doesn't", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  // (One device, its storage shared by every page: the app closed and opened again.)
  const ctx = await browser.newContext(test.info().project.name === "phone" ? ({ ...devices["iPhone 13"], browserName: undefined } as any) : {});
  const q = pool("mm-rejoin");
  const first = await ctx.newPage();
  await named(first, "Comeback");
  await first.goto(`/?debug&pool=${q}`);
  await pickMode(first);
  await first.getByRole("button", { name: "PLAY", exact: true }).click();
  // Bots fill at 8 s here, then the votes begin: a live match.
  await expect.poll(() => phase(first), { timeout: 30_000 }).toBe("vote");
  const live = (await code(first))!;
  // The app is closed, then opened again from its icon (at /).
  await first.close();
  const again = await ctx.newPage();
  await again.goto("/?debug");
  await expect.poll(() => code(again), { timeout: 20_000 }).toBe(live);
  await expect.poll(() => phase(again), { timeout: 20_000 }).toMatch(/^(vote|play|watching|scoring|reveal|opening)$/);
  expect(path(again)).toBe(`/lobby/${live}`);

  // The connection lost and back: "Reconnecting…" shows in a line that's already there, then the match goes on (Dec 21: nothing said so).
  // (Once the match's own screen is drawn: its part of the app loads on its own, and cut off before it's here, there's no line to show.)
  await expect(again.locator(".screen.game .board-area").first()).toBeVisible({ timeout: 20_000 });
  await ctx.setOffline(true);
  await expect(again.getByText("Reconnecting…").first()).toBeVisible({ timeout: 10_000 });
  await ctx.setOffline(false);
  await expect(again.getByText("Reconnecting…")).toHaveCount(0, { timeout: 10_000 });

  // Your move, then the app closed and opened again twice: the move is still in, and after it's judged it's still among your moves for
  // the breakdown (Dec 21: a reload forgot the pick, and every move judged before it).
  await expect.poll(() => phase(again), { timeout: 90_000, intervals: [100] }).toBe("play");
  // (A move that's legal on the board shown: the vote may have picked Random opening or shuffled the back rows. Sent once the clock is on.)
  let mv = "";
  await expect
    .poll(
      async () => {
        const at = await again.evaluate(() => {
          const m = (window as any).match;
          return { fen: m.phase.kind === "play" ? (m.phase.board.fen as string) : null, pick: (m.myPick ?? "") as string };
        });
        if (at.fen && !at.pick)
          await again.evaluate(
            ({ fen, uci }) => {
              const m = (window as any).match;
              if (m.phase.kind === "play" && m.phase.board.fen === fen) m.submit(uci);
            },
            { fen: at.fen, uci: legalMoves(at.fen)[0]! },
          );
        return (mv = at.pick);
      },
      { timeout: 60_000, intervals: [100] },
    )
    .not.toBe("");
  const mine = (p: Page) => p.evaluate(() => (window as any).match?.moves.map((m: any) => m.move) ?? []).catch(() => []);
  await again.reload();
  await expect.poll(() => mine(again), { timeout: 60_000 }).toEqual([mv]);
  await again.reload();
  await expect.poll(() => mine(again), { timeout: 20_000 }).toContain(mv);

  // Leaving on purpose: out of a queue (Exit, not kept in it: Nov 10), then the app opened again: home. (Another device, seated nowhere else.)
  const ctx2 = await browser.newContext(test.info().project.name === "phone" ? ({ ...devices["iPhone 13"], browserName: undefined } as any) : {});
  const third = await ctx2.newPage();
  await third.goto(`/?debug&pool=${q}-2`);
  await pickMode(third);
  await third.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(third.locator(".fd-seats")).toBeVisible();
  await leaveQueue(third);
  await expect(third.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await third.close();
  const fourth = await ctx2.newPage();
  await fourth.goto("/?debug");
  await expect(fourth.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await fourth.waitForTimeout(1500);
  expect(path(fourth)).toBe("/");
  expect(await phase(fourth)).toBe("none");
});

test("a public 50 v 50 records its rank (mode ranks PR 3; a test server records it): two players, one resigns mid-match: a placement match lost, its mark, and the results screen's rank beside its XP", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const q = pool("mm-rank");
  const pages: Page[] = [];
  for (const name of ["Rankann", "Rankbo"]) {
    const ctx = await browser.newContext({ ...devices["iPhone 13"], browserName: undefined } as any);
    const p = await ctx.newPage();
    await named(p, name);
    await p.goto(`/?debug&pool=${q}`);
    await pickMode(p);
    await p.getByRole("button", { name: "PLAY", exact: true }).click();
    pages.push(p);
  }
  const [ann, bo] = pages as [Page, Page];
  await expect.poll(() => code(ann), { timeout: 30_000 }).toBeTruthy();
  const lobby = (await code(ann))!;
  await expect.poll(() => code(bo), { timeout: 30_000 }).toBe(lobby);
  // Past the votes, into the game (bots fill at 8 s here), then Ann resigns: out in the last place still open, behind Bo.
  await expect.poll(() => phase(ann), { timeout: 90_000 }).toMatch(/^(play|watching)$/);
  await ann.getByRole("button", { name: "Match options" }).click();
  await ann.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await ann.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  await expect.poll(() => phase(ann), { timeout: 10_000 }).toBe("results");
  // Stored in the result's own batch: her rank (a placement match, so no ladder yet), named by this result; the leave's mark (no fee in
  // placements); her result with no rank points.
  const me = ((await (await ann.request.get("/api/me")).json()) as { user: { id: string } }).user.id;
  await expect
    .poll(() => localSql(ann, "SELECT games, ladder, last_match FROM ranked_modes WHERE user_id = ? AND mode = 'crowd'", me), { timeout: 20_000 })
    .toEqual([{ games: 1, ladder: null, last_match: expect.stringMatching(new RegExp(`^${lobby}:\\d+$`)) }]);
  expect(await localSql(ann, "SELECT mode, kind, rp FROM ranked_conduct WHERE user_id = ?", me)).toEqual([{ mode: "crowd", kind: "leave", rp: 0 }]);
  expect(await localSql(ann, "SELECT rp FROM results WHERE user_id = ? AND lobby = ?", me, lobby)).toEqual([{ rp: null }]);
  // The results screen's answer, beside its XP: the match counted, no rank points in placements, "Placement 1/3".
  const answer = (await (await ann.request.get(`/api/xp?game=${lobby}`)).json()) as { rank?: unknown };
  expect(answer.rank).toMatchObject({ mode: "50v50", counted: true, rp: null, rank: { label: `Placement 1/${MODE_RANKS.crowd.placements}` } });
  // Play again: into the 50 v 50's queue again, for another match (Dec 21: it went home).
  // The result stays, its button greyed, until the queue's first picture, however slow the answer (Dec 24, finding 124: home flashed up).
  await ann.route("**/api/play*", async (r) => {
    await new Promise((ok) => setTimeout(ok, 1200));
    await r.continue();
  });
  const between = await pagesSeen(ann, { result: ".screen.results", queue: ".fd-queue-mode", home: ".fd-play-col" });
  await ann.getByRole("button", { name: "Play again" }).click();
  await expect(ann.getByRole("button", { name: "Play again" })).toBeDisabled();
  await expect(ann.locator(".fd-queue-mode")).toHaveText("Crowd · 50 v 50", { timeout: 20_000 });
  expect(await between(), "from the result to the queue").toEqual(["result", "queue"]);
  await expect.poll(async () => ((await code(ann)) ?? lobby) !== lobby, { timeout: 20_000 }).toBe(true);
});
