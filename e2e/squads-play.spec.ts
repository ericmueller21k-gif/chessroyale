import { expect, type Browser, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { BOARD_SEL, expectCoordsInSquares, named, pagesSeen, settled, soundOff, test, watchFor } from "./helpers.ts";

/**
 * Squads played through its screens, on the real server (wrangler dev, SQUADS_TEST on) with its bots: test lobbies
 * straight at Pairs and at the final, a Relay half, the test control "Next round", the party, and the mode's sounds.
 * Every move is a real tap on the board. On a phone and a computer (docs/areas/squads.md, "The screens"). Squads v2's
 * tokens, blocks and the vote in play: e2e/squads-v2.spec.ts.
 */

const run = Date.now().toString(36).slice(-5);

interface Seen {
  phase: string | null;
  key: string | null;
  state: string | null;
  seq: number | null;
  duty: { board: number; role: "move" | "pick"; partner: string | null } | null;
  fen: string | null;
  mine: string | null;
  partner: string | null;
  locked: boolean;
}

/** What the page's Squads client says about you now (your squad's live match, your duty in its half). */
const seen = (page: Page): Promise<Seen> =>
  page.evaluate(() => {
    const s = (window as any).squads;
    if (!s?.lobby) return { phase: null, key: null, state: null, seq: null, duty: null, fen: null, mine: null, partner: null, locked: false };
    const m = [...s.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((sd: any) => sd.seats.includes(s.myId)));
    const d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null;
    const partner = d?.players.length === 2 ? d.players.find((x: string) => x !== s.myId) : null;
    return {
      phase: s.lobby.phase,
      key: m?.key ?? null,
      state: m?.state ?? null,
      seq: m?.current?.seq ?? null,
      duty: d ? { board: d.board, role: d.role, partner } : null,
      fen: d ? m.boards[d.board].fen : null,
      mine: m ? (m.visible[s.myId] ?? null) : null,
      partner: partner && m ? (m.visible[partner] ?? null) : null,
      locked: !!m?.locked.includes(s.myId),
    };
  });

/** A tap on a square of the big board (its squares' own box, either way up). */
async function tapSquare(page: Page, sq: string) {
  const box = (await page.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  const black = await page.locator(`.board-area ${BOARD_SEL.wrap}`).evaluate((el) => el.classList.contains("orientation-black"));
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  const x = black ? 7 - f : f;
  const y = black ? r : 7 - r;
  await page.mouse.click(box.x + (x + 0.5) * (box.width / 8), box.y + (y + 0.5) * (box.height / 8));
}

/** A move made the way a player makes it: tap the piece, tap its square. */
async function tapMove(page: Page, uci: string) {
  await tapSquare(page, uci.slice(0, 2));
  await tapSquare(page, uci.slice(2, 4));
}

const legal = (fen: string) => new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));

/** Waits for a half that asks something of you (a move, a pick or a block) in a new half. */
async function nextDuty(page: Page, after: string | null, timeout = 90_000): Promise<Seen> {
  let s: Seen | null = null;
  await expect
    .poll(
      async () => {
        s = await seen(page);
        return !!s.duty && `${s.key}/${s.seq}` !== after;
      },
      { timeout, intervals: [250] },
    )
    .toBe(true);
  return s!;
}

/** Into a test lobby (the test controls' link), past the votes ("Skip votes": the test control in the votes). */
async function testLobby(page: Page, start: "relay" | "pairs" | "final", clock = "90,0,3,0", mode?: "mercenary") {
  await named(page, "Tess");
  await page.addInitScript(() => ((window as any).__soundLog = []));
  // (`mode`: no Mode vote; the Start vote first.)
  await page.goto(`/squads/test/${start}?nolanding&debug&clock=${clock}${mode ? `&mode=${mode}` : ""}`);
  // The waiting room: a test lobby fills with bots a few seconds after it opens.
  await expect(page.locator(".fd-queue-mode")).toHaveText("Squads · 8 squads of 4", { timeout: 20_000 });
  await expect(page.locator(".fd-queue-line")).toContainText(/Test lobby|Squads formed/);
  // (The count keeps room for two digits, so "/ 32" stays put as the tenth player comes in. Dec 22.)
  const room = await page.locator(".fd-count-n").evaluate((e) => {
    const two = e.cloneNode() as HTMLElement;
    two.style.cssText = "position:absolute;min-width:0";
    two.textContent = "10";
    e.parentElement!.append(two);
    const widths = [e, two].map((x) => x.getBoundingClientRect().width);
    two.remove();
    return widths[0]! - widths[1]!;
  });
  expect(Math.abs(room), "the count's box, one digit or two").toBeLessThanOrEqual(0.5);
  await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 30_000 });
  // (The Mode vote first; nobody voting in it here: Classic.)
  await expect(page.locator(".vote-title h1")).toHaveText(mode ? "How do the boards start?" : "Which mode?");
  expect(await page.locator(".vote-title h1").evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Skip votes" }).click();
  await expect.poll(async () => (await seen(page)).phase, { timeout: 20_000 }).toBe("bracket");
}

/** No sideways scroll, and every squad's short name whole in the phone's strip. */
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  const cut = await page.locator(".sq-strip-name").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 0.5).map((e) => e.textContent));
  expect(cut).toEqual([]);
}

