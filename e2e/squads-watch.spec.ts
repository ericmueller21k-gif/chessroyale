import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { BOARD_SEL, localSql, named, test, watchFor } from "./helpers.ts";
import { guestCookie, SquadsClient } from "./squads-client.ts";

/**
 * Squads, Oct 14 (Eric): "Jump to my next board" (Relay; on by default, remembered on the device; Quick board jump in the
 * gear's list since Nov 5) and who's watching a
 * board (the other people showing it full size, as pawns with an eye over it), through the screens on the real server
 * (wrangler dev, SQUADS_TEST on). A second viewer is a headless player in the same lobby (e2e/squads-client.ts).
 */

interface Seen {
  key: string | null;
  seq: number | null;
  duty: { board: number; role: "move" | "pick" } | null;
  fen: string | null;
  mine: string | null;
}

const seen = (page: Page): Promise<Seen> =>
  page.evaluate(() => {
    const s = (window as any).squads;
    const m = s ? [...s.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((sd: any) => sd.seats.includes(s.myId))) : null;
    const d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null;
    return {
      key: m?.key ?? null,
      seq: m?.current?.seq ?? null,
      duty: d ? { board: d.board, role: d.role } : null,
      fen: d ? m.boards[d.board].fen : null,
      mine: m ? (m.visible[s.myId] ?? null) : null,
    };
  });

async function nextDuty(page: Page, timeout = 90_000): Promise<Seen> {
  let s: Seen | null = null;
  await expect
    .poll(
      async () => {
        s = await seen(page);
        return !!s.duty;
      },
      { timeout, intervals: [250] },
    )
    .toBe(true);
  return s!;
}

async function tapSquare(page: Page, sq: string) {
  const box = (await page.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  const black = await page.locator(`.board-area ${BOARD_SEL.wrap}`).evaluate((el) => el.classList.contains("orientation-black"));
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  const x = black ? 7 - f : f;
  const y = black ? r : 7 - r;
  await page.mouse.click(box.x + (x + 0.5) * (box.width / 8), box.y + (y + 0.5) * (box.height / 8));
}

/** Your Relay move, the way a player makes it (tap, tap): the first quiet legal move. */
async function move(page: Page, fen: string) {
  const mv = new Chess(fen).moves({ verbose: true }).find((m) => !m.captured && !m.promotion)!;
  await tapSquare(page, mv.from);
  await tapSquare(page, mv.to);
  await expect.poll(async () => (await seen(page)).mine).toBe(mv.from + mv.to);
}

/**
 * A Relay test lobby (Classic, you White on your first board, a 60 s cap on a move so a half waits for the test), past
 * the votes. `beforeFill` runs as soon as the lobby's code is known, before its bots fill it (a second player joins).
 */
async function relayLobby(page: Page, beforeFill?: (code: string) => Promise<void>) {
  await named(page, "Tess");
  await page.goto(`/squads/test/relay?nolanding&debug&clock=120,0,3,0,60&seat=white&mode=classic`);
  if (beforeFill) {
    // (Your own seat first, not only the code: `seat=white` gives the first half's duty to the lobby's opener, whoever's hello lands
    // first. Run 47884526911: Wes's landed first, and the halves he and Ned never play held your first duty past 90 s.)
    await expect.poll(() => page.evaluate(() => (window as any).squads?.myId ?? null), { timeout: 20_000, intervals: [100] }).not.toBeNull();
    await beforeFill(await page.evaluate(() => (window as any).squads.code));
  }
  await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 40_000 });
  await page.getByRole("button", { name: "Skip votes" }).click();
}

/** Quick board jump (Nov 5: in the gear's list, was the switch under the board "Jump to my next board"), the list open. */
async function jumpSwitch(page: Page) {
  if (!(await page.locator(".mm-panel").count())) await page.locator(".hud-row .mm-more").click();
  return page.getByRole("switch", { name: "Quick board jump" });
}
const closeMenu = (page: Page) => page.keyboard.press("Escape");

