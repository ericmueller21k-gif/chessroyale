import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { legalMoves } from "@chessroyale/chess";
import { BATTLE_TOWER, TICKET_STACK, TIER_WORDS, TOWER_SHOP, floorBossCount, floorTickets, pausedLine } from "@chessroyale/core";
import { test, asAdmin, asServerAdmin, asSignedIn, submitMove, tapInTown, localSql, expectSameBoxes, pageAccountId, watchFor, BOARD_SEL, matchScreens } from "./helpers.ts";
import { SEAL_BUY, SEAL_BUY_ITEM, SEAL_CLOSED, SEAL_HINT, SEAL_SELL, SEAL_SELL_ITEM, sealStart } from "../packages/app/src/town/seal-lines.ts";
import { freezeLine } from "../packages/app/src/components/dice-lines.ts";
import { SAWYER_LINES } from "../packages/app/src/characters/sawyer.ts";
import { phase, playQuiet } from "./boss-battle.ts";
import { frameStats, instrument } from "./perf-probe.js";
import { memProbe } from "./mem-probe.js";

/**
 * The Battle Tower (PR 10's battle; PR 11b's flow, Eric, Nov 19: "you walk into the battle tower, you talk to the clerk, you start a
 * match. After the round ends, it's like a victory or defeat screen ... And then it takes you back. And then you stand there and wait in
 * the room. And then the next, you go up whatever the elevator, you go to the next floor and then you continue on."): Chess Town's
 * skyscraper, its clerk (Start), the elevator, the floor room (its number, its bosses walking out), the match (?win=1: Qxf7 mates), the
 * usual result, back in the room with the elevator open, up to floor 2 and its two bosses, a reload mid-floor rejoining; a loss costing a
 * life and the climb going on (Nov 20: a heart greyed in the room and the strip, the clerk's card listing the floors lost), the third loss
 * ending the run with its floors lost listed;
 * a free leave before your 2nd move, and Continue after a reload; no Last Stand on a floor. `STILLS=<dir>` writes the stills.
 */

const STILLS = process.env.STILLS;
const fen = (page: Page) => page.evaluate(() => (window as any).match?.phase?.board?.fen ?? null);
const moves = (page: Page) => page.evaluate(() => (window as any).match?.boss?.crowdMoves ?? null);
type Floor = { floor: number; mode: string; bosses: string[]; t: number | null; go: number | null; arrow: { to: string; x: number; y: number; a: number } | null } | null;
const floorNow = (page: Page): Promise<Floor> => page.evaluate(() => (window as any).__towerFloor?.() ?? null);
const room = (page: Page) => page.locator("canvas.town-shop-canvas");

async function still(page: Page, name: string) {
  if (!STILLS) return;
  mkdirSync(STILLS, { recursive: true });
  await page.screenshot({ path: `${STILLS}/${name}-${test.info().project.name}.png` });
}


/** playQuiet's options for a move of yours here: the first of these quiet openers the bosses' powers allow (runner), else a quiet one. */
const A_MOVE = { wait: { settle: false }, from: "runner", want: ["e2e4", "d2d4", "g1f3", "b1c3", "e2e3", "d2d3", "c2c3", "h2h3", "a2a3"], timeout: false } as const;
/**
 * Into the tower's lobby from the street (its card's Go in). `fromHome`: from home, as a player comes (Eric's phone, Dec 9): home loads
 * the match's chunk a moment after it shows, so its stylesheets go in before the town's (the order the menu's icons broke in); then Chess
 * Town. (Its code in, `<html data-match-chunk>`, its stylesheets with it: not a file's name, which the build picks. Dec 11: the same
 * stylesheet's file was named after another module once the match's code came in pieces.)
 */
async function intoTower(page: Page, query = "", fromHome = false) {
  if (fromHome) {
    await page.goto(`/?debug&pace=quick&sky=day${query}`);
    await matchScreens(page);
    await page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true }).click();
  } else await page.goto(`/town?debug&pace=quick&sky=day${query}`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room(page)).toHaveAttribute("data-room", "tower");
}

/**
 * (Dec 9) Installed before the app: every shader program linked (`__links`), and each time the town's loading card comes up or goes
 * (`__card`: its count up and down, the lines it said, the programs linked as it went).
 */
function cardProbe() {
  const w = window as any;
  w.__links = 0;
  for (const G of [w.WebGLRenderingContext, w.WebGL2RenderingContext]) {
    const link = G?.prototype.linkProgram;
    if (link)
      G.prototype.linkProgram = function (this: unknown, p: unknown) {
        w.__links++;
        return link.call(this, p);
      };
  }
  const c = (w.__card = { ups: 0, downs: 0, lines: [] as string[], links: -1 });
  let up = false;
  new MutationObserver(() => {
    const el = document.querySelector(".town-loading:not(.town-broken):not(.town-narrow)");
    if (el && !up) c.ups++;
    if (!el && up) ((c.downs += 1), (c.links = w.__links));
    up = !!el;
    const line = el?.querySelector(".boss-loading-note")?.textContent;
    if (line && c.lines.at(-1) !== line) c.lines.push(line);
  }).observe(document, { childList: true, subtree: true, characterData: true });
}

/** A thing in the room tapped (its point as drawn, `__shopAt`) until its card shows. */
async function tapRoom(page: Page, kind: "keeper" | "aside" | "pass", name: string, part?: "top" | "front") {
  const card = page.getByRole("dialog", { name, exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    // (A door below the room's fixed view (the way down, on a phone) brought into it, as a drag there would.)
    if (kind === "pass" && !(await page.evaluate(([k, p]) => (window as any).__shopAt?.(k, p) ?? null, [kind, part] as const))) {
      await page.evaluate((p) => (window as any).__shopLook?.("pass", p), part);
      await page.waitForTimeout(300);
    }
    const xy = await page.evaluate(([k, p]) => (window as any).__shopAt?.(k, p) ?? null, [kind, part] as const);
    const cv = xy && (await room(page).boundingBox());
    expect(xy && cv, `${kind} on screen`).toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(card).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  return card;
}

/** You walked onto square (c, r) of the room by a tap on its floor (its point as drawn, `__shopAt("square")`). */
async function walkOnto(page: Page, c: number, r: number) {
  await expect(async () => {
    if ((await room(page).getAttribute("data-you")) === `${c},${r}`) return;
    const xy = await page.evaluate((sq) => (window as any).__shopAt?.("square", sq) ?? null, [c, r]);
    const cv = xy && (await room(page).boundingBox());
    expect(xy && cv, `square ${c},${r} on screen`).toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(room(page)).toHaveAttribute("data-you", `${c},${r}`, { timeout: 8000 });
  }).toPass({ timeout: 30_000 });
}

/** Your 2nd move on the floor, then Resign (a loss as the tower counts it, the confirm saying `note`). */
async function loseFloor(page: Page, note: string) {
  for (const n of [1, 2]) {
    await playQuiet(page, A_MOVE);
    await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === n, { timeout: 90_000 }).toBe(true);
  }
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("button", { name: "Resign" }).click();
  await expect(page.getByRole("alertdialog")).toContainText(note);
  await page.getByRole("alertdialog").getByRole("button", { name: "Resign" }).click();
}

/** The run's lives as the floor room's corner and the clerk's card show them (Nov 20): `left` hearts, the rest greyed. */
async function heartsAre(at: ReturnType<Page["locator"]>, left: number) {
  await expect(at).toHaveAttribute("data-lives", String(left), { timeout: 20_000 });
  await expect(at.locator(".tw-heart")).toHaveCount(2);
  await expect(at.locator(".tw-heart.spent")).toHaveCount(2 - left);
}

/** The floor room of floor `n`, its bosses out and walking in, then its match. */
async function floorThenMatch(page: Page, n: number, bosses: number) {
  await expect.poll(async () => (await floorNow(page))?.floor ?? null, { timeout: 30_000 }).toBe(n);
  const f = (await floorNow(page))!;
  expect(f.mode).toBe("fight");
  expect(f.bosses).toHaveLength(bosses);
  // (Its number on its walls; its bosses walking out of the elevator: a still mid-walk.)
  await expect.poll(async () => (await floorNow(page))?.t ?? 0, { timeout: 10_000 }).toBeGreaterThan(1200);
  await still(page, `floor-${n}-walk-in`);
  // (This floor's match in play: its bosses the floor's. `window.match` keeps the last match after you leave one (App.tsx sets it,
  // never clears it), so a floor left mid-play read "play" before the next floor's match was even made; main's run on Nov 26
  // (227ad6a, desktop) then measured the board during the intro and caught it swapped for the play screen's, null.)
  const ids = [...f.bosses].sort();
  await expect
    .poll(
      () =>
        page.evaluate((ids) => {
          const m = (window as any).match;
          const b = m?.boss;
          const now: string[] = (b?.side ? b.side.bosses.map((x: { id?: string }) => x.id) : [b?.id]).slice().sort();
          return m?.phase?.kind === "play" && JSON.stringify(now) === JSON.stringify(ids);
        }, ids),
      { timeout: 90_000, message: `floor ${n}'s match (${ids.join(", ")}) in play` },
    )
    .toBe(true);
  await expect(page.locator(".tw-strip, .tw-col-title").first()).toContainText(`Floor ${n}`);
}

test("the clerk's Start, the elevator, floor 1 won, back in the room (loaded as the result showed: no card), up to floor 2, a reload rejoins; a loss costs a life and the climb goes on, the third ends the run", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(8 * 60_000);
  await page.addInitScript(cardProbe);
  await intoTower(page, "&win=1");
  // The clerk: Start (no run), "End run" greyed under it.
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await expect(clerk.getByRole("button", { name: "Start", exact: true })).toBeEnabled({ timeout: 20_000 });
  await expect(clerk.getByRole("button", { name: "End run" })).toBeDisabled();
  // (The climb's lives on the card, Nov 20: both, and the clerk's line.)
  await heartsAre(clerk.locator(".tw-desk-lives .tw-hearts"), 2);
  await expect(clerk).toContainText("Two lives: the third loss ends it.");
  // (Eric, Nov 20: "the whole box itself should be centered", and every label and line in it: the card in the middle of the room within
  // 2 px, its labels' text centered, and what each line shows (the lives row's hearts and words, the open parties' one line) in its
  // middle within 2 px. docs/decisions/2026-11-20-ui-centered.md.)
  await expect(clerk.locator(".tw-open-none")).not.toHaveText(/Reading/, { timeout: 20_000 });
  const mid = await page.evaluate(() => {
    const card = document.querySelector('[role="dialog"][aria-label="Clerk"]') as HTMLElement;
    const box = (e: Element | Range) => e.getBoundingClientRect();
    const cx = (r: DOMRect) => r.left + r.width / 2;
    const cy = (r: DOMRect) => r.top + r.height / 2;
    const words = (e: Element) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return box(r);
    };
    const room = box(document.querySelector(".town-shop")!);
    const c = box(card);
    const lives = card.querySelector(".tw-desk-lives")!;
    const kids = [...lives.children].map(box);
    const none = card.querySelector(".tw-open-none")!;
    // (Where it reaches over the walking keys' column (a phone), in the middle of the room above them (8 px from its top at the least),
    // the keys staying in view: ShopRoom.tsx `cardFloor`.)
    const keys = box(document.querySelector(".town-box > .town-controls")!);
    const floor = keys.left < c.right + 8 ? keys.top - 8 : room.bottom;
    return {
      card: [cx(c) - cx(room), c.top - Math.max(room.top + 8, (room.top + floor - c.height) / 2)],
      clear: keys.left < c.right ? keys.top - c.bottom : 99,
      align: [".tw-open-head", "h2", ".tw-plan", ".tw-open-none"].map((s) => [s, getComputedStyle(card.querySelector(s)!).textAlign]),
      lives: (kids[0]!.left + kids.at(-1)!.right) / 2 - cx(c),
      none: [cx(words(none)) - cx(box(none)), cy(words(none)) - cy(box(none))],
      plan: cy(words(card.querySelector(".tw-plan")!)) - cy(box(card.querySelector(".tw-plan")!)),
    };
  });
  for (const d of mid.card) expect(Math.abs(d), "the card in the middle of the room").toBeLessThanOrEqual(2);
  expect(mid.clear, "the walking keys clear of the card").toBeGreaterThanOrEqual(0);
  for (const [s, a] of mid.align) expect(a, s!).toBe("center");
  expect(Math.abs(mid.lives), "the lives row centered").toBeLessThanOrEqual(2);
  for (const d of mid.none) expect(Math.abs(d), "the open parties' line in its box's middle").toBeLessThanOrEqual(2);
  expect(Math.abs(mid.plan), "the plan line's words in its three lines' middle").toBeLessThanOrEqual(2);
  await still(page, "clerk-start");
  await clerk.getByRole("button", { name: "Start", exact: true }).click();
  // Into the elevator, the floor room: floor 1, one boss; the match.
  await floorThenMatch(page, 1, 1);
  await heartsAre(page.locator(".tw-match-lives").first(), 2);
  await submitMove(page, "h5f7");
  // The end screen (Nov 20): "Victory!", the floor in its line, the floor's boss facing your pawn, the rewards to their end (a skip
  // tap on the headline: a test floor earns no XP) and one button back: no next floor's line (Eric, Dec 10).
  const won = page.locator('[data-tower-result="won"]');
  await expect(page.getByTestId("es-line")).toHaveText("Floor 1 cleared!", { timeout: 120_000 });
  await expect(page.getByTestId("es-title")).toHaveText("Victory!");
  await expect(page.getByTestId("es-lineup").locator(".es-fig, .es-portrait")).toHaveCount(1);
  await expect(page.locator(".es-earned-xp .es-earned-why")).toHaveText("No XP: test game.", { timeout: 20_000 });
  await page.getByTestId("es-title").click();
  await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "done", { timeout: 10_000 });
  await expect(page.locator(".es-quests-none")).toHaveText("Quests No quests this game.");
  const back = won.getByRole("button", { name: "Back to the Battle Tower" });
  await expect(back).toBeEnabled({ timeout: 20_000 });
  await expect(won).not.toContainText("Next:");
  await still(page, "result-won");
  // (Dec 9, Eric: "quietly load the Battle Tower floor room AND the tower's main lobby room ... while the result screen shows", then
  // "Back to town" opens it with no loading bar: town/tower-ahead.ts.) Loaded as the result showed; back, the room from black once its
  // first frames settle, no card, and no shader program linked once it shows.
  await expect.poll(() => page.evaluate(() => (window as any).__towerAhead?.()), { timeout: 30_000 }).toEqual({ floor: 1, done: true });
  await page.evaluate(() => Object.assign((window as any).__card, { ups: 0, downs: 0, lines: [], links: -1 }));
  await back.click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector(".town-fade")!).opacity), { timeout: 20_000 }).toBe("0");
  const shown = await page.evaluate(() => (window as any).__links);
  expect(await page.evaluate(() => (window as any).__card.ups), "no loading card").toBe(0);
  // Back in the floor room, standing there, the elevator open: up to floor 2.
  await expect.poll(async () => (await floorNow(page))?.mode ?? null, { timeout: 60_000 }).toBe("won");
  expect((await floorNow(page))!.floor).toBe(1);
  // (Eric, Nov 21: "a little like 3D blinking arrow ... right on the floor, right in front of the door": in front of the elevator, under
  // its middle, blinking.)
  await expect.poll(async () => (await floorNow(page))?.arrow?.to ?? null, { timeout: 10_000 }).toBe("top");
  const arrow = (await floorNow(page))!.arrow!;
  // (The elevator's two squares, columns 4 and 5 of the back wall, at their feet: the arrow between them, in front.)
  const [d4, d5] = (await page.evaluate(() => [[4, 0], [5, 0]].map((sq) => (window as any).__shopAt?.("square", sq) ?? null))) as { x: number; y: number }[];
  expect(Math.abs(arrow.x - (d4!.x + d5!.x) / 2), "the arrow under the elevator's middle").toBeLessThanOrEqual(3);
  expect(arrow.y, "the arrow on the floor in front of it").toBeGreaterThan(d4!.y);
  const blinks = await page.evaluate(
    () =>
      new Promise<number[]>((ok) => {
        const out: number[] = [];
        const t0 = performance.now();
        const f = () => (out.push((window as any).__towerFloor?.()?.arrow?.a ?? -1), performance.now() - t0 < 1600 ? requestAnimationFrame(f) : ok(out));
        requestAnimationFrame(f);
      }),
  );
  expect(Math.min(...blinks), "the arrow dims").toBeLessThan(0.6);
  expect(Math.max(...blinks), "and comes back").toBeGreaterThan(0.95);
  await still(page, "back-elevator-open");
  // (Eric, Nov 21: "you can't run through the chessboard ... if you just press like up ... it would just make you run around it": up
  // held from your mark walks you round the table (columns and rows 4-5) to its far side, never onto it.)
  await page.evaluate(() => {
    const cv = document.querySelector("canvas.town-shop-canvas") as HTMLCanvasElement;
    const seen = ((window as any).__youSeen = [cv.dataset.you]);
    new MutationObserver(() => seen.push(cv.dataset.you)).observe(cv, { attributes: true, attributeFilter: ["data-you"] });
  });
  await page.keyboard.down("ArrowUp");
  await expect.poll(async () => Number((await room(page).getAttribute("data-you"))?.split(",")[1] ?? 9), { timeout: 15_000 }).toBeLessThanOrEqual(2);
  await page.keyboard.up("ArrowUp");
  const walked = (await page.evaluate(() => (window as any).__youSeen)) as string[];
  expect(walked[0], "from your mark").toBe("4,7");
  expect(walked.filter((k) => ["4,4", "5,4", "4,5", "5,5"].includes(k)), "never on the table").toEqual([]);
  expect(await page.evaluate(() => (window as any).__links), "no shader program linked once the room shows").toBe(shown);
  const lift = await tapRoom(page, "pass", "Elevator", "top");
  await lift.getByRole("button", { name: "Up to floor 2" }).click();
  await floorThenMatch(page, 2, 2);
  await expect(page.locator(".tw-bar .tw-part")).toHaveCount(2);
  // A move, then a reload: the same position, rejoined at once (PR 10's restore; the match's address is /tower).
  await playQuiet(page, A_MOVE);
  await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === 1, { timeout: 90_000 }).toBe(true);
  const before = await fen(page);
  await page.reload();
  await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
  expect(await fen(page)).toBe(before);
  // A second move: leaving now counts as a loss and costs a life (the confirm says so). The floor counts, the climb goes on (Nov 20).
  await playQuiet(page, A_MOVE);
  await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === 2, { timeout: 90_000 }).toBe(true);
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("button", { name: "Resign" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("counts as a loss: it costs a life (1 life left after).");
  await page.getByRole("alertdialog").getByRole("button", { name: "Resign" }).click();
  const lost = page.locator('[data-tower-result="lost"]');
  // (The end screen, Nov 20: the floor's line in the headline, red; its two bosses 1-2-1, gloating; never the tower's floor count.)
  await expect(page.getByTestId("es-line")).toHaveText("Floor 2 lost · 1 life left", { timeout: 30_000 });
  await expect(page.locator(".es-head")).toHaveClass(/es-loss/);
  await expect(page.getByTestId("es-lineup").locator(".es-fig, .es-portrait")).toHaveCount(2);
  await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "done", { timeout: 30_000 });
  await expect(page.locator(".es-head")).not.toContainText(String(BATTLE_TOWER.floors));
  await expect(lost).toContainText("Next: floor 3", { timeout: 20_000 });
  await expect(lost.getByRole("button", { name: "Back to the Battle Tower" })).toBeEnabled({ timeout: 20_000 });
  await lost.scrollIntoViewIfNeeded();
  await still(page, "result-lost");
  await lost.getByRole("button", { name: "Back to the Battle Tower" }).click();
  // Back in the floor room on your mark, a heart greyed, the elevator open: up to floor 3, its strip's heart greyed too.
  await expect.poll(async () => (await floorNow(page))?.mode ?? null, { timeout: 60_000 }).toBe("won");
  await heartsAre(page.locator(".tw-room-lives .tw-hearts"), 1);
  await page.waitForTimeout(800);
  await still(page, "room-life-spent");
  const on = await tapRoom(page, "pass", "Elevator", "top");
  await on.getByRole("button", { name: "Up to floor 3" }).click();
  await floorThenMatch(page, 3, 2);
  await heartsAre(page.locator(".tw-match-lives").first(), 1);
  await still(page, "strip-life-spent");
  // Floor 3 lost too: no life left, still climbing; floor 4's loss (the third) ends the run, its floors lost listed.
  await loseFloor(page, "counts as a loss: it costs a life (no lives left after).");
  await expect(page.getByTestId("es-line")).toHaveText("Floor 3 lost · no lives left", { timeout: 30_000 });
  // (Dec 9: after the reload the tower's art was built under floor 2's card; here both rooms are loaded as the result shows, so neither
  // the floor room nor the lobby below it has a card, and no program is linked once each shows.)
  await expect.poll(() => page.evaluate(() => (window as any).__towerAhead?.()), { timeout: 30_000 }).toEqual({ floor: 3, done: true });
  await page.evaluate(() => Object.assign((window as any).__card, { ups: 0, downs: 0, lines: [], links: -1 }));
  await page.locator('[data-tower-result="lost"]').getByRole("button", { name: "Back to the Battle Tower" }).click();
  await expect.poll(async () => (await floorNow(page))?.mode ?? null, { timeout: 60_000 }).toBe("won");
  await heartsAre(page.locator(".tw-room-lives .tw-hearts"), 0);
  // Down to the lobby: the clerk's card shows the climb's lives and its floors lost (the recap); Continue goes on to floor 4.
  const way = await tapRoom(page, "pass", "Way down", "front");
  await way.getByRole("button", { name: "Down to the lobby" }).click();
  await expect(room(page)).not.toHaveAttribute("data-part", "top", { timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector(".town-fade")!).opacity), { timeout: 20_000 }).toBe("0");
  const lobbyShown = await page.evaluate(() => (window as any).__links);
  const desk = await tapRoom(page, "keeper", "Clerk");
  await heartsAre(desk.locator(".tw-desk-lives .tw-hearts"), 0);
  await expect(desk.locator(".tw-desk-lives")).toContainText("No lives left");
  await still(page, "clerk-recap");
  expect(await page.evaluate(() => (window as any).__card.ups), "no loading card back on floor 3 or down in the lobby").toBe(0);
  expect(await page.evaluate(() => (window as any).__links), "no shader program linked once the lobby shows").toBe(lobbyShown);
  await desk.getByRole("button", { name: "Continue: floor 4" }).click();
  await floorThenMatch(page, 4, 3);
  await loseFloor(page, "Your run ends here: leaving now counts as a loss.");
  const out = page.locator('[data-tower-result="out"]');
  await expect(page.getByTestId("es-line")).toHaveText("Run over on floor 4", { timeout: 30_000 });
  await expect(out).toContainText("Lost floors 2, 3 and 4. Best solo: floor 1", { timeout: 20_000 });
  await expect(out.getByRole("button", { name: "Back to the Battle Tower" })).toBeEnabled({ timeout: 20_000 });
  await out.scrollIntoViewIfNeeded();
  await still(page, "result-out-recap");
  await out.getByRole("button", { name: "Back to the Battle Tower" }).click();
  // The run's over: the elevator shut (its Up greyed), down to the lobby, where the clerk offers Start again.
  await expect.poll(async () => (await floorNow(page))?.mode ?? null, { timeout: 60_000 }).toBe("out");
  const shut = await tapRoom(page, "pass", "Elevator", "top");
  await expect(shut.getByRole("button", { name: "Up", exact: true })).toBeDisabled();
  await page.keyboard.press("Escape");
  const down = await tapRoom(page, "pass", "Way down", "front");
  await down.getByRole("button", { name: "Down to the lobby" }).click();
  await expect(room(page)).not.toHaveAttribute("data-part", "top", { timeout: 20_000 });
  const again = await tapRoom(page, "keeper", "Clerk");
  await expect(again.getByRole("button", { name: "Start", exact: true })).toBeEnabled({ timeout: 20_000 });
});