test("Pairs (a test lobby): your partner's pick shows live, both squads' tokens and block points show, lock in a different pick, then the coin-flip reveal; Next round moves on", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await testLobby(page, "pairs");
  // Every squad's clock is on screen (the strip on a phone, the side panel on a computer). The side panel has your own squad
  // pinned at the top as well as in its place: nine rows (Nov 1).
  const standings = page.locator(test.info().project.name === "desktop" ? ".sq-side .sq-row" : ".sq-strip-chip");
  await expect(standings).toHaveCount(test.info().project.name === "desktop" ? 9 : 8);
  const s = await nextDuty(page, null);
  expect(s.duty!.role).toBe("pick");
  await expect(page.locator(".sq-status")).toContainText(/^Pick with /);
  await expect(page.locator(".sq-mark.you")).toBeVisible();
  // The tiny boards wait until you've locked in.
  await expect(page.locator("button.sq-tiny")).toHaveCount(0);
  await fits(page);
  // Your partner (a bot) picks within its thinking time: it shows live.
  await expect.poll(async () => (await seen(page)).partner, { timeout: 30_000 }).not.toBeNull();
  const partner = (await seen(page)).partner!;
  await expect(page.locator(".sq-choice.partner strong")).not.toHaveText("thinking…");
  // Each squad's same-move tokens, under the board for both squads, as the match has them; Classic has no block points (and no Block
  // button). (Not always ×5 each by your first pick: a board's opening can leave one move, as the Steinitz Gambit's 5.Ke2, and a pair
  // of bots then spends a token in the half before yours, as the rules say. Nov 25: "×4" was right, the test's ×5 wasn't.)
  const tokens = () =>
    page.evaluate(() => {
      const s = (window as any).squads;
      const m = [...s.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((sd: any) => sd.seats.includes(s.myId)));
      const mine = m.sides.findIndex((sd: any) => sd.seats.includes(s.myId));
      const shown = (you: boolean) => document.querySelector(`.sq-clockline .sq-clockline-side${you ? ".you" : ":not(.you)"} .sq-res-tokens`)?.textContent ?? null;
      return { shown: [shown(true), shown(false)], match: [`×${m.tokens[mine]}`, `×${m.tokens[1 - mine]}`] };
    });
  await expect
    .poll(async () => {
      const t = await tokens();
      return t.shown.join() === t.match.join() || t;
    })
    .toBe(true);
  expect((await tokens()).match.every((t) => /^×[0-5]$/.test(t))).toBe(true);
  await expect(page.locator(".sq-clockline .sq-res-tokens")).toHaveCount(2);
  await expect(page.locator(".sq-clockline .sq-res-bank")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Block/ })).toHaveCount(0);
  // Yours, different from theirs (the same move would use a token): tap it, then lock in.
  const mine = legal(s.fen!).find((m) => m.slice(0, 2) !== partner.slice(0, 2) && m.length === 4)!;
  const reveal = await watchFor(page, {
    flipping: { selector: ".sq-status", text: /Flipping the coin/ },
    coin: { selector: ".sq-status", text: /The coin plays/ },
    ghosts: { selector: ".shade-layer piece.shade" },
  });
  await tapMove(page, mine);
  await expect.poll(async () => (await seen(page)).mine).toBe(mine);
  await expect(page.locator(".sq-choice.you strong")).not.toHaveText(/tap a/);
  await page.getByRole("button", { name: "Lock in my pick" }).click();
  // Locked in (or, everyone else in already, the half is over at once): the tiny boards open.
  await expect.poll(async () => (await seen(page)).locked || (await seen(page)).seq !== s.seq || (await seen(page)).state !== "half").toBe(true);
  await expect(page.locator("button.sq-tiny").first()).toBeVisible();
  // The reveal: both picks slide in as ghosts with their pickers' names, the coin lands, the move plays.
  await expect.poll(() => reveal.seen(), { timeout: 40_000 }).toEqual({ flipping: true, coin: true, ghosts: true });
  // The move it played made the normal move sound.
  await expect.poll(() => page.evaluate(() => (window as any).__soundLog.some((l: string) => /^(move|capture|castle):/.test(l))), { timeout: 10_000 }).toBe(true);
  // Next round (the test control): this round ends now; your squad is out (the card) or through to the final.
  const next = await watchFor(page, { out: { selector: ".sq-out .sq-card-title", text: /Knocked out/ }, final: { selector: ".sq-banner-title", text: /SQUAD FINAL/ } });
  await page.getByRole("button", { name: "Next round" }).click();
  await expect.poll(async () => Object.values(await next.seen()).some(Boolean), { timeout: 20_000 }).toBe(true);
  await fits(page);
  // XP (Nov 9): knocked out, the card's XP box; a test lobby records nothing, so it says so.
  if ((await next.seen()).out) await expect(page.locator(".sq-out .es-earned-xp .es-earned-why")).toHaveText("No XP: test game.");
  // Knocked out (put so here if your squad went through), the card is made once: when the view behind it is made again for another match,
  // it's the same card, its XP and coins not drawn again already counted (Dec 21, the play-through's finding 6).
  await page.evaluate(() => {
    const s = (window as any).squads;
    s.placed ??= { squadId: s.mySquad.id, placement: 5, coins: 0, crates: 0, recorded: false };
    s.emit();
  });
  await expect(page.locator(".sq-out")).toBeVisible();
  const once = await page.evaluate(async () => {
    const s = (window as any).squads;
    const card = document.querySelector(".sq-out");
    const view = document.querySelector(".sq-game, .sq-wait")!;
    s.matches.clear();
    s.emit();
    for (let i = 0; i < 30 && document.contains(view); i++) await new Promise(requestAnimationFrame);
    return { remade: !document.contains(view), same: !!card && document.querySelector(".sq-out") === card };
  });
  expect(once).toEqual({ remade: true, same: true });
});

/** The move that decides your match is seen before the card or the results come over it (Dec 31: the final's last vote was up for 37 ms). */
for (const [start, fen, card, ms] of [
  // (White mates at once.)
  ["final", "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", ".sq-results", 4000],
  // (Out: put so here if your squad went through.)
  ["relay", "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", ".sq-out", 800],
] as const)
  test(`the last move of your ${start === "final" ? "final is shown before the results" : "last match is shown before the knocked-out card"}`, { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(150_000);
    await page.addInitScript((card) => {
      const at: { decided?: number; card?: number } = ((window as any).__last = {});
      const look = () => {
        const s = (window as any).squads;
        if (s && [...s.matches.values()].some((m: any) => s.sideIn(m) !== null && m.result && m.result.winner !== null) && !at.decided) {
          at.decided = performance.now();
          if (card === ".sq-out") s.placed ??= { squadId: s.mySquad.id, placement: 5, coins: 0, crates: 0, recorded: false };
          s.emit();
        }
        if (document.querySelector(card)) at.card ??= performance.now();
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, card);
    await named(page, "Tess");
    await page.goto(`/squads/test/${start}?nolanding&debug&seat=white&mode=classic&clock=blitz&bots=strong&fen=${encodeURIComponent(fen)}`);
    await page.getByRole("button", { name: "Skip votes" }).click({ timeout: 40_000 });
    await nextDuty(page, null, 60_000);
    await tapMove(page, "a1a8");
    await expect(page.locator(card)).toBeVisible({ timeout: 60_000 });
    const last = await page.evaluate(() => (window as any).__last as { decided: number; card: number });
    expect(last.card - last.decided).toBeGreaterThan(ms);
    if (start !== "final") return;
    // Reloaded on the results: the end page again (Dec 31: home, "That match has ended."). Left from there, home stays home.
    const title = (await page.locator(".sq-results .es-title").textContent())!;
    await page.reload();
    await expect(page.locator(".sq-results .es-title")).toHaveText(title, { timeout: 20_000 });
    await page.locator(".sq-results").getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.locator(".sq-results")).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 20_000 });
  });

test("a drawn final's last move is shown before Armageddon, whose 6 s to pick a color are whole (Dec 31: it was never seen)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const at: { drawn?: number; caps?: number } = ((window as any).__last = {});
    const look = () => {
      if (/draw/.test(document.querySelector(".sq-status")?.textContent ?? "")) at.drawn ??= performance.now();
      if (/ARMAGEDDON/.test(document.querySelector(".sq-banner-title")?.textContent ?? "")) at.caps ??= performance.now();
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await named(page, "Tess");
  // (White's one move takes the queen: king against king.)
  await page.goto(`/squads/test/final?nolanding&debug&seat=white&mode=classic&clock=blitz&bots=strong&fen=${encodeURIComponent("k7/8/8/8/8/8/6q1/7K w - - 0 1")}`);
  await page.getByRole("button", { name: "Skip votes" }).click({ timeout: 40_000 });
  await expect(page.locator(".sq-banner-title")).toHaveText("ARMAGEDDON", { timeout: 60_000 });
  const got = await page.evaluate(() => {
    const m: any = [...(window as any).squads.matches.values()].pop();
    return { ...(window as any).__last, left: m.armageddonChoice.until - Date.now() } as { drawn: number; caps: number; left: number };
  });
  expect(got.caps - got.drawn).toBeGreaterThan(2000);
  expect(got.left).toBeGreaterThan(4500);
  // (Then its board, played on.)
  await expect.poll(() => page.evaluate(() => { const m: any = [...(window as any).squads.matches.values()].pop(); return m.armageddon && m.state === "half"; }), { timeout: 20_000 }).toBe(true);
});

