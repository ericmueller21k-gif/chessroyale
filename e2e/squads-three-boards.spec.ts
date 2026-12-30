import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { relaySeat } from "@chessroyale/chess/squads";
import { SQUADS_LOBBY } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { BOARD_SEL, expectSameBoxes, named, pickMove, settled, test } from "./helpers.ts";

/**
 * Squads Relay on 3 boards and the cleaner match screen (Eric, Nov 5; docs/decisions/2026-11-05-squads-three-boards.md),
 * on the real server (wrangler dev, SQUADS_TEST on): a Relay match on 3 boards plays to a result (finished boards checked
 * in the winner's color); the turn order is one queue for the board on screen, of one size, the mover lit, your row
 * saying where you stand, a row's tap showing that position; the coach marks run once, and "Don't show these again"
 * sticks; and nothing is below the screen's bottom edge at the phone sizes with their browser bars.
 */

interface Seen {
  key: string | null;
  seq: number | null;
  duty: { board: number } | null;
  fen: string | null;
  mine: string | null;
  result: unknown;
}

const seen = (page: Page): Promise<Seen> =>
  page.evaluate(() => {
    const s = (window as any).squads;
    const m = s ? [...s.matches.values()].find((x: any) => x.sides.some((sd: any) => sd.seats.includes(s.myId))) : null;
    const d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null;
    return { key: m?.key ?? null, seq: m?.current?.seq ?? null, duty: d ? { board: d.board } : null, fen: d ? m.boards[d.board].fen : null, mine: m ? (m.visible[s.myId] ?? null) : null, result: m?.result ?? null };
  });

async function nextDuty(page: Page, after: number | null = null, timeout = 120_000): Promise<Seen> {
  let s: Seen | null = null;
  await expect
    .poll(
      async () => {
        s = await seen(page);
        return !!s.duty && !s.mine && (after === null || (s.seq ?? -1) > after);
      },
      { timeout, intervals: [100] },
    )
    .toBe(true);
  return s!;
}

async function tapSquare(page: Page, sq: string) {
  const box = (await page.locator(`.board-area ${BOARD_SEL.squares}`).first().boundingBox())!;
  const black = await page.locator(`.board-area ${BOARD_SEL.wrap}`).first().evaluate((el) => el.classList.contains("orientation-black"));
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  const x = black ? 7 - f : f;
  const y = black ? r : 7 - r;
  await page.mouse.click(box.x + (x + 0.5) * (box.width / 8), box.y + (y + 0.5) * (box.height / 8));
}

async function play(page: Page, uci: string) {
  await tapSquare(page, uci.slice(0, 2));
  await tapSquare(page, uci.slice(2, 4));
  await expect.poll(async () => (await seen(page)).mine, { timeout: 5_000 }).toBe(uci);
}

// (A quiet move if there is one, else any but a promotion: the bots' positions are random, and now and then every legal move is a
// capture, Nov 28; a capture taps the same two squares. Through the shared picker: never one that lets the bot mate at once while
// another doesn't, docs/decisions/2026-11-30-pickmove-sweep.md.)
const quiet = (fen: string) => {
  const legal = new Chess(fen).moves({ verbose: true }).filter((x) => !x.promotion);
  expect(legal.length, `a move to make in ${fen}`).toBeGreaterThan(0);
  return pickMove(fen, { allowed: legal.map((x) => x.lan) });
};

/** A Relay test lobby (Classic, White on your first board), past the votes. */
async function relayLobby(page: Page, extra = "", format = "relay") {
  await named(page, "Tess");
  await page.goto(`/squads/test/${format}?nolanding&debug&clock=120,0,3,0,60&seat=white&mode=classic${extra}`);
  await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 40_000 });
  await page.getByRole("button", { name: "Skip votes" }).click();
}

/** Real-length usernames (Eric, Nov 5: 6-20 characters, a mix) for every player but you, in the lobby's order. */
const NAMES = ["QueenSacrificeQueen", "knightrider_2009", "Zugzwang Zoe", "TheBishopOfBanter", "pawnstorm77", "en_passant_enjoyer", "Fischer4ever", "CastleQueenside", "gambit_goblin", "BlunderMaster3000", "Ruy_Lopez_Fan", "rookie_rook"];
async function realNames(page: Page) {
  await expect.poll(() => page.evaluate(() => !!(window as any).squads?.lobby?.players?.length), { timeout: 30_000 }).toBe(true);
  await page.evaluate((names) => {
    const s = (window as any).squads;
    // (Your match's players first, so the 7 in your match have 7 different names.)
    const m = [...s.matches.values()].find((x: any) => x.sides.some((sd: any) => sd.seats.includes(s.myId)));
    const mine: string[] = m ? m.sides.flatMap((sd: any) => sd.seats) : [];
    const ids = [...mine, ...s.lobby.players.map((x: any) => x.id).filter((id: string) => !mine.includes(id))].filter((id: string) => id !== s.myId);
    const was = s.nameOf.bind(s);
    s.nameOf = (id: string) => (id === s.myId ? was(id) : (names[ids.indexOf(id) % names.length] ?? was(id)));
    s.emit?.();
  }, NAMES);
}

/** The turn order's rows: one height, the move column in one place, no name wrapped (a long one cut with an ellipsis) nor cut at its foot. */
const rowsLaidOut = (page: Page) =>
  page.evaluate(() => {
    const rows = [...document.querySelectorAll(".sq-to-row")];
    const names = rows.map((r) => r.querySelector(".sq-to-name") as HTMLElement);
    return {
      heights: new Set(rows.map((r) => Math.round(r.getBoundingClientRect().height))).size,
      moveRights: new Set(rows.map((r) => Math.round(r.querySelector(".sq-to-move")!.getBoundingClientRect().right))).size,
      moveWidths: new Set(rows.map((r) => Math.round(r.querySelector(".sq-to-move")!.getBoundingClientRect().width))).size,
      wrapped: names.filter((n) => n.getClientRects().length > 1).length,
      // (The tails of g, p and y inside the box that hides the rest of a long name: Dec 22.)
      tails: names.every((n) => n.clientHeight >= parseFloat(getComputedStyle(n).fontSize) * 1.2),
      ellipsis: names.every((n) => getComputedStyle(n).textOverflow === "ellipsis" && getComputedStyle(n).whiteSpace === "nowrap"),
    };
  });

