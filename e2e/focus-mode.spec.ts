import { readFileSync } from "node:fs";
import sharp from "sharp";
import { expect, type Browser, type Page } from "@playwright/test";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { BOARD_SEL, chatTyper, expectSameBoxes, historyGo, named, test, watchFor } from "./helpers.ts";

/**
 * Focus mode (Eric, Dec 30; docs/areas/ranked.md): its switch on the 1 v 1's search and in Settings, one and the same; and a real game
 * through the real server between a player with it on and one with it off: the bare screen, the same board and strips as the other's, held
 * pop-ups, a line that isn't shown, a reload in the middle, and the normal end page.
 */

async function player(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await named(page, name);
  await page.addInitScript(() => ((window as unknown as { __soundLog: string[] }).__soundLog = []));
  await page.goto("/?nolanding");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  return page;
}
const pool = () => `f${test.info().project.name.slice(0, 1)}${Math.random().toString(36).slice(2, 9)}`;
type Snap = { phase: string; moves: string[]; you: "w" | "b" };
const snapOf = (p: Page) => p.evaluate(() => (window as unknown as { duel?: { snapshot(): unknown } | null }).duel?.snapshot() ?? null).catch(() => null) as Promise<Snap | null>;

/** Two taps on the board: a move, or a premove. */
async function tapSquares(p: Page, uci: string) {
  const box = (await p.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  const white = (await snapOf(p))!.you === "w";
  for (const sq of [uci.slice(0, 2), uci.slice(2, 4)]) {
    const [f, r] = [sq.charCodeAt(0) - 97, Number(sq[1]) - 1];
    await p.mouse.click(box.x + (((white ? f : 7 - f) + 0.5) * box.width) / 8, box.y + (((white ? 7 - r : r) + 0.5) * box.height) / 8);
  }
}
/** It's your turn, as both screens show it: your first move's line, then your clock running (Focus mode has no "Your move"; Dec 30). */
const myTurn = (p: Page) => p.locator(".dv-status", { hasText: "Your first move" }).or(p.locator(".dv-you .dv-clock.on"));
/** A move by two taps on the board; it's in the game when this returns. */
async function move(p: Page, uci: string, ply: number) {
  await expect(myTurn(p)).toBeVisible({ timeout: 15_000 });
  await tapSquares(p, uci);
  await expect.poll(async () => (await snapOf(p))?.moves.length).toBe(ply);
}
/** What Focus mode leaves out of a game, as the page has it. */
const extras = (p: Page) =>
  p.evaluate(() => Object.fromEntries(Object.entries({ pawns: ".dv-strip-pawn, .vote-pawn, .dv-st-pawn, .dv-st-ghost", flags: ".dv-flag", chat: ".lchat, .dv-sx-lines, .dv-sx-say", etchings: ".ss-ping, .ss-tap, .ss-pawn-btn", menuPawn: ".fd-side .fd-pawn-box, .fd-side .fd-pawn" }).map(([k, s]) => [k, document.querySelectorAll(s).length])));
const NONE = { pawns: 0, flags: 0, chat: 0, etchings: 0, menuPawn: 0 };
/** The board, both strips, and the clock and the room for the pieces taken in each, to the pixel; `more`: other parts of the screen. */
const boxes = (p: Page, ...more: string[]) =>
  p.evaluate((more) => [".board-area .board-row", ...[".dv-strip.dv-you", ".dv-strip.dv-them"].flatMap((s) => [s, `${s} .cap`, `${s} .dv-clock`]), ...more].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }), more);
/** Focus mode's own parts: the line, the moves' room, the flag and the gear. */
const FOCUS = [".dm-line", ".dm-room", ".dm-list", ".dm-flag .mm-more", ".dm-tools"];