for (const mode of ["classic", "mercenary"] as const)
test(`the final (a test lobby${mode === "mercenary" ? ", Mercenary" : ""}): the whole squad votes, teammates' picks named on the board, Lock in and every Copy whole on a small phone and in a computer's panel, copy one, lock in, the most picked plays`, { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(300_000);
  if (mode === "mercenary") {
    // The longest vote title, whole on a small phone beside the test controls (Dec 17: "How do the boards st…" at 360 × 640).
    await page.setViewportSize({ width: 360, height: 640 });
  }
  await testLobby(page, "final", undefined, mode === "mercenary" ? "mercenary" : undefined);
  await page.setViewportSize({ width: 390, height: 844 });
  const reveal = await watchFor(page, {
    intro: { selector: ".sq-banner-title", text: /SQUAD FINAL/ },
    tags: { selector: ".sq-pick-tag" },
    decided: { selector: ".sq-status", text: /plays|A tie|Nobody picked/ },
  });
  const s = await nextDuty(page, null, 120_000);
  expect(s.duty!.role).toBe("pick");
  await expect(page.locator(".sq-status")).toContainText(/^Vote with your squad/);
  // Lock in holds its place as the picks come in (Dec 18): each teammate's row is a Copy button's height before their pick, so the
  // fit check below holds however many picks are in (the card grew 13 px a pick, and its last Copy left a tablet's foot on main).
  const lockTop = () => page.locator(".sq-lockin").evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const lockAtOpen = await lockTop();
  // Teammates' picks come in live (bots), each named where it lands; copy one.
  const copy = page.getByRole("button", { name: /^Copy / }).first();
  await expect(copy).toBeVisible({ timeout: 30_000 });
  const theirs = await page.evaluate(() => {
    const sq = (window as any).squads;
    const m = [...sq.matches.values()].find((x: any) => x.state === "half" && x.sides.some((sd: any) => sd.seats.includes(sq.myId)));
    return Object.entries(m.visible as Record<string, string>).find(([id]) => id !== sq.myId)?.[1] ?? null;
  });
  expect(theirs).not.toBeNull();
  // Lock in, every Copy button and every name tag whole and on screen (Dec 17, the vote's fit): on a small phone (360 × 640, where the
  // page can't scroll: the final's board smaller) and in a computer's 280 px panel (the tablet across: the list over the button).
  // Mercenary's coins line on screen under them too (Dec 17: 13 px below a small phone's foot, 13 below a tablet's); every squad's name
  // in the strip whole; the free pill on one line with its widest text ("free 17.5" wrapped on a 360 phone). (900 × 700, a computer's
  // window, in "a small window" below: this context is a phone's.)
  for (const [width, height] of [[360, 640], [768, 1024], [1024, 768]] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const on = (el: Element) => {
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && !!hit && el.contains(hit);
          };
          const lock = document.querySelector(".sq-lockin");
          const kit = document.querySelector(".mc-kitline");
          const pill = document.querySelector<HTMLElement>(".sq-clockline .sq-free");
          const text = pill?.textContent ?? "";
          if (pill) pill.textContent = "free 17.5";
          const pillH = pill ? pill.getBoundingClientRect().height : 0;
          if (pill) pill.textContent = text;
          return {
            lockIn: !!lock && on(lock),
            kit: kit ? on(kit) : null,
            namesCut: [...document.querySelectorAll(".sq-strip-name")].filter((e) => e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 0.5).map((e) => e.textContent),
            pillOneLine: pillH > 0 && pillH < 22,
            copies: [...document.querySelectorAll(".sq-copy")].every(on),
            cutRows: [...document.querySelectorAll(".sq-choice")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
            tagsOff: [...document.querySelectorAll(".sq-pick-tag")].filter((e) => e.getBoundingClientRect().left < 0 || e.getBoundingClientRect().right > innerWidth).length,
          };
        }),
      )
      .toEqual({ lockIn: true, kit: mode === "mercenary" ? true : null, namesCut: [], pillOneLine: true, copies: true, cutRows: [], tagsOff: 0 });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  // (The sideways tablet's 1366 px page is the phone's again first, tablet-across.ts: read before that, Lock in was at 1745. Dec 23.)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(390);
  expect(await lockTop()).toBe(lockAtOpen);
  await copy.click();
  await expect.poll(async () => (await seen(page)).mine).not.toBeNull();
  await page.getByRole("button", { name: "Lock in my vote" }).click();
  // The vote: the most picked move plays, and it is one of the picks made.
  await expect.poll(async () => (await seen(page)).seq !== s.seq || (await seen(page)).state !== "half", { timeout: 60_000 }).toBe(true);
  const vote = await page.evaluate((key) => {
    const sq = (window as any).squads;
    const m = sq.matches.get(key);
    return m.last?.events.find((e: any) => e.kind === "vote") ?? null;
  }, s.key);
  expect(vote).not.toBeNull();
  expect(vote.picks).toContain(vote.move);
  expect(vote.tally[0].votes).toBe(vote.tally.find((t: any) => t.move === vote.move).votes);
  await expect.poll(() => reveal.seen(), { timeout: 60_000 }).toEqual({ intro: true, tags: true, decided: true });
  await fits(page);
  // Next round ends the final: the results, every squad placed.
  await page.getByRole("button", { name: "Next round" }).click();
  await expect(page.locator(".sq-places li")).toHaveCount(8, { timeout: 20_000 });
  await expect(page.getByRole("button", { name: /Play again|Back to your party/ })).toBeVisible();
  // Your Squads rank's line under your place (R2, Dec 5): a test lobby records nothing, so it says so, on one line.
  const rank = page.getByTestId("sq-rank");
  await expect(rank).toHaveText("Unranked match");
  expect((await rank.boundingBox())!.height).toBeLessThan(26);
  // Play again: the results stay, the button greyed, until the queue's first picture (Dec 24, finding 124: home flashed up between).
  if (mode === "mercenary") return;
  await page.route("**/api/squads/play*", async (r) => {
    await new Promise((ok) => setTimeout(ok, 1200));
    await r.continue();
  });
  const between = await pagesSeen(page, { result: ".sq-places", queue: ".fd-queue-mode", home: ".fd-play-col" });
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByRole("button", { name: "Play again" })).toBeDisabled();
  await expect(page.locator(".fd-queue-mode")).toBeVisible({ timeout: 20_000 });
  expect(await between(), "from the results to the queue").toEqual(["result", "queue"]);
});

