import { mkdirSync } from "node:fs";
import { devices, expect, type Page } from "@playwright/test";
import { HIDDEN_ROOM, HIDDEN_ROOM_LINES, SERVER_LINES } from "@chessroyale/core";
import { legalMoves } from "@chessroyale/chess";
import { backStays, historyGo, asServerAdmin, asSignedIn, localSql, submitMove, tapInTown, test } from "./helpers.ts";
import { SILLY, sillyFits } from "./silly-fit.ts";
import { HIDDEN_FIGHT_KEY } from "../packages/app/src/town/hidden-fight.ts";
import { KING_VS_RECLUSE } from "../packages/app/src/characters/recluse-lines.ts";

/**
 * The Hidden Boss's room challenge (Eric, Nov 12 and 13; docs/areas/town-square.md, "His room's challenge"): up his walk-up to the top
 * floor, his card's Challenge ("1 of 4" for everyone in the room), leaving asks "Cancel your game request?", an admin's "Fill with 3 bots"
 * (they join the request one by one: 2 of 4, 3 of 4, 4 of 4), the summoning in the room, and the four into his fight (a party battle
 * online), where the admin's 🏆 ("Win this form") makes the team's next move beat his form: the child (Nov 13: his first form; a new
 * match after him), his adult form, then (Nov 13) his phase change and the four boards online, to the result. And a 5th at his door is told a team is in the room, and someone put out for standing by a request is told why and for how long (Eric, Dec 4). Each test in its own town (`?townroom=`). `STILLS=<dir>` writes the stills for the PR.
 */

const STILLS = process.env.STILLS;
const canvas = (p: Page) => p.locator("canvas.town-canvas");
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
type Hooks = {
  __townAt?: (k: string, id: string) => { x: number; y: number } | null;
  __townGlide?: (to: string) => void;
  __shopAt?: (k: string, s?: unknown) => { x: number; y: number } | null;
  __shopLook?: (k: string, to?: string) => boolean;
  __hiddenRoom?: () => { info: { in: boolean; people: number; count: number; yours: boolean; bots: boolean; admin?: boolean } | null; summonT: number | null; frozen: boolean } | null;
};
const hook = (p: Page) => p.evaluate(() => (window as unknown as Hooks).__hiddenRoom?.() ?? null);

async function still(page: Page, name: string) {
  if (!STILLS) return;
  mkdirSync(STILLS, { recursive: true });
  await page.screenshot({ path: `${STILLS}/${name}-${test.info().project.name}.png` });
}

/**
 * What stays put through his fight (Eric, Nov 14: "the board split only replaces the single board"): the board's square, the Moves
 * panel and the chat (a computer's column, a phone's panel), your pawn and your team's, the God King. Each box, or null.
 */
const frameBoxes = (p: Page) =>
  p.evaluate(() => {
    const sels = [".board-row > .board-wrap", ".mv-side", ".under-board", ".bp", ".you-pawn", ".dk-mate-art", ".gk-unit"];
    return Object.fromEntries(
      sels.map((sel) => [sel, [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).map((r) => [r.x, r.y, r.width, r.height].map(Math.round))]),
    );
  });

/**
 * The players box (Eric, Dec 6: "you can never have more than 4 players ... We also don't need like the labeling of like 1, 2, 3, 4 ...
 * let's make it so that white space isn't there"): a phone's Players tab and a computer's table list the four, with no places, and
 * the box ends within a few pixels of its last row.
 */
async function playersBox(page: Page, when: string) {
  const desk = test.info().project.name === "desktop";
  if (!desk) await page.locator(".bp-tab", { hasText: "Players" }).click();
  const box = await page.evaluate((desk) => {
    const tower = document.querySelector(desk ? ".tower-side .tower" : ".bp-tower")!;
    const shown = (e: Element) => getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0;
    const rows = [...tower.querySelectorAll(".tower-row")].map((r) => r.getBoundingClientRect());
    return {
      rows: rows.length,
      places: [...tower.querySelectorAll(".t-pos")].filter(shown).length,
      head: [...tower.querySelector(".tower-head")!.children].filter(shown)[0]?.textContent,
      under: tower.getBoundingClientRect().bottom - Math.max(...rows.map((r) => r.bottom)),
    };
  }, desk);
  expect({ rows: box.rows, places: box.places, head: box.head }, when).toEqual({ rows: 4, places: 0, head: "Player" });
  expect(box.under, `${when}: the box's bottom under its last row`).toBeGreaterThanOrEqual(0);
  expect(box.under, `${when}: the box's bottom under its last row`).toBeLessThanOrEqual(5);
}

/** Where the room's hook says to tap, on the page; null: not on screen. */
async function shopAt(page: Page, kind: string, s?: unknown) {
  const xy = await page.evaluate(([k, q]) => (window as unknown as Hooks).__shopAt?.(k as string, q) ?? null, [kind, s] as const);
  const cv = xy && (await room(page).boundingBox());
  return xy && cv ? { x: cv.x + xy.x, y: cv.y + xy.y } : null;
}