/** Every row of the turn order on screen: its name, whether lit, its "where you stand" words. */
const queue = (page: Page) =>
  page.locator(".sq-to-row").evaluateAll((rows) => rows.map((r) => ({ name: r.querySelector(".sq-to-name")?.textContent ?? "", lit: r.classList.contains("lit"), where: r.querySelector(".sq-to-where")?.textContent ?? null })));

/**
 * The words each row's middle should say on the board on screen, worked out here from the rules' schedule (relaySeat):
 * the next 8 moves there, by ply, each to its player; the first move a player has there: "now" (or "Your turn · play
 * now") while it's asked, "next", then "in N".
 */
async function scheduleWhen(page: Page): Promise<Record<string, string>> {
  const m = await page.evaluate(() => {
    const s = (window as any).squads;
    const m = [...s.matches.values()].find((x: any) => x.sides.some((sd: any) => sd.seats.includes(s.myId)));
    const board = Number(document.querySelector(".sq-to-list")!.getAttribute("aria-label")!.match(/(\d+)$/)![1]) - 1;
    const lit = [...document.querySelectorAll<HTMLElement>(".sq-to-row.lit")].map((r) => r.dataset.id);
    return { me: s.myId, n: m.boards.length, board, white: m.boards[board].white, moves: m.boards[board].moves.length, seats: m.sides.map((sd: any) => sd.seats), lit };
  });
  const out: Record<string, string> = {};
  for (let k = 0; Object.keys(out).length < 8 && k < 32; k++) {
    const ply = m.moves + k;
    const side = (ply % 2 === 0 ? m.white : 1 - m.white) as 0 | 1;
    const seats: string[] = m.seats[side];
    const id = seats[relaySeat(m.n, m.board, ply >> 1, seats.length, side)]!;
    if (id in out) continue;
    out[id] = k === 0 && m.lit.includes(id) ? (id === m.me ? "Your turn · play now" : "now") : k === 0 ? "next" : `in ${k + 1}`;
  }
  return out;
}

/** What the rows' middles say, by player. */
const shownWhen = (page: Page) =>
  page.locator(".sq-to-row").evaluateAll((rows) => Object.fromEntries(rows.map((r) => [(r as HTMLElement).dataset.id, r.querySelector(".sq-to-where")?.textContent ?? ""])));

/** The move column's width, and the widest of the longest SANs set in its own font. */
const moveRoom = (page: Page) =>
  page.evaluate(() => {
    const cell = document.querySelector<HTMLElement>(".sq-to-row .sq-to-move")!;
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
    // (Each part of the font: with tabular numbers the "font" shorthand reads empty.)
    const cs = getComputedStyle(cell);
    for (const k of ["fontFamily", "fontSize", "fontWeight", "fontStyle", "fontVariantNumeric", "letterSpacing"] as const) probe.style[k] = cs[k];
    document.body.appendChild(probe);
    const widths = ["exd8=Q+", "Nbxd7#", "O-O-O+"].map((t) => ((probe.textContent = t), probe.getBoundingClientRect().width));
    probe.remove();
    return { column: cell.getBoundingClientRect().width, longest: Math.max(...widths) };
  });

test("a Relay match on 3 boards plays to a result: 12 tiny boards, the finished ones checked in the winner's color", async ({ page }) => {
  test.setTimeout(240_000);
  // Every board from a mate in one for White (Qxf7#): the first half decides every board.
  const fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
  await relayLobby(page, `&fen=${encodeURIComponent(fen)}&bots=strong`);
  const s = await nextDuty(page);
  await expect(page.locator(".sq-tiny")).toHaveCount(12);
  await expect(page.locator(".sq-match.ours .sq-tiny")).toHaveCount(3);
  await play(page, "h5f7");
  await expect.poll(async () => (await seen(page)).result, { timeout: 90_000 }).not.toBeNull();
  const r = (await seen(page)).result as { winner: number; points: number[]; how: string };
  // Best 2 of 3: White wins all three (side 0 White on boards 1 and 3): 2–1.
  expect(r.points).toEqual([2, 1]);
  expect(r.winner).toBe(0);
  // The finished boards: not grayed, a border and a check mark in the winning squad's color. Still there once the match
  // is over and the next round's matches wait out their break (Nov 9: they used to hide yours within a second).
  await expect
    .poll(() => page.evaluate(() => { const s = (window as any).squads; const ms = [...s.matches.values()]; const m = ms.find((x: any) => x.sides.some((sd: any) => sd.seats.includes(s.myId))); return m?.state === "over" && ms.some((x: any) => x.round > m.round && x.state === "break"); }), { timeout: 30_000 })
    .toBe(true);
  const ours = page.locator(".sq-match.ours .sq-tiny.is-won");
  await expect(ours).toHaveCount(3, { timeout: 10_000 });
  await expect(page.locator(".sq-match.ours .sq-done")).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    await expect(ours.nth(i).locator(".tiny-board")).toHaveCSS("filter", "none");
    await expect(ours.nth(i).locator(".tiny-board")).toHaveCSS("opacity", "1");
  }
  void s;
});