/** The final's name tags at every key size, Eric's laptop and a 320 px phone (Dec 23, finding 93). */
const TAG_SIZES: [number, number][] = [[320, 568], [1536, 730], ...KEY_SIZES.map((s): [number, number] => [s.width, s.height])];
const TAG_NAMES = ["Coffeehousechamp", "Pawnstarsunrises", "Longcastlewizard", "Queensidecapture"];
/** You first, then four teammates: where each one's pick lands. */
const TAG_PICKS: Record<string, string[]> = {
  "two moves to one square, two next to it": ["g1f3", "e2f3", "g2f3", "d2e3", "f2g3"],
  "all five on one square": ["g1f3", "g1f3", "g1f3", "g1f3", "g1f3"],
  "neighboring squares": ["e2e4", "d2d4", "c2c4", "f2f4", "e4e5"],
  "one edge file and corner": ["a7a8", "a7b8", "a2a1", "a7a8", "b2b1"],
  "the other edge file and corner": ["h7h8", "g7h8", "h2h1", "g7g8", "h2h1"],
};

test("the final's name tags (Dec 23): every teammate's name whole, none over another and all on the board, for picks on one square, side by side and at the edges, from both sides, at every key size and 320 x 568", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })).newPage();
  await testLobby(page, "final");
  await nextDuty(page, null, 120_000);
  // The half held as it is (no more news from the server), with a fifth teammate, and long names.
  await page.evaluate((names) => {
    const s = (window as any).squads;
    s.onMessage = () => {};
    const m = [...s.matches.values()].find((x: any) => x.state === "half" && x.sides.some((sd: any) => sd.seats.includes(s.myId)));
    const duty = m.current.duties.find((x: any) => x.players.includes(s.myId));
    const team = duty.players.filter((p: string) => p !== s.myId);
    s.lobby.players.push({ ...s.lobby.players.find((p: any) => p.id === team[0]), id: "fifth" });
    duty.players = [s.myId, ...team, "fifth"];
    duty.players.slice(1).forEach((id: string, i: number) => (s.lobby.players.find((p: any) => p.id === id).name = names[i]));
    (window as any).__tags = { m, players: duty.players };
  }, TAG_NAMES);
  const bad: string[] = [];
  for (const [width, height] of TAG_SIZES) {
    await page.setViewportSize({ width, height });
    for (const side of ["white", "black"]) {
      for (const [what, picks] of Object.entries(TAG_PICKS)) {
        const wrong = await page.evaluate(
          async ({ side, picks, names }) => {
            const s = (window as any).squads;
            const { m, players } = (window as any).__tags;
            const frame = () => new Promise(requestAnimationFrame);
            // (The other side of the board: the two squads' seats swapped.)
            if (!document.querySelector(`.board-area .orientation-${side}`)) m.sides.reverse();
            m.visible = Object.fromEntries(players.map((p: string, i: number) => [p, picks[i]]));
            s.emit();
            for (let i = 0; i < 3; i++) await frame();
            const board = document.querySelector(".name-tags")!.getBoundingClientRect();
            const tags = [...document.querySelectorAll<HTMLElement>(".sq-pick-tag")];
            const boxes = tags.map((e) => ({ text: e.textContent!, r: e.getBoundingClientRect() }));
            const out: string[] = [];
            if (!document.querySelector(`.board-area .orientation-${side}`)) out.push(`not seen from ${side}`);
            for (const n of ["You", ...names]) if (!boxes.some((b) => b.text.includes(n))) out.push(`${n} not named`);
            for (const e of tags.flatMap((t) => [t, ...t.querySelectorAll<HTMLElement>("*")])) {
              if (e.scrollWidth > e.clientWidth + 1) out.push(`cut: ${e.textContent}`);
              if (parseFloat(getComputedStyle(e).fontSize) < 11) out.push(`small text: ${e.textContent}`);
            }
            if (!document.querySelector(".sq-pick-tag.you, .sq-pick-tag .you")?.textContent?.includes("You")) out.push("yours not marked");
            boxes.forEach(({ text, r }, i) => {
              if (r.left < board.left - 0.5 || r.right > board.right + 0.5 || r.top < board.top - 0.5 || r.bottom > board.bottom + 0.5) out.push(`off the board: ${text}`);
              for (const o of boxes.slice(i + 1)) if (Math.min(r.right, o.r.right) - Math.max(r.left, o.r.left) > 0.5 && Math.min(r.bottom, o.r.bottom) - Math.max(r.top, o.r.top) > 0.5) out.push(`${text} over ${o.text}`);
            });
            return out;
          },
          { side, picks, names: TAG_NAMES },
        );
        if (wrong.length) bad.push(`${width} x ${height}, ${side}, ${what}: ${wrong.join("; ")}`);
      }
    }
  }
  expect(bad).toEqual([]);
});