test("the switch: off at first, always in its place on the search, its ? says what it does, and Settings has the same one", async ({ browser }) => {
  const p = await player(browser, "Ann Switch");
  await p.goto(`/1v1?nolanding&debug&pool=${pool()}`);
  await expect(p.locator(".dv-search")).toContainText("Finding opponent…");
  const box = p.getByTestId("focus-switch");
  const toggle = box.getByRole("switch", { name: "Focus mode" });
  await expect(toggle).not.toBeChecked();
  const at = () => p.evaluate(() => [".dv-focus", ".dv-st-head", ".dv-st-row", ".dv-wait-row"].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
  const before = await at();
  await toggle.click();
  await expect(toggle).toBeChecked();
  expect(await at(), "nothing moves as it's switched").toEqual(before);
  // Clear of the title, and inside the page.
  const [sw, title] = [(await box.boundingBox())!, (await p.locator(".dv-st-head h2").evaluate((h) => { const r = document.createRange(); r.selectNodeContents(h); const b = r.getBoundingClientRect(); return { right: b.right }; }))];
  expect(sw.x, "clear of the title").toBeGreaterThan(title.right);
  await box.getByRole("button", { name: "What Focus mode does" }).click();
  await expect(p.getByRole("dialog", { name: "Focus mode" })).toContainText("Your 1 v 1 games show only the board, the names and the clocks, with chat and notifications off until the game is over.");
  await p.keyboard.press("Escape");
  await expect(p.getByRole("dialog", { name: "Focus mode" })).toHaveCount(0);
  await p.goto("/settings?nolanding");
  const mine = p.getByRole("switch", { name: "Focus mode" });
  await expect(mine).toBeChecked();
  await mine.click();
  expect(await p.evaluate(() => localStorage.getItem("brc.focusMode"))).not.toBe("1");
});

test("a real game, one player with it on and one without: the bare screen to the end, then the normal end page", async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  const a = await player(browser, "Ann Focus");
  const b = await player(browser, "Bo Normal");
  await Promise.all([chatTyper(a), chatTyper(b)]);
  // Something that would pop up over Ann's screen: a maintenance message, asked for as her page opens.
  await a.route("**/api/status", async (r) => {
    const res = await r.fetch();
    await r.fulfill({ response: res, json: { ...(await res.json()), banner: "Back in five minutes" } });
  });
  const banner = a.locator(".maint-banner");
  const at = pool();
  await a.goto(`/1v1?nolanding&debug&pool=${at}`);
  await expect(banner).toBeVisible();
  await a.getByTestId("focus-switch").getByRole("switch").click();
  await b.goto(`/1v1?nolanding&debug&pool=${at}`);
  for (const p of [a, b]) await expect.poll(async () => (await snapOf(p))?.phase ?? null, { timeout: 30_000 }).toMatch(/^(vote|overlay|play)$/);
  await a.evaluate(() => ((window as unknown as { __soundLog: string[] }).__soundLog.length = 0));
  await expect(banner, "held while the game is on").toHaveCount(0);

  // The vote: a tap picks, and each pick says whose it is.
  await a.getByRole("button", { name: "Pick Blitz 5+3" }).click();
  await expect(a.getByTestId("pick-you")).toHaveText("You");
  expect(await extras(a)).toEqual(NONE);
  await b.getByRole("button", { name: "Pick Rapid 10+0" }).click();
  await expect(a.getByTestId("pick-them")).toHaveText("Bo Normal");

  // In play: Bo's screen is the usual one; Ann's has the game alone, everything where Bo's has it.
  for (const p of [a, b]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 30_000 });
  expect(await extras(a)).toEqual(NONE);
  await expect(b.locator(".dv-strip-pawn")).toHaveCount(2);
  await expect(b.locator(".dv-chat .qhead-title")).toBeVisible();
  // (Bo's page has no banner over it, Ann's holds hers: the same room on both.)
  // (On a computer the same board and strips; on a phone the room under them goes to a bigger board, Dec 30.)
  const [ann, bo] = [await boxes(a), await boxes(b)] as [number[][], number[][]];
  if (test.info().project.name === "phone") expect(ann[1]![2], "a bigger board than the normal screen's: its strips are as wide").toBeGreaterThan(bo[1]![2]!);
  else expect(ann, "the same board and strips as the normal screen's").toEqual(bo);

  // Bo writes: nothing of it on Ann's screen.
  const field = b.locator(".dv-chat").getByRole("textbox", { name: "Send a message" });
  await field.fill("hello Ann");
  await field.press("Enter");
  await expect(b.locator(".dv-chat .qline.you", { hasText: "hello Ann" })).toBeVisible();
  const white = (await snapOf(a))!.you === "w" ? a : b;
  const black = white === a ? b : a;
  await move(white, "f2f3", 1);
  await move(black, "e7e5", 2);
  await expect(a.getByText("hello Ann")).toHaveCount(0);

  // A reload in the middle: the same game, still bare, and the end page's code isn't even here.
  await a.reload();
  await expect.poll(async () => (await snapOf(a))?.moves.length, { timeout: 20_000 }).toBe(2);
  await expect(a.locator(".dv-strip.dv-you")).toBeVisible();
  expect(await extras(a)).toEqual(NONE);
  expect(await a.evaluate(() => document.documentElement.dataset.matchChunk), "none of the normal match screens loaded").toBeUndefined();
  await expect(banner).toHaveCount(0);

  await move(white, "g2g4", 3);
  expect((await a.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog)).filter((s) => !/^(move|capture|castle):/.test(s)), "only the moves sound").toEqual([]);
  const end = await watchFor(a, { finisher: { selector: "[data-testid=board-finisher]" } });
  await move(black, "d8h4", 4);

  // Over: the normal end page, the winner's champion first as ever, with the chat and what was held.
  await expect(a.getByTestId("es-title")).toHaveText(black === a ? "Victory!" : "Defeat", { timeout: 20_000 });
  await expect(b.getByTestId("es-title")).toHaveText(black === b ? "Victory!" : "Defeat", { timeout: 20_000 });
  expect(await end.seen(), "the winner's champion on the final board").toEqual({ finisher: true });
  await expect(banner, "shown once the game is over").toBeVisible();
  if (test.info().project.name === "desktop") {
    await expect(a.locator(".dv-strip-pawn")).toHaveCount(2);
    await expect(a.locator(".dv-open-chat-dot"), "not counted as new").toHaveCount(0);
    await a.getByTestId("dv-open-chat").click();
  }
  await expect(a.locator(".dv-chat .qline", { hasText: "hello Ann" })).toBeVisible();
});