/** Taps the stairs to `to` until their card shows (it walks you there), and answers the card. */
async function stairsCard(page: Page, to: "landing" | "top" | "front") {
  const card = page.getByRole("dialog", { name: "Stairs", exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    if (!(await shopAt(page, "pass", to))) await page.evaluate((t) => (window as unknown as Hooks).__shopLook?.("pass", t), to);
    const at = await shopAt(page, "pass", to);
    expect(at, `the stairs to ${to} on screen`).not.toBeNull();
    await page.mouse.click(at!.x, at!.y);
    await expect(card).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  return card;
}

/** Up or down the stairs to `to`. */
async function climb(page: Page, to: "landing" | "top", button: "Go up" | "Go down") {
  // (A tap on the stairs while the room still fades in from the last flight is dropped, as a door's is: tapped again until you go.)
  await expect(async () => {
    if ((await room(page).getAttribute("data-part")) === to) return;
    const card = await stairsCard(page, to);
    await card.getByRole("button", { name: button }).click();
    await expect(room(page)).toHaveAttribute("data-part", to, { timeout: 6000 });
  }).toPass({ timeout: 45_000 });
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
}

/** The town (your own: `townroom`), into the walk-up's hall, and up to the landing. */
async function toLanding(page: Page, townroom: string) {
  await page.goto(`/town?sky=day&debug&townroom=${townroom}`);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await page.evaluate(() => (window as unknown as Hooks).__townGlide?.("recluse"));
  const homeAt = async () => {
    const xy = await page.evaluate(() => (window as unknown as Hooks).__townAt?.("home", "recluse") ?? null);
    const cv = xy && (await canvas(page).boundingBox());
    return xy && cv ? { x: cv.x + xy.x, y: cv.y + xy.y } : null;
  };
  await expect.poll(homeAt, { message: "the walk-up comes into view", timeout: 20_000 }).not.toBeNull();
  await page.waitForTimeout(1200);
  const card = page.getByRole("dialog", { name: "The Walk-up", exact: true });
  // (The tap on the frame its point came from: `tapInTown`, Nov 14.)
  await tapInTown(page, "home", "recluse", card);
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await climb(page, "landing", "Go up");
}

/** His card (a tap on his board walks you round to it). */
async function hisCard(page: Page) {
  const his = page.getByRole("dialog", { name: "Hidden Boss", exact: true });
  await expect(async () => {
    if (await his.isVisible()) return;
    const at = await shopAt(page, "square", [4, 4]);
    expect(at, "his board on screen").not.toBeNull();
    await page.mouse.click(at!.x, at!.y);
    await expect(his).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 30_000 });
  return his;
}

test("his room (Eric, Nov 12 and 13): Challenge is 1 of 4; leaving asks; an admin's 3 bots join (2, 3, 4 of 4); the summoning; the fight, and the online 🏆 wins each form: the child, the man, the four boards", async ({ page }) => {
  test.setTimeout(400_000);
  const townroom = `hb-${test.info().project.name}-${Date.now().toString(36)}`;
  // (Stills at another window size: STILLS_SIZE=1920x1080.)
  const size = STILLS && process.env.STILLS_SIZE?.split("x").map(Number);
  if (size && test.info().project.name === "desktop") await page.setViewportSize({ width: size[0]!, height: size[1]! });
  await page.goto("/");
  await asServerAdmin(page, "ops");
  await toLanding(page, townroom);
  await climb(page, "top", "Go up");
  await expect.poll(async () => (await hook(page))?.info?.in ?? false, { message: "in his room, by the server's count", timeout: 15_000 }).toBe(true);
  // His card: Challenge, Cancel greyed (nothing hidden), and the admin's test tool.
  const his = await hisCard(page);
  await expect(his.getByRole("button")).toHaveText(["Challenge", "Cancel", "Fill with 3 bots"]);
  await expect(his.getByRole("button", { name: "Cancel" })).toBeDisabled();
  // The count is there from the start, in its place (review n2: it never appears from nothing).
  const count = page.locator(".hb-count");
  await expect(count).toHaveText(/Challengers\s*0 of 4/);
  await his.getByRole("button", { name: "Challenge" }).click();
  await expect(count).toHaveText(/1 of 4/, { timeout: 10_000 });
  await expect(his.getByRole("button", { name: "Challenge" })).toBeDisabled();
  await expect(his.getByRole("button", { name: "Cancel" })).toBeEnabled();
  // Leaving asks: the stairs down, "Cancel your game request?"; Stay keeps your place.
  await page.keyboard.press("Escape");
  const down = await stairsCard(page, "landing");
  await down.getByRole("button", { name: "Go down" }).click();
  const ask = page.getByRole("alertdialog", { name: "Cancel your game request?" });
  await expect(ask).toBeVisible();
  await expect(ask.getByRole("button")).toHaveText(["Stay", "Leave and cancel"]);
  await ask.getByRole("button", { name: "Stay" }).click();
  await expect(ask).toBeHidden();
  await expect(room(page)).toHaveAttribute("data-part", "top");
  await expect(count).toHaveText(/1 of 4/);
  // The back gesture over the question is its Stay, and nothing asks over it (Dec 22).
  await (await stairsCard(page, "landing")).getByRole("button", { name: "Go down" }).click();
  await expect(ask).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(room(page)).toHaveAttribute("data-part", "top");
  await expect(count).toHaveText(/1 of 4/);
  // The admin's bots: three stand in the room, and join the request one by one, as players would.
  const card = await hisCard(page);
  const counts: string[] = [];
  await page.exposeFunction("__hbCount", (t: string) => void counts.push(t));
  await page.evaluate(() => {
    const seen = new Set<string>();
    const tick = () => {
      const t = document.querySelector(".hb-count")?.textContent ?? "";
      if (t && !seen.has(t)) {
        seen.add(t);
        (window as unknown as { __hbCount: (t: string) => void }).__hbCount(t);
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
  await card.getByRole("button", { name: "Fill with 3 bots" }).click();
  await expect.poll(async () => (await hook(page))?.info?.people ?? 0, { timeout: 10_000 }).toBe(4);
  await expect.poll(() => counts.join(" | "), { timeout: 15_000 }).toMatch(/2 of 4/);
  await expect(count).toHaveText(/2 of 4/);
  await still(page, "room-2-of-4");
  // At four: the summoning (frozen, the scene's clock running), then his fight.
  await expect.poll(async () => (await hook(page))?.frozen ?? false, { message: "the summoning starts", timeout: 20_000 }).toBe(true);
  expect(counts.join(" | ")).toMatch(/1 of 4.*2 of 4.*3 of 4/);
  await page.waitForTimeout(2200);
  await still(page, "summoning");
  await expect.poll(async () => (await hook(page))?.summonT ?? 0, { timeout: 5000 }).toBeGreaterThan(1500);
  await expect(page).toHaveURL(/\/lobby\/[A-Z2-9]{5}/, { timeout: 30_000 });
  // (Back does nothing while his fight loads, nor in it. Dec 30.)
  const fightAt = new URL(page.url()).pathname;
  for (let i = 0; i < 2; i++) {
    await historyGo(page, -1);
    expect(new URL(page.url()).pathname).toBe(fightAt);
  }
  // The fight: against him, a party of four (you and the three bots), the team's turn.
  const phase = () => page.evaluate(() => (window as any).match?.phase.kind ?? "none").catch(() => "none");
  await expect.poll(phase, { message: "the team's first turn", timeout: 120_000 }).toBe("play");
  const fight = await page.evaluate(() => {
    const m = (window as any).match;
    return { boss: m.boss?.id, seats: Object.keys(m.party?.seats ?? {}).length, hidden: m.hiddenRoom, form: m.boss?.form ?? "adult" };
  });
  // (His first form, Nov 13: the child, his level known.)
  expect(fight).toEqual({ boss: HIDDEN_ROOM.boss, seats: 4, hidden: true, form: "child" });
  await backStays(page);
  expect(typeof (await page.evaluate(() => (window as any).match.boss.level))).toBe("number");
  await expect(page.locator(".boss-char").first()).toHaveClass(/ch-recluse-growing/);
  await page.waitForTimeout(1500);
  await still(page, "fight");
  // (A silly champion's subtitles fit here too, at every size, by the God King's own figure: e2e/silly-fit.spec.ts, the other battles.)
  await sillyFits(page, SILLY[0]!, "the Hidden Boss's room");
  // The online 🏆 (admins only; the server checks): the team's next move beats his form, as a mate's end.
  const trophy = page.getByRole("button", { name: "Win this form (testing)" });
  const yourTurnMove = async () => {
    await expect.poll(phase, { message: "the team's turn", timeout: 120_000 }).toBe("play");
    const turn = await page.evaluate(() => {
      const m = (window as any).match;
      return { fen: m.phase.board.fen as string, allowed: (m.phase.allowed ?? null) as string[] | null };
    });
    await submitMove(page, turn.allowed?.[0] ?? legalMoves(turn.fen)[0], turn.fen);
  };
  // The God King's words in the party layout (Nov 14's visual check, #5): every frame of the child's match, never into the chat or
  // onto a teammate's pawn.
  await page.evaluate(() => {
    const w = window as any;
    w.__gkOver = [] as string[];
    const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
    const tick = () => {
      const gk = document.querySelector(".boss-dock.dk-party .gk-bubble");
      if (gk && Number(getComputedStyle(gk).opacity) > 0.5) {
        const r = gk.getBoundingClientRect();
        for (const e of document.querySelectorAll(".under-board, .dk-mate-art")) if (hit(r, e.getBoundingClientRect())) w.__gkOver.push(`${e.className}: ${gk.textContent}`);
      }
      if (!w.__gkDone) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await expect(trophy).toBeVisible();
  await trophy.click();
  await expect(page.getByRole("button", { name: "Your next move wins this form (testing)" })).toBeDisabled();
  await yourTurnMove();
  // The child beaten: his fall (he grows up into the man), then a new match against his adult form, from the start, "LVL ???".
  await expect.poll(() => page.evaluate(() => (window as any).match.boss?.result ?? null), { message: "the child beaten", timeout: 90_000 }).toBe("crowd");
  expect(await page.evaluate(() => (window as any).match.boss.form)).toBe("child");
  await expect.poll(() => page.evaluate(() => (window as any).match.boss?.form ?? "adult"), { message: "the new match: his adult form", timeout: 30_000 }).toBe("adult");
  const adult = await page.evaluate(() => {
    const b = (window as any).match.boss;
    return { result: b.result ?? null, level: b.level, ult: b.powers?.ultimate ?? null, moves: b.board.history.length };
  });
  expect(adult).toEqual({ result: null, level: null, ult: "bullet", moves: 0 });
  await expect(page.locator(".boss-char").first()).not.toHaveClass(/ch-recluse-growing/);
  // His adult form's own 🏆.
  await expect(trophy).toBeEnabled({ timeout: 60_000 });
  await expect.poll(phase, { message: "the team's turn against the man", timeout: 120_000 }).toBe("play");
  await page.waitForTimeout(1500);
  await still(page, "man");
  await playersBox(page, "against the man");
  // His words as his idle loop draws him a pixel lower (Dec 3: frames 6, 7, 16 and 17 of its 24 put them on the left teammate's head on a
  // computer, and their pop-in dipped into it, main's red 1 run in 6): a line said in each of those beats (`sayKing`), popping in under the
  // watch above, and at rest clear of your teammates and their checks down to its pop-in's step the watch sees (2 px lower, at 2/3 of
  // its opacity; the watch's 1 px for a box's fractions). (On a computer they used to sit 4 px into the checks.)
  for (const [at, line] of [[640, KING_VS_RECLUSE.intro[0]!], [1640, KING_VS_RECLUSE.intro[2]!]] as const) {
    await page.evaluate(
      ([at, line]) =>
        new Promise<void>((done) => {
          const beat = () => (Date.now() % 2400 >= at && Date.now() % 2400 <= at + 20 ? ((window as any).sayKing(line), done()) : setTimeout(beat, 1));
          beat();
        }),
      [at, line] as const,
    );
    await page.waitForTimeout(1000);
    const words = await page.evaluate(() => {
      const e = document.querySelector<HTMLElement>(".boss-dock.dk-party .gk-bubble")!;
      const b = e.getBoundingClientRect();
      const over = [...document.querySelectorAll(".dk-mate-art, .dk-mate-state")]
        .map((m) => m.getBoundingClientRect())
        .filter((m) => b.left < m.right - 1 && b.right > m.left + 1 && b.top < m.bottom - 1 && b.bottom + 2 > m.top + 1)
        .map((m) => [m.top, m.bottom].map(Math.round).join(".."));
      return { at: `${[b.top, b.bottom].map(Math.round).join("..")} (${e.dataset.tail ? `placed, its tail ${e.dataset.tail}` : "its CSS place"})`, over };
    });
    expect(words.over, `"${line}" said ${at} ms into his idle loop: his words at ${words.at}`).toEqual([]);
  }
  // A computer's chat under the Moves panel shows its foot whole (Nov 14's visual check: the third row of chips cut in half at 1280 x 800;
  // since Dec 3 everyone's foot is the typed field, a guest's or chat-off's greyed): the field's row wholly in the chat's box.
  if (test.info().project.name === "desktop") {
    const cut = await page.evaluate(() => {
      const bottom = document.querySelector(".under-board.side > .qchat")!.getBoundingClientRect().bottom;
      return [...document.querySelectorAll(".under-board.side .qtype-row")].map((c) => c.getBoundingClientRect().bottom <= bottom + 0.5);
    });
    expect(cut, "the field's row whole in the chat's box").toEqual([true]);
  }
  expect(await page.evaluate(() => ((window as any).__gkDone = true) && (window as any).__gkOver), "the God King's words over the chat or a teammate").toEqual([]);
  const manFrame = await frameBoxes(page);
  await trophy.click();
  await expect(page.getByRole("button", { name: "Your next move wins this form (testing)" })).toBeDisabled();
  await yourTurnMove();
  // His adult form beaten (Nov 13: "it plays through till the end"): his fall, then his phase change for everyone, the four boards
  // (the server runs them; with no engine server here, this device's engine plays the bots and the server's quick move him), and the 🏆 again.
  if (STILLS) {
    await expect.poll(() => page.evaluate(() => document.body.classList.contains("cs-on")), { message: "his cutscene", timeout: 60_000 }).toBe(true);
    await page.waitForTimeout(4000);
    await still(page, "cutscene");
  }
  await expect.poll(phase, { message: "his adult form beaten: his phase change", timeout: 90_000 }).toBe("phaseChange");
  expect(await page.evaluate(() => (window as any).match.boss?.result)).toBe("crowd");
  await page.waitForTimeout(20_000);
  await still(page, "phase-change");
  if (STILLS) {
    await expect.poll(() => page.evaluate(() => document.querySelector(".rc-stage")?.getAttribute("data-step")), { timeout: 30_000 }).toBe("shuffle");
    await page.waitForTimeout(1500);
    await still(page, "phase-change-split");
  }
  await expect.poll(phase, { message: "the four boards", timeout: 60_000 }).toBe("simul");
  const simulNow = () => page.evaluate(() => (window as any).match?.simul ?? null);
  await expect.poll(async () => (await simulNow())?.playing ?? false, { message: "the clocks start", timeout: 20_000 }).toBe(true);
  const four = await simulNow();
  expect({ boards: four.boards.length, mine: four.boards[0].you, others: four.boards.slice(1).every((b: { you: boolean }) => !b.you) }).toEqual({ boards: 4, mine: true, others: true });
  // (The bots' boards are played: their first moves come from this device's engine, asked by the server.)
  await expect.poll(async () => ((await simulNow())?.boards ?? []).slice(1).filter((b: { history: string[] }) => b.history.length > 0).length, { message: "the bots move", timeout: 30_000 }).toBeGreaterThan(0);
  await still(page, "four-boards");
  await playersBox(page, "the four boards");
  // Everything around the board where it was against the man, within 2 px: the square, the Moves panel and chat, the pawns, the
  // God King (Eric, Nov 14). And the four boards inside the square.
  const fourFrame = await frameBoxes(page);
  expect(manFrame[".mv-side"]!.length + manFrame[".bp"]!.length, "the Moves panel").toBe(1);
  expect(manFrame[".you-pawn"], "your pawn").toHaveLength(1);
  expect(manFrame[".dk-mate-art"], "your team's pawns").toHaveLength(3);
  for (const [sel, boxes] of Object.entries(manFrame)) {
    expect(fourFrame[sel], `${sel}: as many`).toHaveLength(boxes.length);
    boxes.forEach((b, i) => b.forEach((n, k) => expect(Math.abs(fourFrame[sel]![i]![k]! - n), `${sel} ${i} [${k}]: ${b} -> ${fourFrame[sel]![i]}`).toBeLessThanOrEqual(2)));
  }
  // (Your board big at the square's bottom, the other three in a row above it, on a computer too since Nov 16, spaced evenly across:
  // measured by their middles, as each board's squares are a whole multiple of 8 device pixels centered in its slot.)
  const gaps = await page.evaluate(() => {
    const sq = document.querySelector(".rc-simul .rc-stage")!.getBoundingClientRect();
    const big = document.querySelector(".rc-simul .rc-big .hb-board")!.getBoundingClientRect();
    const [a, b, c] = [...document.querySelectorAll(".rc-simul .rc-mini .hb-board")].map((m) => m.getBoundingClientRect());
    return { square: [big.width - big.height, a!.width - a!.height], above: Math.max(a!.bottom, b!.bottom, c!.bottom) - big.top, gaps: [a!.left + a!.width / 2 - sq.left, b!.left + b!.width / 2 - (a!.left + a!.width / 2), c!.left + c!.width / 2 - (b!.left + b!.width / 2), sq.right - (c!.left + c!.width / 2)] };
  });
  for (const d of gaps.square) expect(Math.abs(d), "each board square").toBeLessThanOrEqual(1);
  expect(gaps.above, "the small boards above yours").toBeLessThanOrEqual(0);
  // (Middle to middle the same; the outer ones as far from the square's edges as each other.)
  expect(Math.abs(gaps.gaps[1]! - gaps.gaps[2]!), `the middles ${gaps.gaps.map(Math.round)}`).toBeLessThanOrEqual(2);
  expect(Math.abs(gaps.gaps[0]! - gaps.gaps[3]!), `the middles ${gaps.gaps.map(Math.round)}`).toBeLessThanOrEqual(2);
  // The scoreboard in phase 2 (Eric's playtest, Nov 14: every row read "out", a phone's Players tab empty): the four on his boards
  // are in, never "out": a computer's table beside the board; a phone's Players tab (all four, sized to its box since Dec 7), and
  // the four in full when it's tapped open. (Each board's result shows on its row as it ends: below.)
  const desk = test.info().project.name === "desktop";
  const inFour = async (table: ReturnType<Page["locator"]>, rows: number) => {
    await expect(table.locator(".tower-row")).toHaveCount(rows);
    await expect(table.locator(".tower-row.out")).toHaveCount(0);
    await expect(table.locator(".t-pts", { hasText: /^out$/ })).toHaveCount(0);
  };
  const panel = page.locator(desk ? ".tower-side" : ".bp-tower");
  if (desk) await inFour(panel, 4);
  else {
    await page.locator(".bp-tab", { hasText: "Players" }).click();
    await inFour(panel, 4);
    await panel.click();
    await inFour(page.getByRole("dialog", { name: "Leaderboard" }), 4);
    await page.getByRole("dialog", { name: "Leaderboard" }).getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("dialog", { name: "Leaderboard" })).toBeHidden();
  }
  // Your move first, with real taps on your board (White moves first on every board). Then the 🏆 in the four boards: the team's next
  // move (a bot's or yours, any board) wins every board still on. (Your move before it, Nov 14: pressed first, a bot's move often won
  // all four before your tap landed, and your board had no move for the Moves panel to list: main's red after #712.)
  const mine = (await simulNow()).boards[0] as { fen: string; toMove: string | null; history: string[] };
  expect(mine.toMove).toBe("crowd");
  const move = legalMoves(mine.fen).find((m) => m.startsWith("b") || m.startsWith("g")) ?? legalMoves(mine.fen)[0]!;
  const board = page.locator(".rc-simul .rc-big .hb-board");
  const box = (await board.boundingBox())!;
  for (const sq of [move.slice(0, 2), move.slice(2, 4)]) {
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]) - 1;
    await page.mouse.click(box.x + (f + 0.5) * (box.width / 8), box.y + (7 - r + 0.5) * (box.height / 8));
  }
  await expect.poll(async () => (await simulNow()).boards[0].history[0] ?? null, { message: "your move on your board" }).toBe(move);
  // The Moves panel lists your own board's game in phase 2 (Nov 14's visual check, #6): a computer's beside the board.
  const yourRow = page.locator(".mv-side .mv-list .mv-row").first();
  if (desk) await expect(yourRow).toHaveAttribute("aria-label", /^1\. You: /);
  await expect(trophy).toBeEnabled({ timeout: 10_000 });
  await trophy.click();
  // (Armed, until the bots' next moves win the boards: on a quick runner that can be before this look, and the button goes with
  // the fight. So: armed, or already decided. The 🏆 is an admins' testing tool, Nov 15.)
  await expect
    .poll(async () => (await simulNow())?.decided || (await page.getByRole("button", { name: "Your next move wins this form (testing)" }).isDisabled({ timeout: 250 }).catch(() => false)), { message: "the 🏆 armed (or every board already won)" })
    .toBe(true);
  await expect.poll(async () => (await simulNow())?.decided ?? false, { message: "every board won", timeout: 30_000 }).toBe(true);
  expect((await simulNow()).won).toBe(4);
  // (And still, once every board is won.)
  if (desk) await expect(yourRow).toHaveAttribute("aria-label", /^1\. You: /);
  // Each row says its board was won (its mark, the word its title: a computer's table and a phone's panel), until the results; on a
  // computer the names keep their room (Nov 14's visual check: the word cut them, "Discover…").
  const shownRows = await panel.locator(".tower-row").count();
  await expect(panel.locator(".t-board")).toHaveText(Array(shownRows).fill("✓"));
  // (The tag and its margin take at most 16 px of the name's room; the word took about 30. Bots' names vary, so not "no name cut".)
  if (desk) for (const w of await panel.locator(".t-board").evaluateAll((ts) => ts.map((t) => t.getBoundingClientRect().width + parseFloat(getComputedStyle(t).marginLeft)))) expect(w).toBeLessThanOrEqual(16);
  await still(page, "boards-won");
  await expect.poll(phase, { message: "the results", timeout: 30_000 }).toBe("results");
  expect(await page.evaluate(() => (window as any).match.phase.simul)).toEqual({ won: 4, of: 4 });
  await expect(page.getByText(/on all 4 boards!/)).toBeVisible();
  // The result (QA #12, Nov 14): all four played a board, so the headline is the boards' verdict, not "4th of 4"; your place under
  // it; the review is your board from its end (not phase 1's first form, "Move 1 of 11"), stepped back with ◀.
  await expect(page.locator(".results h1")).toHaveText("Victory!");
  await expect(page.locator(".results-top > p.muted:not(.small)")).toHaveText(/^(You were the best in the crowd: 1st of 4\.|[234](nd|rd|th) of 4 in the crowd\. .+ was the best\.)$/);
  const plies: number = await page.evaluate(() => (window as any).match.phase.simulBoard.history.length);
  const review = page.locator(".board-review");
  await expect(review.locator("h2")).toHaveText("Your board, move by move");
  const stepText = review.locator(".bm-step-text");
  await expect(stepText).toHaveText(plies ? new RegExp(`^Move ${plies} of ${plies} · `) : "The start · Chess960");
  await expect(review.getByRole("button", { name: "Next move" })).toBeDisabled();
  await expect(review.locator(".bm-text")).toHaveText(plies ? /^(You|He) played \S+\. Your board is won\.$/ : "No moves were played on your board. Your board is won.");
  if (plies) {
    await review.getByRole("button", { name: "Previous move" }).click();
    await expect(stepText).toHaveText(plies > 1 ? new RegExp(`^Move ${plies - 1} of ${plies} · `) : "The start · Chess960");
  }
  await still(page, "results");
  // His measuring stick (Eric, Dec 13; recluse-stats.ts): the fight wrote its row beside the results: his room's, a test fight (the
  // 🏆), the child and the man beaten, all four boards won; and your account in it, with its rating at the start.
  const code: string = await page.evaluate(() => (window as any).match.code);
  await expect
    .poll(() => localSql(page, "SELECT kind, test, child_beaten, man_beaten, boards_won, outcome FROM recluse_fights WHERE id LIKE ?", `${code}:%`), { message: "the fight's row" })
    .toEqual([{ kind: "room", test: 1, child_beaten: 1, man_beaten: 1, boards_won: 4, outcome: "won" }]);
  expect(await localSql(page, "SELECT seat FROM recluse_fighters WHERE fight LIKE ?", `${code}:%`)).toEqual([{ seat: 0 }]);
});

test("four players, two of whom never arrive (Dec 30): the count stays at 4 of 4 through the summoning; a reload during it goes on into the fight, and one in the fight keeps his room's screens; in the four boards each opens on their own; one who resigns can go back to town; put out, or refused, you're home with why; another account's pass is let be @phone-only", async ({ page: ann, browser }) => {
  test.setTimeout(400_000);
  const townroom = `hb2-${Date.now().toString(36)}`;
  const others = await Promise.all([1, 2, 3].map(async () => (await browser.newContext({ ...devices["iPhone 13"], serviceWorkers: "block" })).newPage()));
  const bo = others[0]!;
  const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none").catch(() => "none");
  const ask = async (p: Page, action: string, k: number) => (await p.request.post("/api/town/hidden", { data: { action, c: 2 + k, r: 2, hidden: false, room: townroom } })).json();
  try {
    await ann.goto("/");
    await localSql(ann, "UPDATE users SET name = 'Ann' WHERE id = ?", await asServerAdmin(ann, "ops"));
    const ids: string[] = [];
    for (const [k, p] of others.entries()) {
      await p.goto("/");
      ids.push(await asSignedIn(p, `hb2${k}`));
      await localSql(p, "UPDATE users SET name = ? WHERE id = ?", ["Bo", "Cy", "Di"][k]!, ids[k]!);
    }
    /** `p`'s device keeps the pass of player `k`, as their summoning did, and their page is loaded again on `page`. */
    const loadedAgain = async (p: Page, k: number, page: string) => {
      await p.evaluate(([key, kept]) => localStorage.setItem(key!, kept!), [HIDDEN_FIGHT_KEY, JSON.stringify({ uid: ids[k], ...passes[k]! })]);
      await p.goto(page);
    };
    const passes: { lobby: string; pass: string; seat: number }[] = [];
    const pass = (p: Page) => p.evaluate((k) => localStorage.getItem(k), HIDDEN_FIGHT_KEY);
    await toLanding(ann, townroom);
    await climb(ann, "top", "Go up");
    const his = await hisCard(ann);
    // Three others, and you the fourth: everyone's summoning, "4 of 4" all through it (it dropped to 0 of 4).
    for (const [k, p] of others.entries()) expect(await ask(p, "enter", k)).toMatchObject({ in: true });
    for (const [k, p] of others.entries()) await ask(p, "challenge", k);
    await his.getByRole("button", { name: "Challenge" }).click();
    await expect.poll(async () => (await hook(ann))?.summonT ?? 0, { message: "the summoning", timeout: 20_000 }).toBeGreaterThan(500);
    await expect(ann.locator(".hb-count")).toHaveText(/4 of 4/);
    for (const [k, p] of others.entries()) {
      const { outcome } = await ask(p, "look", k);
      expect(outcome).toMatchObject({ kind: "fight", seat: k });
      passes.push({ lobby: outcome.lobby, pass: outcome.pass, seat: k });
    }
    // The page loaded again during it: into the fight (it lost you your place). Its waiting page from the first frame to the fight, never
    // the queue's or an invite lobby (Dec 30).
    await ann.addInitScript(() => {
      const seen = ((window as any).__waits = [] as string[]);
      const look = () => {
        const kind = (window as any).match?.phase.kind;
        const on = [".fd-queue", ".lobby-players", ".screen.center"].filter((s) => document.querySelector(s));
        if ((!kind || kind === "loading" || kind === "lobby") && on.length && !seen.includes(on.join())) seen.push(on.join());
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await ann.reload();
    await expect(ann).toHaveURL(/\/lobby\/[A-Z2-9]{5}/, { timeout: 30_000 });
    await expect(ann.getByText("Waiting for other players")).toBeVisible({ timeout: 30_000 });
    // (Seen by the player: the page's loading cover has gone from over it.)
    await expect(ann.locator("#shell")).toHaveCount(0);
    await expect(ann.getByRole("button", { name: "Leave" })).toBeVisible();
    // Bo goes in with his own pass, his page loaded again in the shop; the other two never do, so the fight starts after
    // HIDDEN_ROOM.joinWaitSec.
    await loadedAgain(bo, 0, "/shop?debug");
    await expect(bo).toHaveURL(/\/lobby\/[A-Z2-9]{5}/, { timeout: 30_000 });
    for (const p of [ann, bo]) await expect.poll(() => phase(p), { message: "the team's first turn", timeout: (HIDDEN_ROOM.joinWaitSec + 60) * 1000 }).toBe("play");
    expect(await ann.evaluate(() => (window as any).__waits), "other pages while it waited").toEqual([]);
    // Cy comes too late: refused, home with the server's words once, the pass forgotten. Di's pass on Cy's device is neither used nor dropped.
    const cy = others[1]!;
    await loadedAgain(cy, 1, "/shop?debug");
    await expect(cy.getByText(SERVER_LINES.matchStarted)).toBeVisible({ timeout: 30_000 });
    await expect(cy).toHaveURL(/:\d+\/(\?.*)?$/);
    await expect(cy.getByText("Can't join")).toHaveCount(0);
    expect(await pass(cy)).toBeNull();
    await loadedAgain(cy, 2, "/shop?debug");
    await expect(cy.getByRole("tab", { name: "Crates" }).or(cy.getByRole("heading", { name: /shop/i })).first()).toBeVisible({ timeout: 30_000 });
    await cy.waitForTimeout(1500);
    await expect(cy).toHaveURL(/\/shop/);
    await expect(cy.getByText(SERVER_LINES.matchStarted)).toHaveCount(0);
    expect(await pass(cy)).toContain(ids[2]!);
    // Loaded again in the fight: still his room's (the players box with no places).
    await ann.reload();
    await expect.poll(() => phase(ann), { timeout: 60_000 }).toBe("play");
    expect(await ann.evaluate(() => (window as any).match.hiddenRoom)).toBe(true);
    await expect(ann.locator(".bp-tower .tower-row").first()).toBeVisible();
    expect(await ann.locator(".bp-tower .t-pos").evaluateAll((es) => es.filter((e) => getComputedStyle(e).display !== "none").length), "place numbers in the players box").toBe(0);
    // The admin's 🏆 past the child and the man.
    const trophy = ann.getByRole("button", { name: "Win this form (testing)" });
    for (const next of ["adult", "simul"]) {
      await expect(trophy).toBeEnabled({ timeout: 60_000 });
      await trophy.click();
      for (const p of [ann, bo]) {
        await expect.poll(() => phase(p), { timeout: 60_000 }).toBe("play");
        const turn = await p.evaluate(() => (window as any).match.phase.board.fen as string);
        await submitMove(p, legalMoves(turn)[0]!, turn);
      }
      const there = () => ann.evaluate((n) => (n === "simul" ? (window as any).match.phase.kind === "simul" : ((window as any).match.boss?.form ?? "adult") === n && !(window as any).match.boss?.result), next).catch(() => false);
      await expect.poll(there, { message: `on to: ${next}`, timeout: 150_000 }).toBe(true);
    }
    // The four boards: each on their own big one (everyone but the first seat used to open on the first seat's), the others small over it,
    // each with its player's whole short name (a phone showed one letter of it, or none).
    for (const [p, name] of [[ann, "Ann"], [bo, "Bo"]] as const) {
      await expect.poll(() => phase(p), { timeout: 60_000 }).toBe("simul");
      await expect(p.locator(".rc-big .hb-board")).toBeVisible();
      await expect(p.locator(".rc-back"), `${name} is on their own board`).toHaveCount(0);
      await expect(p.locator(".rc-big .rc-tag")).toHaveCount(0);
      const tags = await p.locator(".rc-mini .rc-tag").evaluateAll((ts) =>
        ts.map((t) => {
          const n = t.querySelector<HTMLElement>(".rc-tag-name")!;
          const r = t.getBoundingClientRect();
          return { name: n.textContent!, whole: n.scrollWidth <= n.clientWidth, l: r.left, r: r.right };
        }),
      );
      expect(tags).toHaveLength(3);
      expect(tags.map((t) => t.name)).not.toContain(name);
      const mate = tags.find((t) => t.name === (name === "Ann" ? "Bo" : "Ann"));
      expect(mate, "the other one's name, whole").toMatchObject({ whole: true });
      for (const [i, t] of tags.entries()) expect(t.l, `tag ${i} clear of the last`).toBeGreaterThanOrEqual(i ? tags[i - 1]!.r : 0);
      expect(tags.at(-1)!.r).toBeLessThanOrEqual(p.viewportSize()!.width);
    }
    await still(bo, "four-boards-second-seat");
    // Ann resigns: her page, with the way back to the town and no word of ranking (it said "fewer than 2 real players"); the fight is
    // forgotten, so home stays home.
    await ann.evaluate(() => (window as any).match.resign());
    await expect(ann.locator(".results h1")).toHaveText("You resigned", { timeout: 20_000 });
    await expect(ann.getByRole("button", { name: "Back to town" })).toBeVisible();
    await expect(ann.locator(".results-unranked")).toHaveCount(0);
    expect(await pass(ann)).toBeNull();
    // Bo, who came back in from the shop, put out (as the server's answer to a kick has it): home with why, not the shop.
    await bo.evaluate(() => {
      const m = (window as any).match;
      m.leftHow = "kicked";
      m.goneResult = null;
      m.goneNow("left");
    });
    await expect(bo.getByText("You were removed from the party.")).toBeVisible({ timeout: 20_000 });
    await expect(bo).toHaveURL(/:\d+\/(\?.*)?$/);
    expect(await pass(bo)).toBeNull();
  } finally {
    await Promise.all(others.map((p) => p.context().close()));
  }
});

test("a 5th at his door is told a team is in the room (Eric, Dec 4), and you stay on the landing; a player can't fill the room with bots", async ({ page: admin, browser }) => {
  test.setTimeout(240_000);
  const townroom = `hb5-${test.info().project.name}-${Date.now().toString(36)}`;
  const phone = test.info().project.name === "phone";
  const b = await browser.newContext(phone ? { ...devices["iPhone 13"] } : { viewport: { width: 1280, height: 800 } });
  try {
    await admin.goto("/");
    await asServerAdmin(admin, "ops");
    await toLanding(admin, townroom);
    await climb(admin, "top", "Go up");
    const his = await hisCard(admin);
    await his.getByRole("button", { name: "Fill with 3 bots" }).click();
    await expect.poll(async () => (await hook(admin))?.info?.people ?? 0, { timeout: 10_000 }).toBe(4);
    // A player: up to the landing, the stairs up: a team is in the room.
    const player = await b.newPage();
    await player.goto("/");
    await asSignedIn(player, "hb5");
    await toLanding(player, townroom);
    expect(HIDDEN_ROOM_LINES.full).toBe("A team is in the room right now. Try again in a few minutes.");
    const note = player.getByRole("alertdialog", { name: HIDDEN_ROOM_LINES.full });
    // (A tap while the landing still fades in is dropped, as a door's is: tapped again until the answer shows.)
    await expect(async () => {
      if (await note.isVisible()) return;
      const up = await stairsCard(player, "top");
      await up.getByRole("button", { name: "Go up" }).click();
      await expect(note).toBeVisible({ timeout: 6000 });
    }).toPass({ timeout: 45_000 });
    await expect(room(player)).toHaveAttribute("data-part", "landing");
    await expect(player.getByRole("dialog", { name: "Stairs", exact: true })).toBeHidden();
    await player.waitForTimeout(700);
    await still(player, "door-locked");
    await note.getByRole("button", { name: "OK" }).click();
    await expect(note).toBeHidden();
    await expect(room(player)).toHaveAttribute("data-part", "landing");
    // (The server refuses a player's "Fill with 3 bots", whatever the app shows.)
    const res = await player.request.post("/api/town/hidden", { data: { action: "fill", room: townroom } });
    expect(await res.json()).toMatchObject({ message: "Admins only.", bots: true, people: 4 });
    // Someone leaves (the admin, and the bots with them): the door opens.
    await admin.close();
    await expect(async () => {
      const r = await player.request.post("/api/town/hidden", { data: { action: "look", room: townroom } });
      expect(((await r.json()) as { people: number }).people).toBe(0);
    }).toPass({ timeout: (HIDDEN_ROOM.silentSec + 15) * 1000 });
    await climb(player, "top", "Go up");
  } finally {
    await b.close();
  }
});

test("put out of his room for standing by a request (Eric, Dec 4): a note says why and when you can come back, you're on the landing, and the stairs say it again", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const townroom = `hbout-${test.info().project.name}-${Date.now().toString(36)}`;
  // (The test switches' numbers: put out after 6 s of standing by, kept out for a minute.)
  const limits = { cap: 6, shut: 60 };
  const others = await Promise.all([1, 2, 3].map(async () => (await browser.newContext()).newPage()));
  try {
    await page.goto("/");
    await asSignedIn(page, "hbout");
    await toLanding(page, townroom);
    await climb(page, "top", "Go up");
    await expect.poll(async () => (await hook(page))?.info?.in ?? false, { timeout: 10_000 }).toBe(true);
    // Three other accounts come in (the room is full) and challenge. You walk about and never tap Challenge.
    const ask = (p: Page, action: string, k: number) => p.request.post("/api/town/hidden", { data: { action, c: 2 + k, r: 2, hidden: false, room: townroom, limits } });
    for (const [k, p] of others.entries()) {
      await asSignedIn(p, `hbo${k}`);
      expect(await (await ask(p, "enter", k)).json()).toMatchObject({ in: true });
    }
    for (const [k, p] of others.entries()) await ask(p, "challenge", k);
    await expect.poll(async () => (await hook(page))?.info, { timeout: 10_000 }).toMatchObject({ people: 4, count: 3, yours: false });
    // Six seconds on you're out, with why and for how long, and back on the landing.
    const note = page.getByRole("alertdialog", { name: HIDDEN_ROOM_LINES.putOut(1) });
    await expect(note).toBeVisible({ timeout: 30_000 });
    await expect(note).toHaveText(/^Other players were waiting for the room and you hadn't challenged the Hidden Boss, so your place was freed for someone else\. You can come back in 1 minute\.\s*OK$/);
    await expect(room(page)).toHaveAttribute("data-part", "landing", { timeout: 20_000 });
    await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    await page.waitForTimeout(700);
    await still(page, "put-out");
    await note.getByRole("button", { name: "OK" }).click();
    await expect(note).toBeHidden();
    // The room has a place free, and the stairs still keep you out for your minute, with the same words.
    expect(await (await ask(others[0]!, "look", 0)).json()).toMatchObject({ people: 3 });
    await expect(async () => {
      if (await note.isVisible()) return;
      const up = await stairsCard(page, "top");
      await up.getByRole("button", { name: "Go up" }).click();
      await expect(note).toBeVisible({ timeout: 6000 });
    }).toPass({ timeout: 45_000 });
    await expect(room(page)).toHaveAttribute("data-part", "landing");
  } finally {
    await Promise.all(others.map((p) => p.context().close()));
  }
});
