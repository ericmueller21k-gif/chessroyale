import { expect, type Browser, type Page } from "@playwright/test";
import { FINISHER, RANKED_1V1 } from "@chessroyale/core";
import { asSignedIn, expectSameBoxes, localSql, named, pageAccountId, test } from "./helpers.ts";

/**
 * The winner's champion on a ranked 1 v 1's final board (Dec 28; docs/decisions/2026-12-28-finisher-1v1.md), through the real server with two
 * players at once: he drops in beside the losing king, hits it three times, it falls, he leaves. A phone's board waits for him, a tap or the end
 * of his part opening the end page; a computer's end page is there at once with him on its board. Nothing of the game's waits.
 */
interface Shot {
  t: number;
  does: string | null;
  who: string | null;
  look: string | null;
  down: boolean;
  /** The board's own king of the losing side is hidden, the layer's king drawn in its place. */
  hidden: boolean;
  page: boolean;
  boxes: Record<string, number[]>;
}
type Duel = { move(m: string): void; resign(): void; snapshot(): { phase: string; moves: string[]; end: { result: string } | null } };
const isPhone = () => test.info().project.name === "phone";

/** Every frame from the game's end on: him, the king, whether the end page shows, and the box of each part of a phone's screen. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("hunchess.tutorial.dismissed", "1");
    const w = window as unknown as { __fin: unknown[]; __endAt: number | null; duel?: { snapshot(): { end: { result: string } | null } } | null };
    w.__fin = [];
    w.__endAt = null;
    const frame = () => {
      const end = w.duel?.snapshot().end;
      if (!end) (w.__endAt = null), (w.__fin = []);
      else {
        w.__endAt ??= performance.now();
        const l = document.querySelector<HTMLElement>("[data-testid=board-finisher]");
        const own = document.querySelector(`.board-wrap piece.king.${end.result === "1-0" ? "black" : "white"}`);
        const boxes: Record<string, number[]> = {};
        for (const s of [".dv-holding .dv-them", ".dv-holding .board-wrap", ".dv-holding .dv-you", ".dv-holding .play-footer", ".dv-holding .dv-chat", ".dv-ended .board-wrap", ".dv-ended .dv-end-col"]) {
          const r = document.querySelector(s)?.getBoundingClientRect();
          if (r) boxes[s] = [r.x, r.y, r.width, r.height];
        }
        w.__fin.push({ t: performance.now() - w.__endAt, does: l?.dataset.does ?? null, who: l?.dataset.who ?? null, look: l?.dataset.look ?? null, down: !!l?.querySelector(".bf-king[data-down='1']"), hidden: !!own && getComputedStyle(own).opacity === "0", page: !!document.querySelector("[data-testid=es-title]"), boxes });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
const shots = (page: Page) => page.evaluate(() => (window as unknown as { __fin: Shot[] }).__fin);
const layer = (page: Page) => page.getByTestId("board-finisher");
const title = (page: Page) => page.getByTestId("es-title");
const order = <T,>(list: T[]) => list.filter((v, i) => v !== list[i - 1]);
const PARTS = ["drop", "land", "strike", "cheer", "leave"];

type Worn = { champion: string; chroma: string; colors: "primary" | "secondary" };
/** A player at home, wearing `worn` (theirs, in that color). */
async function player(browser: Browser, name: string, worn: Worn | null, chat = false): Promise<Page> {
  const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await named(page, name);
  await watch(page);
  await page.goto("/?nolanding");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const id = await pageAccountId(page);
  if (worn) {
    await localSql(page, "INSERT INTO champions (user_id, champion, chroma, got_at) VALUES (?, ?, ?, 1)", id, worn.champion, worn.chroma);
    await localSql(page, "INSERT INTO champion_on (user_id, champion, chroma, colors) VALUES (?, ?, ?, ?)", id, worn.champion, worn.chroma, worn.colors);
  }
  if (chat) {
    await asSignedIn(page);
    expect((await page.request.patch("/api/me", { data: { chatOn: true } })).status()).toBe(200);
  }
  return page;
}
const phase = (p: Page) => p.evaluate(() => (window as unknown as { duel?: Duel | null }).duel?.snapshot().phase ?? null).catch(() => null);
const act = (p: Page, m: string | null) => p.evaluate((m) => ((d) => (m ? d.move(m) : d.resign()))((window as unknown as { duel: Duel }).duel), m);
/** Both meet and play begins; the two by side. */
async function meet(a: Page, b: Page): Promise<{ white: Page; black: Page }> {
  const pool = `f${test.info().project.name.slice(0, 1)}${Math.random().toString(36).slice(2, 9)}`;
  for (const p of [a, b]) await p.goto(`/1v1?nolanding&debug&pool=${pool}`);
  return begin(a, b);
}
async function begin(a: Page, b: Page) {
  for (const p of [a, b]) await expect.poll(() => phase(p), { timeout: 45_000 }).toBe("play");
  return (await a.locator(".dv-strip.dv-you").getAttribute("data-side")) === "w" ? { white: a, black: b } : { white: b, black: a };
}
/** The moves, each once both pages have the one before. */
async function play(white: Page, black: Page, moves: string[], last = true) {
  for (const [i, m] of moves.entries()) {
    await act(i % 2 ? black : white, m);
    if (last && i === moves.length - 1) return;
    for (const p of [white, black]) await expect.poll(() => p.evaluate(() => (window as unknown as { duel: Duel }).duel.snapshot().moves.length)).toBe(i + 1);
  }
}
const record = (page: Page) => page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.ranked1v1 as { games: number; wins: number }));