/**
 * (Dec 9, Eric: "the pawn should always be sharp"; docs/rules/eric.md) Your figure as the room last drew it: the grey between its black
 * outline and its white fill, across each row (`drawn`, screen pixels), against the same in the picture it was drawn from (`own`), and
 * how many screen pixels a pixel of it took (`scale`). Drawn sharp (nearest), each of its pixels is copied whole, so the grey is its own
 * times the scale; smoothed up, a ramp is laid between each pixel and the next, about one of its pixels wider. Null: on foot (a vector).
 */
const sharpness = (page: Page) =>
  page.evaluate(() => {
    const w = window as any;
    const r = w.__shopRide?.();
    const pic = w.__shopYouPic?.() as HTMLCanvasElement | null;
    const cv = document.querySelector("canvas.town-shop-canvas") as HTMLCanvasElement | null;
    if (!r?.scale || !pic || !cv) return null;
    // (The grey's width at each change from black to white or back along a row: only through neutral pixels, all solid.)
    const greys = (d: Uint8ClampedArray, W: number, H: number) => {
      const out: number[] = [];
      for (let j = 0; j < H; j++) {
        let dark = -1;
        let light = -1;
        for (let i = 0; i < W; i++) {
          const o = (j * W + i) * 4;
          const [R, G, B, A] = [d[o]!, d[o + 1]!, d[o + 2]!, d[o + 3]!];
          if (A < 250 || Math.abs(R - G) > 9 || Math.abs(G - B) > 9) dark = light = -1;
          else if (R < 50) ((light >= 0 && out.push(i - light - 1)), (dark = i), (light = -1));
          else if (R > 235) ((dark >= 0 && out.push(i - dark - 1)), (light = i), (dark = -1));
        }
      }
      return out.length ? out.reduce((a, b) => a + b, 0) / out.length : NaN;
    };
    const k = cv.width / cv.getBoundingClientRect().width;
    const [x, y, bw, bh] = (r.box as number[]).map((v) => Math.round(v * k));
    const x0 = Math.max(0, x!);
    const y0 = Math.max(0, y!);
    const cw = Math.min(cv.width, x! + bw!) - x0;
    const ch = Math.min(cv.height, y! + bh!) - y0;
    // (The room is drawn by the engine's GPU layer since Dec 9: its pixels are read through the room's own hook, a frame drawn for it.)
    const drawn = greys(w.__shopPixels(x0, y0, cw, ch) as Uint8ClampedArray, cw, ch);
    const own = greys(pic.getContext("2d")!.getImageData(0, 0, pic.width, pic.height).data, pic.width, pic.height);
    return { scale: r.scale as number, drawn, own, ride: r.ride as string | null };
  });
/** Your pawn and its ride drawn sharp now (`where`): drawn bigger than its pixels, its grey between outline and fill is its own times the scale. */
async function expectSharp(page: Page, where: string) {
  // (A frame or two after the camera settles.)
  await page.waitForTimeout(600);
  const s = await sharpness(page);
  expect(s?.ride, `${where}: on the ride`).toBe("riding-chirp");
  expect(s!.drawn, `${where}: your pawn's outline on screen`).not.toBeNaN();
  // (Drawn smaller than its pixels it's smoothed down, as it should be: nothing to read.)
  if (s!.scale < 1.05) return;
  expect(s!.drawn, `${where}: the grey between your pawn's outline and its fill, at ${s!.scale.toFixed(2)} screen pixels a pixel, is its own (${s!.own.toFixed(2)}) times that, never smoothed wider`).toBeLessThanOrEqual(s!.own * s!.scale * 1.1);
}

test("your pawn and its ride drawn sharp in the tower (Eric, Dec 9: \"the pawn should always be sharp\"), at the screen's own pixels, never smoothed up: in by its door, by a refresh, and back from a floor's result; the room's view and its Close (on a computer, Eric's 2000 px window); opened straight in, nobody's ride frames made behind the room", async ({ page }, info) => {
  test.setTimeout(6 * 60_000);
  // (Eric's PC, Dec 8: a window about 2000 px wide at a pixel ratio of 1, where your figure was drawn 1.0 to 1.5 times its pixels.)
  if (info.project.name === "desktop") await page.setViewportSize({ width: 2000, height: 1090 });
  const zoom = async (close: boolean) => {
    await page.getByRole("button", { name: close ? "Zoom in" : "Zoom out" }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__shopCam?.()?.zoom), { timeout: 10_000 }).toBe(close ? 0 : 1);
  };
  const both = async (where: string) => {
    await expectSharp(page, where);
    await zoom(true);
    await expectSharp(page, `${where}, Close`);
    await zoom(false);
  };
  await intoTower(page, "&win=1&ride=riding-chirp");
  // (By the door, and on the floor, the Close view has you partly off the screen: their views alone. Close, by the clerk, a phone's
  // figure is drawn 2.6 times its pixels.)
  await expectSharp(page, "the lobby, in by its door");
  // (Opened again, as from the home screen, into a busy town as the preview's: 6 guests, 3 on rides. Eric, Dec 9: "10 seconds at 5
  // frames per second" as it opened: their rides' frames were made behind the room, about 80 a rider, one a frame. Now they're made
  // as the street wakes, under its card: none once the room shows.)
  await page.goto("/town?debug&pace=quick&sky=day&win=1&ride=riding-chirp&crowd=6&crowdRides=3");
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await expect(room(page)).toHaveAttribute("data-room", "tower");
  await expect(page.locator(".town-loading")).toHaveCount(0, { timeout: 40_000 });
  const made = await page.evaluate(() => (window as any).__rideFrames());
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => (window as any).__rideFrames()), "no ride frames made behind the room (Eric's lag, Dec 9)").toBe(made);
  await both("the lobby, by a refresh");
  // Floor 1 won (?win=1: Qxf7 mates), back from its result: the floor room, opened straight in.
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Start", exact: true }).click();
  await floorThenMatch(page, 1, 1);
  await submitMove(page, "h5f7");
  const back = page.locator('[data-tower-result="won"]').getByRole("button", { name: "Back to the Battle Tower" });
  await expect(back).toBeEnabled({ timeout: 120_000 });
  await back.click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await expect.poll(async () => (await floorNow(page))?.mode ?? null, { timeout: 60_000 }).toBe("won");
  await expectSharp(page, "floor 1, back from its result");
});

test("the seal's shop across the lobby from the clerk (Eric, Dec 5): his tag and card say Shop, his card is his shop page (your tickets, the items your best floor has unlocked, greyed with why, the paused line while the shop rests; one Buy and the free refresh, greyed, the same box for each; your items on his counter), a tap on him says his next line, Back closes it, and the clerk's card is still the clerk's; walking up to either counter opens nothing (Dec 9)", { tag: "@phone-only" }, async ({ page }) => {
  await intoTower(page);
  // (Dec 9, Eric: "running up to either counter in here should not trigger it to open the menu. You should only be able to open the menu
  // by tapping on the counter or tapping on one of the two guys": walked up to the clerk's counter, then the seal's, no card; a tap on the
  // seal from there opens his below, and one on the clerk from across the lobby walks you to him and opens his.)
  for (const [c, r] of [[2, 4], [7, 4]] as const) {
    await walkOnto(page, c, r);
    await page.waitForTimeout(800);
    await expect(page.getByRole("dialog", { name: "Clerk", exact: true })).toBeHidden();
    await expect(page.getByRole("dialog", { name: "Shop", exact: true })).toBeHidden();
  }
  // (The shop resting (PAUSE_SHOP, which the local server can't turn on mid-run): its card says `paused`, and a Buy greys with why. The
  // card as the server sends it as his page opens (Dec 8: POST …/visit), `paused` set, its first item one you could buy otherwise and its
  // refresh free, a climb of yours open (outside one the page shows no shelves: Dec 8). The review of #1276, m4.)
  await page.route("**/api/tower/shop/visit", async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { items: { state: string }[] };
    body.items[0]!.state = "buy";
    await route.fulfill({ response: res, json: { ...body, refresh: "free", paused: true, climbing: true } });
  });
  const shop = await tapRoom(page, "aside", "Shop");
  // (His page shows with you in front of his counter.)
  expect(await page.evaluate(() => (window as any).__shopAside?.() ?? null)).toMatchObject({ near: true });
  // (His shop, a page over the room since Dec 5 (Eric's pick B): your tickets (none yet) and his shelf's three slots. v2 (Dec 7): only the
  // items your best floor has unlocked that are built take a slot, so a new player's counter holds three of those unlocked from the start
  // (common ones and two uncommon, Roadblock and Freeze); the foot says more unlock as you climb. Whole on screen. The first is sent as one you could buy,
  // so the shop resting is its why.)
  const card = shop.getByTestId("tower-shop");
  await expect(card).toHaveAttribute("data-ready", "");
  await expect(shop.getByTestId("tower-tickets")).toHaveText("0");
  const slots = shop.locator(".tws-slot");
  await expect(slots).toHaveCount(TOWER_SHOP.show);
  for (const k of [0, 1, 2]) {
    const id = (await slots.nth(k).getAttribute("data-item")) as keyof typeof TOWER_SHOP.items | null;
    expect(id && TOWER_SHOP.items[id].unlockAfter, `slot ${k}`).toBe(0);
    // (Every item on the shelf drawn (Eric, Dec 7: "I see nothing drawn for some of these"): its icon, an svg with shapes in it.)
    expect(await slots.nth(k).locator(`.tws-icon[data-icon="${id}"] > *`).count(), `slot ${k}'s icon`).toBeGreaterThan(0);
  }
  // (While the shop rests: the paused line in the card's foot, and the refresh greyed too.)
  await expect(shop.locator(".tws-foot")).toHaveText(pausedLine("shop"));
  const refresh = shop.locator(".tws-refresh");
  await expect(refresh).toBeDisabled();
  await expect(refresh).toHaveText(/^Refresh items\s*1\/1$/);
  // (One Buy, centered in the chosen item's card: greyed, its box the box a sale's button takes too.)
  const buy = shop.getByRole("button", { name: /^Buy for/ });
  await expect(buy).toHaveCount(1);
  await expect(slots.nth(0)).toHaveAttribute("aria-pressed", "true");
  // (Its note is its own tier's word: the draw can put an uncommon one first, Roadblock or Freeze, unlocked from the start.)
  const first = (await slots.nth(0).getAttribute("data-item")) as keyof typeof TOWER_SHOP.items;
  await expect(slots.nth(0).locator(".tws-note")).toHaveText(TIER_WORDS[TOWER_SHOP.items[first].tier]);
  await expect(buy).toBeDisabled();
  await expect(shop.locator(".tws-why")).toHaveText("Shop resting");
  // (Your inventory (Eric, Dec 7): its label and three empty places, Buy and the refresh side by side under them, the same size.)
  await expect(shop.locator(".tws-inv-head")).toHaveText("Inventory");
  const [buyBox, refreshBox] = [await buy.boundingBox(), await refresh.boundingBox()];
  expect(Math.abs(buyBox!.y - refreshBox!.y) <= 1 && Math.abs(buyBox!.width - refreshBox!.width) <= 1 && buyBox!.x + buyBox!.width <= refreshBox!.x, "Buy and the refresh side by side, one size").toBe(true);
  // (His bubble comes from his mouth (Eric, Dec 7): it ends left of his muzzle, level with his mouth, inside his box.)
  const sealBox = (await shop.locator(".tws-seal").boundingBox())!;
  const sayBox = (await shop.locator(".tws-say").boundingBox())!;
  const keeperBox = (await shop.locator(".tws-keeper").boundingBox())!;
  const mouthY = sealBox.y + sealBox.height * 0.43;
  expect(sayBox.x + sayBox.width <= sealBox.x + sealBox.width * 0.29 && sayBox.x + sayBox.width >= sealBox.x + sealBox.width * 0.29 - 30, "the bubble's tail at his muzzle").toBe(true);
  expect(sayBox.y < mouthY && sayBox.y + sayBox.height > mouthY, "the bubble level with his mouth").toBe(true);
  expect(sayBox.x >= keeperBox.x && sayBox.y >= keeperBox.y, "the bubble inside his box").toBe(true);
  await expect(shop.locator(".tws-own")).toHaveCount(TOWER_SHOP.carry);
  for (const o of await shop.locator(".tws-own").all()) await expect(o).toBeDisabled();
  await page.unroute("**/api/tower/shop/visit");
  const box = (await shop.boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height, "the page whole on screen").toBe(true);
  await still(page, "seal-shop");
  // (No Talk on his page: a tap on him says his next line in his bubble.)
  await expect(shop.getByRole("button", { name: "Talk", exact: true })).toHaveCount(0);
  const said = await shop.locator(".tws-say").textContent();
  await shop.getByRole("button", { name: "Talk to the seal" }).click();
  await expect(shop.locator(".tws-say")).not.toHaveText(said ?? "");
  await shop.getByRole("button", { name: "Back", exact: true }).click();
  await expect(shop).toBeHidden();
  await tapRoom(page, "keeper", "Clerk");
});