test("the turn order: one queue for the board on screen, one size on every board, the mover lit on top, \"Your turn · play now\" only on top; long names cut, the move column in place; a row's tap shows that position", async ({ page }) => {
  test.setTimeout(240_000);
  await relayLobby(page);
  let s = await nextDuty(page);
  await realNames(page);
  // Your move: you on top, lit, "Your turn · play now".
  const q0 = await queue(page);
  expect(q0[0]).toMatchObject({ name: "You", lit: true, where: "Your turn · play now" });
  expect(q0.filter((r) => r.lit)).toHaveLength(1);
  // Real-length names (up to 20 letters): one row height, the move column in one place, nothing wrapped.
  await page.waitForTimeout(300);
  expect(await rowsLaidOut(page)).toEqual({ heights: 1, moveRights: 1, moveWidths: 1, wrapped: 0, tails: true, ellipsis: true });
  // All 8, phone and computer (Eric, Nov 7: no fold, no button for the rest).
  expect(q0).toHaveLength(8);
  expect(new Set(q0.map((r) => r.name)).size).toBe(8);
  await expect(page.locator(".sq-to-more")).toHaveCount(0);
  // Each middle says when that player moves on this board, as the rules' schedule has it ("next", "in 2" … "in 8").
  expect(await shownWhen(page)).toEqual(await scheduleWhen(page));
  // The move column fits the longest SANs ("exd8=Q+", "Nbxd7#", "O-O-O+"); before a player's first move: "—".
  const room = await moveRoom(page);
  expect(room.column).toBeGreaterThanOrEqual(room.longest);
  expect(await page.locator(".sq-to-move", { hasText: "—" }).count()).toBeGreaterThan(0);
  // Every bot's row has its 🤖 badge after the name (you're the one person here).
  await expect(page.locator(".sq-to-row .sq-to-badge.bot")).toHaveCount(7);
  // So does a person's whose seat a bot plays for now (Dec 26), until they're back.
  const badges = await page.evaluate(async () => {
    const s = (window as any).squads;
    const p = s.lobby.players.find((x: any) => x.id === document.querySelector<HTMLElement>(".sq-to-row:not(.you)")!.dataset.id);
    const out: number[] = [];
    for (const now of [{ isBot: false, botPlays: true }, { isBot: false, botPlays: false }, { isBot: true, botPlays: true }]) {
      Object.assign(p, now);
      s.emit();
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      out.push(document.querySelectorAll(".sq-to-row .sq-to-badge.bot").length);
    }
    return out;
  });
  expect(badges).toEqual([7, 6, 7]);
  const box = page.locator(".sq-to");
  const size = (await box.boundingBox())!;
  await play(page, quiet(s.fen!));
  // Moved: you're no longer lit; each board of your match in turn, the box the same size, you on it somewhere.
  await expect(page.locator(".sq-to-row.you.lit")).toHaveCount(0);
  // Your own board, opened at once (before "Jump to my next board" comes, a beat after your move), stays: the jump is called
  // off by a board you open yourself. (Main run 1171: the jump took the screen from the board just tapped to the next.)
  await page.locator(".sq-match.ours button.sq-tiny").nth(s.duty!.board).click();
  await page.waitForTimeout(SQUADS_LOBBY.watching.jumpAfterMs + 400);
  await expect(page.locator(".sq-to-list")).toHaveAttribute("aria-label", `Turn order on board ${s.duty!.board + 1}`);
  for (let i = 0; i < 3; i++) {
    await page.locator(".sq-match.ours button.sq-tiny").nth(i).click();
    await expect(page.locator(".sq-to-list")).toHaveAttribute("aria-label", `Turn order on board ${i + 1}`);
    const b = (await box.boundingBox())!;
    expect(b.height).toBeCloseTo(size.height, 0);
    expect(b.width).toBeCloseTo(size.width, 0);
    // Your row: you've moved, so no "Your turn · play now" anywhere (Eric); when you move here next, as every row's.
    expect(Number(await page.locator(".sq-to-row.you").getAttribute("data-place"))).toBeGreaterThanOrEqual(0);
    expect(await page.locator(".sq-to-row.you .sq-to-where").textContent()).toMatch(/^(next|in [2-8])$/);
    expect(await rowsLaidOut(page)).toEqual({ heights: 1, moveRights: 1, moveWidths: 1, wrapped: 0, tails: true, ellipsis: true });
  }
  // A few halves on, a row with a last move: its tap shows that board at the position after it.
  s = await nextDuty(page, s.seq);
  await play(page, quiet(s.fen!));
  const row = page.locator(".sq-to-row:not(:disabled)").first();
  await expect(row).toBeVisible({ timeout: 30_000 });
  await row.click();
  await expect(page.locator(".history-nav.browsing")).toBeVisible();
  await expect(page.locator(".sq-to-row.shown")).toHaveCount(1);
});

test("the turn order is never rebuilt (Eric): tapping each tiny board in turn keeps the same box, at the same size, with the same row for each player; only the order changes", async ({ page }) => {
  test.setTimeout(240_000);
  await relayLobby(page);
  const s = await nextDuty(page);
  await realNames(page);
  await play(page, quiet(s.fen!));
  // (All 8 on a phone too: every player's row is there on every board.)
  await expect(page.locator(".sq-to-row")).toHaveCount(8);
  const box = page.locator(".sq-to");
  const before = (await box.boundingBox())!;
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>(".sq-to")!;
    el.dataset.mark = "kept";
    (window as any).__rows = Object.fromEntries([...el.querySelectorAll<HTMLElement>(".sq-to-row")].map((r) => [r.dataset.id, r]));
    (window as any).__orders = [];
  });
  for (let i = 0; i < 3; i++) {
    await page.locator(".sq-match.ours button.sq-tiny").nth(i).click();
    await expect(page.locator(".sq-tiny.on")).toHaveCount(1);
    await page.waitForTimeout(400);
    const same = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>(".sq-to")!;
      const rows = [...el.querySelectorAll<HTMLElement>(".sq-to-row")];
      (window as any).__orders.push(rows.map((r) => r.dataset.id).join());
      return { mark: el.dataset.mark ?? null, boxes: document.querySelectorAll(".sq-to").length, rows: rows.length, sameRows: rows.every((r) => (window as any).__rows[r.dataset.id!] === r) };
    });
    expect(same).toEqual({ mark: "kept", boxes: 1, rows: 8, sameRows: true });
    const b = (await box.boundingBox())!;
    expect([b.x, b.y, b.width, b.height].map(Math.round)).toEqual([before.x, before.y, before.width, before.height].map(Math.round));
  }
  // The order did change between boards (the queue is each board's).
  expect(new Set(await page.evaluate(() => (window as any).__orders)).size).toBeGreaterThan(1);
});