/** Dec 30 (docs/decisions/2026-12-30-1v1-feel.md): what makes a 1 v 1 quick to play is Focus mode's too, with nothing more on its screen. */
test("the game's feel: found in another tab, a premove, the red glow and a check's sound, a draw offered, and a stalemate held a moment", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Focus");
  const b = await player(browser, "Bo Normal");
  await a.evaluate(() => localStorage.setItem("brc.focusMode", "1"));
  const away = (hidden: boolean) =>
    a.evaluate((hidden) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  const log = () => a.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.map((s) => s.split(":")[0]!));
  const plays = (p: Page, uci: string) => p.evaluate((m) => (window as unknown as { duel: { move(m: string): void } }).duel.move(m), uci);
  const ply = (n: number) => Promise.all([a, b].map((p) => expect.poll(async () => (await snapOf(p))?.moves.length, { timeout: 15_000 }).toBe(n)));
  const at = pool();
  await a.goto(`/1v1?nolanding&debug&pool=${at}`);
  await expect(a.locator(".dv-search")).toContainText("Finding opponent…");
  await away(true);
  await b.goto(`/1v1?nolanding&debug&pool=${at}`);
  await expect.poll(() => a.title(), { timeout: 20_000 }).toBe("Game found!");
  expect((await log()).filter((s) => s === "bannerStart")).toHaveLength(1);
  await away(false);
  for (const p of [a, b]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 40_000 });
  await a.evaluate(() => ((window as unknown as { __soundLog: string[] }).__soundLog.length = 0));
  const white = (await snapOf(a))!.you === "w" ? a : b;
  const black = white === a ? b : a;
  const moves = "e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6".split(" ");
  // (Ann's third move, premoved by two taps while Bo thinks.)
  const pre = white === a ? 4 : 5;
  for (const [i, m] of moves.entries()) {
    if (i === pre) {
      await ply(i + 1);
      continue;
    }
    if (i === pre - 1) {
      await tapSquares(a, moves[pre]!);
      await expect(a.locator(".board-area square.premove")).toHaveCount(2);
    }
    if (i === 8) {
      await b.evaluate(() => (window as unknown as { duel: { draw(): void } }).duel.draw());
      await expect(a.locator(".dv-draw-words")).toBeVisible();
    }
    await plays(i % 2 ? black : white, m);
    if (i !== pre - 1 && i < moves.length - 1) await ply(i + 1);
    if (i !== 10) continue;
    await expect(a.locator(".board-area square.check")).toHaveCount(1);
    // (The moves come faster here than knocks are heard, 110 ms apart.)
    await expect.poll(log).toContain("check");
  }
  await expect(a.locator(".dv-status")).toHaveText("Draw by stalemate");
  expect(await extras(a)).toEqual(NONE);
  await expect(a.getByTestId("es-title")).toHaveText("A draw", { timeout: 10_000 });
  const heard = await log();
  expect(heard.filter((s) => s === "check" || s.startsWith("duel"))).toEqual(["duelOffer", "check", "duelDraw"]);
  expect(heard.slice(0, heard.indexOf("duelDraw")).filter((s) => !/^(move|capture|castle|check|duelOffer)$/.test(s)), "nothing else sounds in play").toEqual([]);
});

