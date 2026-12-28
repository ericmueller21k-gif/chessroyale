import { expect, type Browser, type Page } from "@playwright/test";
import { FINISHER } from "@chessroyale/core";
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
