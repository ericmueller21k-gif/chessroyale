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

/** A move by two taps on the board; it's in the game when this returns. */
async function move(p: Page, uci: string, ply: number) {
  await expect(p.locator(".dv-status")).toContainText(/Your (first )?move/, { timeout: 15_000 });
  const box = (await p.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  const white = (await snapOf(p))!.you === "w";
  for (const sq of [uci.slice(0, 2), uci.slice(2, 4)]) {
    const [f, r] = [sq.charCodeAt(0) - 97, Number(sq[1]) - 1];
    await p.mouse.click(box.x + (((white ? f : 7 - f) + 0.5) * box.width) / 8, box.y + (((white ? 7 - r : r) + 0.5) * box.height) / 8);
  }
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