test("checkmate: both players see the winner's champion in his color finish the king; the result is recorded meanwhile; a resignation plays the same, and a tap goes straight to the end page", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const ann = await player(browser, "Ann Fin", { champion: "ninja", chroma: "opal", colors: "secondary" });
  const bo = await player(browser, "Bo Fin", { champion: "goose", chroma: "red", colors: "primary" });
  const { white, black } = await meet(ann, bo);
  const his = black === ann ? { who: "ninja", look: "opal-secondary" } : { who: "goose", look: "red-primary" };
  await play(white, black, ["f2f3", "e7e5", "g2g4", "d8h4"]);
  await expect(layer(black)).toBeAttached();
  // (Recorded while he plays: nothing of the game's waits for him.)
  await expect.poll(() => record(black), { timeout: 3_000 }).toMatchObject({ games: 1, wins: 1 });
  await expect(title(black)).toHaveText("Victory!", { timeout: 15_000 });
  await expect(title(white)).toHaveText("Defeat", { timeout: 15_000 });
  for (const p of [white, black]) {
    await expect.poll(async () => (await shots(p)).some((s) => s.does === (isPhone() ? "leave" : "gone")), { timeout: 15_000 }).toBe(true);
    await p.waitForTimeout(700);
    const all = await shots(p);
    const his1 = all.filter((s) => s.does);
    expect(order(his1.map((s) => s.does)).filter((d) => d !== "gone")).toEqual(PARTS);
    expect(order(his1.map((s) => s.who))).toEqual([his.who]);
    expect(order(his1.map((s) => s.look))).toEqual([his.look]);
    // The king is down from the third hit on, and never drawn twice.
    expect(his1.filter((s) => s.does === "cheer" || s.does === "leave").every((s) => s.down)).toBe(true);
    expect(his1.filter((s) => s.does === "drop" || s.does === "land").some((s) => s.down)).toBe(false);
    expect(his1.every((s) => s.hidden), "the board's own king is hidden while his is drawn").toBe(true);
    const paged = all.find((s) => s.page)!.t;
    if (isPhone()) {
      // The end page comes as he leaves, and nothing on the screen moves meanwhile.
      expect(all.filter((s) => s.does).every((s) => !s.page)).toBe(true);
      expect(paged).toBeGreaterThan(3_800);
      expect(paged).toBeLessThan(FINISHER.board.mostMs + 500);
      const held = all.filter((s) => s.boxes[".dv-holding .board-wrap"]);
      expect(Object.keys(held[0]!.boxes).length, "the screen's parts were found").toBe(5);
      for (const s of held) expectSameBoxes(s.boxes, held[0]!.boxes, `every part of the screen in its place (${s.does})`);
    } else {
      expect(paged, "a computer's end page is there at once").toBeLessThan(1_000);
      const held = all.filter((s) => s.does && s.page);
      expect(Object.keys(held[0]!.boxes)).toEqual([".dv-ended .board-wrap", ".dv-ended .dv-end-col"]);
      for (const s of held) expectSameBoxes(s.boxes, held[0]!.boxes, `the board and the result in their places (${s.does})`);
    }
  }
  if (!isPhone()) {
    // A step back stands the king up and ends it for good.
    await black.getByRole("button", { name: "Previous move" }).click();
    await expect(layer(black)).toHaveCount(0);
    await black.getByRole("button", { name: "Next move" }).click();
    await black.waitForTimeout(800);
    await expect(layer(black)).toHaveCount(0);
  }

  // Again, White resigning. On a phone a tap (on a greyed button here) goes straight to the page, and does nothing else.
  for (const p of [ann, bo]) await p.getByRole("button", { name: "Play again" }).click();
  const g = await begin(ann, bo);
  await play(g.white, g.black, ["e2e4", "e7e5"], false);
  await act(g.white, null);
  for (const p of [g.white, g.black]) await expect(layer(p)).toHaveAttribute("data-who", g.black === ann ? "ninja" : "goose");
  if (isPhone()) {
    await g.white.waitForTimeout(FINISHER.board.tapAfterMs + 100);
    const draw = (await g.white.locator(".dv-offer").boundingBox())!;
    await g.white.touchscreen.tap(draw.x + draw.width / 2, draw.y + draw.height / 2);
    await expect(title(g.white)).toHaveText("Defeat", { timeout: 1_500 });
    await expect(layer(g.white)).toHaveCount(0);
    // (The other player's goes on.)
    await expect(layer(g.black)).toBeAttached();
  }
  await expect(title(g.black)).toHaveText("Victory!", { timeout: 15_000 });

  // The page loaded again on the finished game: never again.
  await g.black.reload();
  await g.black.waitForTimeout(2_500);
  expect((await shots(g.black)).filter((s) => s.does)).toEqual([]);
  await expect(layer(g.black)).toHaveCount(0);
});