test("Quick board jump, on by default: once you've moved, the big board goes to the board you play next; a tap on your tiny board brings you back and you stay", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await relayLobby(page);
  const s = await nextDuty(page);
  expect(s.duty!.role).toBe("move");
  await expect(page.locator(".sq-tiny.on")).toHaveClass(/is-you/);
  // The line above the board starts with the board's number, in the color you play there (Eric, Oct 18).
  const [, no, colour] = (await page.locator(".sq-status").innerText()).match(/Board (\d) · you're (White|Black)/)!;
  await expect(page.locator(".sq-board-no")).toHaveText(no!);
  await expect(page.locator(".sq-board-no")).toHaveClass(colour === "White" ? /is-w/ : /is-b/);
  // Quick board jump is on, in the gear's list (Nov 5); nothing of it under the board.
  await expect(await jumpSwitch(page)).toHaveAttribute("aria-checked", "true");
  await closeMenu(page);
  await expect(page.locator(".sq-jump, .sq-jump-info")).toHaveCount(0);
  // Your move lands on your board first (a beat), then the big board is next turn's (the NEXT tiny board).
  const order = await watchFor(page, { moved: { selector: ".sq-status", text: /^Moved · Board \d/ }, next: { selector: ".sq-status", text: /^Watching Board \d · your next board$/ } });
  const t0 = Date.now();
  await move(page, s.fen!);
  await expect(page.locator(".sq-tiny.on .sq-mark.next")).toHaveCount(1, { timeout: 5_000 });
  expect(Date.now() - t0).toBeLessThan(4_000);
  expect(await order.seen()).toEqual({ moved: true, next: true });
  // The number follows the big board: your next board's.
  const [, nextNo] = (await page.locator(".sq-status").innerText()).match(/Watching Board (\d)/)!;
  await expect(page.locator(".sq-board-no")).toHaveText(nextNo!);
  // Your next board, your side's way up; a tap on your own tiny board, and it stays there for the rest of the half.
  await page.locator("button.sq-tiny.is-you").click();
  await expect(page.locator(".sq-tiny.on")).toHaveClass(/is-you/);
  await page.waitForTimeout(1_500);
  await expect(page.locator(".sq-tiny.on")).toHaveClass(/is-you/);
  await expect(page.locator(".sq-status")).toContainText(/^Moved · Board \d|^Their move|is over|landing/);
});

test("Quick board jump when you're the last to move: the half ends at once, and the big board still goes to your next board", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await relayLobby(page);
  const s = await nextDuty(page);
  expect(s.duty!.role).toBe("move");
  // (Eric, Oct 18: it waited for the other half instead.) Everyone else with a move this half has made it first.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const sq = (window as any).squads;
          const m = [...sq.matches.values()].find((x: any) => x.state === "half" && x.sides.some((sd: any) => sd.seats.includes(sq.myId)));
          const others = m.current.duties.flatMap((d: any) => d.players).filter((id: string) => id !== sq.myId);
          return others.length > 0 && others.every((id: string) => m.locked.includes(id));
        }),
      { timeout: 90_000, intervals: [250] },
    )
    .toBe(true);
  // (Your move, tap, tap: the half ends with it, so it isn't waited for among the choices.)
  const mv = new Chess(s.fen!).moves({ verbose: true }).find((m) => !m.captured && !m.promotion)!;
  await tapSquare(page, mv.from);
  await tapSquare(page, mv.to);
  await expect(page.locator(".sq-status")).toHaveText(/^Watching Board \d · your next board$/, { timeout: 4_000 });
  await expect(page.locator(".sq-tiny.on .sq-mark.next")).toHaveCount(1);
});

test("Quick board jump, switched off: you stay on your board after moving; the device remembers it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  await relayLobby(page);
  const s = await nextDuty(page);
  await (await jumpSwitch(page)).click();
  await expect(await jumpSwitch(page)).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => localStorage.getItem("brc.squads.jumpNext"))).toBe("0");
  await closeMenu(page);
  await move(page, s.fen!);
  await expect(page.locator(".sq-status")).toContainText(/^Moved · Board \d/);
  // Well past the jump's beat: still your board.
  await page.waitForTimeout(2_000);
  await expect(page.locator(".sq-tiny.on")).toHaveClass(/is-you/);
  await expect(page.getByRole("button", { name: "Back to my board" })).toHaveCount(0);
  // A reload (back into the same lobby): still off.
  await page.reload();
  await expect(page.locator(".hud-row .mm-more")).toBeVisible({ timeout: 30_000 });
  await expect(await jumpSwitch(page)).toHaveAttribute("aria-checked", "false");
});