test("the seal's shop v2 (Dec 7): buy (its spot dealt a new item in place, Dec 8), hands full at three, selling one back for half, and the free refresh once a visit, each on the server; the buttons keep their box", { tag: "@phone-only" }, async ({ page }) => {
  await intoTower(page);
  const uid = await pageAccountId(page);
  const ticketsNow = async () => (await localSql<{ tickets: number }>(page, "SELECT tickets FROM wallets WHERE user_id = ?", uid))[0]?.tickets ?? 0;
  // (40 tickets, and a Dice Block already in your hands, put in the local database. A new player's counter shows three of the items
  // unlocked from the start (phase B, Dec 7: five of them are built, so which three is the counter's draw).)
  await localSql(page, "INSERT INTO wallets (user_id, tickets) VALUES (?, 40) ON CONFLICT (user_id) DO UPDATE SET tickets = 40", uid);
  await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, 'dice-block', 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid);
  // (A climb begun, none of its floors won: the shop's open (Dec 8), and no start tickets yet.)
  expect((await page.request.post("/api/tower/run", { data: {} })).status()).toBe(200);
  const shop = await tapRoom(page, "aside", "Shop");
  await expect(shop.getByTestId("tower-shop")).toHaveAttribute("data-ready", "");
  await expect(shop.getByTestId("tower-tickets")).toHaveText("40");
  await expect(shop.locator(".tws-slot[data-item]")).toHaveCount(3);
  // (The first item on the counter that takes a slot and can be held twice: never one used as it's bought (Extra Life) or one with a limit of
  // its own, whatever the counter's draw deals (the director's call on #1318).)
  const dealt = (await shop.locator(".tws-slot[data-item]").evaluateAll((els) => els.map((e) => e.getAttribute("data-item")))) as (keyof typeof TOWER_SHOP.items)[];
  const id = dealt.find((d) => {
    const it: { use: string; holdMax?: number } = TOWER_SHOP.items[d];
    return it.use !== "bought" && !it.holdMax;
  })!;
  expect(id, `a slot item on the counter: ${dealt.join(", ")}`).toBeTruthy();
  const def = TOWER_SHOP.items[id];
  expect(def.unlockAfter).toBe(0);
  const k = dealt.indexOf(id);
  const spot = shop.locator(".tws-slot").nth(k);
  const slots = shop.locator(".tws-slot");
  const slotBoxes = async () => slots.evaluateAll((els) => els.map((e) => [e.getBoundingClientRect().x, e.getBoundingClientRect().y, e.getBoundingClientRect().width, e.getBoundingClientRect().height]));
  const shelfBoxes = await slotBoxes();
  const buy = shop.locator(".tws-buy");
  const buyBox = await buy.boundingBox();
  // (The free refresh is there from the start: the pool holds more than the three shown. The review of #1316, m2's "No new items" can't
  // come for a new player now; the unit tests keep it.)
  const refresh = shop.locator(".tws-refresh");
  const refreshBox = await refresh.boundingBox();
  await expect(refresh).toHaveText(/^Refresh items\s*1\/1$/);
  await expect(refresh).toBeEnabled();
  const price = def.price;
  const half = Math.floor(price / 2);
  // (Bought: the seal deals a new item into its spot (Eric, Dec 8: "when you buy an item, it refreshes the item that you just bought and
  // puts a new one in its place"), fading in there; the other two stay put, nothing moves, and the refresh keeps its 1/1. The server keeps
  // it: the card read again says the same.)
  await spot.click();
  await expect(buy).toBeEnabled();
  await buy.click();
  await expect(shop.getByTestId("tower-tickets")).toHaveText(String(40 - price));
  await expect(spot).not.toHaveAttribute("data-item", id);
  await expect(spot).toHaveAttribute("data-dealt", "");
  // (He says a buy's line, a general one or the item's own (Eric, Dec 11), or the God King's hint on a first king item.)
  expect([...SEAL_BUY, ...(SEAL_BUY_ITEM[id] ?? []), SEAL_HINT]).toContain(await shop.locator(".tws-say").innerText());
  const now = (await slots.evaluateAll((els) => els.map((e) => e.getAttribute("data-item")))) as (keyof typeof TOWER_SHOP.items)[];
  expect(now.filter((_, j) => j !== k)).toEqual(dealt.filter((_, j) => j !== k));
  expect(dealt).not.toContain(now[k]);
  expectSameBoxes(await slotBoxes(), shelfBoxes, "the shelf's slots stay put");
  await expect(refresh).toHaveText(/^Refresh items\s*1\/1$/);
  expect(((await (await page.request.get("/api/tower/shop")).json()) as { items: { id: string }[] }).items.map((i) => i.id)).toEqual(now);
  // (The new one bought too: your hands hold three now, so the item dealt into its spot greys with why.)
  const price2 = TOWER_SHOP.items[now[k]!].price;
  await buy.click();
  await expect(shop.getByTestId("tower-tickets")).toHaveText(String(40 - price - price2));
  await expect(spot.locator(".tws-note")).toHaveText("Your hands are full");
  await expect(buy).toBeDisabled();
  await expect(shop.locator(".tws-own:not([disabled])")).toHaveCount(3);
  // (Sell one of them back (Eric, Dec 8: "if you tap on something in your own inventory, the buy button switches to a sell button"): the one
  // button reads "Sell for" half what you paid, in Buy's box; a shop item tapped switches it back to Buy there; then the sale: the slot frees
  // and the tickets come back.)
  await shop.locator(`.tws-own[data-item="${id}"]`).first().click();
  const sell = shop.getByRole("button", { name: /^Sell for/ });
  await expect(sell).toHaveText(new RegExp(`Sell for\\s*${half}$`));
  // (An item you hold keeps its tier's line, as when it was for sale (Eric, Dec 11: "if it says rare, then just have it stay rare").)
  await expect(shop.locator(".tws-why")).toHaveText(TIER_WORDS[def.tier]);
  expectSameBoxes(await sell.boundingBox(), buyBox, "Sell takes Buy's box");
  await spot.click();
  await expect(sell).toHaveCount(0);
  const onSpot = (await spot.getAttribute("data-item")) as keyof typeof TOWER_SHOP.items;
  await expect(shop.getByRole("button", { name: /^Buy for/ })).toHaveText(new RegExp(`Buy for\\s*${TOWER_SHOP.items[onSpot].price}$`));
  expectSameBoxes(await buy.boundingBox(), buyBox, "back to Buy, in its box");
  await shop.locator(`.tws-own[data-item="${id}"]`).first().click();
  await expect(sell).toHaveText(new RegExp(`Sell for\\s*${half}$`));
  await still(page, "seal-shop-v2-sell");
  await sell.click();
  await expect(shop.getByTestId("tower-tickets")).toHaveText(String(40 - price - price2 + half));
  expect(await ticketsNow()).toBe(40 - price - price2 + half);
  expect((await localSql<{ n: number }>(page, "SELECT n FROM tower_items WHERE user_id = ? AND item = ?", uid, id))[0]?.n).toBe(0);
  await expect(shop.locator(".tws-own:not([disabled])")).toHaveCount(2);
  await expect(shop.locator(".tws-foot")).toHaveText(`The seal paid you ${half} ${half === 1 ? "ticket" : "tickets"} for ${def.name}.`);
  expect([...SEAL_SELL, ...(SEAL_SELL_ITEM[id] ?? [])]).toContain(await shop.locator(".tws-say").innerText());
  expect((await localSql<{ refreshed: number | null }>(page, "SELECT refreshed FROM tower_shop WHERE user_id = ?", uid))[0]?.refreshed ?? null).toBeNull();
  // (The free refresh, once a visit, greyed "0/1" after (Eric, Dec 7), on the server, in its own box.)
  await refresh.click();
  await expect(refresh).toHaveText(/^Refresh items\s*0\/1$/);
  await expect(refresh).toBeDisabled();
  expectSameBoxes(await refresh.boundingBox(), refreshBox, "the refresh keeps its box");
  expect((await localSql<{ refreshed: number | null; roll: number | null }>(page, "SELECT refreshed, roll FROM tower_shop WHERE user_id = ?", uid))[0]).toEqual({ refreshed: 0, roll: 0 });
  await shop.getByRole("button", { name: "Back", exact: true }).click();
  await expect(shop).toBeHidden();
});

test("the seal outside a climb, and a climb's start tickets (Eric, Dec 7: \"come back when you've started a run\"; \"Here's an extra 100 tickets to get you started\"): no climb, his line alone and no shelf, price or Buy; a climb with a floor won, +100 on the first visit, never again", { tag: "@phone-only" }, async ({ page }) => {
  await intoTower(page);
  const uid = await pageAccountId(page);
  const ticketsNow = async () => (await localSql<{ tickets: number }>(page, "SELECT tickets FROM wallets WHERE user_id = ?", uid))[0]?.tickets ?? 0;
  await localSql(page, "INSERT INTO wallets (user_id, tickets) VALUES (?, 12) ON CONFLICT (user_id) DO UPDATE SET tickets = 12", uid);
  // (No climb: the seal says to come back, and the page shows nothing else, whatever a tap on him.)
  let shop = await tapRoom(page, "aside", "Shop");
  const card = shop.getByTestId("tower-shop");
  await expect(card).toHaveAttribute("data-ready", "");
  await expect(card).toHaveAttribute("data-closed", "");
  await expect(shop.locator(".tws-say")).toHaveText(SEAL_CLOSED);
  for (const hidden of [".tws-shelf", ".tws-slot", ".tws-inv", ".tws-buy", ".tws-refresh"]) await expect(shop.locator(hidden).first(), hidden).toBeHidden();
  await expect(shop.getByTestId("tower-tickets")).toHaveText("12");
  await shop.getByRole("button", { name: "Talk to the seal" }).click();
  await expect(shop.locator(".tws-say")).toHaveText(SEAL_CLOSED);
  await still(page, "seal-shop-closed");
  await shop.getByRole("button", { name: "Back", exact: true }).click();
  await expect(shop).toBeHidden();
  // (A climb begun and a floor of it won (its peak, as the server keeps a climb's best floor won): the first visit pays the 100 and says so;
  // the purse shows the new total.)
  expect((await page.request.post("/api/tower/run", { data: {} })).status()).toBe(200);
  await localSql(page, "UPDATE tower_runs SET peak = 1 WHERE user_id = ? AND status = 'open'", uid);
  shop = await tapRoom(page, "aside", "Shop");
  await expect(card).toHaveAttribute("data-ready", "");
  await expect(card).not.toHaveAttribute("data-closed", "");
  await expect(shop.locator(".tws-say")).toHaveText(sealStart(TOWER_SHOP.startTickets));
  await expect(shop.getByTestId("tower-tickets")).toHaveText(String(12 + TOWER_SHOP.startTickets));
  expect(await ticketsNow()).toBe(12 + TOWER_SHOP.startTickets);
  await expect(shop.locator(".tws-slot[data-item]")).toHaveCount(TOWER_SHOP.show);
  await still(page, "seal-shop-start");
  await shop.getByRole("button", { name: "Back", exact: true }).click();
  await expect(shop).toBeHidden();
  // (The next visit: one of his usual lines, nothing more paid.)
  shop = await tapRoom(page, "aside", "Shop");
  await expect(card).toHaveAttribute("data-ready", "");
  await expect(shop.locator(".tws-say")).not.toHaveText(sealStart(TOWER_SHOP.startTickets));
  await expect(shop.locator(".tws-say")).not.toBeEmpty();
  await expect(shop.getByTestId("tower-tickets")).toHaveText(String(12 + TOWER_SHOP.startTickets));
  expect(await ticketsNow()).toBe(12 + TOWER_SHOP.startTickets);
});

