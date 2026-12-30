import { expect, type Browser, type Page } from "@playwright/test";
import { BOARD_SEL, chatTyper, named, test, watchFor } from "./helpers.ts";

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
/** A move by two taps on the board; it's in the game when this returns. */
async function move(p: Page, uci: string, ply: number) {
  await expect(p.locator(".dv-status")).toContainText(/Your (first )?move/, { timeout: 15_000 });
  await tapSquares(p, uci);
  await expect.poll(async () => (await snapOf(p))?.moves.length).toBe(ply);
}
/** What Focus mode leaves out of a game, as the page has it. */
const extras = (p: Page) =>
  p.evaluate(() => Object.fromEntries(Object.entries({ pawns: ".dv-strip-pawn, .vote-pawn, .dv-st-pawn, .dv-st-ghost", flags: ".dv-flag", chat: ".lchat, .dv-sx-lines, .dv-sx-say", etchings: ".ss-ping, .ss-tap, .ss-pawn-btn", menuPawn: ".fd-side .fd-pawn-box, .fd-side .fd-pawn" }).map(([k, s]) => [k, document.querySelectorAll(s).length])));
const NONE = { pawns: 0, flags: 0, chat: 0, etchings: 0, menuPawn: 0 };
/** The board, both strips and the draw's button, to the pixel. */
const boxes = (p: Page) =>
  p.evaluate(() => [".board-area .board-row", ".dv-strip.dv-you", ".dv-strip.dv-them", ".dv-strip.dv-you .dv-clock", ".dv-offer"].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));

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
  expect(await boxes(a), "the same board, strips and buttons as the normal screen's").toEqual(await boxes(b));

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
  const step = (p: Page, way: "back" | "on") => (phone ? p.getByRole("button", { name: way === "back" ? "Previous move" : "Next move" }).click() : p.keyboard.press(way === "back" ? "ArrowLeft" : "ArrowRight"));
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
  if (phone) await expect(a.getByRole("button", { name: "Previous move" })).toBeDisabled();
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
  const under = (await (phone ? white.getByRole("button", { name: "Next move" }) : white.getByRole("button", { name: "Resign" })).last().boundingBox())!;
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
  await expect(a.locator(".dv-status")).toContainText(/thinking|Their move/);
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