/** Dec 30 (docs/decisions/2026-12-30-looking-back.md): both screens look back the same way. Ann's is Focus mode, Bo's the normal one. */
test("looking back in play: no move or premove from there, their move leaves you there and the line says it's your turn, a tap returns, and a premove made before still plays", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Focus");
  const b = await player(browser, "Bo Normal");
  await a.evaluate(() => localStorage.setItem("brc.focusMode", "1"));
  await chatTyper(b);
  const at = pool();
  for (const p of [a, b]) await p.goto(`/1v1?nolanding&debug&pool=${at}`);
  for (const p of [a, b]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 40_000 });
  const phone = test.info().project.name === "phone";
  // (Focus mode has no arrow buttons: its moves are tapped, below, and a keyboard's arrows work on both.)
  const step = (p: Page, way: "back" | "on") => (phone && p === b ? p.getByRole("button", { name: way === "back" ? "Previous move" : "Next move" }).click() : p.keyboard.press(way === "back" ? "ArrowLeft" : "ArrowRight"));
  const line = (p: Page) => p.locator(".dv-back");
  const status = (p: Page) => p.locator(".dv-status");
  const marks = (p: Page) => p.locator(".board-area square.last-move");
  const log = (p: Page) => p.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.map((s) => s.split(":")[0]!));
  // (A new log, once the moves so far are heard: they come faster here than knocks do, 110 ms apart.)
  const newLog = async (p: Page) => {
    await p.waitForTimeout(400);
    await p.evaluate(() => ((window as unknown as { __soundLog: string[] }).__soundLog.length = 0));
  };
  const white = (await snapOf(a))!.you === "w" ? a : b;
  const black = white === a ? b : a;
  // (Before any move there's nothing to look back at: the line keeps counting down the first move.)
  await a.keyboard.press("ArrowLeft");
  await expect(a.getByRole("button", { name: "Previous move" })).toHaveCount(0);
  if (phone) await expect(b.getByRole("button", { name: "Previous move" })).toBeDisabled();
  await expect(line(a)).toHaveCount(0);
  await move(white, "e2e4", 1);
  await move(black, "e7e5", 2);

  // Each in turn waits and looks back, and the other moves.
  for (const [me, them, theirs, mine, ply] of [[black, white, "g1f3", "b8c6", 3], [white, black, "g8f6", "f1c4", 6]] as const) {
    if (ply === 6) await move(white, "b1c3", 5);
    await expect(status(me)).not.toContainText("Your move");
    const before = await boxes(me);
    await step(me, "back");
    await expect(line(me)).toHaveText(ply === 3 ? "Move 1 · Back to live" : "Move 2… · Back to live");
    expect(await boxes(me), "nothing moves").toEqual(before);
    await tapSquares(me, mine);
    await expect(me.locator(".board-area square.premove"), "no premove from there").toHaveCount(0);
    await newLog(me);
    await move(them, theirs, ply);
    await expect(line(me), "still there, and told").toHaveText("Your move · Back to live");
    await expect.poll(() => log(me), "their move is heard").toEqual(["move"]);
    await tapSquares(me, mine);
    expect((await snapOf(me))!.moves, "no move from there").toHaveLength(ply);
    await line(me).click();
    await expect(line(me)).toHaveCount(0);
    await expect(marks(me)).toHaveCount(2);
    await move(me, mine, ply + 1);
  }

  // An offer comes up where other buttons were, a phone's Next among them: a tap already on its way (here, the moment it shows) answers
  // nothing, and a real one a little later does. (White has just moved.)
  await step(white, "back");
  // (In Focus mode it's the list's top right.)
  const room = white === a ? (await a.locator(".dm-room").boundingBox())! : null;
  const under = room ? { x: room.x + room.width - 60, y: room.y + 10, width: 20, height: 20 } : (await (phone ? white.getByRole("button", { name: "Next move" }) : white.getByRole("button", { name: "Resign" })).last().boundingBox())!;
  const hit = white.evaluate(
    ([x, y]) =>
      new Promise<string>((done) => {
        const seen = new MutationObserver(() => {
          const decline = [...document.querySelectorAll<HTMLElement>(".dv-draw button")].at(-1);
          if (!decline) return;
          seen.disconnect();
          const el = document.elementFromPoint(x!, y!)?.closest("button");
          el?.click();
          decline.click();
          done(el?.textContent ?? "none");
        });
        seen.observe(document.body, { childList: true, subtree: true });
      }),
    [under.x + under.width / 2, under.y + under.height / 2],
  );
  await black.evaluate(() => (window as unknown as { duel: { draw(): void } }).duel.draw());
  expect(await hit, "Decline stands there").toBe("Decline");
  const offer = () => white.evaluate(() => (window as unknown as { duel: { snapshot(): { drawOffer: string | null } } }).duel.snapshot().drawOffer);
  await white.waitForTimeout(700);
  expect(await offer(), "still offered").toBe("b");
  await white.locator(".dv-draw").getByRole("button", { name: "Decline" }).click();
  await expect.poll(offer).toBeNull();
  await line(white).click();

  if (!phone) {
    // The chat's box keeps the focus once a line is sent: empty, it leaves the arrows to the board; with words in it, it has them.
    const field = b.locator(".dv-chat").getByRole("textbox", { name: "Send a message" });
    await field.fill("good luck");
    await field.press("Enter");
    await expect(field).toHaveValue("");
    await expect(field).toBeFocused();
    await b.keyboard.press("ArrowLeft");
    await expect(line(b)).toHaveCount(1);
    await b.keyboard.press("ArrowRight");
    await expect(line(b)).toHaveCount(0);
    await field.fill("hm");
    await b.keyboard.press("ArrowLeft");
    await expect(line(b)).toHaveCount(0);
    await field.fill("");
    // Behind Resign's question nothing steps.
    await b.locator(".dv-resign").click();
    await expect(b.getByRole("alertdialog")).toBeVisible();
    await b.keyboard.press("ArrowLeft");
    await expect(line(b)).toHaveCount(0);
    await b.keyboard.press("Escape");
    await expect(b.getByRole("alertdialog")).toHaveCount(0);
  }

  // A premove made first, then a look back to the start: it plays as the turn comes, with both moves heard.
  await tapSquares(white, "d2d3");
  await expect(white.locator(".board-area square.premove")).toHaveCount(2);
  for (let i = 0; i < 7; i++) await step(white, "back");
  await expect(line(white)).toHaveText("Start · Back to live");
  await expect(marks(white)).toHaveCount(0);
  await newLog(white);
  await tapSquares(black, "f8c5");
  for (const p of [a, b]) await expect.poll(async () => (await snapOf(p))?.moves.at(-1)).toBe("d2d3");
  await expect(line(white)).toHaveText("Start · Back to live");
  await expect.poll(() => log(white)).toEqual(["move", "move"]);
  // Forward again, move by move, to the game as it stands.
  for (let i = 0; i < 9; i++) await step(white, "on");
  await expect(line(white)).toHaveCount(0);
});