test("an admin's 🏆 \"Win this match\" (Eric, Nov 20): greyed once pressed, the next move wins floor 1, then up to floor 2", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await asAdmin(page);
  // (Signed in, so the town's beats carry your pawn: the check after the floor.)
  await asSignedIn(page, "tower");
  let loads = 0;
  page.on("load", () => loads++);
  // (The floor's finish as the app sends it: your moves on it, for fair play's boss results guard (the review of #1088, S7).)
  const finishes: { moves?: unknown }[] = [];
  page.on("request", (r) => void (r.method() === "POST" && new URL(r.url()).pathname === "/api/tower/floor/finish" && finishes.push(r.postDataJSON())));
  await intoTower(page);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: /^(Start|Continue)/ }).first().click();
  await floorThenMatch(page, 1, 1);
  const win = page.getByRole("button", { name: "Win this match (testing)" });
  await expect(win).toBeEnabled();
  // (Beside the ⚡: a phone's by the God King, a computer's in the title line.)
  await expect(page.locator(".ult-test")).toBeVisible();
  // (The still once the God King's opening line has gone: on a phone it stands over the icons for a moment.)
  if (STILLS) await expect(page.locator(".gk-bubble:visible")).toHaveCount(0, { timeout: 30_000 });
  await still(page, "win-match");
  // (The tickets fly once the XP bar has filled, never with it (Eric, Dec 7): the end screen's sequence, read as the first ticket is drawn.)
  // (And nothing moves through the tickets (Dec 10, Eric: "nothing on the page shifts, period"): from the XP sequence's end, before any of
  // them is drawn, until they're in your total, every frame, the cards' and the button's boxes against the first.)
  await page.evaluate(() => {
    const w = window as any;
    w.__tkAt = null;
    w.__shifts = null;
    const boxes = () =>
      ["[data-testid=es-track-xp]", "[data-testid=es-coin-strip]", "[data-testid=es-quests]", ".tw-back"].map((q) => {
        const b = document.querySelector(q)!.getBoundingClientRect();
        return `${q} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)}`;
      });
    const watch = () => {
      const first = boxes();
      w.__shifts = { frames: 0, moved: [] as string[] };
      const f = () => {
        w.__shifts.frames++;
        const now = boxes();
        now.forEach((b, i) => b !== first[i] && w.__shifts.moved.length < 5 && w.__shifts.moved.push(`${first[i]} -> ${b}`));
        if (!document.querySelector("[data-tix=done]")) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    };
    new MutationObserver(() => {
      if (w.__shifts === null && document.querySelector("[data-es=done]") && document.querySelector(".tw-back")) watch();
      if (w.__tkAt === null && document.querySelector(".tk-fly")) w.__tkAt = document.querySelector("[data-testid=es-rewards]")?.getAttribute("data-es") ?? "none";
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-es"] });
  });
  await win.click();
  await expect(page.getByRole("button", { name: "Your next move wins this match (testing)" })).toBeDisabled();
  await playQuiet(page, A_MOVE);
  const won = page.locator('[data-tower-result="won"]');
  await expect(page.getByTestId("es-line")).toHaveText("Floor 1 cleared!", { timeout: 120_000 });
  expect(await moves(page)).toBe(1);
  await expect.poll(() => finishes.length, { timeout: 20_000 }).toBe(1);
  expect(finishes[0]).toMatchObject({ outcome: "won", moves: 1 });
  // (Its tickets, Dec 5 (Eric: "they just kind of shoot out in different directions and then... land... a single stack"): floor 1's,
  // as the server paid them, one ticket drawn each. Since Dec 10 (Eric: "nothing on the page shifts, period"), in the XP's own box once
  // its number has gone into the bar: "TICKETS EARNED", the piles where the number was, your total where "Win +50" was.)
  const stack = page.getByTestId("ticket-stack");
  await expect(stack).toHaveAttribute("data-earned", String(floorTickets(1)));
  // (Every ticket earned flies (Eric, Dec 7: "it should just do more stack, and then it can do multiple piles of stacking"): all 30, in
  // piles of TICKET_STACK.pile side by side, after the XP bar has filled.)
  await expect(stack.locator(".tk-fly")).toHaveCount(floorTickets(1), { timeout: 30_000 });
  await expect(stack).toHaveAttribute("data-piles", String(Math.ceil(floorTickets(1) / TICKET_STACK.pile)));
  expect(await page.evaluate(() => (window as any).__tkAt), "the XP's sequence had ended as the first ticket flew").toBe("done");
  await expect(stack.locator(".tk-label")).toHaveText("TICKETS EARNED");
  await expect(stack.locator(".tk-count")).toHaveText(`+${floorTickets(1)}`);
  // (Nothing moves at any step (Dec 10): the cards and the button where they were as the XP ended, through the piles, their going into
  // the small ticket and the end. Your total counts up one at a time from before this floor to now, and stays.)
  const total = Number(await stack.getAttribute("data-total"));
  await expect(stack.getByTestId("ticket-total")).toHaveText(`×${total - floorTickets(1)}`);
  const counted = page.evaluate(
    () =>
      new Promise<string[]>((done) => {
        const el = document.querySelector("[data-testid=ticket-total]")!;
        const seen = [el.textContent ?? ""];
        new MutationObserver(() => {
          if (seen.at(-1) !== el.textContent) seen.push(el.textContent ?? "");
          if (document.querySelector("[data-tix=done]")) done(seen);
        }).observe(el, { subtree: true, characterData: true, childList: true });
      }),
  );
  await expect(stack).toHaveAttribute("data-tix", "done", { timeout: 10_000 });
  const shifts = await page.evaluate(() => (window as any).__shifts);
  expect(shifts.frames, "watched through the tickets").toBeGreaterThan(30);
  expect(shifts.moved, "no card or button moved through the tickets").toEqual([]);
  const seen = await counted;
  expect(seen, "your total counted up by one to the total").toEqual(Array.from({ length: floorTickets(1) + 1 }, (_, i) => `×${total - floorTickets(1) + i}`));
  await expect(stack.getByTestId("ticket-total")).toHaveText(`×${total}`);
  await still(page, "back-to-the-battle-tower");
  // (Back in the town from a floor (Eric, Nov 22): its beats say so until one is answered, so the town's chat never says "entered the
  // town" for it (server town-here.ts `beat`, its unit test).)
  const beats: { floor?: boolean; leave?: boolean }[] = [];
  page.on("request", (r) => void (r.url().endsWith("/api/town/here") && r.method() === "POST" && beats.push(JSON.parse(r.postData() ?? "{}"))));
  await won.getByRole("button", { name: "Back to the Battle Tower" }).click();
  await expect.poll(async () => (await floorNow(page))?.mode ?? null, { timeout: 60_000 }).toBe("won");
  await expect.poll(() => beats.filter((b) => !b.leave).length, { timeout: 20_000 }).toBeGreaterThan(1);
  expect(beats.filter((b) => !b.leave)[0]?.floor, "the first beat back says it's from a floor").toBe(true);
  expect(beats.filter((b) => !b.leave).at(-1)?.floor, "and once answered, no more").toBeUndefined();
  // Back to the tower is its own load (Eric, Nov 27: "it loaded the town twice"): straight into the floor room, the street not loaded
  // again (only the first visit's load), and the page never reloaded.
  expect(await page.evaluate(() => (window as any).__townLoads), "the street loaded once").toBe(1);
  expect(loads, "no page reload").toBe(1);
  // A reload (the app closed and opened again): back in the tower, in front of the clerk, his card closed until you tap him (Dec 9: tap
  // only; the street still not loaded).
  await page.reload();
  await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 40_000 });
  await expect(room(page)).not.toHaveAttribute("data-part", "top");
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await page.waitForTimeout(800);
  await expect(page.getByRole("dialog", { name: "Clerk", exact: true })).toBeHidden();
  const clerk2 = await tapRoom(page, "keeper", "Clerk");
  expect(await page.evaluate(() => (window as any).__townLoads ?? 0), "the street not loaded in the tower").toBe(0);
  await clerk2.getByRole("button", { name: "Continue: floor 2" }).click();
  await floorThenMatch(page, 2, 2);
  // (A new floor: the 🏆 ready again.)
  await expect(page.getByRole("button", { name: "Win this match (testing)" })).toBeEnabled();
});

test("the elevator tapped from across the lobby (Eric, Nov 20): its card at once, where you stand; Go up runs you to it and up", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await intoTower(page);
  // (A run to play: the clerk's Start makes one, as the server does; here asked straight, so the elevator's own Go up takes you.)
  const made = await page.evaluate(async () => (await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } })).status);
  expect(made).toBe(200);
  // You stand just inside the way in, at the far end of the room from the elevator in the back wall.
  await expect(room(page)).toHaveAttribute("data-you", /,/);
  const from = (await room(page).getAttribute("data-you"))!;
  expect(Number(from.split(",")[1])).toBeGreaterThanOrEqual(6);
  const lift = page.getByRole("dialog", { name: "Elevator", exact: true });
  await expect(async () => {
    const xy = await page.evaluate(() => (window as any).__shopAt?.("pic", "top") ?? null);
    const cv = await room(page).boundingBox();
    expect(xy && cv, "the elevator's picture on screen").toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(lift).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });
  // The card opened from there: you haven't moved.
  await page.waitForTimeout(400);
  await expect(lift).toBeVisible();
  await expect(room(page)).toHaveAttribute("data-you", from);
  if (STILLS) await page.waitForTimeout(3500); // (the area banner gone)
  await still(page, "elevator-card-from-afar");
  // (Every square you stand on from here, as the room sets it: the last one is up only a moment before the fade.)
  await page.evaluate(() => {
    const cv = document.querySelector("canvas.town-shop-canvas")!;
    const w = window as any;
    w.__walked = [cv.getAttribute("data-you")];
    new MutationObserver(() => w.__walked.push(cv.getAttribute("data-you"))).observe(cv, { attributes: true, attributeFilter: ["data-you"] });
  });
  await lift.getByRole("button", { name: "Go up" }).click();
  // The card closes, you run to the elevator (just inside it, row 1), and up: the floor room, floor 1.
  await expect(lift).toBeHidden();
  await expect.poll(async () => (await floorNow(page))?.floor ?? null, { timeout: 30_000 }).toBe(1);
  await expect(room(page)).toHaveAttribute("data-part", "top");
  const walked: string[] = await page.evaluate(() => (window as any).__walked);
  expect(walked.length, `walked ${walked.join(" ")}`).toBeGreaterThan(3);
  expect(walked[walked.length - 1], `walked ${walked.join(" ")}`).toMatch(/^[45],1$/);
});

test("an admin's Battle Tower floor in Settings (Eric, Nov 28: \"I want to go back to level 9\"): Set 9, the clerk offers floor 9 with both lives, Continue plays floor 9", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  // (A real admin on the server, its list: playwright.config.ts' ADMINS. The route is refused for anyone else: server tower.test.ts.)
  await asServerAdmin(page);
  await page.goto("/settings");
  const box = page.getByRole("spinbutton", { name: "Battle Tower floor" });
  await expect(box).toBeVisible({ timeout: 30_000 });
  await box.fill("9");
  await page.getByRole("button", { name: "Set", exact: true }).click();
  await expect(page.locator(".tower-jump-line")).toHaveText("Floor 9 is next: talk to the clerk.", { timeout: 20_000 });
  if (STILLS) await page.locator(".tower-jump").scrollIntoViewIfNeeded();
  await still(page, "admin-floor-set");
  await intoTower(page);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await expect(clerk.getByRole("button", { name: "Continue: floor 9" })).toBeEnabled({ timeout: 20_000 });
  await heartsAre(clerk.locator(".tw-desk-lives .tw-hearts"), 2);
  await still(page, "admin-floor-clerk");
  await clerk.getByRole("button", { name: "Continue: floor 9" }).click();
  await floorThenMatch(page, 9, floorBossCount(9));
});

test("no Last Stand on a floor; a free leave before your 2nd move goes down to the lobby, and the clerk says Continue after a reload; out of the door, the town's loading card", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await page.addInitScript(cardProbe);
  await page.addInitScript(() => {
    const w = window as any;
    w.__kinds = [];
    setInterval(() => {
      const k = w.match?.phase?.kind;
      if (k && w.__kinds[w.__kinds.length - 1] !== k) w.__kinds.push(k);
    }, 50);
  });
  await intoTower(page, "&laststand=1");
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Start", exact: true }).click();
  await floorThenMatch(page, 1, 1);
  await playQuiet(page, A_MOVE);
  await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === 1, { timeout: 90_000 }).toBe(true);
  // (Alone, a Last Stand is the one reveal: none came.)
  const kinds: string[] = await page.evaluate(() => (window as any).__kinds);
  expect(kinds).not.toContain("reveal");
  expect(await page.evaluate(() => (window as any).match.boss.lastStand)).toBeNull();
  // One move made: Leave is free (the confirm says so), down to the lobby, the same floor waiting.
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("button", { name: "Leave the match" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("free before your 2nd move");
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
  await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 60_000 });
  await expect(room(page)).not.toHaveAttribute("data-part", "top");
  // A reload: straight back in the tower in front of the clerk (Eric, Nov 27: the last town spot, town/spot.ts; the street not loaded),
  // his card (a tap on him, Dec 9) saying Continue: floor 1, "End run" under it asks first; Cancel keeps the run. Then End run ends it and
  // starts none (Eric, Dec 11: "We don't want it to actually like start a run for you. We just want it to end your current run"): you stay
  // in the lobby by the clerk, his card saying Start, End run greyed, the server holding no run.
  await page.reload();
  await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 40_000 });
  await expect(page.locator("canvas.town-canvas")).not.toHaveAttribute("data-ready", "1");
  const desk = await tapRoom(page, "keeper", "Clerk");
  await expect(desk.getByRole("button", { name: "Continue: floor 1" })).toBeEnabled({ timeout: 20_000 });
  await desk.getByRole("button", { name: "End run" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("End your run on floor 1?");
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
  await expect(desk.getByRole("button", { name: "Continue: floor 1" })).toBeVisible();
  await desk.getByRole("button", { name: "End run" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("You'll lose the tickets and items you have for this run.");
  await page.getByRole("alertdialog").getByRole("button", { name: "End run" }).click();
  await expect(desk.getByRole("button", { name: "Start", exact: true })).toBeEnabled({ timeout: 20_000 });
  await expect(desk.getByRole("button", { name: "End run" })).toBeDisabled();
  await expect(room(page)).toHaveAttribute("data-room", "tower");
  await expect(room(page)).not.toHaveAttribute("data-part", "top");
  expect(((await (await page.request.get("/api/tower")).json()) as { runs: { solo: unknown } }).runs.solo).toBeNull();
  // (Dec 9, Eric: walking out of the tower's main entrance shows the town's loading card and bar, as from the main menu, and loads the
  // town then; never before.) Out of the door: the card up and down once, saying the town's own lines, then the street.
  await expect(page.locator("canvas.town-canvas")).not.toHaveAttribute("data-ready", "1");
  await page.evaluate(() => Object.assign((window as any).__card, { ups: 0, downs: 0, lines: [], links: -1 }));
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__card.downs), { timeout: 90_000 }).toBe(1);
  const out = await page.evaluate(() => (window as any).__card);
  expect(out.ups, "the town's card came up").toBe(1);
  expect(out.lines, "its lines").toContain("Loading the town's pictures…");
  expect(out.lines.length, "and the rest of the town's load").toBeGreaterThan(5);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
});

test("a shared floor (audit 2, finding 1): every boss drawn from his own part: Sawyer's cut on Ginger's turn, its banner and words Sawyer's, the move list naming each boss", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  // (Every power banner as it's put on the page: who it names; and every boss's words: by whose part or figure they show.)
  await page.addInitScript(() => {
    const w = window as any;
    w.__banners = [];
    w.__words = [];
    new MutationObserver(() => {
      for (const b of document.querySelectorAll(".power-cut[aria-label]")) {
        const l = b.getAttribute("aria-label")!;
        if (!w.__banners.includes(l)) w.__banners.push(l);
      }
      for (const b of document.querySelectorAll(".tw-bar .bc-bubble[aria-label], .tw-side .bc-bubble[aria-label]")) {
        const l = `${b.closest("[data-boss]")?.getAttribute("data-boss")}|${b.getAttribute("aria-label")}`;
        if (!w.__words.includes(l)) w.__words.push(l);
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await intoTower(page, "&power=cuts");
  // A run on floor 2, Ginger then Sawyer (the deal set in the local database: a floor of two from the server's own deal is random).
  // (From the page, as the app asks: its own session.)
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  await localSql(page, "UPDATE tower_runs SET floor = 2, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["gingerbread", "sawyer"]], deck: [], decks: 1 }), made.user);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Continue: floor 2" }).click();
  await floorThenMatch(page, 2, 2);
  // Your moves until Sawyer's cut stands on Ginger's turn (she's to move: the view's top level is hers, his cut only in his part).
  const turn = () =>
    page.evaluate(() => {
      const b = (window as any).match?.boss;
      const side = b?.side;
      return { play: (window as any).match?.phase?.kind === "play", toMove: side?.bosses[side.toMove]?.id ?? null, cut: side?.bosses.find((x: any) => x.id === "sawyer")?.powers?.cut ?? null, topCut: b?.powers?.cut ?? null };
    });
  let at = await turn();
  for (let i = 0; i < 10 && !(at.play && at.toMove === "gingerbread" && at.cut); i++) {
    await playQuiet(page, A_MOVE);
    await expect.poll(async () => (at = await turn()).play, { timeout: 90_000 }).toBe(true);
  }
  expect(at.toMove).toBe("gingerbread");
  expect(at.topCut).toBeNull();
  // His cut drawn on her turn, once.
  const cut = `${at.cut.a}-${at.cut.b}`;
  await expect(page.locator(".sw-cut")).toHaveCount(1);
  await expect(page.locator(".sw-cut")).toHaveAttribute("data-cut", cut);
  // The banner of his cut named him, never her.
  const banners: string[] = await page.evaluate(() => (window as any).__banners);
  expect(banners.some((l) => l.startsWith("Sawyer: SAW CUT!"))).toBe(true);
  expect(banners.filter((l) => l.includes("SAW CUT") && !l.startsWith("Sawyer"))).toEqual([]);
  // His power's words by his own part of the bar (a computer's: over his own figure), never hers (characters/sawyer.ts, `power`).
  const his = SAWYER_LINES.power!;
  const words: string[] = await page.evaluate(() => (window as any).__words);
  expect(words.filter((l) => his.includes(l.split("|")[1]!)).length).toBeGreaterThan(0);
  expect(words.filter((l) => his.includes(l.split("|")[1]!) && l.split("|")[0] !== "sawyer")).toEqual([]);
  // The move list: each of the side's moves by the boss who made it, in turn (Ginger, Sawyer, Ginger…).
  const said = await page.locator(".mv-row.mv-boss").evaluateAll((rows) => rows.map((r) => r.getAttribute("aria-label")!.replace(/^\S+ /, "").split(":")[0]));
  expect(said.length).toBeGreaterThan(1);
  said.forEach((name, i) => expect(name, `the side's move ${i + 1}`).toBe(i % 2 ? "Sawyer" : "Ginger"));
  // (The still for Eric: his cut on her turn.)
  await still(page, "shared-floor");
});

test("a shared floor of Babur and Wrangler (Eric, Nov 20): Babur's pump in his part of the split bar, his balloon on it; Wrangler's meter empty and dimmed, no showdown in the tower", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  // (The showdown's test switch fills Wrangler's meter from turn 2 anywhere else: on a tower floor it stays empty.)
  await intoTower(page, "&power=showdown");
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  await localSql(page, "UPDATE tower_runs SET floor = 2, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["tiger", "pig"]], deck: [], decks: 1 }), made.user);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Continue: floor 2" }).click();
  await floorThenMatch(page, 2, 2);
  // Babur's pump: a phone's in his own card of the split bar, inside it (Nov 21's accordion: where a lone bar has it, so a folded window
  // may leave it out of sight); a computer's beside his figure by the board, clear of it. One.
  const desk = test.info().project.name === "desktop";
  const holder = page.locator(desk ? '.tw-side-fig[data-boss="tiger"]' : '.tw-part[data-boss="tiger"] .tw-bcard');
  const pump = holder.locator(".tg-pump-slot");
  await expect(pump).toHaveAttribute("data-place", "tower");
  await expect(page.locator(".tg-pump")).toHaveCount(1);
  const inside = async () => {
    const b = (await pump.boundingBox())!;
    const a = desk ? { x: 0, y: 0, ...page.viewportSize()! } : (await holder.boundingBox())!;
    const ok = b.width > 30 && b.x >= a.x - 0.5 && b.y >= a.y - 0.5 && b.x + b.width <= a.x + a.width + 0.5 && b.y + b.height <= a.y + a.height + 0.5;
    const board = (await page.locator(".board-wrap").first().boundingBox())!;
    return ok && (!desk || b.x + b.width <= board.x);
  };
  expect(await inside()).toBe(true);
  // Wrangler's meter: on the bar, empty and dimmed, saying why.
  const meter = page.locator('.tw-part[data-boss="pig"] .rage-meter');
  const off = async () => {
    await expect(meter).toHaveAttribute("data-ult-off", "");
    await expect(meter).toHaveClass(/paused/);
    await expect(meter).toHaveAttribute("aria-valuenow", "0");
    await expect(meter).toHaveAttribute("aria-label", "Rage: no ultimate in the Battle Tower");
  };
  await off();
  // A few moves: a balloon goes on his pump as his turn begins; Wrangler's meter never fills and no showdown comes.
  const pig = () => page.evaluate(() => (window as any).match.boss.side.bosses.find((b: any) => b.id === "pig").powers);
  let balloon = "";
  for (let n = 1; n <= 4 && !balloon; n++) {
    await playQuiet(page, A_MOVE);
    await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === n, { timeout: 90_000 }).toBe(true);
    balloon = (await pump.getAttribute("data-balloon")) ?? "";
    const p = await pig();
    expect(p.ultAt).toBeNull();
    expect(p.noUlt).toBe(true);
    await off();
  }
  expect(balloon, "a balloon on Babur's pump").not.toBe("");
  expect(await inside()).toBe(true);
  await still(page, "shared-floor-babur-wrangler");
});