test("the chat on a phone: its field in use as the game ends, the end page opens at once, the words kept; typing begun while he plays never skips him, is sent, and the page waits for it", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const ann = await player(browser, "Ann Types", null, true);
  const bo = await player(browser, "Bo Types", null, true);
  const { white, black } = await meet(ann, bo);
  const field = (p: Page) => p.locator(".dv-chat").getByRole("textbox", { name: "Send a message" });
  await play(white, black, ["e2e4", "e7e5"], false);
  await field(white).tap();
  await field(white).fill("well pla");
  await act(black, null);
  // White, typing as Black resigned: the page as today, and the words in its chat.
  await expect(title(white)).toHaveText("Victory!", { timeout: 2_500 });
  await expect(field(white)).toHaveValue("well pla");
  expect((await shots(white)).filter((s) => s.who)).toEqual([]);
  // Black, no champion on White: the God King in White's armor. A tap in the chat and a line sent are the chat's own.
  await expect(layer(black)).toHaveAttribute("data-who", "god-king");
  await expect(layer(black)).toHaveAttribute("data-look", "");
  await field(black).tap();
  await field(black).fill("good game");
  await field(black).press("Enter");
  await expect(black.locator(".dv-chat .qline.you", { hasText: "good game" })).toBeVisible();
  await field(black).fill("again?");
  await expect(layer(black)).toHaveAttribute("data-does", "gone", { timeout: 10_000 });
  await black.waitForTimeout(3_000);
  await expect(title(black), "the page waits while they type").toHaveCount(0);
  await expect(field(black)).toBeFocused();
  await black.locator(".dv-them").tap();
  await expect(title(black)).toHaveText("Defeat", { timeout: 1_500 });
  await expect(field(black)).toHaveValue("again?");
});