test("the coach marks: three, one at a time, a tap goes on; never over your turn (they step aside while you have a move to make, and come back at the same tip); unticked they come back next lobby; \"Don't show these again\" and never again", async ({ page }) => {
  test.setTimeout(300_000);
  const marks = page.locator(".cm");
  // (Dec 17, the playtest's item 9: tip 1 of 3 was still up at "Your turn · play now". You move first here: at your turn no tip is on
  // screen, and after your move they're back where they were.)
  const throughTurn = async (tip: string | null) => {
    const s = await nextDuty(page);
    await expect(marks).toHaveCount(0);
    await play(page, quiet(s.fen!));
    if (tip) await expect(marks).toHaveAttribute("data-mark", tip, { timeout: 5_000 });
  };
  const run = async (never: boolean) => {
    for (const [i, id] of ["settings", "replay", "boards"].entries()) {
      await expect(marks).toHaveAttribute("data-mark", id, { timeout: i ? 5_000 : 60_000 });
      // The thing it points at is whole on screen, and so is its box.
      const box = (await page.locator(".cm-box").boundingBox())!;
      const vp = page.viewportSize()!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
      if (id === "boards") {
        if (never) await page.getByLabel("Don't show these again").check();
        await page.locator(".cm-ok").click();
      } else if (i === 0) await page.locator(".cm-ok").click();
      // (A tap anywhere goes on too.)
      else await page.mouse.click(5, 5);
    }
    await expect(marks).toHaveCount(0);
  };
  await relayLobby(page, "&coach");
  // (From the round's intro, before the first move.)
  await expect(page.locator(".cm-text")).toHaveText("Tap here for settings, like Quick board jump.", { timeout: 60_000 });
  await throughTurn("settings");
  await run(false);
  // Not ticked: they come back at the next lobby's Relay.
  await relayLobby(page, "&coach");
  await throughTurn("settings");
  await run(true);
  // Ticked: never again on this device.
  await relayLobby(page, "&coach");
  await throughTurn(null);
  await page.waitForTimeout(1_000);
  await expect(marks).toHaveCount(0);
});

/** Dec 23: the match view is made again for each board, and the tips went back to the first with it. */
test("the coach marks keep their place as the big board jumps to your next one, just after your move", async ({ page }) => {
  test.setTimeout(120_000);
  const marks = page.locator(".cm");
  const board = () => page.locator(".board-area .sq-board-no").textContent();
  await relayLobby(page, "&coach");
  const s = await nextDuty(page);
  // (The jump's timer is held until the last tip is up and its box ticked, so a slow machine can't change the order.)
  const from = await board();
  await page.evaluate(() => {
    const w = window as any;
    const later = w.setTimeout.bind(w);
    w.__held = [];
    w.setTimeout = (f: () => void, ms?: number, ...rest: unknown[]) => (ms === w.__jumpMs ? (w.__held.push(f), 0) : later(f, ms, ...rest));
  });
  await page.evaluate((ms) => ((window as any).__jumpMs = ms), SQUADS_LOBBY.watching.jumpAfterMs);
  await play(page, quiet(s.fen!));
  await page.locator(".cm-ok").click();
  await expect(marks).toHaveAttribute("data-mark", "replay");
  await page.locator(".cm-ok").click();
  await expect(marks).toHaveAttribute("data-mark", "boards");
  await page.getByLabel("Don't show these again").check();
  expect(await board()).toBe(from);
  await page.evaluate(() => (window as any).__held.forEach((f: () => void) => f()));
  await expect.poll(board).not.toBe(from);
  await expect(marks).toHaveAttribute("data-mark", "boards");
  await expect(page.getByLabel("Don't show these again")).toBeChecked();
  // The ring is still round what the tip points at, on the new board's screen.
  const off = await page.evaluate(() => {
    const [ring, it] = [".cm-ring", ".sq-match.ours"].map((q) => document.querySelector(q)!.getBoundingClientRect());
    return Math.max(Math.abs(ring!.x + 4 - it!.x), Math.abs(ring!.y + 4 - it!.y));
  });
  expect(off, "the ring round your tiny boards").toBeLessThanOrEqual(3);
  await page.locator(".cm-ok").click();
  await expect(marks).toHaveCount(0);
});

test("the coach marks on a tablet on its side (Dec 30): the ring is round the gear, not lower by the black bar over the page", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(120_000);
  const { width, height } = KEY_SIZES.find((s) => s.mobile && s.width > s.height)!;
  const page = await (await browser.newContext({ viewport: { width, height }, screen: { width, height }, isMobile: true, hasTouch: true })).newPage();
  await relayLobby(page, "&coach");
  await expect(page.locator(".cm")).toHaveAttribute("data-mark", "settings", { timeout: 60_000 });
  const at = () =>
    page.evaluate(() => {
      const [ring, gear] = [".cm-ring", ".mm-more"].map((q) => document.querySelector(q)?.getBoundingClientRect());
      return { across: document.documentElement.classList.contains("tablet-across"), off: ring && gear ? Math.max(Math.abs(ring.x + 4 - gear.x), Math.abs(ring.y + 4 - gear.y)) : 999 };
    });
  expect((await at()).across).toBe(true);
  await expect.poll(async () => (await at()).off, { message: "the ring round the gear", timeout: 3_000 }).toBeLessThanOrEqual(3);
});