test("a floor of three (Eric, Nov 22: \"they only ult once each at most\"): Big Boy's one Big Bounce, then his meter stays empty and dimmed, saying so", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  // (?power=bounce: Big Boy, first in turn order, warned at his turn change on your 4th turn, the Bounce after your 4th move.)
  await intoTower(page, "&power=bounce");
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  await localSql(page, "UPDATE tower_runs SET floor = 4, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["grex", "hollow"], ["tiger", "pig"], ["bigboy", "gingerbread", "clown"]], deck: [], decks: 1 }), made.user);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Continue: floor 4" }).click();
  await floorThenMatch(page, 4, 3);
  const caps = await page.evaluate(() => (window as any).match.boss.side.bosses.map((b: any) => `${b.id}:${b.powers.ultMax}`));
  expect(caps).toEqual([`bigboy:${BATTLE_TOWER.ultsOnFloorOf[3]}`, `gingerbread:${BATTLE_TOWER.ultsOnFloorOf[3]}`, `clown:${BATTLE_TOWER.ultsOnFloorOf[3]}`]);
  const big = () => page.evaluate(() => (window as any).match.boss.side.bosses.find((b: any) => b.id === "bigboy").powers);
  const meter = page.locator('.tw-part[data-boss="bigboy"] .rage-meter');
  // Your moves until his Bounce has come and is over (it lasts its own turn), then one more: his meter empty, dimmed, never filling.
  let after = 0;
  for (let n = 1; n <= 8 && after < 2; n++) {
    await playQuiet(page, A_MOVE);
    await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === n, { timeout: 90_000 }).toBe(true);
    const p = await big();
    expect(p.ults).toBeLessThanOrEqual(1);
    if (p.ults !== 1 || p.ultAt !== null) continue;
    after++;
    expect(p.warned).toBe(false);
    await expect(meter).toHaveClass(/paused/);
    await expect(meter).toHaveAttribute("aria-valuenow", "0");
    await expect(meter).toHaveAttribute("aria-label", "Rage: no more ultimates on this floor");
  }
  expect(after, "his one Bounce came and two turns of yours after it").toBe(2);
  // (His part tapped open, as a player would to look: the spent meter in view.)
  const part = page.locator('.tw-part[data-boss="bigboy"]');
  if ((await part.getAttribute("aria-expanded")) !== "true") await part.click();
  await expect(part).toHaveAttribute("aria-expanded", "true");
  await expect(meter).toBeVisible();
  await page.waitForTimeout(400);
  await still(page, "floor-of-three-one-ult");
});

test("a floor of Alfil and Big Boy (Eric, Dec 10: \"elephant ulted and didnt even do the animation\"): the Mammoth Slam plays its own screen as in his own fight (the banner, the shake, the pieces flying); a computer's two stand front right and back left, trading places each turn", async ({ page }) => {
  test.setTimeout(6 * 60_000);
  const desk = test.info().project.name === "desktop";
  // (?power=slam: Alfil's meter full from turn 2; the Slam at the start of his own turn, Big Boy's tower step in the same turn change.)
  await intoTower(page, "&power=slam");
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  await localSql(page, "UPDATE tower_runs SET floor = 3, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["grex", "hollow"], ["bigboy", "alfil"]], deck: [], decks: 1 }), made.user);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Continue: floor 3" }).click();
  await floorThenMatch(page, 3, 2);
  const seen = await watchFor(page, {
    banner: { selector: ".fight-banner", text: /MAMMOTH SLAM!/ },
    shake: { selector: ".board-area.pw-crash" },
    fly: { selector: '.al-layer[data-slam="fly"] piece.al-piece' },
    // (A computer's: his own figure beside the board plays his Slam in place, as a lone boss's does: "he didnt do the slam".)
    ...(desk ? { cast: { selector: '.tw-side-fig[data-boss="alfil"] canvas[data-frame^="mammothSlam:"]' } } : {}),
  });
  // (As the banner first shows: the pieces your side has drawn on the board, and the position with the lifted ones gone. Eric: "when it
  // did the pieces were already gone": they stand on their squares until they fly.)
  await page.evaluate((sel) => {
    const w = window as any;
    const obs = new MutationObserver(() => {
      if (w.__atBanner || ![...document.querySelectorAll(".fight-banner")].some((e) => /MAMMOTH SLAM!/.test(e.textContent ?? ""))) return;
      const b = w.match.boss;
      const color = b.crowdSide === "w" ? "white" : "black";
      const part = b.side.bosses.find((x: any) => x.id === "alfil");
      w.__atBanner = { drawn: document.querySelectorAll(`${sel}.${color}:not(.ghost):not(.fading)`).length, fen: b.board.fen, crowd: b.crowdSide, lifted: part.powers.slam?.pieces.length ?? -1 };
      obs.disconnect();
    });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true });
  }, BOARD_SEL.piece);
  const alfil = () => page.evaluate(() => (window as any).match.boss.side.bosses.find((b: any) => b.id === "alfil").powers);
  // (A computer's: each figure's feet (his slot) and his body's right edge against the board's left edge, as your turn shows them.)
  const places = () =>
    page.evaluate(() => {
      const board = document.querySelector(".board-row .board-wrap")!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>(".tw-side .tw-side-fig")].map((e) => ({
        id: e.dataset.boss!,
        front: e.classList.contains("tw-to-move"),
        x: Math.round(e.getBoundingClientRect().left),
        scale: parseFloat(e.style.getPropertyValue("--tt-scale")),
        over: Math.round(e.querySelector(".tw-side-body")!.getBoundingClientRect().right - board.left),
      }));
    });
  const fronts: string[] = [];
  let spots: number[] | null = null;
  for (let n = 1; n <= 8 && !(await alfil()).ults; n++) {
    await playQuiet(page, A_MOVE);
    await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === n, { timeout: 90_000 }).toBe(true);
    if (!desk) continue;
    // Two (Eric, Dec 10): the boss to move front and on the right, full size; the other behind him on the left, smaller; the same two
    // places every turn, the two trading them; the front one's body no further over the board than a lone boss's `over` (0.05 of it).
    await page.waitForTimeout(800);
    const p = await places();
    const front = p.find((x) => x.front)!;
    const back = p.find((x) => !x.front)!;
    expect(front.x, "the front boss right of the back one").toBeGreaterThan(back.x);
    expect(front.scale).toBeCloseTo(1, 2);
    expect(back.scale).toBeLessThan(0.7);
    expect(front.over, "the front boss's body hardly over the board").toBeLessThanOrEqual(Math.ceil(0.05 * (await page.locator(".board-row .board-wrap").boundingBox())!.width));
    spots ??= [front.x, back.x];
    expect([front.x, back.x]).toEqual(spots);
    fronts.push(front.id);
  }
  expect((await alfil()).ults, "the Slam came").toBe(1);
  // The Slam's own screen played: his banner, the board's shake as he crashes, your pieces flying up.
  expect(await seen.seen()).toEqual({ banner: true, shake: true, fly: true, ...(desk ? { cast: true } : {}) });
  const at = await page.evaluate(() => (window as any).__atBanner);
  const yours = (fen: string, c: string) => [...fen.split(" ")[0]!].filter((ch) => /[a-z]/i.test(ch) && (c === "w" ? ch === ch.toUpperCase() : ch === ch.toLowerCase())).length;
  expect(at.lifted).toBeGreaterThan(0);
  expect(at.drawn, "the lifted pieces still on their squares as the banner shows").toBe(yours(at.fen, at.crowd) + at.lifted);
  if (desk) expect(new Set(fronts.slice(0, 2)).size, `the two took turns in front: ${fronts.join(", ")}`).toBe(2);
  await still(page, "two-bosses-slam");
});

test("a shared floor of Puddles and Babur (Eric, Nov 20: one boss adds pieces, the first in turn order): Babur's pump stays in his part, greyed and tagged OFF, never a balloon; Puddles, first, keeps his; every part's words inside its outline", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await intoTower(page);
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  // (Puddles moves first, so his Watering grows pieces as ever; Babur's balloons are off. BATTLE_TOWER.addsPieces.)
  await localSql(page, "UPDATE tower_runs SET floor = 2, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["gardener", "tiger"]], deck: [], decks: 1 }), made.user);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Continue: floor 2" }).click();
  await floorThenMatch(page, 2, 2);
  // (Eric, Nov 20: the name, level and seed meter inside the part's outline, within 1 px. Nov 21's accordion: a folded part is a window
  // onto his card's left side by design, so the open part's card, whole inside its outline.)
  await expect(page.locator('.tw-part[data-boss="gardener"] .seed-meter')).toBeVisible();
  const spill = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".tw-bar .tw-part.tw-part-open")].flatMap((part) => {
        const a = part.getBoundingClientRect();
        // (The box inside the 3 px outline: its border is part's own, clientLeft/clientWidth.)
        const left = a.left + part.clientLeft;
        const right = left + part.clientWidth;
        return [...part.querySelectorAll<HTMLElement>(".boss-main, .boss-main *")]
          .filter((c) => {
            const b = c.getBoundingClientRect();
            return b.width > 0 && (b.left < left - 1 || b.right > right + 1);
          })
          .map((c) => `${part.dataset.boss}: ${c.className || c.tagName}`);
      }),
    );
  expect(await spill()).toEqual([]);
  const desk = test.info().project.name === "desktop";
  const pump = page.locator(desk ? '.tw-side-fig[data-boss="tiger"] .tg-pump-slot' : '.tw-part[data-boss="tiger"] .tg-pump-slot');
  const off = async () => {
    await expect(pump).toHaveAttribute("data-off", "");
    await expect(pump).toHaveAttribute("aria-label", "Balloons: off on this floor");
    await expect(pump).toHaveAttribute("data-balloon", "");
    await expect(pump.locator(".tg-off-tag")).toHaveText("OFF");
    expect(await pump.locator(".tg-pump").evaluate((el) => getComputedStyle(el).filter)).toContain("grayscale");
  };
  await expect(page.locator(".tg-pump")).toHaveCount(1);
  await off();
  // (Puddles is the primary: his seed meter as ever, no "no pieces" in its label.)
  await expect(page.locator('.tw-part[data-boss="gardener"] .seed-meter')).toHaveAttribute("aria-label", /^Seeds \d+ of \d+$/);
  const powers = () => page.evaluate(() => Object.fromEntries((window as any).match.boss.side.bosses.map((b: any) => [b.id, { noAdd: !!b.powers.noAdd, placed: b.powers.balloons?.placed ?? 0 }])));
  // (Two of your moves: Babur's turn comes and goes with nothing on his pump.)
  for (let n = 1; n <= 2; n++) {
    await playQuiet(page, A_MOVE);
    await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === n, { timeout: 90_000 }).toBe(true);
    await off();
  }
  expect(await powers()).toEqual({ gardener: { noAdd: false, placed: 0 }, tiger: { noAdd: true, placed: 0 } });
  await still(page, "shared-floor-primary-off");
});

test("a shared floor's moments (Eric, Nov 21): every boss drawn through the God King's move and strike; a boss's own moment draws him once; nobody dimmed; the screen never scrolls", async ({ page }) => {
  test.setTimeout(6 * 60_000);
  const desk = test.info().project.name === "desktop";
  // (Every frame a moment plays: each boss's figure, as the screen draws it (a computer's beside the board, a phone's in his part of the
  // bar). Never one missing, the caster's own steps out only while the moment draws him elsewhere, as alone (`.tw-casting`); never dimmed.)
  await page.addInitScript((computer: boolean) => {
    const w = window as any;
    w.__seen = { king: 0, moment: 0, elsewhere: 0 };
    w.__bad = [];
    const note = (s: string) => w.__bad.length < 20 && !w.__bad.includes(s) && w.__bad.push(s);
    const tick = () => {
      const king = document.querySelector(".king-summon, .king-command");
      const moment = document.querySelector(".power-moment:not(.pm-stay)");
      const holders = [...document.querySelectorAll<HTMLElement>(computer ? ".tw-side .tw-side-fig" : ".tw-bar .tw-part")];
      if (holders.length) {
        for (const h of holders) {
          for (let e: HTMLElement | null = h; e && !e.classList.contains("screen"); e = e.parentElement) {
            const cs = getComputedStyle(e);
            if (parseFloat(cs.opacity) < 0.99 || cs.filter.includes("grayscale")) note(`${h.dataset.boss}: dimmed (${e.className})`);
          }
        }
      }
      if (king || moment) {
        if (king) w.__seen.king++;
        if (moment) w.__seen.moment++;
        // (Drawn elsewhere: on a computer while the moment draws him on the board; on a phone for every moment he casts.)
        const elsewhere = !!moment && (computer ? !!document.querySelector(".power-moment .boss-moment, .power-moment.pm-fullmoon") : true);
        if (elsewhere && document.querySelector(".tw-casting")) w.__seen.elsewhere++;
        for (const h of holders) {
          const box = h.querySelector<HTMLElement>(".tw-fig-box");
          const r = box?.getBoundingClientRect();
          const on = !!box && !!r && r.width > 2 && r.height > 2 && box.checkVisibility({ visibilityProperty: true, opacityProperty: true });
          const casting = h.classList.contains("tw-casting");
          if (casting && elsewhere && on) note(`${h.dataset.boss}: drawn twice (${moment?.className})`);
          if (!(casting && elsewhere) && !on) note(`${h.dataset.boss}: missing (${(king ?? moment)!.className})`);
        }
        if (holders.length < 2) note(`${holders.length} figures (${(king ?? moment)!.className})`);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, desk);
  // (Grex's Roman candle at once (?power=candle): on a computer he steps onto the board for it, on a phone to its corner.)
  await intoTower(page, "&power=candle");
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  await localSql(page, "UPDATE tower_runs SET floor = 2, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["grex", "folio"]], deck: [], decks: 1 }), made.user);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Continue: floor 2" }).click();
  await floorThenMatch(page, 2, 2);
  // Your moves, the God King's move on the 2nd and his strike on the 3rd, until both have played and Grex's candle has.
  const seen = () => page.evaluate(() => (window as any).__seen as { king: number; moment: number; elsewhere: number });
  const king = page.getByRole("button", { name: /God King: tap to summon/ });
  for (let n = 1; n <= 6; n++) {
    await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
    if (n === 2 || n === 3) {
      await expect(page.locator(".gk-bubble")).toHaveCount(0, { timeout: 20_000 });
      await king.click();
      await page.getByRole("menuitem", { name: n === 2 ? /move/i : /Strike/ }).first().click();
      await expect.poll(async () => (await seen()).king, { timeout: 10_000 }).toBeGreaterThan(0);
      await expect(page.locator(".king-command, .king-summon")).toHaveCount(0, { timeout: 20_000 });
      if (n === 2) continue;
      await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
    }
    await playQuiet(page, A_MOVE);
    const s = await seen();
    if (n >= 3 && s.elsewhere > 0) break;
  }
  const s = await seen();
  expect(s.king, "the God King's moments seen").toBeGreaterThan(0);
  expect(s.elsewhere, "a moment drawing its caster elsewhere seen").toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as any).__bad)).toEqual([]);
  await still(page, "shared-floor-moments");
  // The screen never scrolls (eric.md, "Nothing hidden, nothing shifts"; Eric, Nov 21: "there's never supposed to be a scroll bar for
  // this"): the floor's split bar counted in the board's room, at every computer window, the dock in view. On a computer the bar is 89 px
  // and the board main's size and place (Eric, Nov 21: "Why would we make the board bigger? Shouldn't we be making the boss thing
  // bigger?"): main's boards measured at each window, its top under main's 61 px bar and title line, 103 px from the window's.
  const sizes: [number, number, number][] = desk ? [[1280, 800, 600], [1366, 768, 616], [1440, 900, 744], [1600, 900, 744], [1880, 1025, 872]] : [[page.viewportSize()!.width, page.viewportSize()!.height, 0]];
  for (const [w, h, side] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await expect
      .poll(
        () =>
          page.evaluate((desk) => {
            const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
            const [board, bar] = [r(".board-wrap"), r(".tw-bar")];
            return { y: document.documentElement.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - innerWidth, dock: Math.ceil(r(".boss-dock").bottom) <= innerHeight, ...(desk ? { board: [Math.round(board.width), Math.round(board.height), Math.round(board.top)], bar: Math.round(bar.height) } : {}) };
          }, desk),
        { message: `${w} x ${h}` },
      )
      .toEqual({ y: 0, x: 0, dock: true, ...(desk ? { board: [side, side, 103], bar: 89 } : {}) });
  }
});