test("the reveal's names (Dec 23): two moves to one square, long names side by side and a pair's one move, all whole and apart at every key size and 320 x 568; none moves as the reel steps and lands", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await (await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })).newPage();
  await testLobby(page, "final");
  await nextDuty(page, null, 120_000);
  // The reveal of `picks` (you first), or of a pair's, held on this page in a position they're all legal in: no more news from the server.
  await page.evaluate(({ names, fen }) => {
    const s = (window as any).squads;
    s.onMessage = () => {};
    const m = [...s.matches.values()].find((x: any) => x.state === "half" && x.sides.some((sd: any) => sd.seats.includes(s.myId)));
    const duty = m.current.duties.find((x: any) => x.players.includes(s.myId));
    const players = [s.myId, ...duty.players.filter((p: string) => p !== s.myId)];
    players.slice(1).forEach((id, i) => (s.lobby.players.find((p: any) => p.id === id).name = names[i]));
    (window as any).__reveal = (picks: string[]) => {
      const tally = [...new Set(picks)].map((move) => ({ move, votes: picks.filter((p) => p === move).length })).sort((a, b) => b.votes - a.votes);
      const tied = tally.filter((t) => t.votes === tally[0]!.votes).map((t) => t.move);
      const base = { turn: m.turn, half: "w", board: duty.board, side: duty.side, players: players.slice(0, picks.length), move: tied.at(-1) };
      const event = picks.length === 2 ? { kind: "pair", ...base, picks, missed: [false, false], same: picks[0] === picks[1], token: null, coin: picks[0] === picks[1] ? null : 1 } : { kind: "vote", ...base, picks, tally, tied, coin: tied.length > 1 ? tied.length - 1 : null };
      m.state = "show";
      m.last = { seq: 1, events: [event], before: m.boards.map(() => fen), at: Date.now(), until: Date.now() + 60_000, missed: [] };
      s.emit();
    };
    /** What's wrong with the names as drawn, and where each tag is. */
    (window as any).__names = (who: string[]) => {
      const board = document.querySelector(".board-area .shade-layer")!.getBoundingClientRect();
      const tags = [...document.querySelectorAll<HTMLElement>(".reveal-tag")].map((e) => ({ e, text: e.textContent!, r: e.getBoundingClientRect() }));
      const wrong: string[] = who.filter((n) => !tags.some((t) => t.text.includes(n))).map((n) => `${n} not named`);
      if ([...document.querySelectorAll(".reveal-tag .you")].map((e) => e.textContent).join() !== "You") wrong.push("yours not marked");
      tags.forEach(({ e, text, r }, i) => {
        for (const x of e.querySelectorAll<HTMLElement>("span")) if (x.scrollWidth > x.clientWidth + 1 || parseFloat(getComputedStyle(x).fontSize) < 11) wrong.push(`cut or small: ${x.textContent}`);
        if (r.left < board.left - 0.5 || r.right > board.right + 0.5 || r.top < board.top - 0.5 || r.bottom > board.bottom + 0.5) wrong.push(`off the board: ${text}`);
        for (const o of tags.slice(i + 1)) if (Math.min(r.right, o.r.right) - Math.max(r.left, o.r.left) > 0.5 && Math.min(r.bottom, o.r.bottom) - Math.max(r.top, o.r.top) > 0.5) wrong.push(`${text} over ${o.text}`);
      });
      return { wrong, at: tags.map((t) => `${t.text} ${Math.round(t.r.left)},${Math.round(t.r.top)}`).join(" | ") };
    };
  }, { names: TAG_NAMES, fen: "8/6QR/2k5/8/8/4pp2/R1PPPPP1/1R1K2N1 w - - 0 1" });
  const show = (picks: string[]) =>
    page.evaluate(
      async ({ picks, names }) => {
        const w = window as any;
        const frame = () => new Promise(requestAnimationFrame);
        w.__reveal(picks);
        // (The last reveal's names are off the page first.)
        for (let i = 0; i < 3; i++) await frame();
        const until = performance.now() + 1500;
        do await frame();
        while (performance.now() < until && (!document.querySelector(".reveal-tag") || w.__names(["You", ...names.slice(0, picks.length - 1)]).wrong.length));
        return document.querySelector(".reveal-tag") ? w.__names(["You", ...names.slice(0, picks.length - 1)]).wrong : ["no names"];
      },
      { picks, names: TAG_NAMES },
    );
  const bad: string[] = [];
  for (const [width, height] of TAG_SIZES) {
    await page.setViewportSize({ width, height });
    for (const picks of [["g1f3", "e2f3", "g2f3", "d2e3"], ["d2d4", "c2c4", "b1b4", "a2a4"], ["g7g8", "g7h8", "h7h8", "h7h8"], ["a2a1", "b1a1"], ["g1f3", "g1f3"]]) {
      const wrong = await show(picks);
      if (wrong.length) bad.push(`${width} x ${height}, ${picks.join(" ")}: ${wrong.join("; ")}`);
    }
  }
  expect(bad).toEqual([]);
  // A tie: from the names' first frame to the last one before the move plays, each stays where it is while the reel steps and lands.
  await page.setViewportSize({ width: 390, height: 844 });
  // (The window and the board are the phone's first: the board takes its size a moment after the window, and a reading in between saw
  // 1920's 984 px board. Dec 23.)
  await expect.poll(() => page.evaluate(() => innerWidth === 390 && document.querySelector(".board-area .shade-layer")!.getBoundingClientRect().right <= 390)).toBe(true);
  const places = await page.evaluate(async () => {
    const w = window as any;
    w.__reveal(["g1f3", "e2f3", "d2e3", "f2e3"]);
    const seen = new Set<string>();
    const until = performance.now() + 2200;
    let lit = false;
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame);
      if (document.querySelector(".reveal-tag")) seen.add(w.__names([]).at);
      lit ||= !!document.querySelector(".reveal-tag.not-chosen");
    }
    return { seen: [...seen], lit };
  });
  expect(places.lit).toBe(true);
  expect(places.seen).toHaveLength(1);
});

test("Relay (a test lobby): your move on your board shows at once, then the tiny boards open; watch one, a tap on yours brings you back", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await testLobby(page, "relay");
  const s = await nextDuty(page, null);
  expect(s.duty!.role).toBe("move");
  await expect(page.locator(".sq-status")).toContainText(/^Your move · Board \d/);
  // Every board in the lobby: 12 tiny boards (4 matches on 3 boards, Nov 5), yours marked.
  await expect(page.locator(".sq-tiny")).toHaveCount(12);
  await expect(page.locator(".sq-mark.you")).toHaveCount(1);
  await expect(page.locator(".sq-mark.next")).toHaveCount(1);
  await expect(page.locator("button.sq-tiny")).toHaveCount(0);
  await fits(page);
  const mine = legal(s.fen!).find((m) => m.length === 4)!;
  // (Under the board only the arrows and the turn order, Nov 5: you're lit there until you've moved; no "Your move" box.)
  await expect(page.locator(".sq-to-row.you.lit")).toHaveCount(1);
  await expect(page.locator(".sq-duty")).toHaveCount(0);
  const moved = await watchFor(page, { moved: { selector: ".sq-status", text: /^Moved · Board/ } });
  await tapMove(page, mine);
  // At once: your move is on your board (nothing snaps back).
  await expect.poll(() => moved.seen(), { timeout: 5000 }).toEqual({ moved: true });
  await expect(page.locator(".sq-to-row.you.lit")).toHaveCount(0);
  // A beat later (Quick board jump, on by default) the big board is the one you play next (e2e/squads-watch.spec.ts).
  await expect(page.locator(".sq-tiny.on .sq-mark.next")).toHaveCount(1, { timeout: 5000 });
  // The tiny boards are tappable now: watch another board full size, then back.
  const others = page.locator("button.sq-tiny:not(.is-you)");
  await expect(others.first()).toBeVisible();
  // (No "Back to my board" button since Nov 5: a tap on your own tiny board.)
  await expect(page.getByRole("button", { name: "Back to my board" })).toHaveCount(0);
  // (The big board's coordinates in their own squares, either way up: on the board you play next, then back on yours.)
  await expectCoordsInSquares(page);
  await page.locator("button.sq-tiny.is-you").click();
  await expect(page.locator(".sq-tiny.on")).toHaveClass(/is-you/);
  await expectCoordsInSquares(page);
  await others.nth(3).click();
  await expect(page.locator(".sq-status")).toContainText(/^Watching Board \d|is over/);
  await page.locator("button.sq-tiny.is-you").click();
  await expect(page.locator(".sq-tiny.on")).toHaveClass(/is-you/);
  // The half resolves: your move stays on the board, and the bot work came from this device.
  await expect.poll(async () => (await seen(page)).state, { timeout: 40_000 }).not.toBe("half");
  await expect.poll(() => page.evaluate(() => (window as any).squads.botAnswers), { timeout: 30_000 }).toBeGreaterThan(0);
});