test("a promotion in Focus mode, premoved: the picker stands on the pawn's own file, and the knight picked plays as the turn comes", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const a = await player(browser, "Ann Focus");
  const b = await player(browser, "Bo Normal");
  await a.evaluate(() => localStorage.setItem("brc.focusMode", "1"));
  const at = pool();
  for (const p of [a, b]) await p.goto(`/1v1?nolanding&debug&pool=${at}`);
  for (const p of [a, b]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 40_000 });
  const white = (await snapOf(a))!.you === "w";
  // (Written for Ann as White; as Black, the same moves from her side, after Bo's.)
  const mine = (uci: string) => (white ? uci : uci.replace(/\d/g, (r) => String(9 - Number(r))));
  const [ann, bo] = [["a2a4", "a4a5", "a5a6", "a6b7"], ["h7h6", "h6h5", "g7g6", "g6g5", "g5g4"]];
  let ply = 0;
  const plays = async (p: Page, uci: string) => {
    await p.evaluate((m) => (window as unknown as { duel: { move(m: string): void } }).duel.move(m), mine(uci));
    ply++;
    for (const q of [a, b]) await expect.poll(async () => (await snapOf(q))?.moves.length).toBe(ply);
  };
  if (!white) await plays(b, bo.pop()!.replace("g5g4", "f7f6"));
  for (const m of ann) {
    await plays(a, m);
    if (m !== ann.at(-1)) await plays(b, bo.shift()!);
  }
  await expect(myTurn(a)).toHaveCount(0);
  await tapSquares(a, mine("b7a8"));
  const picks = a.locator(".board-area .promo-piece");
  await expect(picks).toHaveCount(4);
  const squares = (await a.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  const size = squares.width / 8;
  for (const [i, pick] of (await picks.all()).entries()) {
    const r = (await pick.boundingBox())!;
    expect([Math.round((r.x + r.width / 2 - squares.x) / size - 0.5), Math.round((r.y + r.height / 2 - squares.y) / size - 0.5)], "on the pawn's file, from the promotion square down").toEqual([white ? 0 : 7, i]);
  }
  expect(await extras(a)).toEqual(NONE);
  await picks.nth(1).click();
  await expect(a.locator(".board-area square.premove")).toHaveCount(2);
  await b.evaluate((m) => (window as unknown as { duel: { move(m: string): void } }).duel.move(m), mine(bo.shift()!));
  await expect.poll(async () => (await snapOf(b))?.moves.at(-1)).toBe(`${mine("b7a8")}n`);
});