test("his file doesn't come: straight to the end page, no wait and no reload", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const worn = { champion: "ninja", chroma: "red", colors: "primary" } as const;
  const ann = await player(browser, "Ann Lost", worn);
  const bo = await player(browser, "Bo Lost", worn);
  // (Neither page can have the file, as after a deploy.)
  for (const p of [ann, bo]) await p.route(/\/champion-ninja-/, (r) => r.abort());
  const { white, black } = await meet(ann, bo);
  await white.evaluate(() => ((window as unknown as { __same: boolean }).__same = true));
  await play(white, black, ["e2e4", "e7e5"], false);
  await act(black, null);
  await expect(title(white)).toHaveText("Victory!", { timeout: 2_500 });
  expect((await shots(white)).filter((s) => s.who)).toEqual([]);
  expect(await white.evaluate(() => (window as unknown as { __same?: boolean }).__same), "the same page all along").toBe(true);
});

test("a deploy lands as his file fails for the second time, the game under way: the page stays, the game goes on, and the end page opens straight", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const ann = await player(browser, "Ann Deploy", { champion: "ninja", chroma: "red", colors: "primary" });
  const bo = await player(browser, "Bo Deploy", null);
  // (Bo's page alone: it asks for Ann's champion only as they meet. The server says another build from the retry on.)
  let tries = 0;
  let deployed = false;
  let told = 0;
  await bo.route(/\/champion-ninja-/, (r) => (tries++, (deployed ||= r.request().url().includes("?again=")), r.abort()));
  await bo.route("**/version.json", async (r) => {
    if (!deployed) return r.continue();
    told++;
    const res = await r.fetch();
    await r.fulfill({ response: res, json: { ...((await res.json()) as object), version: "another-build" } });
  });
  // (From before they meet: the retry comes 5 s after, while they vote. The one load is `meet`'s own.)
  let loads = 0;
  bo.on("request", (r) => void (r.isNavigationRequest() && r.frame() === bo.mainFrame() && loads++));
  const { white, black } = await meet(ann, bo);
  await play(white, black, ["e2e4", "e7e5"], false);
  await expect.poll(() => deployed, { timeout: 20_000 }).toBe(true);
  await bo.waitForTimeout(1_500);
  expect({ tries, loads, told }, "asked for twice; the page never loaded again, nor asked whether it should").toEqual({ tries: 2, loads: 1, told: 0 });
  await act(bo, null);
  await expect(title(bo)).toHaveText("Defeat", { timeout: 2_500 });
  expect((await shots(bo)).filter((s) => s.who)).toEqual([]);
  // (Ann's file came: hers plays.)
  await expect(layer(ann)).toHaveAttribute("data-who", "ninja");
  expect(loads).toBe(1);
});

test("the chat on a phone once he's done: a line sent leaves the field empty, and the page opens by itself; unfinished words keep it until they're sent or cleared", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const ann = await player(browser, "Ann Sends", null, true);
  const bo = await player(browser, "Bo Sends", null, true);
  const field = (p: Page) => p.locator(".dv-chat").getByRole("textbox", { name: "Send a message" });
  const said = (p: Page, text: string) => p.locator(".dv-chat .qline.you", { hasText: text });
  /** `p` has words in the field when he's done: the page waits, the words and the field as they were. */
  const waits = async (p: Page, words: string) => {
    await expect(layer(p)).toHaveAttribute("data-does", "gone", { timeout: 10_000 });
    await p.waitForTimeout(3_000);
    await expect(title(p), "the page waits for the words").toHaveCount(0);
    await expect(field(p)).toBeFocused();
    await expect(field(p)).toHaveValue(words);
  };
  const { white, black } = await meet(ann, bo);
  await play(white, black, ["e2e4", "e7e5"], false);
  await act(black, null);
  for (const p of [white, black]) await expect(layer(p)).toBeAttached();
  // Black sends "gg", hands off: the field still has the focus, empty.
  await field(black).tap();
  await field(black).fill("gg");
  await field(black).press("Enter");
  await expect(said(black, "gg")).toBeVisible();
  await expect(field(black)).toBeFocused();
  // White hasn't finished: the page waits, and opens once it's sent.
  await field(white).tap();
  await field(white).fill("well played");
  await expect(title(black)).toHaveText("Defeat", { timeout: 8_000 });
  expect((await shots(black)).filter((s) => s.does).every((s) => !s.page), "never before he's done").toBe(true);
  await expect(said(black, "gg")).toBeVisible();
  await waits(white, "well played");
  await field(white).press("Enter");
  await expect(title(white)).toHaveText("Victory!", { timeout: 1_500 });
  await expect(said(white, "well played")).toBeVisible();

  // Again, the words cleared instead.
  for (const p of [ann, bo]) await p.getByRole("button", { name: "Play again" }).click();
  const g = await begin(ann, bo);
  await play(g.white, g.black, ["e2e4", "e7e5"], false);
  await act(g.white, null);
  await expect(layer(g.white)).toBeAttached();
  await field(g.white).tap();
  await field(g.white).fill("aga");
  await waits(g.white, "aga");
  // Its emoji opened with words in the box: they're still at it. Then the words cleared.
  await g.white.locator(".dv-chat").getByRole("button", { name: /emoji/i }).first().tap();
  await g.white.waitForTimeout(2_500);
  await expect(title(g.white), "the page waits with the emoji open").toHaveCount(0);
  await expect.poll(() => g.white.evaluate(() => !!document.querySelector(".dv-holding"))).toBe(true);
  await field(g.white).tap();
  await field(g.white).fill("");
  // (A moment after the last key, in case they go on.)
  await g.white.waitForTimeout(700);
  await expect(title(g.white)).toHaveCount(0);
  await expect(title(g.white)).toHaveText("Defeat", { timeout: 3_000 });
});