test("the party: one makes it, a friend joins by link, the leader presses PLAY, both sit in one squad", { tag: "@phone-only" }, async ({ page, browser }) => {
  test.setTimeout(180_000);
  const pool = `sqp-${run}-${test.info().project.name}`;
  await named(page, "Ann");
  await page.goto(`/?nolanding&debug&pool=${pool}`);
  await page.getByRole("radio", { name: /Squads/ }).click();
  await expect(page.locator(".fd-hint")).toHaveText(/^Bots fill any empty seat/);
  await page.getByRole("radio", { name: /^Party/ }).click();
  const sheet = page.getByRole("dialog", { name: "Squads party" });
  await sheet.getByRole("button", { name: "Create a party" }).click();
  const code = (await page.locator(".sq-invite-code").textContent({ timeout: 15_000 }))!.trim();
  expect(code).toMatch(/^[A-Z2-9]{5}$/);
  await expect(page.locator(".sq-party-members li:not(.empty)")).toHaveCount(1);
  // A friend opens the invite link: the join form, with the code filled in.
  const friend = await (await newPlayer(browser, test.info().project.name)).newPage();
  await named(friend, "Bo");
  await friend.goto(`/squads/party/${code}?nolanding&debug&pool=${pool}`);
  const join = friend.getByRole("dialog", { name: "Squads party" });
  await expect(join.getByLabel("Party code")).toHaveValue(code);
  await join.getByRole("button", { name: "Join party" }).click();
  await expect(page.locator(".sq-party-members li:not(.empty)")).toHaveCount(2);
  await expect(friend.locator(".sq-party-state")).toContainText("Waiting for Ann to press PLAY");
  // The leader queues everyone: both land in one lobby, in one squad, once bots fill it.
  await page.getByRole("button", { name: /^PLAY · 2 players/ }).click();
  for (const p of [page, friend]) await expect(p.locator(".fd-queue-mode")).toHaveText("Squads · 8 squads of 4", { timeout: 20_000 });
  // The waiting room keeps its size when the squads form (Dec 17, the playtest's item 5; Eric's rule, nothing shifts): the seats' box and
  // Exit (or Cancel) stand where they stood before the bots filled it.
  const room = () =>
    page.evaluate(() => {
      const at = (sel: string) => {
        const r = document.querySelector(sel)!.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height].map(Math.round);
      };
      return { formed: !!(window as any).squads?.lobby?.squads?.length, room: at(".sq-room"), exit: at(".fd-exit-row, .fd-cancel") };
    });
  const lobby = async (p: Page) => p.evaluate(() => (window as any).squads?.code ?? null);
  expect(await lobby(page)).toBe(await lobby(friend));
  await expect(page.locator(".fd-queue-rank")).toHaveText("Your party sits together in one squad", { timeout: 10_000 });
  const waiting = await room();
  expect(waiting.formed).toBe(false);
  // The friend steps out to home, still in line: they picked no mode there, and the line over PLAY says what the leader's does (Dec 24:
  // "Tap a game mode to get started").
  await friend.getByRole("button", { name: "Exit", exact: true }).click();
  await expect(friend.locator(".fd-search-title")).toHaveText("Searching · Squads");
  expect(await friend.locator(".fd-hint").innerText()).toMatch(/^Bots fill the empty seats in your lobby after \d+ s$/);
  await expect.poll(() => page.evaluate(() => (window as any).squads.lobby.squads.length), { timeout: 30_000 }).toBe(8);
  expect(await room()).toEqual({ ...waiting, formed: true });
  const squadOf = (p: Page) => p.evaluate(() => (window as any).squads.mySquad?.id ?? null);
  expect(await squadOf(page)).not.toBeNull();
  // (The friend is taken back in as the lobby fills.)
  await expect.poll(() => squadOf(friend), { timeout: 20_000 }).toBe(await squadOf(page));
  await fits(page);
});

test("a party of four's comings and goings (Dec 30): a fifth is told it's full on the join form; a member away at PLAY, back after it, stays in the party; a reload in the lobby still knows the party; the seats' frames stand apart", { tag: "@phone-only" }, async ({ page, browser }) => {
  test.setTimeout(180_000);
  const pool = `sqfour-${run}-${test.info().project.name}`;
  const [bo, cy, di, ed] = await Promise.all(
    ["Bo", "Cy", "Di", "Ed"].map(async (name) => {
      const p = await (await newPlayer(browser, test.info().project.name)).newPage();
      await named(p, name);
      return p;
    }),
  ) as [Page, Page, Page, Page];
  await named(page, "Ann");
  await page.goto(`/?nolanding&debug&pool=${pool}`);
  await page.getByRole("radio", { name: /Squads/ }).click();
  await page.getByRole("radio", { name: /^Party/ }).click();
  await page.getByRole("button", { name: "Create a party" }).click();
  const link = `/squads/party/${(await page.locator(".sq-invite-code").textContent({ timeout: 15_000 }))!.trim()}?nolanding&debug&pool=${pool}`;
  const members = page.locator(".sq-party-members li:not(.empty)");
  for (const [i, p] of [bo, cy, di].entries()) {
    await p.goto(link);
    await p.getByRole("button", { name: "Join party" }).click();
    await expect(members).toHaveCount(i + 2);
  }
  // Full: why, on the form to make or join another, never an empty party to leave.
  await ed.goto(link);
  await ed.getByRole("button", { name: "Join party" }).click();
  await expect(ed.locator(".sq-party .fd-error")).toHaveText("This party is full.");
  await expect(ed.getByRole("button", { name: "Create a party" })).toBeEnabled();
  await expect(ed.locator(".sq-party-members")).toHaveCount(0);
  // Di is away as Ann presses PLAY, then back while the lobby waits for players: no seat there, so Di is in the party's window.
  await di.goto("about:blank");
  await expect(page.locator(".sq-party-members li.away")).toHaveCount(1, { timeout: 20_000 });
  await page.getByRole("button", { name: /^PLAY · 3 players/ }).click();
  for (const p of [page, bo, cy]) await expect(p.locator(".fd-queue-mode")).toHaveText("Squads · 8 squads of 4", { timeout: 20_000 });
  await di.goto(link);
  await expect(di.locator(".sq-party-members li:not(.empty)")).toHaveCount(4, { timeout: 20_000 });
  await di.waitForTimeout(1_500);
  expect(await di.evaluate(() => ({ lobby: (window as any).squads?.code ?? null, state: (window as any).party?.party?.state ?? null }))).toEqual({ lobby: null, state: "open" });
  await expect(di.locator(".sq-party-members")).toBeVisible();
  // The party's seats, side by side in the waiting room: no frame over its neighbor's.
  const gaps = await page.locator(".sq-room .fd-seat:is(.you, .friend)").evaluateAll((els) => {
    const out = els.map((e) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      const o = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
      return { l: r.left - o, r: r.right + o, y: Math.round(r.top) };
    });
    return out.slice(1).map((b, i) => (b.y === out[i]!.y ? b.l - out[i]!.r : 0));
  });
  expect(gaps.length).toBe(2);
  for (const g of gaps) expect(g, "between two seats' frames").toBeGreaterThanOrEqual(0);
  // A reload in the lobby: the same seat, and still the party's ("Back to your party" after the match).
  await bo.reload();
  await expect.poll(() => bo.evaluate(() => (window as any).squads?.party ?? null), { timeout: 20_000 }).toBeTruthy();
  expect(await bo.evaluate(() => (window as any).squads.code)).toBe(await page.evaluate(() => (window as any).squads.code));
});