test("the split bar as an accordion (Eric, Nov 21): the boss to move 75%, the others folded; a turn change slides; a tapped part opens and folds back; the board as on a lone boss's floor; a folded boss's words never cut by his window", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const desk = test.info().project.name === "desktop";
  const boardBox = async () => {
    const b = (await page.locator(".board-wrap").first().boundingBox())!;
    return [b.x, b.y, b.width, b.height].map((v) => Math.round(v));
  };
  // (The board's size and its gap under the boss bar: a phone's lone bar is a little taller than the split bar (main's: 99 px against 95),
  // so a floor of several draws the board that much higher; its size and its place under the bar are the lone floor's. A computer's two
  // bars are one height (89 px, Eric, Nov 21: "the bigger boss bar"), so its board is in the very same place.)
  const underBar = async () => {
    // (Both read in one evaluate, in the same frame, polled until both are on screen. Main's run on Nov 22 (db80512, desktop): a
    // visibility check, then one boundingBox at a time, found the board gone between the two (a render), and read null.)
    let got: { x: number; y: number; w: number; h: number; bar: number; gap: number } | null = null;
    await expect
      .poll(async () => {
        got = await page.evaluate(() => {
          const shown = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.getBoundingClientRect().width > 0);
          const [board, bar] = [shown(".board-wrap"), shown(".boss-bar")];
          if (!board || !bar) return null;
          const [b, r] = [board.getBoundingClientRect(), bar.getBoundingClientRect()];
          return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bar: Math.round(r.height), gap: Math.round(b.y - (r.y + r.height)) };
        });
        return got;
      }, { timeout: 10_000, message: "the board and the boss bar both on screen" })
      .not.toBeNull();
    return got!;
  };
  // A lone boss's floor (floor 1): the board's size and place. Left at once (free before your 2nd move).
  await intoTower(page);
  await (await tapRoom(page, "keeper", "Clerk")).getByRole("button", { name: "Start", exact: true }).click();
  await floorThenMatch(page, 1, 1);
  const lone = await underBar();
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("button", { name: "Leave the match" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
  await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 60_000 });
  // A floor of three (the deal set in the local database): Timber, Dash and Don Dough, in turn.
  const user = await page.evaluate(async () => (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string);
  await localSql(page, "UPDATE tower_runs SET floor = 4, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["grex", "hollow"], ["tiger", "pig"], ["timber", "dash", "zebra"]], deck: [], decks: 1 }), user);
  await (await tapRoom(page, "keeper", "Clerk")).getByRole("button", { name: "Continue: floor 4" }).click();
  await floorThenMatch(page, 4, 3);
  // Each part's share of the room inside the outlines (its client width), which is open, and whose turn it is.
  const parts = () =>
    page.evaluate(() => {
      const ps = [...document.querySelectorAll<HTMLElement>(".tw-bar .tw-part")];
      const sum = ps.reduce((a, p) => a + p.clientWidth, 0);
      const side = (window as any).match.boss.side;
      return { toMove: side.bosses[side.toMove].id as string, parts: ps.map((p) => ({ id: p.dataset.boss!, share: p.clientWidth / sum, open: p.getAttribute("aria-expanded") === "true", tag: !!p.querySelector(":scope > .tw-tag") })) };
    });
  // (Settled: the open part 75% (within 1%), the folded ones the rest, equal.)
  const settled = async (openId: string) =>
    expect
      .poll(async () => {
        const { parts: ps } = await parts();
        const open = ps.filter((p) => p.open);
        const folded = ps.filter((p) => !p.open);
        return open.length === 1 && open[0]!.id === openId && Math.abs(open[0]!.share - 0.75) < 0.01 && folded.every((p) => Math.abs(p.share - 0.125) < 0.01);
      }, { timeout: 5000, message: `${openId} open at 75%` })
      .toBe(true);
  let at = await parts();
  await settled(at.toMove);
  expect(at.parts.filter((p) => p.tag).map((p) => p.id)).toEqual([at.toMove]);
  const bar = await page.locator(".tw-bar").boundingBox();
  // The board's size and place under the bar as on the lone boss's floor; its place kept through every slide below (the bar's height
  // never changes).
  const under = await underBar();
  if (desk) {
    expect([lone.bar, under.bar], "the lone and the split bar's heights (px)").toEqual([89, 89]);
    expect(under).toEqual(lone);
  } else {
    expect({ ...under, y: 0, bar: 0, gap: 0 }).toEqual({ ...lone, y: 0, bar: 0, gap: 0 });
    expect(Math.abs(under.gap - lone.gap), "the board's gap under the bar (px, its rounding)").toBeLessThanOrEqual(1);
  }
  if (desk) {
    // The floor's title on a computer (Eric, Nov 21: "put it to the right above the moves black container"; Dec 7: "Battle Tower" larger,
    // "Floor 13" under it, the two hearts under that, the gear still there): at the top of the column right of the board, level with the
    // bar's top, from the Moves box's left edge to the gear's, all of it over the Moves box; the current floor, no total; the hearts in it.
    // Nothing between the bar and the board: only the 8 px gap every boss battle has.
    const col = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const [t, bar, board, mv, gear] = [".tw-col-title", ".tw-bar", ".board-wrap", ".mv-side", ".gm-tools .mm-more"].map(r) as [DOMRect, DOMRect, DOMRect, DOMRect, DOMRect];
      const words = [".tw-col-name", ".tw-col-floor"].map((s) => document.querySelector(s)!.textContent);
      return { words, hearts: document.querySelectorAll(".tw-col-title .tw-match-lives").length, line: document.querySelectorAll(".tw-strip-line").length, right: t.left >= board.right, top: Math.round(t.top - bar.top), left: Math.round(t.left - mv.left), beforeGear: t.right <= gear.left, over: t.bottom <= mv.top, gap: Math.round(board.top - bar.bottom) };
    });
    expect(col).toEqual({ words: ["Battle Tower", "Floor 4"], hearts: 1, line: 0, right: true, top: 0, left: 0, beforeGear: true, over: true, gap: 8 });
  }
  const board = await boardBox();
  // A turn change: the next boss to move opens, the last folds.
  const was = at.toMove;
  await playQuiet(page, A_MOVE);
  await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === 1, { timeout: 90_000 }).toBe(true);
  at = await parts();
  expect(at.toMove).not.toBe(was);
  await settled(at.toMove);
  expectSameBoxes(await boardBox(), board);
  // A folded part tapped: it opens, the boss to move folds (his TO MOVE tag stays); tapped again: back to the boss to move.
  const other = at.parts.find((p) => !p.open)!.id;
  await page.locator(`.tw-part[data-boss="${other}"]`).click();
  await settled(other);
  expect((await parts()).parts.filter((p) => p.tag).map((p) => p.id)).toEqual([at.toMove]);
  await page.locator(`.tw-part[data-boss="${other}"]`).click();
  await settled(at.toMove);
  // Tapped open again, then the turn changes: the new boss to move opens.
  await page.locator(`.tw-part[data-boss="${other}"]`).click();
  await settled(other);
  await playQuiet(page, A_MOVE);
  await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === 2, { timeout: 90_000 }).toBe(true);
  at = await parts();
  await settled(at.toMove);
  expectSameBoxes(await boardBox(), board);
  expectSameBoxes(await page.locator(".tw-bar").boundingBox(), bar);
  if (desk) return await still(page, "accordion");
  // A folded boss's words (a phone's): drawn over the bar beside his window, whole (no box around them cuts them), his part still folded.
  const quiet = at.parts.find((p) => !p.open)!.id;
  const line = "Tick tock, the clock is mine.";
  await page.evaluate(([t, who]) => (globalThis as { sayBoss?: (t: string, who?: string) => boolean }).sayBoss!(t, who), [line, quiet] as const);
  const bubble = page.locator(`.tw-part[data-boss="${quiet}"] .tw-say .bc-bubble[aria-label="${line}"]`);
  await expect(bubble).toBeVisible({ timeout: 10_000 });
  await expect(async () => {
    const cut = await bubble.evaluate((b) => {
      const r = b.getBoundingClientRect();
      const out: string[] = [];
      for (let e = b.parentElement; e && !e.classList.contains("screen"); e = e.parentElement) {
        const cs = getComputedStyle(e);
        const a = e.getBoundingClientRect();
        if ((cs.overflowX !== "visible" || cs.overflowY !== "visible") && (r.left < a.left - 0.5 || r.right > a.right + 0.5 || r.top < a.top - 0.5 || r.bottom > a.bottom + 0.5)) out.push(e.className);
      }
      const barBox = document.querySelector(".tw-bar")!.getBoundingClientRect();
      if (r.width < 40 || r.left < barBox.left - 0.5 || r.right > barBox.right + 0.5 || r.top < barBox.top - 0.5 || r.bottom > barBox.bottom + 0.5) out.push(`off the bar: ${JSON.stringify(r)}`);
      return out;
    });
    expect(cut).toEqual([]);
  }).toPass({ timeout: 5000 });
  expect((await parts()).parts.find((p) => p.id === quiet)!.open).toBe(false);
  await still(page, "accordion");
});

test("the split bar's slide on a slow phone (Eric, Nov 21's accordion): a part tapped open and folded back, its windows sliding 300 ms, stays within budget", { tag: ["@perf", "@phone-only"] }, async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough (the phone, slowed)");
  test.setTimeout(4 * 60_000);
  await page.addInitScript(instrument);
  await intoTower(page);
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  await localSql(page, "UPDATE tower_runs SET floor = 4, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["grex", "hollow"], ["tiger", "pig"], ["timber", "dash", "zebra"]], deck: [], decks: 1 }), made.user);
  await (await tapRoom(page, "keeper", "Clerk")).getByRole("button", { name: "Continue: floor 4" }).click();
  await floorThenMatch(page, 4, 3);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  // (Your turn, the bar at rest: a folded part tapped open, then folded back, three times; the frames through each slide.)
  const folded = page.locator(".tw-bar .tw-part:not(.tw-part-open)").first();
  const id = await folded.getAttribute("data-boss");
  const part = page.locator(`.tw-part[data-boss="${id}"]`);
  const dts: number[] = [];
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => ((window as any).__perf.frames = []));
    await part.click();
    await page.waitForTimeout(600);
    dts.push(...((await page.evaluate(() => (window as any).__perf.frames.splice(0))) as [number][]).map((x) => x[0]));
  }
  const s = frameStats(dts);
  console.log(`The split bar's slide (slowed phone): p95 ${s.p95} ms, ${Math.round(s.slow * 100)}% dropped (${Math.round(s.slow * s.n)} of ${s.n} over 20 ms), longest ${s.max} ms`);
  expect(s.p95, "95th percentile frame (ms)").toBeLessThan(50);
  expect(s.slow, "share of dropped frames").toBeLessThan(0.15);
});

test("a shared floor with Smudgy (Eric, Nov 21: \"it shows the rook when it's the giraffe's turn or your turn, not his turn\"): his hidden rook drawn a pawn whoever is to move", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  // (On every change to the page: a black rook drawn on the square where his rook hides is a leak, noted with whose turn the view says.)
  await page.addInitScript(() => {
    const w = window as any;
    w.__leaks = [];
    new MutationObserver(() => {
      const b = w.match?.boss;
      const sq = b?.side?.bosses?.find((x: any) => x.id === "smudgy")?.powers?.camo?.square;
      if (sq && document.querySelector(`.hb-board piece.black.rook[data-square="${sq}"]`)) w.__leaks.push(`${sq} on ${b.id}'s turn (${w.match?.phase?.kind})`);
    }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "data-square"] });
    // (Every frame of a boss's turn: whose, and what's drawn on the hidden square. A boss's turn can pass between two polls, so the
    // test reads this record, never waits to catch the turn live: Nov 22, main's run on d30c64b missed Grex's.)
    w.__bossTurns = [] as string[];
    const tick = () => {
      const m = w.match;
      const b = m?.boss;
      const sq = b?.side?.bosses?.find((x: any) => x.id === "smudgy")?.powers?.camo?.square;
      const el = sq ? document.querySelector(`.hb-board piece[data-square="${sq}"]`) : null;
      if (m?.phase?.kind === "boss" && b?.id && el) {
        const seen = `${b.id} ${el.classList.contains("white") ? "w" : "b"} ${["pawn", "rook"].find((r) => el.classList.contains(r)) ?? "other"}`;
        if (w.__bossTurns.at(-1) !== seen) w.__bossTurns.push(seen);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // ?paint=1: his rook hidden on d7 from the start (camo.ts). Floor 2: Grex, then Smudgy (the deal set in the local database).
  await intoTower(page, "&paint=1");
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  await localSql(page, "UPDATE tower_runs SET floor = 2, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["grex", "smudgy"]], deck: [], decks: 1 }), made.user);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Continue: floor 2" }).click();
  await floorThenMatch(page, 2, 2);
  // What the page draws on the hidden square, and whose turn the view's top level says.
  const look = () =>
    page.evaluate(() => {
      const m = (window as any).match;
      const b = m?.boss;
      const square: string | null = b?.side?.bosses?.find((x: any) => x.id === "smudgy")?.powers?.camo?.square ?? null;
      const el = square ? document.querySelector(`.hb-board piece[data-square="${square}"]`) : null;
      const role = el ? ["pawn", "rook"].find((r) => el.classList.contains(r)) ?? "other" : null;
      return { phase: m?.phase?.kind ?? null, focus: (b?.id ?? null) as string | null, square, drawn: el ? `${el.classList.contains("white") ? "w" : "b"} ${role}` : null };
    });
  // Your turn with Grex next (the view's top level his): a pawn on d7.
  let at = await look();
  await expect.poll(async () => ((at = await look()), at.phase === "play" && at.drawn !== null), { timeout: 20_000 }).toBe(true);
  expect(at).toMatchObject({ phase: "play", focus: "grex", square: "d7", drawn: "b pawn" });
  await still(page, "shared-smudgy-your-turn");
  // Your move; then Grex's turn: the hidden square still a pawn while he plays.
  await playQuiet(page, A_MOVE);
  const grexTurn = () => page.evaluate(() => ((window as any).__bossTurns as string[]).filter((t) => t.startsWith("grex ")));
  await expect.poll(async () => (await grexTurn()).length, { timeout: 60_000 }).toBeGreaterThan(0);
  expect(await grexTurn()).toEqual(["grex b pawn"]);
  await still(page, "shared-smudgy-his-turn");
  // Back to you, Smudgy next: the same.
  await expect.poll(async () => ((at = await look()), at.phase === "play" && at.focus === "smudgy" && at.drawn !== null), { timeout: 60_000 }).toBe(true);
  expect(at.drawn).toBe("b pawn");
  // (No frame drew his rook on its square.)
  expect(await page.evaluate(() => (window as any).__leaks)).toEqual([]);
});