test("nothing below the screen's bottom edge at the phone sizes with their browser bars; the turn order's 8 rows fill the rest and scroll inside their box, never the page", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "a phone's sizes");
  test.setTimeout(240_000);
  await relayLobby(page);
  await nextDuty(page);
  await realNames(page);
  // iPhone 13 and 15 with Safari's bars, a big iPhone, a short Android with Chrome's.
  for (const [w, h] of [
    [390, 664],
    [393, 659],
    [428, 746],
    [360, 560],
  ] as [number, number][]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(300);
    const out = await page.evaluate(() => {
      const h = innerHeight;
      const past: string[] = [];
      if (document.scrollingElement!.scrollHeight !== h) past.push(`page ${document.scrollingElement!.scrollHeight} tall`);
      for (const sel of [".board-area", ".history-nav", ".sq-to"]) {
        const r = document.querySelector(sel)!.getBoundingClientRect();
        if (r.bottom > h + 0.5) past.push(`${sel} ${Math.round(r.bottom - h)} px`);
      }
      return past;
    });
    expect(out, `${w}×${h}`).toEqual([]);
    // All 8 rows; the box from under the arrows to the screen's foot; the rows it shows whole (6 at the iPhones with
    // their bars; Eric: "most phones we can squeeze in 6 or 7"); past that it scrolls inside, the page staying put.
    const list = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>(".sq-to-list")!;
      const r = el.getBoundingClientRect();
      const nav = document.querySelector(".history-nav")!.getBoundingClientRect();
      const whole = [...el.querySelectorAll(".sq-to-row")].filter((x) => x.getBoundingClientRect().bottom <= r.bottom + 0.5).length;
      const over = el.scrollHeight > el.clientHeight + 1;
      el.scrollTop = 1000;
      const scrolled = el.scrollTop;
      el.scrollTop = 0;
      return { rows: el.querySelectorAll(".sq-to-row").length, top: r.top - nav.bottom, bottom: innerHeight - r.bottom, whole, over, scrolled, pageY: scrollY, overflow: getComputedStyle(el).overflowY };
    });
    expect(list.rows, `${w}×${h}`).toBe(8);
    expect(list.top, `${w}×${h}`).toBeGreaterThanOrEqual(0);
    expect(list.top, `${w}×${h}`).toBeLessThan(12);
    expect(list.bottom, `${w}×${h}`).toBeGreaterThanOrEqual(0);
    expect(list.bottom, `${w}×${h}`).toBeLessThan(24);
    expect(list.whole, `${w}×${h}`).toBeGreaterThanOrEqual(h >= 600 ? 6 : 4);
    expect(list.overflow).toBe("auto");
    expect(list.pageY).toBe(0);
    if (list.whole < 8) expect([list.over, list.scrolled > 0], `${w}×${h}: scrolls inside`).toEqual([true, true]);
    test.info().annotations.push({ type: "rows", description: `${w}×${h}: ${list.whole} of 8 whole` });
    expect((await moveRoom(page)).column, `${w}×${h}`).toBeGreaterThanOrEqual((await moveRoom(page)).longest);
    // The turn order's long names at every width: cut, never wrapped, the move column in place.
    expect(await rowsLaidOut(page), `${w}×${h}`).toEqual({ heights: 1, moveRights: 1, moveWidths: 1, wrapped: 0, tails: true, ellipsis: true });
  }
});