test("who's watching: another player showing your board puts their pawn (their items on) and an eye over it, without moving the board; gone when they look away or leave", { tag: "@phone-only" }, async ({ page, baseURL }) => {
  test.setTimeout(240_000);
  const look = { head: { def: "wizard-hat", color: "cobalt", blemish: 0, seed: 1 }, face: { def: "dark-shades", color: "midnight", blemish: 0, seed: 2 } };
  // What a pawn wears is its player's locker's, never what the device sends (audit job D, Dec 6): Wes owns and wears his items;
  // Ned only sends the same look in his hello, with no account that owns it.
  const wes = new SquadsClient({ base: baseURL!, name: "Wes", cookie: await dressedAccount(page, baseURL!, "Wes", look), look });
  const ned = new SquadsClient({ base: baseURL!, name: "Ned", look });
  try {
    await relayLobby(page, async (code) => {
      await wes.join(code);
      await ned.join(code);
    });
    const s = await nextDuty(page);
    expect(s.duty!.role).toBe("move");
    // (You're the opener: your duty is in the first half, before any half of Wes's or Ned's.)
    expect(s.seq).toBe(0);
    await expect(page.locator(".sq-watchers")).toHaveCount(0);
    const board = page.locator(`.board-area ${BOARD_SEL.wrap}`);
    const before = (await board.boundingBox())!;
    // Wes (a teammate on another board) opens yours: his pawn, dressed, after an eye; your own never shows to you.
    wes.send({ t: "view", key: s.key, board: s.duty!.board });
    const pawn = page.locator(`.sq-watchers .sq-watcher[data-id="${wes.playerId}"]`);
    await expect(pawn).toBeVisible({ timeout: 5_000 });
    await expect(page.locator(".sq-watchers .sq-eye")).toBeVisible();
    await expect(page.locator(".sq-watchers .sq-watcher")).toHaveCount(1);
    await expect(page.locator(".sq-watchers")).toHaveAttribute("title", "Watching: Wes");
    expect(await pawn.locator(".avatar-items.front g g").count()).toBeGreaterThan(0);
    // The line above the board keeps its height: the board hasn't moved.
    const after = (await board.boundingBox())!;
    expect(Math.abs(after.y - before.y)).toBeLessThan(0.5);
    expect(Math.abs(after.height - before.height)).toBeLessThan(0.5);
    // Ned, who only sent a look he doesn't own, opens it too: his pawn wears nothing. He leaves, and Wes's is alone again.
    ned.send({ t: "view", key: s.key, board: s.duty!.board });
    const nedPawn = page.locator(`.sq-watchers .sq-watcher[data-id="${ned.playerId}"]`);
    await expect(nedPawn).toBeVisible({ timeout: 5_000 });
    expect(await nedPawn.locator(".avatar-items.front g g").count()).toBe(0);
    ned.close();
    await expect(page.locator(".sq-watchers .sq-watcher")).toHaveCount(1, { timeout: 5_000 });
    // He looks at another board: gone. Back on yours, then his socket closes: gone.
    wes.send({ t: "view", key: s.key, board: (s.duty!.board + 2) % 3 });
    await expect(page.locator(".sq-watchers")).toHaveCount(0, { timeout: 5_000 });
    wes.send({ t: "view", key: s.key, board: s.duty!.board });
    // (Run 42847929954 timed out here once, cause not found: a repeat says whether Wes's socket was open and what the page last heard.)
    await expect(pawn)
      .toBeVisible({ timeout: 5_000 })
      .catch(async (e: Error) => {
        const heard = await page.evaluate(() => JSON.stringify([...(window as any).squads.viewers]));
        throw new Error(`${e.message}\nWes's socket ${wes.closed ? "closed" : "open"}; the page's viewers: ${heard}`);
      });
    wes.close();
    await expect(page.locator(".sq-watchers")).toHaveCount(0, { timeout: 5_000 });
  } finally {
    wes.close();
    ned.close();
  }
});

/**
 * A guest account (its session cookie) named `name` that owns and wears `look`'s items: put in its locker in the local database, as
 * `giveItems` does, and worn through the server, as the locker does (`wearItem`). A bot's hello can't dress it: the server reads the
 * locker. (With an account, the lobby shows the account's name, so the name is set on it too.)
 */
async function dressedAccount(page: Page, base: string, name: string, look: Record<string, { def: string; color: string; blemish: number; seed: number }>) {
  const cookie = await guestCookie(base);
  if (!cookie) throw new Error("no guest account");
  const user = ((await (await fetch(`${base}/api/me`, { headers: { cookie } })).json()) as { user: { id: string } }).user.id;
  await localSql(page, "UPDATE users SET name = ? WHERE id = ?", name, user);
  for (const [slot, it] of Object.entries(look)) {
    const id = `e2e-${user.slice(0, 8)}-${Date.now().toString(36)}-${slot}`;
    await localSql(page, "INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES (?, ?, ?, ?, ?, ?, 'e2e', 0)", id, user, it.def, it.color, it.blemish, it.seed);
    const res = await fetch(`${base}/api/locker/equip`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ slot, item: id }) });
    expect(res.ok, `wear ${it.def} in ${slot}: ${res.status} ${await res.text()}`).toBe(true);
  }
  return cookie;
}