test("the party's first news landing just as its window is drawn, before the paint, shows at once: you, and PLAY (Dec 24)", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Ann");
  // (The party's socket stands in for the server: its welcome and the party come in the task that draws the window, before any effect that
  // runs after the paint, and nothing comes after them, as for a leader alone.)
  await page.addInitScript(() => {
    const Real = window.WebSocket;
    window.WebSocket = new Proxy(Real, {
      construct(target, [url]: [string]) {
        const code = /\/api\/squads\/party\/(\w+)\/ws/.exec(url)?.[1];
        if (!code) return new target(url);
        const ws = { readyState: 1, send() {}, close() {}, onmessage: null as ((e: { data: string }) => void) | null };
        const you = { id: "m1", name: "Ann", connected: true };
        const party = { code, leaderId: you.id, members: [you], max: 4, state: "open" };
        new MutationObserver((_, seen) => {
          const list = document.querySelector(".sq-party-members");
          if (!list) return;
          seen.disconnect();
          (window as any).__membersAsDrawn = list.querySelectorAll("li:not(.empty)").length;
          for (const msg of [{ t: "welcome", memberId: you.id, token: "t" }, { t: "party", party }]) ws.onmessage!({ data: JSON.stringify(msg) });
        }).observe(document, { childList: true, subtree: true });
        return ws;
      },
    });
  });
  await page.goto(`/?nolanding&debug&pool=sqg-${run}`);
  await page.getByRole("radio", { name: /Squads/ }).click();
  await page.getByRole("radio", { name: /^Party/ }).click();
  await page.getByRole("dialog", { name: "Squads party" }).getByRole("button", { name: "Create a party" }).click();
  await expect(page.locator(".sq-party-members li:not(.empty)")).toHaveText(/Ann \(you\)/);
  await expect(page.getByRole("button", { name: /^PLAY · 1 player$/ })).toBeVisible();
  expect(await page.evaluate(() => (window as any).__membersAsDrawn), "the window was drawn before the news").toBe(0);
  // (The smallest phone, Dec 24: PLAY was a 24 px strip, Leave the party 11 px off the screen and the rows 8 px wider than the buttons.)
  await page.setViewportSize({ width: 320, height: 568 });
  const card = await page.evaluate(() => {
    const at = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const [play, leave, rows] = [at(".sq-party-play"), at(".sq-party > .fd-btn.danger"), at(".sq-party-members")];
    return { play: play.height, leave: leave.bottom, wider: Math.round(rows.width - play.width) };
  });
  expect(card.play, "PLAY's height").toBeGreaterThanOrEqual(48);
  expect(card.leave, "Leave the party's foot").toBeLessThanOrEqual(568);
  expect(card.wider, "the rows against the buttons").toBe(0);
});

test("sounds: ticks in the last free seconds, a sting at sudden death, quieter than a move, and silent when muted", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  // A tiny team clock (3 s bank, 3 free seconds): sudden death within a turn or two.
  await testLobby(page, "pairs", "3,0,3,0");
  await nextDuty(page, null);
  // Think past the free seconds: they tick; then the bank runs out: the sting, and the clock turns red.
  await expect.poll(() => page.evaluate(() => (window as any).__soundLog.filter((l: string) => l.startsWith("sqTick")).length), { timeout: 20_000 }).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => (window as any).__soundLog.some((l: string) => l.startsWith("sqSting"))), { timeout: 60_000 }).toBe(true);
  await expect(page.locator(".sq-clockline .sq-clock.sd").first()).toBeVisible();
  // No chimes: Squads' own sounds are the knocks, its tick and its sting.
  const names: string[] = await page.evaluate(() => (window as any).__soundLog.map((l: string) => l.split(":")[0]));
  expect(names.filter((n) => !["move", "capture", "castle", "sqTick", "sqSting"].includes(n))).toEqual([]);
  // Quieter than a move (each rendered as it would play).
  await expect.poll(() => page.evaluate(() => (window as any).__measureSound("move").then((m: { peak: number }) => m.peak)), { timeout: 10_000 }).toBeGreaterThan(0.05);
  const level = (n: string) => page.evaluate((n) => (window as any).__measureSound(n), n) as Promise<{ peak: number; rms: number }>;
  const move = await level("move");
  for (const n of ["sqTick", "sqSting"]) {
    const s = await level(n);
    expect(s.peak).toBeLessThan(move.peak);
    expect(s.rms).toBeLessThan(move.rms);
  }
  // Muted: still logged, never heard.
  await soundOff(page);
  await page.evaluate(() => ((window as any).__soundLog = []));
  await expect.poll(() => page.evaluate(() => (window as any).__soundLog.length), { timeout: 30_000 }).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as any).__soundLog.every((l: string) => l.endsWith(":muted")))).toBe(true);
});

test("the clock line never moves (Dec 4): both squads' boxes (and the board's number, Dec 11) keep their edges while the free pill shows a number, then runs out, and the drain arrows come and go", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await testLobby(page, "pairs");
  await nextDuty(page, null);
  // Every 40 ms: each squad's box edges and the free pill's text, from here on.
  await page.evaluate(() => {
    const seen: { xs: number[]; pill: string }[] = [];
    (window as any).__clockLine = seen;
    const t = setInterval(() => {
      // (And the board's number over the board (Dec 11): its edges stay put as the status words beside it change.)
      const sides = [...document.querySelectorAll<HTMLElement>(".sq-clockline > .sq-clockline-side, .sq-status-row > .sq-board-no")];
      const pill = document.querySelector(".sq-clockline .sq-free")?.textContent ?? "";
      if (sides.length === 3) seen.push({ xs: sides.flatMap((el) => [el.getBoundingClientRect().left, el.getBoundingClientRect().right]), pill });
    }, 40);
    (window as any).__stopClockLine = () => clearInterval(t);
  });
  // The free seconds show as a number, and later the pill is empty again (the team clock runs): both states are seen.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const seen = (window as any).__clockLine as { pill: string }[];
          const at = seen.findIndex((s) => /^free \d\.\d$/.test(s.pill));
          return at >= 0 && seen.slice(at).some((s) => s.pill === "");
        }),
      { timeout: 90_000, intervals: [500] },
    )
    .toBe(true);
  await page.evaluate(() => (window as any).__stopClockLine());
  const seen = (await page.evaluate(() => (window as any).__clockLine)) as { xs: number[]; pill: string }[];
  expect(seen.some((s) => /^free \d\.\d$/.test(s.pill))).toBe(true);
  // Each edge stays where it was first placed, within 1 px, whatever the pill and the arrows show.
  const first = seen[0]!.xs;
  for (const s of seen) s.xs.forEach((x, i) => expect(Math.abs(x - first[i]!)).toBeLessThanOrEqual(1));
});

test("a small window (900 px): the squads strip keeps its place from the bracket to your duty, as the panel changes (the shift audit, Dec 11: it jumped 94 px)", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(180_000);
  // (A small computer window, the sweep's: no touch.)
  const page = await (await browser.newContext({ viewport: { width: 900, height: 700 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 })).newPage();
  await testLobby(page, "pairs");
  await page.evaluate(() => {
    const tops: number[] = [];
    (window as any).__stripTops = tops;
    (window as any).__stopStrip = clearInterval.bind(null, setInterval(() => {
      const el = document.querySelector(".sq-strip");
      if (el && el.getBoundingClientRect().height > 0) tops.push(el.getBoundingClientRect().top);
    }, 50) as never);
  });
  await expect(page.locator(".sq-strip")).toBeVisible({ timeout: 60_000 });
  await nextDuty(page, null);
  await page.waitForTimeout(3000);
  const tops = (await page.evaluate(() => ((window as any).__stopStrip(), (window as any).__stripTops))) as number[];
  expect(tops.length).toBeGreaterThan(20);
  expect(Math.max(...tops) - Math.min(...tops), tops.join()).toBeLessThanOrEqual(1);
  // Every squad's name whole in it (Dec 17: five of eight were cut over the 280 px panel; two rows of four now).
  await fits(page);
});