/** Dec 30 (docs/decisions/2026-12-30-captured-pieces.md): the moves under one line, the flag by the gear, and the pieces taken by each clock. */
test("Focus mode's screen: nothing moves from the start to a move, a capture, a draw offer and a lost connection; the flag has the draw and Resign; a move tapped is looked at", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Focus");
  const b = await player(browser, "Bo Normal");
  await a.evaluate(() => localStorage.setItem("brc.focusMode", "1"));
  // (Ann's game socket goes through the test, so it can be cut and kept cut.)
  let cut = false;
  const open: { close(): Promise<void> }[] = [];
  await a.routeWebSocket(/\/api\/1v1\/game\/[A-Z2-9]{5}\/ws/, (ws) => {
    if (cut) return void ws.close();
    open.push(ws, ws.connectToServer());
  });
  const at = pool();
  for (const p of [a, b]) await p.goto(`/1v1?nolanding&debug&pool=${at}`);
  for (const p of [a, b]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 40_000 });
  const line = a.locator(".dm-line");
  const flag = a.getByRole("button", { name: "Draw or resign" });
  const item = (name: string) => a.locator(".dm-menu").getByRole("menuitem", { name });
  const start = await boxes(a, ...FOCUS);
  const same = async (when: string) => expectSameBoxes(await boxes(a, ...FOCUS), start, `nothing moves: ${when}`);
  // Before the first moves the flag's second row leaves the game; no draw yet. Escape closes it.
  await flag.click();
  await expect(item("Leave")).toBeEnabled();
  await expect(item("Offer a draw")).toBeDisabled();
  await same("the flag's menu open");
  await a.keyboard.press("Escape");
  await expect(a.locator(".dm-menu")).toHaveCount(0);
  // Back closes it too, and the game stays.
  await flag.click();
  await expect(item("Leave")).toBeEnabled();
  await historyGo(a, -1);
  await expect(a.locator(".dm-menu")).toHaveCount(0);
  await expect(flag).toBeVisible();

  const white = (await snapOf(a))!.you === "w" ? a : b;
  const black = white === a ? b : a;
  const moves = ["e2e4", "d7d5", "e4d5", "d8d5", "b1c3", "d5e5"];
  for (const [i, m] of moves.entries()) {
    await move(i % 2 ? black : white, m, i + 1);
    await expect(a.locator(".dm-half")).toHaveCount(i + 1);
    if (i > 0) await same(`after ${m}`);
  }
  await expect(line, "no word for whose turn it is").toHaveText("");
  await expect(a.locator(".dm-half b")).toHaveText(["e4", "d5", "×d5", "×d5", "c3", "e5"]);
  await expect(a.locator(".dm-half i").first()).toHaveText(/^\d:\d\d$/);
  // A pawn each, beside each clock, on both screens.
  for (const p of [a, b]) for (const s of [".dv-you", ".dv-them"]) await expect(p.locator(`${s} .cap [data-kind=p][data-n="1"]`)).toHaveCount(1);
  await expect(a.locator(".dv-you .cap")).toHaveAttribute("aria-label", "Pieces you've taken: 1");

  // A tap on a move looks back at it; the line returns to the game.
  await a.locator('.dm-half[data-ply="1"]').click();
  await expect(line).toHaveText("Move 1… · Back to live");
  await expect(a.locator(".dm-half.lit")).toHaveAttribute("data-ply", "1");
  await same("looking back");
  await line.locator(".dv-back").click();
  await expect(a.locator(".dm-half.lit")).toHaveAttribute("data-ply", "5");

  // Bo offers a draw: over the list's top, both answers a full tap tall.
  await b.evaluate(() => (window as unknown as { duel: { draw(): void } }).duel.draw());
  const offer = a.locator(".dm-offer");
  await expect(offer).toContainText("Bo Normal offers a draw");
  await same("their draw offer");
  const over = await a.evaluate(() => {
    const [offer, room, row] = [".dm-offer", ".dm-room", ".dm-row"].map((q) => document.querySelector(q)!.getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect];
    return { top: offer.top - room.top, rows: offer.height / row.height };
  });
  expect(over.top, "from the list's top").toBeCloseTo(0, 1);
  expect(over.rows, "whole rows covered, none half").toBeCloseTo(2, 1);
  for (const name of ["Accept", "Decline"]) expect((await offer.getByRole("button", { name }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await offer.getByRole("button", { name: "Decline" }).click();
  await expect(offer).toHaveCount(0);

  // The connection lost: said on the line.
  cut = true;
  for (const s of open.splice(0)) await s.close().catch(() => undefined);
  await expect(line).toHaveText("Reconnecting…");
  await same("a lost connection");
  cut = false;
  await expect(line).toHaveText("", { timeout: 20_000 });

  // Resign, from the flag, asks as ever.
  await expect(a.getByRole("button", { name: "Resign", exact: true })).toHaveCount(0);
  await flag.click();
  await item("Resign").click();
  await a.getByRole("alertdialog").getByRole("button", { name: "Resign" }).click();
  await expect(a.getByTestId("es-title")).toHaveText("Defeat", { timeout: 20_000 });
});

/** How far the pawn, name, medal, pieces and clock of each strip are drawn from the board, in the page's px: the nearest row with any ink in it. */
async function inkGaps(page: Page): Promise<{ what: string; px: number }[]> {
  const at = await page.evaluate(() => {
    const box = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
    const parts = { pawn: ".dv-strip-pawn", name: ".dv-name", medal: ".dv-strip-emblem", pieces: ".cap", clock: ".dv-clock" };
    return {
      wide: innerWidth,
      board: box(document.querySelector(".board-area .hb-container")!),
      strips: [...document.querySelectorAll(".dv-strip")].map((s) => ({ below: s.classList.contains("dv-you"), parts: Object.entries(parts).flatMap(([what, q]) => { const e = s.querySelector(q); return e ? [{ what, ...box(e) }] : []; }) })),
    };
  });
  const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const k = info.width / at.wide;
  const px = (x: number, y: number) => [0, 1, 2].map((c) => data[(y * info.width + x) * 3 + c]!);
  const paper = px(Math.floor(((at.board.l + at.board.r) / 2) * k), Math.floor((at.board.t - 3) * k));
  const ink = (x0: number, x1: number, y: number) => {
    for (let x = Math.floor(x0 * k); x < Math.ceil(x1 * k); x++) if (px(x, y).reduce((sum, v, c) => sum + Math.abs(v - paper[c]!), 0) > 150) return true;
    return false;
  };
  return at.strips.flatMap(({ below, parts }) =>
    parts.map(({ what, l, r }) => {
      // (From the board's edge outward, a pixel off it.)
      const edge = below ? Math.ceil(at.board.b * k) + 1 : Math.floor(at.board.t * k) - 2;
      let n = 0;
      while (n < 30 * k && !ink(l, r, below ? edge + n : edge - n)) n++;
      return { what: `${what} ${below ? "below" : "above"}`, px: below ? (edge + n) / k - at.board.b : at.board.t - (edge - n + 1) / k };
    }),
  );
}

/** Eric, Dec 30: "make sure on all the different screen sizes that it's not going to fuck with anything." The most there can be, everywhere. */
test("the pieces taken at every key size, all 15 on both sides beside the longest names and rank: clear of the name and the clock, the board and the clocks where they were with none; and the names, medals, pieces and clocks all 7 px from the board as drawn, above and below", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  await Promise.all(
    KEY_SIZES.map(async (size) => {
      const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce" })).newPage();
      // One distance around the board (Eric: "It's not random distances from it"), read off the drawn pixels. `parts`: of both strips
      // (Focus mode has no pawns, a watched game no pieces taken).
      const even = async (at: string, parts: number) => {
        const gaps = await inkGaps(page);
        expect(gaps.length, `${at}: each part of both strips`).toBe(parts);
        for (const g of gaps) {
          expect(g.px, `${at}: ${g.what}'s distance from the board`).toBeGreaterThanOrEqual(5.25);
          expect(g.px, `${at}: ${g.what}'s distance from the board`).toBeLessThanOrEqual(8.25);
        }
        // (A bought board's frame, the lights too, is drawn outside the squares: inside that distance, so it never touches the names or the clocks.)
        const frame = await page.evaluate(() => {
          document.querySelectorAll("[data-board-colors]").forEach((e) => e.setAttribute("data-board-colors", "christmas"));
          const css = getComputedStyle(document.querySelector(".board-area .hb-board")!, "::after");
          return { lights: css.borderImageSource.startsWith("url("), out: parseFloat(css.borderImageOutset) };
        });
        expect(frame.lights, `${at}: the lights' frame`).toBe(true);
        expect(frame.out, `${at}: how far the frame reaches`).toBeGreaterThanOrEqual(3);
        expect(frame.out, `${at}: how far the frame reaches`).toBeLessThanOrEqual(4.5);
      };
      for (const focus of ["", "&focus"]) {
        const at = `${size.name}${focus && ", Focus mode"}`;
        const look = async (scene: string) => {
          await page.goto(`/?scene=${scene}&long${focus}`);
          await expect(page.locator(".dv-strip .cap")).toHaveCount(2, { timeout: 60_000 });
          await page.evaluate(() => document.fonts.ready);
          return page.evaluate(() => {
            const box = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
            return {
              board: [document.querySelector(".board-area .board-row")!, ...document.querySelectorAll(".dv-clock, .dv-strip .cap")].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }),
              strips: [...document.querySelectorAll<HTMLElement>(".dv-strip")].map((s) => ({
                strip: box(s), who: box(s.querySelector(".dv-strip-who")!), cap: box(s.querySelector(".cap")!), clock: box(s.querySelector(".dv-clock")!),
                kinds: [...s.querySelectorAll<HTMLElement>(".cap-kind")].map((k) => { const at = [...k.children].map(box); return { l: Math.min(...at.map((b) => b.l)), r: Math.max(...at.map((b) => b.r)), what: `${k.dataset.kind}${k.dataset.n}` }; }),
                px: parseFloat(getComputedStyle(s.querySelector(".dv-name")!).fontSize),
              })),
            };
          });
        };
        const none = await look("duel-mid&none");
        const all = await look("duel-mid&all");
        expect(none.strips.map((s) => s.kinds.length), `${at}: none taken yet`).toEqual([0, 0]);
        expectSameBoxes(all.board, none.board, `${at}: the board, the clocks and the pieces' room`);
        expect(all.strips.map((s) => s.kinds.map((k) => k.what).sort()), at).toEqual([["b2", "n2", "p8", "q1", "r2"], ["b2", "n2", "p8", "q1", "r2"]]);
        for (const s of all.strips) {
          for (const k of s.kinds) {
            expect(k.l, `${at}: ${k.what} clear of the name`).toBeGreaterThanOrEqual(s.who.r - 1);
            expect(k.r, `${at}: ${k.what} clear of the clock`).toBeLessThanOrEqual(s.clock.l + 0.5);
          }
          // (Taken first, nearest the clock.)
          expect(s.kinds.map((k) => k.l), at).toEqual(s.kinds.map((k) => k.l).sort((x, y) => y - x));
          expect(s.clock.r, `${at}: the clock inside its line`).toBeLessThanOrEqual(s.strip.r + 0.5);
          expect(s.px, `${at}: the name's size`).toBeGreaterThanOrEqual(11);
        }
        await even(at, focus ? 8 : 10);
      }
      // (A watched game too, White's strip under the board.)
      await page.goto("/?scene=duel-mid&watch&long");
      await expect(page.locator(".dv-watch .dv-strip-pawn")).toHaveCount(2, { timeout: 60_000 });
      await page.evaluate(() => document.fonts.ready);
      await even(`${size.name}, watched`, 8);
      await page.context().close();
    }),
  );
});