const PHONES: [number, number][] = [...KEY_SIZES.filter((s) => s.mobile && s.width < s.height).map((s): [number, number] => [s.width, s.height]), [390, 664], [360, 560], [320, 568]];
const WINDOWS: [number, number][] = [[900, 700], [1099, 700], [900, 600]];
for (const [where, sizes] of [["on a phone", PHONES], ["in a small window", WINDOWS]] as const)
for (const format of ["relay", "pairs", "final"] as const)
test(`after a round ${where} (${format}): the panel has its own room, the board and the clocks keep their place, and Queue again and Home are in reach`, { tag: "@phone-only" }, async ({ browser }) => {
  const touch = where === "on a phone";
  const page = await (await browser.newContext({ viewport: { width: sizes[0]![0], height: sizes[0]![1] }, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 })).newPage();
  await relayLobby(page, "", format);
  await expect.poll(() => page.evaluate(() => [...(window as any).squads.matches.values()].some((m: any) => m.state === "half")), { timeout: 40_000 }).toBe(true);
  // (Your squad's match over, set in the page, its link closed so the server's next half doesn't undo it. The final: a squad already out.)
  await page.evaluate((format) => {
    const s = (window as any).squads;
    s.link.dispose();
    // (Short names: a long partner's wraps the line above the board at 320 px, "Pick with …", and that moves the board 8 px.)
    for (const p of s.lobby.players) p.name = p.name.slice(0, 5);
    s.emit();
    if (format !== "final") return;
    const playing = new Set([...s.matches.values()].filter((m: any) => m.state !== "over").flatMap((m: any) => m.sides.map((x: any) => x.squadId)));
    s.myId = s.lobby.squads.find((q: any) => !playing.has(q.id)).seats[0];
    s.emit();
  }, format);
  const read = () =>
    page.evaluate(() => {
      const rect = (el: Element) => el.getBoundingClientRect();
      const box = (sel: string) => {
        const { x, y, width, height } = rect(document.querySelector(sel)!);
        return { x, y, width, height };
      };
      const board = [".board-area .board-wrap", ".history-nav"].map((sel) => rect(document.querySelector(sel)!));
      const panel = document.querySelector<HTMLElement>(".sq-panel")!;
      const wrong: string[] = [];
      if (document.scrollingElement!.scrollHeight > innerHeight) wrong.push(`the page is ${document.scrollingElement!.scrollHeight} px tall`);
      if (rect(panel).bottom > innerHeight + 0.5) wrong.push(`the panel ends ${Math.round(rect(panel).bottom - innerHeight)} px below the screen`);
      for (const k of panel.children) if (board.some((b) => rect(k).left < b.right && rect(k).right > b.left && rect(k).top < b.bottom)) wrong.push(`${k.className} over the board`);
      const bracket = panel.querySelector(".sq-bracket");
      const bracketFoot = bracket ? rect(bracket).bottom : null;
      // (The last line in the panel comes into sight as it's scrolled.)
      panel.scrollTop = 1e6;
      const last = Math.max(...[...panel.children].map((k) => rect(k).bottom));
      if (last > innerHeight + 0.5) wrong.push(`the last line ends ${Math.round(last - innerHeight)} px below the screen`);
      panel.scrollTop = 0;
      return { wrong, bracketFoot, boxes: { board: box(".board-area .board-wrap"), clocks: box(".history-nav") } };
    });
  const before = new Map<string, Awaited<ReturnType<typeof read>>["boxes"]>();
  const at = async (state: string, buttons: boolean) => {
    for (const [width, height] of sizes) {
      const size = `${state}, ${width} × ${height}`;
      await page.setViewportSize({ width, height });
      await settled(page, async () => (await read()).boxes, 150);
      const now = await read();
      expect.soft(now.wrong, size).toEqual([]);
      const was = before.get(`${width} × ${height}`);
      if (was) expectSameBoxes(now.boxes, was, size);
      else before.set(`${width} × ${height}`, now.boxes);
      if (buttons) expect.soft(await page.locator(".sq-after .fd-nowrap").evaluateAll((all) => all.map((e) => `${e.textContent} on ${e.getClientRects().length} line`)), size).toEqual(["5th–8th on 1 line"]);
      // (A window: the whole bracket, your next match in it, in sight without scrolling.)
      if (!touch && now.bracketFoot !== null) expect.soft(now.bracketFoot, `the bracket's foot, ${size}`).toBeLessThanOrEqual(height);
      // (A trial click: the button is in sight and nothing lies over it.)
      if (buttons) for (const name of ["Queue again", "Home"]) await page.locator(".sq-panel").getByRole("button", { name }).click({ trial: true, timeout: 3_000 });
    }
  };
  await at("playing on", false);
  if (format !== "final") {
    await page.evaluate(() => {
      const s = (window as any).squads;
      [...s.matches.values()].find((m: any) => m.sides.some((x: any) => x.squadId === s.mySquad.id)).state = "over";
      s.emit();
    });
    await expect(page.locator(".sq-panel .sq-card-title")).toContainText("Through!");
    await at("through", false);
  }
  await page.evaluate(() => {
    const s = (window as any).squads;
    s.placed = { squadId: s.mySquad.id, placement: 5, coins: 0, crates: 0, recorded: false };
    s.emit();
  });
  await page.getByRole("button", { name: "Watch the bracket" }).click();
  await expect(page.locator(".sq-panel .sq-card-title")).toContainText("Spectating");
  await at("watching", true);
  // A phone: the card stays whole at the panel's top, and your squad's newest box is brought under it once, by the panel's own scroll.
  if (touch)
    for (const state of ["through", "watching"] as const)
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const seen = await page.evaluate(async (state) => {
          const s = (window as any).squads;
          const drawn = async () => {
            s.emit();
            for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
          };
          // (Through: your next match is known, in the last round left to play. The state begins anew at each size.)
          const next = s.lobby.bracket.filter((b: any) => b.round === (s.lobby.bracket.some((x: any) => x.round === 1 && x.state !== "over") ? 1 : 2)).pop();
          const mine = s.mySquad.id;
          const was = { placed: (s.__out ??= s.placed), squads: (s.__next ??= [...next.squads]) };
          s.placed = null;
          next.squads = was.squads.map((x: any) => (x === mine ? null : x));
          await drawn();
          if (state === "through") next.squads = [mine, null];
          else s.placed = was.placed;
          await drawn();
          const panel = document.querySelector<HTMLElement>(".sq-panel")!;
          const room = panel.getBoundingClientRect();
          const whole = (el: Element) => el.getBoundingClientRect().top >= room.top - 0.5 && el.getBoundingClientRect().bottom <= Math.min(room.bottom, innerHeight) + 0.5;
          const own = [...panel.querySelectorAll(".sq-bcard.ours")].pop()!;
          const card = panel.querySelector(".sq-after")!;
          const foot = parseFloat(getComputedStyle(panel).paddingBottom);
          const over = card.getBoundingClientRect().bottom > own.getBoundingClientRect().top;
          // (Whole with every squad's name in it.)
          let cut = false;
          for (const q of s.lobby.squads) {
            if (s.placed) s.placed = { ...was.placed, squadId: q.id };
            await drawn();
            const top = card.getBoundingClientRect();
            // ("5th–8th" never breaks inside.)
            cut ||= [...card.querySelectorAll(".fd-nowrap")].some((e) => e.getClientRects().length > 1);
            cut ||= [...card.querySelectorAll("*")].some((e) => e.getBoundingClientRect().top < top.top || e.getBoundingClientRect().bottom > top.bottom || e.scrollWidth > e.clientWidth + 1);
          }
          const fits = card.getBoundingClientRect().height + 4 + own.getBoundingClientRect().height + foot <= room.height;
          const out = { own: whole(own) && !over, fits, room: room.height, top: panel.scrollTop, card: whole(card) && !cut, page: scrollY, stays: true };
          // (A player's own scroll stays, whatever is drawn after it.)
          panel.scrollTop = 7;
          await drawn();
          out.stays = panel.scrollTop === 7;
          // (Scrolled to its end, the card is still there.)
          panel.scrollTop = 1e6;
          out.card &&= whole(card);
          return out;
        }, state);
        const size = `${state}, ${width} × ${height}`;
        test.info().annotations.push({ type: "own box", description: `${size}: ${JSON.stringify(seen)}` });
        expect.soft([seen.card, seen.page, seen.stays], size).toEqual([true, 0, true]);
        expect.soft(seen.own, `your newest box whole under the card wherever both fit, ${size}`).toBe(seen.fits);
        if (KEY_SIZES.some((k) => k.width === width && k.height === height)) expect.soft(seen.own, `your newest box in sight, ${size}`).toBe(true);
      }
  await page.locator(".sq-panel").getByRole("button", { name: format === "relay" ? "Home" : "Queue again" }).click();
  await expect(page.locator(".sq-game")).toHaveCount(0);
  await page.context().close();
});