/** A second player's browser, the same kind of device as the project's. */
async function newPlayer(browser: Browser, project: string) {
  const { devices } = await import("@playwright/test");
  return project === "desktop" ? browser.newContext({ viewport: { width: 1280, height: 800 } }) : browser.newContext({ ...devices["iPhone 13"], browserName: undefined } as never);
}

test("the party sheet: Escape closes it from its first frame, and leaves a party made while it was open", async ({ page }) => {
  // (Its key listener waited for a paint, so an Escape pressed as it opened was lost: kill-switches.spec.ts, CI, Oct
  // 16. And it kept the sheet's first close, from before the party was made, so it dropped the party without leaving
  // it. docs/decisions/2026-10-16-flaky-e2e-batch-4.md)
  test.setTimeout(90_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await named(page, "Esc");
  await page.goto(`/?nolanding&debug&pool=sqesc-${run}`);
  await page.getByRole("radio", { name: /Squads/ }).click();
  const sheet = page.getByRole("dialog", { name: "Squads party" });
  // Escape the moment the sheet is in the page (before it's painted): it closes. (The sheet itself: the page always holds another
  // dialog, index.html's hidden "Turn your phone upright", so any change to the page before the sheet set the Escape off too early:
  // CI, Nov 11. docs/decisions/2026-11-11-flaky-batch.md)
  await page.evaluate(() => {
    const w = window as any;
    w.__sheetSeen = false;
    const obs = new MutationObserver(() => {
      if (!document.querySelector(".sq-party")) return;
      obs.disconnect();
      w.__sheetSeen = true;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole("radio", { name: /^Party/ }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__sheetSeen)).toBe(true);
  await expect(sheet).toHaveCount(0);
  // A party made with the sheet open: Escape closes the sheet and leaves the party, as ✕ does.
  await page.getByRole("radio", { name: /^Party/ }).click();
  await sheet.getByRole("button", { name: "Create a party" }).click();
  const code = (await page.locator(".sq-invite-code").textContent({ timeout: 15_000 }))!.trim();
  const members = () => page.evaluate((c) => fetch(`/api/squads/party/${c}`).then((r) => (r.ok ? r.json().then((s) => s.members as number) : 0)), code);
  await expect.poll(members).toBe(1);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect.poll(members, { timeout: 10_000 }).toBe(0);
});

test("your party's connection down (Dec 24): PLAY goes gray and says so, the card at one size; back, it's PLAY again by itself", async ({ page, context }) => {
  await named(page, "Ann");
  await page.goto(`/?nolanding&debug&pool=sqdown-${run}-${test.info().project.name}`);
  await page.getByRole("radio", { name: /Squads/ }).click();
  await page.getByRole("radio", { name: /^Party/ }).click();
  await page.getByRole("button", { name: "Create a party" }).click();
  const button = page.locator(".sq-party-play");
  await expect(button).toHaveText("PLAY · 1 player");
  await expect(button).toBeEnabled({ timeout: 15_000 });
  const card = () => page.locator(".sq-party").boundingBox();
  // (Once its slide in is over: both measures were taken mid-slide, 1.3 px apart. CI, Dec 25.)
  const size = await settled(page, card);
  await context.setOffline(true);
  await expect(button).toHaveText("Connecting…");
  await expect(button).toBeDisabled();
  expect(await card()).toEqual(size);
  await context.setOffline(false);
  await expect(button).toHaveText("PLAY · 1 player", { timeout: 15_000 });
  await expect(button).toBeEnabled();
});

test("your party closed (Dec 24), while you're connected or as you come back: it says so, and PLAY is gray, never lit, nor \"Connecting…\" for good", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Ann");
  const closed = JSON.stringify({ t: "closed" });
  let gone = false;
  let last: { send(m: string): void; close(): Promise<void> } | null = null;
  await page.routeWebSocket(/\/api\/squads\/party\/\w+\/ws/, (ws) => {
    last = ws;
    if (gone) ws.send(closed);
    else ws.connectToServer();
  });
  for (const away of [false, true]) {
    gone = false;
    await page.goto(`/?nolanding&debug&pool=sqclosed-${run}-${away}`);
    await page.getByRole("radio", { name: /Squads/ }).click();
    await page.getByRole("radio", { name: /^Party/ }).click();
    await page.getByRole("button", { name: "Create a party" }).click();
    const button = page.locator(".sq-party-play");
    await expect(button).toBeEnabled({ timeout: 15_000 });
    gone = away;
    if (away) await last!.close();
    else last!.send(closed);
    await expect(page.locator(".sq-party .fd-error"), `away: ${away}`).toBeVisible({ timeout: 15_000 });
    await expect(button).toHaveText("PLAY · 1 player");
    await expect(button).toBeDisabled();
  }
});

test("your party's own card from its first frame, at one size (Dec 24): home's Party and the party's link, on a slow connection too; the card for players without a party never shows", async ({ page }) => {
  // (It showed until the server answered, and your party grew out of it, in two jumps. "Back to your party" after a match opens the same way.)
  test.setTimeout(90_000);
  await named(page, "Maximilian Wolfe");
  await page.addInitScript(() => {
    const seen: string[] = ((window as any).__cards = []);
    const frame = () => {
      const card = document.querySelector<HTMLElement>(".sq-party");
      // (Its layout box: the sheet's slide in is a transform.)
      const now = card ? `${card.querySelectorAll(".fd-join").length ? "no party" : "party"} ${card.querySelector(".sq-party-members li")?.textContent ?? "nobody"} ${card.offsetTop} ${card.offsetHeight}` : "";
      if (now && seen.at(-1) !== now) seen.push(now);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  const query = `?nolanding&debug&pool=sqcard-${run}-${test.info().project.name}`;
  const openFromHome = async () => {
    await page.goto(`/${query}`);
    await page.getByRole("radio", { name: /Squads/ }).click();
    await page.getByRole("radio", { name: /^Party/ }).click();
  };
  await openFromHome();
  await page.getByRole("button", { name: "Create a party" }).click();
  const play = page.getByRole("button", { name: "PLAY · 1 player" });
  await expect(play).toBeEnabled({ timeout: 15_000 });
  const code = (await page.locator(".sq-invite-code").textContent())!.trim();
  const cards = () => page.evaluate(() => (window as any).__cards as string[]);
  const yours = (await cards()).at(-1)!;
  expect(yours).toMatch(/^party Maximilian Wolfe \(you\)leader \d+ \d+$/);
  for (const slow of [false, true]) {
    if (slow) {
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      await page.route(`**/api/squads/party/${code}`, async (r) => {
        await wait(800);
        await r.continue();
      });
      await page.routeWebSocket(new RegExp(`/api/squads/party/${code}/ws`), async (ws) => {
        await wait(600);
        ws.connectToServer();
      });
    }
    for (const [from, open] of [["home's Party", openFromHome], ["its link", () => page.goto(`/squads/party/${code}${query}`)]] as const) {
      await open();
      if (slow) await expect(play, `${from}: PLAY waits for the server`).toBeDisabled();
      await expect(play, from).toBeEnabled({ timeout: 15_000 });
      expect(await cards(), `${from}${slow ? ", a slow connection" : ""}: every card drawn`).toEqual([yours]);
    }
  }
});