test("Moo & Moon's Full Moon on a shared floor (Eric, Nov 22: \"the cow didn't get his repaint ... it just didn't keep that persistently\"): his figure in the split bar (a computer's beside the board) powered up, gold, folded and open, as a lone bar's", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const desk = test.info().project.name === "desktop";
  // (?power=fullmoon: his Full Moon as soon as it can come. Floor 2: Moo, then Ginger.)
  await intoTower(page, "&power=fullmoon");
  const made = await page.evaluate(async () => {
    const run = await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    const me = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    return { ok: run.ok, user: me.user.id as string };
  });
  expect(made.ok).toBe(true);
  await localSql(page, "UPDATE tower_runs SET floor = 2, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["moo", "gingerbread"]], deck: [], decks: 1 }), made.user);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: "Continue: floor 2" }).click();
  await floorThenMatch(page, 2, 2);
  // His figure's powered-up gold (the lemon of his fur, #fbe53c, which his own colors never have: moo.spec.ts), his part open or not.
  const look = () =>
    page.evaluate((computer) => {
      const m = (window as any).match;
      const part = document.querySelector<HTMLElement>('.tw-part[data-boss="moo"]');
      const cv = document.querySelector<HTMLCanvasElement>(computer ? '.tw-side-fig[data-boss="moo"] canvas' : '.tw-part[data-boss="moo"] canvas');
      let gold = -1;
      if (cv) {
        const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
        gold = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] === 251 && d[i + 1] === 229 && d[i + 2] === 60 && d[i + 3]! > 0) gold++;
      }
      const moo = m?.boss?.side?.bosses?.find((b: any) => b.id === "moo");
      return { phase: m?.phase?.kind ?? null, full: !!moo?.powers?.fullMoon, open: part?.getAttribute("aria-expanded") === "true", gold };
    }, desk);
  expect((await look()).gold, "himself before it").toBe(0);
  // Your moves until his Full Moon is on and it's your turn again (the transformation played while he thought).
  let at = await look();
  for (let n = 0; n < 10 && !(at.full && at.phase === "play"); n++) {
    await playQuiet(page, A_MOVE);
    await expect.poll(async () => ((at = await look()), at.phase === "play"), { timeout: 90_000 }).toBe(true);
  }
  expect(at.full, "his Full Moon came").toBe(true);
  // (Ginger to move: his part folded.)
  await expect.poll(async () => ((at = await look()), at.gold), { timeout: 10_000 }).toBeGreaterThan(100);
  expect(at.open).toBe(false);
  await still(page, "moo-full-moon-folded");
  if (!desk) {
    // Tapped open: the same.
    await page.locator('.tw-part[data-boss="moo"]').click();
    await expect.poll(async () => ((at = await look()), at.open && at.gold > 100), { timeout: 10_000 }).toBe(true);
    await page.waitForTimeout(400);
    await still(page, "moo-full-moon-open");
  }
});

test("memory across two floors on a slowed phone (Eric, Nov 27: the game reloaded itself after a floor, twice): the battle holds none of the town, and back in the tower the street isn't loaded again", { tag: ["@perf", "@phone-only"] }, async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("HeapProfiler.enable");
  let loads = 0;
  page.on("load", () => loads++);
  await page.addInitScript(memProbe);
  type Row = { at: string; heapMB: number; canvasMB: number; bitmapMB: number; imageMB: number; textureMB: number; engines: number; townLoads: number };
  const rows: Row[] = [];
  /** What's alive after a forced collection: the JS heap, live canvases, ImageBitmaps, decoded images, WebGL textures, Stockfish workers. */
  const measure = async (at: string) => {
    for (let i = 0; i < 2; i++) (await cdp.send("HeapProfiler.collectGarbage"), await page.waitForTimeout(300));
    const heap = (await cdp.send("Runtime.getHeapUsage")) as { usedSize: number };
    const m = await page.evaluate(() => (window as any).__mem());
    const engines = page.workers().filter((w) => w.url().includes("stockfish")).length;
    rows.push({ at, heapMB: Math.round(heap.usedSize / 1e5) / 10, canvasMB: m.canvasMB, bitmapMB: m.bitmapMB, imageMB: m.imageMB, textureMB: m.textureMB, engines, townLoads: await page.evaluate(() => (window as any).__townLoads ?? 0) });
    return rows.at(-1)!;
  };
  await asAdmin(page);
  await asSignedIn(page, "tower");
  await intoTower(page);
  const town = await measure("tower lobby (street loaded)");
  const run = await page.evaluate(async () => {
    await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
    return ((await (await fetch("/api/me", { credentials: "same-origin" })).json()) as { user: { id: string } }).user.id;
  });
  // (The Stranger first, his storm's big sheets, then Big Boy: Eric's two floors.)
  await localSql(page, "UPDATE tower_runs SET floor = 1, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["stranger"]], deck: [], decks: 1 }), run);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: /^(Start|Continue)/ }).first().click();
  for (const n of [1, 2]) {
    await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
    const fight = await measure(`floor ${n}'s battle`);
    // (None of the town is kept through the battle: its pictures were some 230 MB of canvases before Nov 27.)
    expect(fight.canvasMB, `floor ${n}: no town in the battle`).toBeLessThan(40);
    await page.getByRole("button", { name: "Win this match (testing)" }).click();
    await playQuiet(page, A_MOVE);
    const won = page.locator('[data-tower-result="won"]');
    await won.getByRole("button", { name: "Back to the Battle Tower" }).click({ timeout: 120_000 });
    await expect.poll(async () => (await floorNow(page))?.mode ?? null, { timeout: 90_000 }).toBe("won");
    for (const k of ["ArrowLeft", "ArrowUp", "ArrowRight"]) (await page.keyboard.down(k), await page.waitForTimeout(1200), await page.keyboard.up(k));
    const back = await measure(`floor ${n}'s room, walked`);
    // (Back in the tower: the room alone, never the street's pictures (290 MB of textures, 170 MB of kept pages before), nor Stockfish.)
    expect(back.canvasMB + back.bitmapMB + back.textureMB, `floor ${n}: the room alone`).toBeLessThan(80);
    expect(back.engines, "no Stockfish in the town").toBe(0);
    expect(back.townLoads, "the street loaded once").toBe(1);
    if (n === 2) break;
    await localSql(page, "UPDATE tower_runs SET met = json_set(met, '$.floors[1]', json(?)) WHERE user_id = ? AND status = 'open'", JSON.stringify(["bigboy"]), run);
    const lift = await tapRoom(page, "pass", "Elevator", "top");
    await lift.getByRole("button", { name: "Up to floor 2" }).click();
  }
  expect(loads, "no page reload").toBe(1);
  console.log(`town ${JSON.stringify(town)}\n${rows.map((r) => JSON.stringify(r)).join("\n")}`);
});

test("the piece items (Dec 5, the seal's shop, step 2): the item you carry goes into your floor, greyed in the top line with what it waits for (every word whole at 360 px); as your turn begins it lands (its banner, the piece dropping onto a square its rule allows), lit, and the server uses it once; left free before your 2nd move, it's yours again; each item", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(8 * 60_000);
  // (?item=1: the floor starts after 1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.Nf3 Nf6, your e-pawn gone and b1 and g1 empty, and each item's own
  // rule (the Bishop's move 10 and 2 pawns down, the Knight's move 12 and 2 pawns down) holds at once, so each lands as your first turn
  // begins. The chip still says what the item waits for at your move 0: its move first.)
  await intoTower(page, "&item=1");
  const uid = await pageAccountId(page);
  // (`waits`: every word the chip can say while it waits, one condition at a time: its move, then 2 pawns down. The review of #1283.)
  const ITEMS = [
    { id: "reinforcement-bishop", piece: "B", ranks: [1], wait: "Wait: move 11", waits: ["Wait: move 11", "Wait: 2 pawns down"] },
    { id: "comeback-knight", piece: "N", ranks: [1, 2, 3, 4], wait: "Wait: move 13", waits: ["Wait: move 13", "Wait: 2 pawns down"] },
    { id: "extra-pawn", piece: "P", ranks: [3], wait: "Wait: a pawn lost", waits: ["Wait: a pawn lost"] },
  ] as const;
  const held = async (id: string) => (await localSql<{ n: number }>(page, "SELECT n FROM tower_items WHERE user_id = ? AND item = ?", uid, id))[0]?.n ?? 0;
  for (const it of ITEMS) {
    const name = TOWER_SHOP.items[it.id].name;
    // (Leaving a match puts the address back to "/", its test switches with it: a reload brings you back to the tower's lobby, ?item=1 on.)
    if (it !== ITEMS[0]) {
      await page.goto("/town?debug&pace=quick&sky=day&item=1");
      await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 40_000 });
      await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    }
    // (This item alone in your hands: the one before it, given back by its free leave, put down.)
    await localSql(page, "UPDATE tower_items SET n = 0 WHERE user_id = ?", uid);
    await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, ?, 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid, it.id);
    // (Recorded from before the floor begins, every change: the chip's states in order, its words, the banner, the drop.)
    await page.evaluate(() => {
      const w = window as any;
      w.__item = { chip: [] as string[], words: [] as string[], banner: "", drop: false };
      const look = () => {
        const chip = document.querySelector(".tw-strip .ti-chip");
        const state = chip?.getAttribute("data-landed") ?? "";
        if (state && w.__item.chip.at(-1) !== state) w.__item.chip.push(state);
        const words = chip?.getAttribute("aria-label") ?? "";
        if (words && w.__item.words.at(-1) !== words) w.__item.words.push(words);
        const b = document.querySelector(".pm-item .fight-banner");
        if (b && !w.__item.banner) {
          w.__item.banner = b.getAttribute("aria-label") ?? "";
          w.__item.chipAtBanner = state;
        }
        // (The board while the piece falls: the piece not on it yet.)
        if (document.querySelector("[data-item-drop]") && w.__item.dropBoard === undefined) w.__item.dropBoard = w.match?.phase?.board?.fen ?? null;
        if (document.querySelector("[data-item-drop]")) w.__item.drop = true;
      };
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    const clerk = await tapRoom(page, "keeper", "Clerk");
    await clerk.getByRole("button", { name: /^(Start|Continue: floor 1)$/ }).click();
    await floorThenMatch(page, 1, 1);
    // (Lit, on a square its rule allows; the chip greyed with when it lands from the floor's first frame, then lit.)
    const chip = page.locator(".tw-strip .ti-chip");
    await expect(chip).toHaveAttribute("data-landed", "1");
    await expect(chip).toHaveAttribute("data-tower-item", it.id);
    const seen = await page.evaluate(() => (window as any).__item);
    expect(seen.chip, it.id).toEqual(["0", "1"]);
    expect(seen.words, it.id).toEqual([`${name}: ${it.wait}`, `${name}: landed`]);
    expect(seen.banner, it.id).toBe(`Tower item: ${name.toUpperCase()}! ${{ "extra-pawn": "A pawn joins your side", "reinforcement-bishop": "A bishop joins your back rank", "comeback-knight": "A knight joins your side" }[it.id]}`);
    expect(seen.drop, it.id).toBe(true);
    // (Greyed under its banner: the chip lights as the piece comes down, never as the rules' state changes.)
    expect(seen.chipAtBanner, it.id).toBe("0");
    const landed = await page.evaluate(() => (window as any).match.boss.towerItems[0].landed);
    expect(it.ranks, it.id).toContain(Number(landed.square[1]));
    const board = (await fen(page))!.split(" ")[0]!.split("/");
    expect(board[8 - Number(landed.square[1])]!.replace(/\d/g, (d: string) => ".".repeat(Number(d)))[landed.square.charCodeAt(0) - 97], it.id).toBe(it.piece);
    // (Used once on the server, as it landed.)
    await expect.poll(() => held(it.id), { timeout: 20_000 }).toBe(0);
    await still(page, `item-${it.id}-landed`);
    // (Every word it can say while it waits, at the smallest key size (360 x 640), whole on its line and clear of the hearts: LESSONS,
    // "Cut names that lost their chips". The words go into the chip's own text one at a time, and back. The Bishop's "Reinforcement
    // Bishop · Wait: 2 pawns down" is the widest of all.)
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: 360, height: 640 });
    await page.waitForTimeout(400);
    const fits = await page.evaluate((waits: readonly string[]) => {
      const chip = document.querySelector(".tw-strip .ti-chip")!;
      const words = chip.querySelector(".ti-words") as HTMLElement;
      const text = chip.querySelector(".ti-wait")!.firstChild as Text;
      const was = text.data;
      const h = document.querySelector(".tw-strip-lives")?.getBoundingClientRect();
      const out = waits.map((wait) => {
        text.data = wait;
        const r = chip.getBoundingClientRect();
        return { wait, cut: words.scrollWidth - words.clientWidth, hearts: !!h && r.left < h.right && r.right > h.left && r.top < h.bottom && r.bottom > h.top, px: `${Math.round(r.width)} of ${chip.parentElement!.clientWidth}` };
      });
      text.data = was;
      return out;
    }, it.waits);
    await page.setViewportSize(size);
    console.log(`${it.id} at 360 x 640: ${JSON.stringify(fits)}`);
    expect(fits.map(({ px: _px, ...f }) => f), it.id).toEqual(it.waits.map((wait) => ({ wait, cut: 0, hearts: false })));
    // (Left before your 2nd move: free, as if the floor never began: the item its landing used is yours again, to land again on the
    // replay. The review of #1283, finding 5.)
    await page.getByRole("button", { name: "Match options" }).click();
    await page.getByRole("button", { name: "Leave the match" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
    await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 60_000 });
    await expect.poll(() => held(it.id), { timeout: 20_000 }).toBe(1);
  }
});