test("your turn snaps you live (Eric, Nov 9): stepped back with « while waiting, your turn comes on that board: it's live, \"back to live\" is gone, and your move plays", async ({ page }) => {
  test.setTimeout(240_000);
  await relayLobby(page);
  let s = await nextDuty(page);
  await play(page, quiet(s.fen!));
  // After your move the big board goes to your next board (Jump to my next board, on by default): wait for it, then step back there.
  const shownBoard = () => page.locator(".sq-to-list").getAttribute("aria-label");
  const afterMove = await shownBoard();
  await expect.poll(shownBoard, { timeout: 30_000 }).not.toBe(afterMove);
  await page.getByRole("button", { name: "Previous move" }).click();
  await expect(page.locator(".history-nav.browsing")).toBeVisible();
  // Your turn comes on that board: the big board is it, live, and your move can be played on it.
  s = await nextDuty(page, s.seq);
  await expect(page.locator(".history-nav.browsing")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Back to the live position" })).toHaveCount(0);
  await expect(page.locator(".sq-to-list")).toHaveAttribute("aria-label", `Turn order on board ${s.duty!.board + 1}`);
  await play(page, quiet(s.fen!));
});

test("a computer window from 1099 to 1452 px (Dec 17, Dec 18): the board never steps down as the window widens (608 px at 1100 × 700, was 320), the « » clear of the clocks under it, the match's board where the votes' is, \"You\" whole in the turn order, and from 1100 px Eric's column rule: the board and the column on one top and one bottom line, the gaps either side of the board equal (the votes too, at 1280 × 800)", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's windows");
  test.setTimeout(240_000);
  const look = () =>
    page.evaluate(() => {
      const r = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const clock = r(".sq-clockline");
      const over = [...document.querySelectorAll(".board-area .history-nav .nav-btn")].some((b) => {
        const n = b.getBoundingClientRect();
        return n.left < clock.right && n.right > clock.left && n.top < clock.bottom && n.bottom > clock.top;
      });
      const you = document.querySelector<HTMLElement>(".sq-to-row.you .sq-to-name")!;
      return { board: Math.round(r(".board-area .board-row > .board-wrap").width), top: Math.round(r(".board-area .board-row > .board-wrap").top), over, youCut: you.scrollWidth > you.clientWidth + 0.5 };
    });
  // (Eric's column rule, docs/rules/eric.md, as its guard measures it (desktop-board.spec.ts): the board's lines are its squares' top and
  // their foot with the clock's bar; the column is the tiny boards (the votes: the line that says what to do) to the panel's foot (the votes'
  // list's); the gap on the left is from the standings' column, or the side menu where there is none.)
  const lines = (votes: boolean) =>
    page.evaluate((votes) => {
      const r = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const sq = r(".board-area .board-row > .board-wrap .hb-container");
      const bar = parseFloat(getComputedStyle(document.querySelector(".board-area .board-row > .board-wrap")!).getPropertyValue("--timer-bar-h")) || 0;
      const top = r(votes ? ".screen.game > .board-area > .vote-hint" : ".screen.game > .sq-boards");
      const foot = r(votes ? ".screen.game > .sq-votes" : ".screen.game > .sq-panel");
      const left = document.querySelector(".arena > .tower-side") ? r(".arena > .tower-side") : r(".gm-frame > .fd-side");
      return { top: [top.top, sq.top], foot: [foot.bottom, sq.bottom + bar], gaps: [sq.left - left.right, top.left - sq.right] };
    }, votes);
  const ruled = async (at: string, votes = false) => {
    const g = await lines(votes);
    expect(Math.abs(g.top[0]! - g.top[1]!), `${at}: the column's top on the board's (${g.top.join(" v ")})`).toBeLessThanOrEqual(1);
    expect(Math.abs(g.foot[0]! - g.foot[1]!), `${at}: the column's foot on the board's (${g.foot.join(" v ")})`).toBeLessThanOrEqual(1);
    expect(Math.abs(g.gaps[0]! - g.gaps[1]!), `${at}: the gaps either side of the board equal (${g.gaps.join(" v ")})`).toBeLessThanOrEqual(1);
  };
  await page.setViewportSize({ width: 1280, height: 800 });
  await named(page, "Tess");
  await page.goto("/squads/test/relay?nolanding&debug&clock=120,0,3,0,60&seat=white&mode=classic");
  await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 40_000 });
  await page.waitForTimeout(400);
  await ruled("the votes at 1280 × 800", true);
  // (The votes' board, in the frame: the match's starts in its place.)
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(400);
  const voteTop = await page.evaluate(() => Math.round(document.querySelector(".board-area .board-row > .board-wrap")!.getBoundingClientRect().top));
  await page.getByRole("button", { name: "Skip votes" }).click();
  await nextDuty(page);
  await realNames(page);
  const nextClear = () =>
    page.evaluate(() => {
      const r = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const n = r(".sq-game > .hud-row > .sq-next");
      return n.width > 0 && n.left >= r(".board-area .sq-status-row").right && n.right <= r(".sq-hud").left && n.left >= r(".sq-board-no").right;
    });
  // (Wider at one height, the board never smaller: 1452 × 768 is where the standings' column starts at that height, SQ_SIDE.)
  let last = { h: 0, board: 0 };
  for (const [w, h] of [[1099, 700], [1100, 700], [1200, 700], [1280, 800], [1366, 768], [1451, 768], [1452, 768]] as [number, number][]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(400);
    const at = await look();
    expect(at.over, `${w} × ${h}: « » over the clocks`).toBe(false);
    expect(at.youCut, `${w} × ${h}: "You" cut`).toBe(false);
    if (w >= 1100) expect(await nextClear(), `${w} × ${h}: the test lobby's "Next round" between the board and the column (Dec 23; it lay on the board's number)`).toBe(true);
    if (last.h === h) expect(at.board, `${w} × ${h}: the board ${at.board} px, ${last.board} px a step narrower`).toBeGreaterThanOrEqual(last.board);
    if (w === 1100) expect(at.board).toBeGreaterThanOrEqual(608);
    if (w === 1366) expect(at.top).toBe(voteTop);
    if (w >= 1100) await ruled(`${w} × ${h}`);
    last = { h, board: at.board };
  }
});