/** The review of Dec 30: a move that came jumped the list to its end; and the pieces taken follow the position on the board (the director). */
test("looking back in Focus mode's list: two more moves come and the move looked at stays where it is; the pieces shown are those taken by then", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Focus");
  const b = await player(browser, "Bo Normal");
  await a.evaluate(() => localStorage.setItem("brc.focusMode", "1"));
  const at = pool();
  for (const p of [a, b]) await p.goto(`/1v1?nolanding&debug&pool=${at}`);
  for (const p of [a, b]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 40_000 });
  const white = (await snapOf(a))!.you === "w" ? a : b;
  const black = white === a ? b : a;
  const moves = "d2d4 h7h6 c1h6 g8h6 g2g4 h6g4 e2e3 g4e3 f2e3 h8h2 h1h2 d7d5 f1a6 b8a6 c2c4 d5c4 d1d3 d8d4 d3d4 c8d7 d4g7 f8g7 g1f3 g7b2 h2b2 a8c8 b2b7".split(" ");
  const plays = async (from: number, to: number) => {
    for (let i = from; i < to; i++) {
      const p = i % 2 ? black : white;
      await expect.poll(async () => (await snapOf(p))?.moves.length).toBe(i);
      await p.evaluate((m) => (window as unknown as { duel: { move(m: string): void } }).duel.move(m), moves[i]!);
    }
    await expect(a.locator(".dm-half")).toHaveCount(to);
  };
  const taken = (p: Page) => p.evaluate(() => [...document.querySelectorAll(".dv-strip .cap")].map((c) => [...c.querySelectorAll<HTMLElement>(".cap-kind")].reduce((n, k) => n + Number(k.dataset.n), 0)).sort());
  await plays(0, 25);
  // (White has taken 6 pieces by then, and Black 9.)
  await expect.poll(() => taken(a)).toEqual([6, 9]);
  const row = a.locator('.dm-half[data-ply="15"]');
  await row.click();
  await expect(row).toHaveClass(/lit/);
  // (After 16 plies: 3 and 6.)
  await expect.poll(() => taken(a)).toEqual([3, 6]);
  const list = () => a.evaluate(() => document.querySelector(".dm-list")!.scrollTop);
  const before = { box: (await row.boundingBox())!, top: await list() };
  await plays(25, 27);
  expect(await list(), "the list where it was").toBe(before.top);
  expect(await row.boundingBox()).toEqual(before.box);
  await expect(row).toHaveClass(/lit/);
  expect(await taken(a), "still what was taken by then").toEqual([3, 6]);
  await a.locator(".dm-line .dv-back").click();
  await expect.poll(() => taken(a)).toEqual([7, 9]);
  await expect(a.locator('.dm-half[data-ply="26"]')).toBeInViewport();
});