test("the Dice Block (Dec 6): carried into a floor, rolled from the God King's menu (his commands, then Items: Roll); a piece face tumbles, lands flat, the face square to you (Eric, Dec 9), and drops its piece, and your turn begins again with the roll used once on the server and Roll greyed; a boss move's reel stops on it and, on a floor of two (Eric's, Dec 9), the move plays on the board as its boss plays it (Ginger's bolt and ice), and his frozen piece neither moves nor is taken while it's held", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(8 * 60_000);
  // (?item=1: the floor starts a pawn down (1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.Nf3 Nf6), so every face can land; ?dice=pawn comes up a pawn.)
  await intoTower(page, "&item=1&dice=pawn");
  const uid = await pageAccountId(page);
  const held = async () => (await localSql<{ n: number }>(page, "SELECT n FROM tower_items WHERE user_id = ? AND item = 'dice-block'", uid))[0]?.n ?? 0;
  const carry = async () => {
    await localSql(page, "UPDATE tower_items SET n = 0 WHERE user_id = ?", uid);
    await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, 'dice-block', 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid);
  };
  await carry();
  // (Recorded from before the roll, every change: the cube hovering, its ribbon, the piece dropping, the reel's stop, the dock's words.)
  const watch = () =>
    page.evaluate(() => {
      const w = window as any;
      w.__dice = { hover: false, ribbon: "", drop: false, reel: "", dock: [] as string[], rest: [] as string[], bolt: false };
      w.__soundLog = [];
      const look = () => {
        if (document.querySelector(".db-stage.bobbing")) w.__dice.hover = true;
        const r = document.querySelector(".db-ribbon")?.textContent ?? "";
        if (r) w.__dice.ribbon = r;
        // (Landed: its tilt and its turn while the ribbon shows, the face flat to you: Eric, Dec 9, "should be one side flat face up".)
        const tilt = (document.querySelector(".db-tilt") as HTMLElement | null)?.style.transform;
        const cube = (document.querySelector(".db-cube") as HTMLElement | null)?.style.transform;
        if (r && tilt && cube && w.__dice.rest.at(-1) !== `${tilt}|${cube}`) w.__dice.rest.push(`${tilt}|${cube}`);
        if (document.querySelector(".pw-flight.iceBolt")) w.__dice.bolt = true;
        if (document.querySelector(".pm-dice [data-item-drop]")) w.__dice.drop = true;
        const reel = document.querySelector(".db-reel")?.getAttribute("data-reel") ?? "";
        if (reel && reel !== "spin") w.__dice.reel = reel;
        const d = document.querySelector("[data-dice-dock]")?.textContent ?? "";
        if (d && w.__dice.dock.at(-1) !== d) w.__dice.dock.push(d);
      };
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    });
  const king = page.locator(".gk-unit .gk-unit-btn");
  const menu = page.getByRole("menu", { name: "God King commands" });
  const roll = menu.locator('[data-command="dice"]');
  const rolled = () => page.evaluate(() => (window as any).match?.boss?.towerItems?.find((i: any) => i.item === "dice-block")?.roll ?? null);

  // ---- A piece face ----
  await watch();
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: /^(Start|Continue: floor 1)$/ }).click();
  await floorThenMatch(page, 1, 1);
  const chip = page.locator(".tw-strip .ti-chip");
  await expect(chip).toHaveAttribute("data-tower-item", "dice-block");
  await expect(chip).toHaveAttribute("aria-label", "Dice Block: Roll from the God King");
  await expect(chip).toHaveAttribute("data-landed", "0");
  const before = (await fen(page))!;
  await king.click();
  await expect(menu).toBeVisible();
  await expect(menu.locator(".gk-command-head")).toHaveText("Items");
  await expect(menu.locator('[data-command="move"]')).toBeEnabled();
  await expect(roll).toBeEnabled();
  await expect(roll).toContainText("Doesn't use your turn.");
  await still(page, "dice-menu");
  await roll.click();
  await expect(menu).toHaveCount(0);
  // (It lands, and your turn begins again: the same move number, the board with the pawn on it.)
  await expect.poll(async () => (await rolled())?.done?.square ?? null, { timeout: 30_000 }).not.toBeNull();
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("play");
  const r = (await rolled())!;
  expect(r.face).toBe("pawn");
  expect(r.at).toBe(0);
  expect(await moves(page)).toBe(0);
  const after = (await fen(page))!;
  expect(after.split(" ")[1]).toBe(before.split(" ")[1]);
  const sq = r.done.square as string;
  const rows = after.split(" ")[0]!.split("/").map((x: string) => x.replace(/\d/g, (d: string) => ".".repeat(Number(d))));
  expect(rows[8 - Number(sq[1])]![sq.charCodeAt(0) - 97]).toBe("P");
  expect(Number(sq[1])).toBeGreaterThanOrEqual(2);
  expect(Number(sq[1])).toBeLessThanOrEqual(4);
  const seen = await page.evaluate(() => (window as any).__dice);
  expect(seen.ribbon).toBe("Pawn!");
  // (At rest the cube has no tilt, and its turn is whole quarter turns: the face drawn square to you, every face as SHOW turns it.)
  expect(seen.rest.length).toBeGreaterThan(0);
  for (const at of seen.rest as string[]) {
    const [tilt, cube] = at.split("|");
    expect(tilt).toBe("rotateX(0deg) rotateY(0deg)");
    expect([...cube!.matchAll(/(-?[\d.]+)deg/g)].every((m) => Number(m[1]) % 90 === 0), cube).toBe(true);
    // (Eric, Dec 9: "spin faster, like way faster": at least 8 whole turns in the same tumble's time (3 before), about a quarter turn a note.)
    expect(Math.abs(Number(/rotateY\((-?[\d.]+)deg\)/.exec(cube!)![1])) / 360, cube).toBeGreaterThanOrEqual(8);
  }
  expect(seen.drop).toBe(true);
  expect(seen.dock).toContain("Rolling the Dice Block…");
  // (The dice's own voice, Eric's pick, Dec 9: its spin's steady notes while it tumbles, its three as it lands; no hopper sounds.)
  const heard = ((await page.evaluate(() => (window as any).__soundLog)) as string[]).map((x) => x.split(":")[0]);
  expect(heard.filter((x) => x === "diceSpin").length).toBeGreaterThan(20);
  expect(heard).toContain("diceLand");
  expect(heard.filter((x) => x === "hopperTick" || x === "hopperStop")).toEqual([]);
  expect(seen.dock).toContain("A pawn joins your side.");
  await expect(chip).toHaveAttribute("data-landed", "1");
  await expect(chip).toHaveAttribute("aria-label", "Dice Block: Rolled");
  // (Used once on the server, as it was rolled.)
  await expect.poll(held, { timeout: 20_000 }).toBe(0);
  // (Once a floor: Roll greyed, saying why; his commands still live.)
  await king.click();
  await expect(roll).toBeDisabled();
  await expect(roll).toContainText("Used on this floor.");
  await expect(menu.locator('[data-command="move"]')).toBeEnabled();
  await king.click();
  await expect(menu).toHaveCount(0);
  // (Left before your 2nd move: free, but a rolled Dice Block is never given back: a new floor would roll it again.)
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("button", { name: "Leave the match" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
  await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 60_000 });
  await page.waitForTimeout(1500);
  expect(await held()).toBe(0);

  // ---- A boss move: Freeze, on a floor of two (Eric's, Dec 9: Babur and Chub & Chirp) ----
  await page.goto("/town?debug&pace=quick&sky=day&item=1&dice=freeze");
  await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 40_000 });
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await carry();
  await localSql(page, "UPDATE tower_runs SET floor = 2, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["tiger", "hopper"]], deck: [], decks: 1 }), uid);
  await watch();
  const clerk2 = await tapRoom(page, "keeper", "Clerk");
  await clerk2.getByRole("button", { name: "Continue: floor 2" }).click();
  await floorThenMatch(page, 2, 2);
  await king.click();
  await roll.click();
  await expect.poll(async () => (await rolled())?.done?.squares?.length ?? 0, { timeout: 30_000 }).toBe(1);
  await expect.poll(() => phase(page), { timeout: 40_000 }).toBe("play");
  const fr = (await rolled())!;
  expect(fr.face).toBe("boss");
  expect(fr.move).toBe("freeze");
  const frozen = fr.done.squares[0] as string;
  const seen2 = await page.evaluate(() => (window as any).__dice);
  expect(seen2.ribbon).toBe("Boss move!");
  expect(seen2.reel).toBe("freeze");
  // (The floor's items drawn on a floor of two (their layer once, from the view's top level): the cube hovering while it's weighed; the
  // move cast as Ginger casts it, his ice bolt, then his ice on the piece, held on your turn.)
  expect(seen2.hover).toBe(true);
  expect(seen2.bolt).toBe(true);
  const ice = page.locator(`.db-holds .pw-ice[data-square="${frozen}"]`);
  await expect(ice).toHaveCount(1);
  await expect(page.locator(".db-held.db-frozen")).toHaveCount(1);
  await still(page, "dice-frozen");
  // (Your move, then his: the frozen piece stays where it is; and on your next turn it can't be taken.)
  await playQuiet(page, A_MOVE);
  await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === 1, { timeout: 90_000 }).toBe(true);
  const last = await page.evaluate(() => (window as any).match?.boss?.lastMove?.uci ?? (window as any).match?.boss?.lastMove?.move ?? "");
  expect(String(last).slice(0, 2)).not.toBe(frozen);
  // (Still held through his next move: the ice stays on your turn between.)
  await expect(page.locator(".db-held.db-frozen")).toHaveCount(1);
  await expect(ice).toHaveCount(1);
});

test("v2's items (Dec 7, phase B): three carried in, each a token in the top line; the God King's menu lists them (Extra Time and Freeze live, Sleepy Bosses on this floor), each row its small icon before its name and its note under it, every row in view (Eric's phone, Dec 9: come from home); each used once on the server; Freeze's ice on the piece they'd move, which then stays put", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(6 * 60_000);
  await intoTower(page, "", true);
  const uid = await pageAccountId(page);
  const items = ["extra-time", "freeze", "sleepy-bosses"];
  await localSql(page, "UPDATE tower_items SET n = 0 WHERE user_id = ?", uid);
  for (const item of items) await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, ?, 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid, item);
  const held = async (item: string) => (await localSql<{ n: number }>(page, "SELECT n FROM tower_items WHERE user_id = ? AND item = ?", uid, item))[0]?.n ?? 0;
  const play = (item: string) => page.evaluate((id) => (window as any).match?.boss?.towerItems?.find((i: any) => i.item === id) ?? null, item);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: /^(Start|Continue: floor 1)$/ }).click();
  await floorThenMatch(page, 1, 1);
  // (Three items: a token each, Sleepy Bosses lit from the floor's start (used then, on the server).)
  const chip = page.locator(".tw-strip .ti-chip");
  await expect(chip).toHaveAttribute("data-items", "3");
  await expect(chip.locator(".ti-token")).toHaveCount(3);
  await expect(chip.locator('.ti-token[data-item="sleepy-bosses"]')).not.toHaveClass(/ti-off/);
  await expect.poll(() => held("sleepy-bosses"), { timeout: 20_000 }).toBe(0);
  const king = page.locator(".gk-unit .gk-unit-btn");
  const menu = page.getByRole("menu", { name: "God King commands" });
  const row = (item: string) => menu.locator(`[data-item="${item}"]`);
  await king.click();
  await expect(menu.locator(".gk-command-head")).toHaveText("Items");
  await expect(row("extra-time")).toBeEnabled();
  await expect(row("extra-time")).toContainText("Adds 5 minutes to your clock.");
  await expect(row("freeze")).toBeEnabled();
  await expect(row("sleepy-bosses")).toBeDisabled();
  await expect(row("sleepy-bosses")).toContainText("On this floor.");
  // (Eric's phone, Dec 9: each icon 16 px whatever stylesheet loaded last (his layout: the icon beside the name, the note under them),
  // the menu whole on the screen.)
  const look = await menu.evaluate((m) => ({
    icons: [...m.querySelectorAll(".gk-item-icon")].map((e) => Math.round(e.getBoundingClientRect().width)),
    rows: [...m.querySelectorAll(".gk-command-item")].map((b) => {
      const l = b.querySelector(".gk-command-label")!.getBoundingClientRect();
      const n = b.querySelector(".gk-command-note")!.getBoundingClientRect();
      return { top: Math.round(b.getBoundingClientRect().top), under: n.top >= l.bottom - 0.5 };
    }),
    box: m.getBoundingClientRect().toJSON(),
  }));
  expect(look.icons).toEqual([16, 16, 16]);
  expect(look.rows.every((r) => r.under && r.top >= 0)).toBe(true);
  expect(look.box.top).toBeGreaterThanOrEqual(0);
  expect(look.box.bottom).toBeLessThanOrEqual(page.viewportSize()!.height);
  // (Eric's phone, Dec 9: the clock's green "+10" (BossDock ClockPlus, in the page's body) drew over the menu's bottom edge. It isn't drawn
  // while the menu is open, and is again once it's closed.)
  const plusDrawn = () =>
    page.evaluate(() => {
      const s = document.createElement("span");
      s.className = "dk-plus";
      s.textContent = "+10";
      document.body.append(s);
      const v = getComputedStyle(s).visibility;
      s.remove();
      return v;
    });
  expect(await plusDrawn()).toBe("hidden");
  await still(page, "items-menu");
  // (Extra Time: used, the turn dealt again, the server's count down once.)
  await row("extra-time").click();
  await expect(menu).toHaveCount(0);
  expect(await plusDrawn()).toBe("visible");
  await expect.poll(async () => (await play("extra-time"))?.used?.at ?? null, { timeout: 20_000 }).toBe(0);
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("play");
  await expect.poll(() => held("extra-time"), { timeout: 20_000 }).toBe(0);
  // (Freeze: its hold lands as the turn begins again, his piece in ice. Every line said from now, as it shows: a line stays only its read time.)
  await page.evaluate(() => {
    const w = window as any;
    w.__said = [] as string[];
    new MutationObserver(() => {
      for (const m of (document.body.innerText ?? "").matchAll(/(Their \w+ is frozen[ !.a-z]*|Nooo, not my \w+!|My \w+! It's frozen solid\.|Thaw out, you useless \w+!)/g)) if (!w.__said.includes(m[1])) w.__said.push(m[1]);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  // (Main red, Dec 11: his opening line is critical and runs up to 7.5 s; a Freeze landing behind a long one waited more than SPEECH.waitMs
  // and was dropped as stale, never said. The longest of them up as Freeze is used: its line still comes, every time.)
  await page.evaluate(() => (window as any).sayKing("Another tyrant on a borrowed throne. Let's take it back."));
  await king.click();
  await expect(row("extra-time")).toBeDisabled();
  await expect(row("extra-time")).toContainText("Used on this floor.");
  await row("freeze").click();
  await expect.poll(async () => (await play("freeze"))?.hold?.squares?.length ?? 0, { timeout: 30_000 }).toBe(1);
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("play");
  await expect.poll(() => held("freeze"), { timeout: 20_000 }).toBe(0);
  const frozen = (await play("freeze")).hold.squares[0] as string;
  await expect(page.locator(".db-held.db-frozen")).toHaveCount(1);
  // (Eric, Dec 9: "it should have made the freeze noise and your king says something like their bishop is frozen! Or the enemy says
  // "Nooo not my bishop"": Ginger's ice on it, and the line his landing's key picks, the God King's or the boss's, naming the piece.)
  await expect(page.locator(`.db-holds .pw-ice[data-square="${frozen}"]`)).toHaveCount(1);
  const fz = await play("freeze");
  const startMove = await page.evaluate(() => (window as any).match?.boss?.startMove);
  const word = ({ p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" } as Record<string, string>)[String(fz.hold.pieces?.[0] ?? "").slice(1)] ?? "piece";
  const line = freezeLine(`${startMove}:${fz.hold.ply}:${frozen}`, word).text;
  await expect.poll(() => page.evaluate(() => (window as any).__said as string[]), { timeout: 10_000 }).toContain(line);
  await still(page, "items-frozen");
  // (Your move, then theirs: the frozen piece stays where it is.)
  await playQuiet(page, A_MOVE);
  await expect.poll(async () => (await phase(page)) === "play" && (await moves(page)) === 1, { timeout: 90_000 }).toBe(true);
  const last = await page.evaluate(() => (window as any).match?.boss?.lastMove?.uci ?? (window as any).match?.boss?.lastMove?.move ?? "");
  expect(String(last).slice(0, 2)).not.toBe(frozen);
});

test("the Crystal Ball (Dec 7, phase C): carried in, used from the God King's menu on your turn; the server spends it for that move's ply before anything shows, then the engine's 3 best moves show as the power-up's arrows and numbers, and its row reads used", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await intoTower(page);
  const uid = await pageAccountId(page);
  await localSql(page, "UPDATE tower_items SET n = 0 WHERE user_id = ?", uid);
  await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, 'crystal-ball', 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid);
  const held = async () => (await localSql<{ n: number }>(page, "SELECT n FROM tower_items WHERE user_id = ? AND item = 'crystal-ball'", uid))[0]?.n ?? 0;
  const hints = () => page.evaluate(() => ((window as any).match?.hint ?? null)?.length ?? null);
  const clerk = await tapRoom(page, "keeper", "Clerk");
  await clerk.getByRole("button", { name: /^(Start|Continue: floor 1)$/ }).click();
  await floorThenMatch(page, 1, 1);
  const king = page.locator(".gk-unit .gk-unit-btn");
  const menu = page.getByRole("menu", { name: "God King commands" });
  const row = menu.locator('[data-item="crystal-ball"]');
  await king.click();
  await expect(row).toBeEnabled();
  await expect(row).toContainText("Shows the 3 best moves.");
  expect(await hints()).toBeNull();
  await row.click();
  await expect(menu).toHaveCount(0);
  // (Spent once on the server, its ply kept with the spend; then the lines: three arrows' moves, as a power-up's.)
  await expect.poll(() => held(), { timeout: 20_000 }).toBe(0);
  const spent = await localSql<{ source_id: string }>(page, "SELECT source_id FROM ledger WHERE op_id LIKE 'tower-use:%:crystal-ball' AND leg = 0");
  expect(spent).toHaveLength(1);
  expect(spent[0]!.source_id).toMatch(/^tower:[0-9a-f]{18}@[01]$/);
  await expect.poll(() => hints(), { timeout: 30_000 }).toBe(3);
  await expect(page.getByText("Top 3", { exact: true })).toBeVisible();
  await still(page, "crystal-ball");
  await king.click();
  await expect(row).toBeDisabled();
  await expect(row).toContainText("Used on this floor.");
});

test("the Dice Block's cube and reel on a slow phone (Dec 6): from Roll through the hover, the tumble, the reel and the hold showing, stays within budget", { tag: ["@perf", "@phone-only"] }, async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough (the phone, slowed)");
  test.setTimeout(4 * 60_000);
  await page.addInitScript(instrument);
  // (A boss move: the cube, then the reel, the heaviest of its moments.)
  await intoTower(page, "&item=1&dice=freeze");
  const uid = await pageAccountId(page);
  await localSql(page, "UPDATE tower_items SET n = 0 WHERE user_id = ?", uid);
  await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, 'dice-block', 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid);
  await (await tapRoom(page, "keeper", "Clerk")).getByRole("button", { name: /^(Start|Continue: floor 1)$/ }).click();
  await floorThenMatch(page, 1, 1);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.locator(".gk-unit .gk-unit-btn").click();
  await page.evaluate(() => ((window as any).__perf.frames = []));
  await page.getByRole("menu", { name: "God King commands" }).locator('[data-command="dice"]').click();
  await expect.poll(() => page.evaluate(() => !!(window as any).match?.boss?.towerItems?.[0]?.roll?.done), { timeout: 60_000 }).toBe(true);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  const dts = ((await page.evaluate(() => (window as any).__perf.frames.splice(0))) as [number][]).map((x) => x[0]);
  const s = frameStats(dts);
  console.log(`The Dice Block's roll (slowed phone): ${s.n} frames, p95 ${s.p95} ms, ${Math.round(s.slow * 100)}% dropped (${Math.round(s.slow * s.n)} over 20 ms), longest ${s.max} ms`);
  expect(s.n, "frames through the roll").toBeGreaterThan(200);
  expect(s.p95, "95th percentile frame (ms)").toBeLessThan(50);
  expect(s.slow, "share of dropped frames").toBeLessThan(0.15);
});