test("a watcher in the town sees the winner's champion too, and reduced motion fades him in and out with the king down", async ({ page }) => {
  await watch(page);
  await page.goto("/?scene=duel-loss&finisher&watch&who=reina");
  await expect(layer(page)).toHaveAttribute("data-who", "reina", { timeout: 20_000 });
  await expect(layer(page)).toHaveAttribute("data-does", "gone", { timeout: 15_000 });
  await expect(page.locator(".bf-king")).toHaveAttribute("data-down", "1");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?scene=duel-loss&finisher&watch");
  await expect(layer(page)).toHaveAttribute("data-does", "gone", { timeout: 15_000 });
  await expect(page.locator(".bf-king")).toHaveAttribute("data-down", "1");
});

/**
 * Dec 30 (docs/decisions/2026-12-30-1v1-feel.md): a drawn game's last position stays about RANKED_1V1.drawHoldMs with its reason in the status
 * line, nothing moving, then its end page; and the player stalemated is never told "Your move".
 */
test("a stalemate: the last position and its reason held, then the end page; never \"Your move\"; the draw's sound once", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Stale", null);
  const b = await player(browser, "Bo Stale", null);
  for (const p of [a, b]) await p.addInitScript(() => ((window as unknown as { __soundLog: string[] }).__soundLog = []));
  const { white, black } = await meet(a, b);
  const moves = "e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6".split(" ");
  // (On the way, 6.Qxd7+: the red glow under Black's king for both, gone as it steps out of check; Dec 30.)
  await play(white, black, moves.slice(0, 11), false);
  for (const p of [white, black]) await expect(p.locator(".board-area square.check")).toHaveCount(1);
  // (Its sound in place of the capture's: once, after the captures 3.Qxa5 and 5.Qxc7. The moves come faster here than knocks are heard, 110 ms apart.)
  const knocks = (p: Page) => p.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.map((x) => x.split(":")[0]).filter((x) => x === "check" || x === "capture"));
  for (const p of [white, black]) await expect.poll(() => knocks(p)).toEqual(["capture", "capture", "check"]);
  for (const [i, m] of moves.slice(11).entries()) {
    await act(i % 2 ? white : black, m);
    for (const p of [white, black]) await expect.poll(() => p.evaluate(() => (window as unknown as { duel: Duel }).duel.snapshot().moves.length)).toBe(i + 12);
    if (i === 0) for (const p of [white, black]) await expect(p.locator(".board-area square.check")).toHaveCount(0);
  }
  for (const p of [white, black])
    await p.evaluate((plies) => {
      const w = window as unknown as { __held: object[]; duel: { snapshot(): { moves: string[] } } };
      w.__held = [];
      const box = (s: string) => ((r) => (r ? [r.x, r.y, r.width, r.height].map(Math.round) : null))(document.querySelector(s)?.getBoundingClientRect());
      const frame = () => {
        const page = !!document.querySelector("[data-testid=es-title]");
        if (w.duel.snapshot().moves.length > plies || page) w.__held.push({ t: performance.now(), page, says: document.querySelector(".dv-status")?.textContent ?? null, boxes: [".board-area .board-wrap", ".dv-them", ".dv-you", ".dv-them .dv-clock", ".dv-you .dv-clock", ".dv-you .dv-name"].map(box) });
        if (!page) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }, moves.length);
  await act(white, "c8e6");
  for (const p of [white, black]) {
    await expect(title(p)).toHaveText("A draw", { timeout: 10_000 });
    const held = (await p.evaluate(() => (window as unknown as { __held: unknown[] }).__held)) as { t: number; page: boolean; says: string | null; boxes: unknown[] }[];
    const on = held.filter((f) => !f.page);
    expect(on.map((f) => f.says)).not.toContain("Your move");
    const said = on.filter((f) => f.says === "Draw by stalemate");
    expect(held.at(-1)!.t - said[0]!.t).toBeGreaterThan(RANKED_1V1.drawHoldMs - 150);
    expect(new Set(on.map((f) => JSON.stringify(f.boxes))).size).toBe(1);
    expect(await p.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.filter((x) => x.startsWith("duelDraw")).length)).toBe(1);
  }
  // A computer's end page: your own final time beside the steps, theirs in its place.
  if (!isPhone()) for (const s of [".dv-you", ".dv-them"]) await expect(white.locator(`.dv-ended ${s} .dv-clock`)).toHaveText(/^\d+:\d\d/);
});