test("a 16-letter name's draw offer in Focus mode is whole in every language, in three rows at most", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  await Promise.all(
    KEY_SIZES.map(async (size) => {
      const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile })).newPage();
      await page.goto("/?scene=duel-mid&focus&long&offer");
      for (const lang of ["en", "ru", "de", "es", "fr", "pt-BR"]) {
        await page.evaluate((lang) => localStorage.setItem("brc.lang", lang), lang);
        await page.reload();
        await expect(page.locator(".dm-offer .dv-draw-words")).toContainText("Maximilian Wolfe", { timeout: 60_000 });
        await page.evaluate(() => document.fonts.ready);
        const r = await page.evaluate(() => {
          const words = document.querySelector<HTMLElement>(".dm-offer .dv-draw-words")!;
          const range = document.createRange();
          range.selectNodeContents(words);
          const [text, box, button] = [range.getBoundingClientRect(), document.querySelector(".dm-offer")!.getBoundingClientRect(), document.querySelector(".dm-offer .btn")!.getBoundingClientRect()];
          return { px: parseFloat(getComputedStyle(words).fontSize), rows: new Set([...range.getClientRects()].map((q) => Math.round(q.top))).size, spare: Math.min(text.top - box.top, box.bottom - text.bottom, button.left - text.right) };
        });
        const at = `${size.name}, ${lang}`;
        expect(r.px, at).toBeGreaterThanOrEqual(11);
        expect(r.rows, at).toBeLessThanOrEqual(3);
        expect(r.spare, `${at}: inside the offer`).toBeGreaterThanOrEqual(0);
      }
      await page.context().close();
    }),
  );
});

/** Looking back (Dec 30) puts "Move 13… · Back to live" where the line is, which on a computer is in your strip, beside the pieces and the clock. */
test("looking back, at every key size, in every language, on both screens: its words are whole, nothing in or around the strips moves, and the pieces shown are those taken by then", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(6 * 60_000);
  const words = Object.fromEntries(["en", "ru", "de", "es", "fr", "pt-BR"].map((l) => [l, JSON.parse(readFileSync(new URL(`../packages/app/src/i18n/duel/${l}.json`, import.meta.url), "utf8")) as Record<string, string>]));
  await Promise.all(
    KEY_SIZES.map(async (size) => {
      const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile })).newPage();
      for (const focus of ["", "&focus"])
        for (const [lang, w] of Object.entries(words)) {
          await page.goto(`/?scene=duel-mid&long&flag&all${focus}`);
          await page.evaluate((lang) => localStorage.setItem("brc.lang", lang), lang);
          await page.reload();
          await expect(page.locator(".dv-strip .cap")).toHaveCount(2, { timeout: 60_000 });
          await page.evaluate(() => document.fonts.ready);
          const at = `${size.name}${focus && ", Focus mode"}, ${lang}`;
          const places = () => page.evaluate(() => [...document.querySelectorAll(".board-row, .dv-status, .dm-list, .dv-strip :is(.dv-name, .dv-flag, .dv-strip-emblem, .cap, .dv-clock, .dv-mode)")].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
          const taken = () => page.evaluate(() => [...document.querySelectorAll(".dv-strip .cap")].map((c) => [...c.querySelectorAll<HTMLElement>(".cap-kind")].reduce((n, k) => n + Number(k.dataset.n), 0)));
          const before = await places();
          expect(await taken(), at).toEqual([15, 15]);
          const back = page.locator(".dv-status .dv-back");
          for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowLeft");
          await expect(back).toBeVisible();
          await expect.poll(taken, { message: `${at}: 8 back` }).toEqual([13, 13]);
          expect(await places(), `${at}: 8 back`).toEqual(before);
          // (Its longest words, whole in the line.)
          for (const text of [w["duel.backFromMove"]!.replace("{n}", "100…"), w["duel.backYourMove"]!, w["duel.backFromStart"]!]) {
            const spare = await back.evaluate((e, text) => {
              e.textContent = text;
              const range = document.createRange();
              range.selectNodeContents(e);
              const [t, line] = [range.getBoundingClientRect(), e.closest(".dv-status")!.getBoundingClientRect()];
              return Math.min(t.left - line.left, line.right - t.right);
            }, text);
            expect(spare, `${at}: "${text}" whole`).toBeGreaterThanOrEqual(0);
          }
        }
      await page.context().close();
    }),
  );
});