test("long names (Dec 23, the layout audit's 87 and 88): \"Pick with …\" stays on one line, so the board keeps its place, and the final's card shows a name of 16 letters whole", { tag: "@phone-only" }, async ({ browser }) => {
  const sizes: [number, number][] = [[320, 568], ...KEY_SIZES.map((s): [number, number] => [s.width, s.height])];
  const open = async (format: string) => {
    const page = await (await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })).newPage();
    await relayLobby(page, "", format);
    await expect(page.locator(".sq-status")).toContainText(/^(Pick with|Vote with)/, { timeout: 40_000 });
    await page.evaluate(() => (window as any).squads.link.dispose());
    return page;
  };
  /** Everyone else gets this name; the final goes back to its opening card. */
  const names = (page: Page, name: string, card: boolean) =>
    page.evaluate(([name, card]) => {
      const s = (window as any).squads;
      for (const p of s.lobby.players) if (p.id !== s.myId) p.name = name;
      if (card) for (const m of s.matches.values()) Object.assign(m, { state: "break", startsAt: Date.now() + 600_000 });
      s.emit();
    }, [name, card] as const);
  await Promise.all([
    (async () => {
      const page = await open("pairs");
      for (const [width, height] of sizes.slice(0, 4)) {
        await page.setViewportSize({ width, height });
        await names(page, "Ann", false);
        const board = () => settled(page, () => page.evaluate(() => { const { x, y, width, height } = document.querySelector(".board-area .board-wrap")!.getBoundingClientRect(); return { board: { x, y, width, height } }; }), 150);
        const was = await board();
        await names(page, "Commander Wombat", false);
        expectSameBoxes(await board(), was, `${width} × ${height}`);
        // (The name gives way, never the words after it.)
        await expect(page.locator(".sq-status")).toHaveText(/^Pick with Commander Wombat (\(bot\) )?· you're (White|Black)$/);
        const cut = await page.locator(".sq-status").evaluate((el) => [el, ...el.querySelectorAll("*:not(.sq-status-name)")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").length);
        expect.soft(cut, `the words, ${width} × ${height}`).toBe(0);
      }
      // Your partner a person, a bot playing their seat for now: marked as a bot's own seat is, in the line above the board and beside
      // their pick. Back in it, no mark.
      const marks = (botPlays: boolean) =>
        page.evaluate(async (botPlays) => {
          const s = (window as any).squads;
          for (const p of s.lobby.players) if (p.id !== s.myId) Object.assign(p, { isBot: false, botPlays });
          s.emit();
          await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
          return { line: document.querySelector(".sq-status")!.textContent!.includes("(bot)"), pick: document.querySelectorAll(".sq-choice.partner .sq-bot-mark").length };
        }, botPlays);
      expect(await marks(true), "a bot plays your partner's seat").toEqual({ line: true, pick: 1 });
      expect(await marks(false), "your partner is back").toEqual({ line: false, pick: 0 });
      await page.context().close();
    })(),
    (async () => {
      const page = await open("final");
      for (const name of ["Greek Gift Greta", "Halloween Holly"]) {
        await names(page, name, true);
        await expect(page.locator(".sq-banner-teams .player-name").first()).toBeVisible();
        for (const [width, height] of sizes.slice(1)) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(150);
          const seen = await page.evaluate(() => {
            const all = [...document.querySelectorAll<HTMLElement>(".sq-banner-teams .player-name")];
            const card = document.querySelector(".sq-banner")!.getBoundingClientRect();
            const under = [...document.querySelectorAll(".sq-clockline .sq-clock, .sq-tiny")].flatMap((e) => {
              const b = e.getBoundingClientRect();
              const [w, h] = [Math.min(b.right, card.right) - Math.max(b.left, card.left), Math.min(b.bottom, card.bottom) - Math.max(b.top, card.top)];
              return b.width && w > 1 && h > 1 ? [`${e.className}: ${Math.round(h)} px`] : [];
            });
            return { cut: all.filter((e) => e.scrollWidth > e.clientWidth).map((e) => `${e.textContent}: ${e.clientWidth} of ${e.scrollWidth} px`), small: all.some((e) => parseFloat(getComputedStyle(e).fontSize) < 11), n: all.length, under };
          });
          // (`under`: clocks and tiny boards the card is drawn over, as on the small phone until Dec 30.)
          expect.soft(seen, `${name}, ${width} × ${height}`).toEqual({ cut: [], small: false, n: 8, under: [] });
        }
      }
      await page.context().close();
    })(),
  ]);
});