test("a tap already on its way as the game ends never presses the result's buttons (Dec 31): a first move as the other player leaves, and Resign's question as they resign", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const ann = await player(browser, "Ann Tap", null);
  const bo = await player(browser, "Bo Tap", null);
  // (The key phone's height: there Play again comes up right where the question's buttons were.)
  await ann.setViewportSize({ width: 390, height: 844 });
  /** Taps this place the moment the result's buttons are on the page. */
  const tapAsItEnds = (at: { x: number; y: number }) =>
    ann.evaluate(({ x, y }) => {
      const w = window as unknown as { __tapped: string | null };
      w.__tapped = null;
      const look = () => {
        if (!document.querySelector(".dv-result-actions")) return void requestAnimationFrame(look);
        const on = document.elementFromPoint(x, y)?.closest("button");
        on?.click();
        w.__tapped = on?.textContent ?? "";
      };
      look();
    }, at);
  const tapped = () => ann.evaluate(() => (window as unknown as { __tapped: string | null }).__tapped);
  const middle = (b: { x: number; y: number; width: number; height: number }) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

  // Called off before the first moves: its card comes up over the middle of the board, a button over e4 (or d5), where a first move goes.
  await meet(ann, bo);
  const board = (await ann.locator(".board-area .hb-board").boundingBox())!;
  await tapAsItEnds({ x: board.x + (4.5 / 8) * board.width, y: board.y + (4.5 / 8) * board.height });
  await act(bo, null);
  await expect.poll(tapped).toBe("Home");
  await ann.waitForTimeout(300);
  await expect(ann.locator(".dv-result-over")).toContainText("Bo Tap left before the first moves.");

  // Resign's question open as they resign: it closes by itself, Play again where its buttons were.
  const { white, black } = await meet(ann, bo);
  await play(white, black, ["e2e4", "e7e5"], false);
  await ann.getByRole("button", { name: "Match options" }).click();
  await ann.locator(".mm-panel").getByRole("button", { name: "Resign" }).click();
  await tapAsItEnds(middle((await ann.getByRole("alertdialog").getByRole("button", { name: "Resign", exact: true }).boundingBox())!));
  await act(bo, null);
  await expect.poll(tapped).toBe("Play again");
  await ann.waitForTimeout(300);
  await expect(title(ann)).toHaveText("Victory!");
  // A moment later it's a button like any other.
  await ann.getByRole("button", { name: "Play again", exact: true }).click();
  await expect(ann.locator(".dv-search")).toContainText("Finding opponent…");
});
