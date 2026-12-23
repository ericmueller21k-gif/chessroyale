import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { BOARD_SEL, createLobbyFromHome, test, watchFor, bossAloneFromHome , readsProfile } from "./helpers.ts";
import { HOLLOW_LINES } from "../packages/app/src/characters/hollow.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { phase, play, playQuiet, powers, squareAt, tap, yourMove } from "./boss-battle.ts";

/**
 * Hollow, the Darkness boss, played alone on a phone and a computer with real taps: his first cover of the dark (the
 * square of the piece he moved), a dark square selected (the glow, no dots), Boss alone's ten bulbs (Eric, Nov 5: a wrong
 * move attempt into the dark puts one out, with his taunt; a legal move out of the dark; the 3rd out, the dark moves for
 * you; a 2 x 2 block; the 10th out, total darkness and the loss), and Lights out from the admins' test trigger: the
 * night over every square, a piece found, a wrong square, the misses costing 10 each, the lights back. Online (a crowd)
 * a wrong attempt still costs -5 (only for you), with his taunt.
 */
const fenNow = (p: Page) => p.evaluate(() => (window as any).match.phase.board.fen as string);
const myPoints = (p: Page) => p.evaluate(() => (window as any).match.standings().find((s: { isYou: boolean }) => s.isYou).points as number);

/** A square's middle on screen. */

/** Your move's clock has started (the board takes taps). */

/** Plays a move with two taps (again if the board wasn't taking moves yet). */

/** How opaque a canvas over the board is at a square's middle (255: it hides what's under it). */
const covered = (page: Page, square: string, canvas: string) =>
  squareAt(page, square).then((q) =>
    page
      .locator(canvas)
      .first()
      .evaluate((c: HTMLCanvasElement, [x, y]) => {
        const r = c.getBoundingClientRect();
        return c.getContext("2d")!.getImageData(Math.floor(((x! - r.left) / r.width) * c.width), Math.floor(((y! - r.top) / r.height) * c.height), 1, 1).data[3];
      }, [q.x, q.y]),
  );

const empties = (fen: string, squares: string[]) => squares.filter((s) => !new Chess(fen).get(s as never));

/** The sounds played since the log was started (sound.ts logs every play()), by name. */
const soundsHeard = (p: Page) => p.evaluate(() => ((window as any).__soundLog ?? []).map((s: string) => s.split(":")[0]) as string[]);

/**
 * Where the battle's parts are (Dec 23): Lights out's dock keeps a turn's height, so nothing moves as it starts (it was 62 px for 34: the
 * meter ran out of a computer's window, and on a phone your pawn, Hollow and the panel went down 28 px).
 */
const places = (page: Page) =>
  page.evaluate(() =>
    [".board-wrap", ".boss-dock-main", ".gk-unit", ".you-pawn", ".dk-panel"].map((sel) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return `${sel} ${r ? [r.top, r.bottom].map(Math.round) : "none"}`;
    }),
  );
/** Lights out's round is on: every part where it was, the crowd's meter whole in the window. */
async function nothingMoved(page: Page, before: string[]) {
  await expect.poll(() => places(page), { message: "Lights out moves nothing" }).toEqual(before);
  const under = await page.locator(".lo-meter[role=meter]").evaluate((e) => Math.round(e.getBoundingClientRect().bottom - innerHeight));
  expect(under, "the crowd's meter in the window").toBeLessThanOrEqual(0);
}

/** His line in his speech bubble now (its whole text), or null. */
const bubbleLine = (p: Page) => p.evaluate(() => document.querySelector(".bc-bubble")?.getAttribute("aria-label") ?? null).catch(() => null);
/**
 * His bubble's line clipped, or "" when it shows whole: its text's scroll size within its box, and every box of the text inside
 * the bubble (its rows never cut by the box's edge).
 */
const bubbleClipped = (p: Page) =>
  p.evaluate(() => {
    const el = document.querySelector<HTMLElement>(".bc-bubble");
    if (!el) return "no bubble";
    const label = el.getAttribute("aria-label") ?? "";
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) return `${label}: scroll ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`;
    const box = el.getBoundingClientRect();
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const out = [...rg.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5).find((q) => q.left < box.left - 0.5 || q.right > box.right + 0.5 || q.top < box.top - 0.5 || q.bottom > box.bottom + 0.5);
    if (out) return `${label}: a row at ${Math.round(out.left)},${Math.round(out.top)}-${Math.round(out.right)},${Math.round(out.bottom)} past the box ${Math.round(box.left)},${Math.round(box.top)}-${Math.round(box.right)},${Math.round(box.bottom)}`;
    if (box.left < 0 || box.top < 0 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) return `${label}: the box off screen`;
    return "";
  });
/** Every taunt and the dark's move line (characters/hollow.ts HOLLOW_LINES.misplay; components/Hollow.tsx HOLLOW_BULB_LINES). */
const TAUNT_LINES = ["Nice try.", "What, can't play in the dark?", "Something was there. Wasn't it?", "You reached for nothing.", "Feeling around, are we?", "The dark remembers. You don't.", "Not there. Never there.", "Wrong. And it's getting darker."];
/** His taunts on a misplay (characters/hollow.ts HOLLOW_LINES.misplay). */
const TAUNTS = /^(Nice try\.|What, can't play in the dark\?|Something was there\. Wasn't it\?|You reached for nothing\.|Feeling around, are we\?|The dark remembers\. You don't\.|Not there\. Never there\.|Wrong\. And it's getting darker\.)$/;
/** HOLLOW_STILLS=<folder>: the stills for docs/hollow-bulbs/, written there. */
const STILLS = process.env.HOLLOW_STILLS ?? "";
const still = (p: Page, name: string) => p.screenshot({ path: `${STILLS}/${name}-${test.info().project.name}.png` });

/** An element's box is wholly on screen, and below the boss bar (nothing over it). */
const onScreen = (p: Page, selector: string) =>
  p.locator(selector).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    const bar = document.querySelector(".boss-bar")?.getBoundingClientRect();
    return r.height > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && (!bar || r.top >= bar.bottom);
  });

test("Hollow's dark, Boss alone: his first cover, a dark square selected, his ten bulbs, a wrong attempt (a bulb out and a taunt), a legal move out of the dark, the dark's move at the 3rd bulb", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=60&boss=hollow&laststand=0");
  await bossAloneFromHome(page);
  await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
  const boss = await page.evaluate(() => (window as any).match.boss);
  expect(boss.name).toBe("Hollow");
  // Always Black, from the starting position.
  expect(boss.crowdSide).toBe("w");
  expect(boss.board.history).toEqual([]);
  await expect(page.locator(".boss-intro-name")).toHaveText("Hollow");

  // Move 1; he replies and covers the square of the piece he moved (DARKNESS!), his bulbs relit.
  const seen = await watchFor(page, { banner: { selector: ".fight-banner.power-cut", text: /DARKNESS!/ } });
  // Your move knocks as it lands, before any sound of his (Eric, Oct 10: a new sound instead of the move's). A real
  // player thinks a while, so the engine's search is done and the move is scored at once: the screen it went in on is
  // replaced before it paints, which had taken its knock with it.
  await yourMove(page, { timeout: 60_000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => ((window as any).__soundLog = []));
  await play(page, "e2e4", { timeout: 60_000 });
  await expect.poll(() => soundsHeard(page), { timeout: 10_000 }).toContain("move");
  const heard = await soundsHeard(page);
  expect(heard[0], heard.join(", ")).toBe("move");
  await expect.poll(async () => (await seen.seen()).banner, { timeout: 30_000 }).toBe(true);
  await yourMove(page, { timeout: 60_000 });
  const p2 = await powers(page);
  expect(p2.dark).toHaveLength(1);
  const sq: string = p2.dark[0].square;
  expect(await page.evaluate(() => (window as any).match.boss.board.lastMove.slice(2, 4))).toBe(sq);
  expect(p2.bulbs).toBe(3);
  await expect(page.locator(`.power-board .pw-dark[data-square="${sq}"]`)).toHaveAttribute("data-state", "dark");
  // His piece there is hidden: the dark is opaque over the square's middle.
  await expect.poll(() => covered(page, sq, ".pw-dark-board"), { timeout: 5000 }).toBe(255);

  // Tapped, the dark square is selected: the green glow round it, no move dots, nothing picked up.
  await tap(page, sq);
  await expect(page.locator(".board-wrap").first()).toHaveAttribute("data-dark-sel", sq);
  await expect(page.locator(`${BOARD_SEL.square}.selected`)).toHaveCount(1);
  await expect(page.locator(`${BOARD_SEL.square}.move-dest`)).toHaveCount(0);
  // Boss alone: his strand of ten bulbs, all lit, in the boss bar (Eric, Nov 5).
  await expect(page.locator(".life-strip")).toHaveAttribute("data-lit", "10");
  expect(
    await page.locator(".life-strip").first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      // (Inside the bar's free room, under the status: e2e/boss-bar.spec.ts keeps that room's place.)
      const slot = el.closest(".boss-prop")!.getBoundingClientRect();
      const inSlot = r.left >= slot.left - 0.5 && r.right <= slot.right + 0.5 && r.top >= slot.top - 0.5 && r.bottom <= slot.bottom + 0.5;
      return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && inSlot;
    }),
  ).toBe(true);
  // A move from it that isn't legal (it's his piece): a bulb goes out (no points), his taunt, and you pick again.
  const before = await myPoints(page);
  await page.evaluate(() => ((window as any).__soundLog = []));
  await tap(page, empties(await fenNow(page), ["a3", "h3", "a4", "h4"])[0]!);
  await expect(page.locator(".dark-note")).toContainText("Bulb out · 9 left");
  await expect(page.locator(".pw-cost")).toHaveCount(0);
  await expect(page.locator(".life-strip")).toHaveAttribute("data-lit", "9");
  await expect.poll(() => soundsHeard(page), { timeout: 5000 }).toContain("hollowFizz");
  await expect.poll(() => bubbleLine(page), { timeout: 15_000 }).toMatch(TAUNTS);
  // (Typed out in full: the still shows the whole line.)
  await expect.poll(() => page.evaluate(() => document.querySelector(".bc-bubble .speech-rest")?.textContent ?? ""), { timeout: 8000 }).toBe("");
  await expect.poll(() => bubbleClipped(page), { timeout: 3000 }).toBe("");
  if (STILLS) await still(page, "bulbs-taunt");
  expect(await phase(page)).toBe("play");
  // A legal move out of the dark. (For the test, the dark falls on your knight: covers land on his pieces or yours at
  // random.) Tap it: no dots; then f3.
  await page.evaluate(() => {
    const m = (window as any).match;
    const p = m.runner.state.boss.powers;
    m.runner.state = { ...m.runner.state, boss: { ...m.runner.state.boss, powers: { ...p, dark: [...p.dark, { square: "g1", at: p.turn, until: p.turn + 9 }] } } };
  });
  await expect(page.locator('.power-board .pw-dark[data-square="g1"]')).toHaveCount(1);
  await tap(page, "g1");
  await expect(page.locator(".board-wrap").first()).toHaveAttribute("data-dark-sel", "g1");
  await expect(page.locator(`${BOARD_SEL.square}.move-dest`)).toHaveCount(0);
  await tap(page, "f3");
  await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
  await expect.poll(() => page.evaluate(() => (window as any).match.moves.at(-1)?.move), { timeout: 30_000 }).toBe("g1f3");
  // The bulb cost no points (alone, a move's own score is 0).
  expect(await page.evaluate(() => (window as any).match.moves.at(-1).roundScore)).toBe(0);
  expect(await myPoints(page)).toBe(before);

  // Next turn: two more wrong attempts, and the 3rd bulb out: the dark moves for you (a short dark flash, his line), a bad
  // move the rules picked, played as yours. No 5-a-turn cutoff alone: the bulbs replace it.
  await yourMove(page, { timeout: 60_000 });
  const fen = await fenNow(page);
  // (From a dark square that isn't yours, nothing is legal: his piece's, or an empty one.)
  const his = ((await powers(page)).dark as { square: string }[]).map((d) => d.square).find((s) => new Chess(fen).get(s as never)?.color !== "w")!;
  const empty = empties(fen, ["a3", "a4", "a5", "a6", "h3", "h4", "h5", "h6"]);
  await page.evaluate(() => ((window as any).__soundLog = []));
  for (let i = 0; i < 2; i++) {
    await tap(page, his);
    await tap(page, empty[i]!);
    await expect.poll(() => page.evaluate(() => (window as any).match.darkNote?.bulbs ?? 0), { timeout: 5000 }).toBe(i + 2);
  }
  expect(await page.evaluate(() => (window as any).match.darkNote.forced ?? false)).toBe(true);
  await expect(page.locator(".pw-dark-forced")).toBeVisible();
  // (Eric, Dec 13: the forced line is one of its three, picked by the moment.)
  await expect.poll(() => page.locator(".dark-note").textContent(), { timeout: 5000 }).toMatch(/The dark moves for you|You have no choice|Nothing for you here/);
  await expect.poll(() => bubbleLine(page), { timeout: 5000 }).toMatch(FORCED_RE);
  if (STILLS) await still(page, "bulbs-forced");
  await expect(page.locator(".life-strip")).toHaveAttribute("data-lit", "7");
  // Taps do nothing meanwhile.
  await tap(page, "a2");
  await tap(page, "a3");
  await expect.poll(() => page.evaluate(() => (window as any).match.moves.length), { timeout: 30_000 }).toBe(3);
  const forced = await page.evaluate(() => (window as any).match.runner.state.boss.powers.forced);
  expect(forced.at).toBe(3);
  expect(await page.evaluate(() => (window as any).match.moves.at(-1).move)).toBe(forced.move);
  expect(await soundsHeard(page)).toContain("hollowForced");
  expect(errors).toEqual([]);
});

const FORCED_RE = /^(The dark moves for you\.|You have no choice\. Go on\.|Nothing for you here\. Move on\.)$/;

test("a small phone with a bar across the page's top: \"Bulb out · 9 left\" whole, 11 px or more (Dec 23: \"Bulb o…\")", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/?debug&clock=60&boss=hollow&laststand=0");
  // (`--maint-h`: the maintenance banner's height.)
  await page.addStyleTag({ content: "html { --maint-h: 48px !important; }" });
  await bossAloneFromHome(page);
  await play(page, "e2e4", { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  await tap(page, (await powers(page)).dark[0].square);
  await tap(page, empties(await fenNow(page), ["a3", "h3", "a4", "h4"])[0]!);
  const note = page.locator(".dark-note");
  await expect(note).toHaveText("Bulb out · 9 left");
  const seen = await note.evaluate((el) => {
    const [words, box] = [document.createRange(), el.closest(".dk-text")!.getBoundingClientRect()];
    words.selectNodeContents(el);
    const r = words.getBoundingClientRect();
    return { past: Math.max(box.left - r.left, r.right - box.right), px: parseFloat(getComputedStyle(el).fontSize) };
  });
  expect(seen.past, JSON.stringify(seen)).toBeLessThanOrEqual(0.5);
  expect(seen.px).toBeGreaterThanOrEqual(11);
});

test("Hollow's taunts and \"The dark moves for you.\" show whole in his bubble, typed out: nothing clipped (a phone 390 wide, a computer 1440)", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.setViewportSize(test.info().project.name === "phone" ? { width: 390, height: 844 } : { width: 1440, height: 900 });
  await page.goto("/?debug&clock=60&boss=hollow&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  const bad: string[] = [];
  for (const line of [...TAUNT_LINES, "The dark moves for you.", "You have no choice. Go on.", "Nothing for you here. Move on."]) {
    await page.evaluate((t) => (globalThis as { sayBoss?: (t: string) => boolean }).sayBoss!(t), line);
    await expect.poll(() => bubbleLine(page), { timeout: 5000 }).toBe(line);
    await expect.poll(() => page.evaluate(() => document.querySelector(".bc-bubble .speech-rest")?.textContent ?? "x"), { timeout: 8000 }).toBe("");
    // (Its box settles to the line, in the pixel font, a frame or two after it shows.)
    await page.waitForTimeout(150);
    const clipped = await bubbleClipped(page);
    if (clipped) bad.push(clipped);
  }
  expect(bad).toEqual([]);
});

test("Hollow's bulbs (Boss alone): a 2 x 2 block of the dark drawn, then the 10th bulb out: total darkness, his line, the loss", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // (Test switches: 9 bulbs already out; his first cover brings a 2 x 2 block too.)
  await page.goto("/?debug&clock=60&boss=hollow&laststand=0&bulbs=9&darkblock=2");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  await expect(page.locator(".life-strip")).toHaveAttribute("data-lit", "1");
  const seen = await watchFor(page, { banner: { selector: ".fight-banner.power-cut", text: /DEEPER DARK!/ } });
  await play(page, "e2e4", { timeout: 60_000 });
  await expect.poll(async () => (await seen.seen()).banner, { timeout: 30_000 }).toBe(true);
  await yourMove(page, { timeout: 60_000 });
  // The block: four squares in a 2 x 2, each dark and hiding what's there.
  const block = await page.evaluate(() => (window as any).match.boss.powers.events.find((e: { kind: string }) => e.kind === "darkBlock"));
  expect(block.size).toBe(2);
  const f = block.square.charCodeAt(0);
  const r = Number(block.square[1]);
  const squares = [0, 1].flatMap((dr) => [0, 1].map((df) => `${String.fromCharCode(f + df)}${r + dr}`));
  for (const sq of squares) await expect(page.locator(`.power-board .pw-dark[data-square="${sq}"]`)).toHaveAttribute("data-state", "dark");
  for (const sq of squares) await expect.poll(() => covered(page, sq, ".pw-dark-board"), { timeout: 5000 }).toBe(255);
  if (STILLS) await still(page, "bulbs-block2");
  // The last bulb: a wrong move into the dark.
  const fen = await fenNow(page);
  const dark = ((await powers(page)).dark as { square: string }[]).map((d) => d.square);
  const from = dark.find((s) => new Chess(fen).get(s as never)?.color !== "w")!;
  await page.evaluate(() => ((window as any).__soundLog = []));
  await tap(page, from);
  await tap(page, empties(fen, ["a3", "h3", "a4", "h4", "a5", "h5"]).find((s) => s !== from)!);
  // Total darkness: the screen goes black, his line, why; then the loss, and why.
  await expect(page.locator(".hollow-blackout")).toBeVisible();
  await expect(page.locator(".hollow-blackout")).toHaveAttribute("aria-label", /^Hollow: (Lights out\. Forever\.|Out goes the light\.|The room goes dark, and stays that way\.) Your last bulb went out\.$/);
  await expect(page.locator(".hollow-blackout .hb-why.on")).toBeVisible({ timeout: 5000 });
  const cover = await page.locator(".hollow-blackout").evaluate((el) => {
    const b = el.getBoundingClientRect();
    return [b.left, b.top, b.right - innerWidth, b.bottom - innerHeight].map(Math.round);
  });
  expect(cover).toEqual([0, 0, 0, 0]);
  if (STILLS) await still(page, "bulbs-blackout");
  expect(await soundsHeard(page)).toContain("hollowBlackout");
  await expect.poll(() => phase(page), { timeout: 15_000 }).toBe("results");
  await expect(page.locator(".results h1")).toHaveText("Defeat");
  await expect(page.locator(".team-result.bad")).toContainText("won: the last of your ten bulbs went out.");
  expect(await page.evaluate(() => (window as any).match.phase.blackout)).toBe(true);
  if (STILLS) await still(page, "bulbs-result");
  expect(errors).toEqual([]);
});

test("Hollow's bulbs, Nov 12: his six under his bar count every move, yours and his, as wide as it; your ten bigger, at the card's right", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=60&boss=hollow&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  const strip = page.locator(".bulb-strip");
  const lit = () => strip.getAttribute("data-lit");
  // Before his first cover: your first move and his (which brings it).
  await expect(strip).toHaveAttribute("data-of", "6");
  expect(await lit()).toBe("2");
  const box = await page.evaluate(() => {
    const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const [s, m, life, card, next] = [r(".bulb-strip"), r(".boss-bar .rage-meter"), r(".life-strip"), r(".boss-prop"), r(".boss-next")];
    return { s: [s.left, s.right, s.top], m: [m.left, m.right, m.bottom], life: [life.left, life.right, life.width], card: [card.left, card.right], next: next.right };
  });
  // The six: as wide as his rage meter above it (within 2 px), under it.
  expect(Math.abs(box.s[0]! - box.m[0]!), JSON.stringify(box)).toBeLessThanOrEqual(2);
  expect(Math.abs(box.s[1]! - box.m[1]!), JSON.stringify(box)).toBeLessThanOrEqual(2);
  expect(box.s[2]!).toBeGreaterThanOrEqual(box.m[2]! - 0.5);
  // Your ten (Eric, Nov 12: "way bigger"): a computer's at least 1.6x its old 110 px, a phone's past its old 95; at the card's
  // right, under the status, inside the room (never over his name).
  const computer = test.info().project.name === "desktop";
  expect(box.life[2]!, JSON.stringify(box)).toBeGreaterThanOrEqual(computer ? 1.6 * 110 : 1.15 * 95);
  expect(Math.abs(box.life[1]! - box.next), JSON.stringify(box)).toBeLessThanOrEqual(3);
  expect(box.life[0]!).toBeGreaterThanOrEqual(box.card[0]! - 0.5);
  // A bulb out with your move, another with his; his cover relights all six. (Your move's count shows only while he thinks,
  // which can be a few frames when his reply comes quickly: main's run 43250918402 polled past it. So every value the strip
  // shows is recorded each frame, and the order is checked.)
  await page.evaluate(() => {
    const w = window as unknown as { __lits: string[] };
    w.__lits = [];
    const look = () => {
      const v = document.querySelector(".bulb-strip")?.getAttribute("data-lit") ?? "";
      if (v && w.__lits.at(-1) !== v) w.__lits.push(v);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const lits = () => page.evaluate(() => (window as unknown as { __lits: string[] }).__lits);
  await play(page, "e2e4", { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  expect((await powers(page)).dark).toHaveLength(1);
  await expect.poll(lit, { timeout: 10_000 }).toBe("6");
  expect(await lits()).toEqual(["2", "1", "6"]);
  await play(page, "d2d4", { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  expect(await lit()).toBe("4");
  expect(await lits()).toEqual(["2", "1", "6", "5", "4"]);
  expect(await strip.getAttribute("data-bulbs")).toBe("2");
  if (STILLS) await still(page, "bulbs-six");
  expect(errors).toEqual([]);
});

/**
 * Watches the row under the board through Lights out, every frame, round by round (Eric, Oct 10: what to find whole, on screen, for the
 * whole round): one prompt from the round's first frame to the end of its answers, inside the screen; and the taunts he says meanwhile.
 */
async function watchPrompt(page: Page) {
  await page.evaluate(() => {
    type Seen = { frames: number; bad: string | null; text: string | null };
    const out = ((window as any).__loPrompt = { rounds: {} as Record<number, Seen>, taunts: [] as string[] });
    let began = false;
    const loop = () => {
      const marks = document.querySelector(".lo-marks");
      if (began && !marks) return;
      began ||= !!marks;
      const round = Number(marks?.getAttribute("data-round") ?? -1);
      if (round >= 0) {
        const r = (out.rounds[round] ??= { frames: 0, bad: null, text: null });
        r.frames++;
        const el = document.querySelector<HTMLElement>(".lo-dock .lo-prompt");
        const b = el?.getBoundingClientRect();
        const text = el?.querySelector("strong")?.textContent ?? null;
        const why =
          !el || !b ? "no prompt"
          : getComputedStyle(el).visibility !== "visible" ? "hidden"
          : b.height === 0 || b.top < 0 || b.left < 0 || b.right > innerWidth || b.bottom > innerHeight ? `off screen ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`
          : el.scrollHeight > el.clientHeight + 1 ? `cut: ${el.scrollHeight} px in ${el.clientHeight}`
          : r.text !== null && text !== r.text ? `"${r.text}" became "${text}"`
          : null;
        if (why && !r.bad) r.bad = `frame ${r.frames}: ${why}`;
        r.text ??= text;
      }
      const taunt = document.querySelector(".bc-bubble.lights-find")?.getAttribute("aria-label");
      if (taunt && !out.taunts.includes(taunt)) out.taunts.push(taunt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  return () => page.evaluate(() => (window as any).__loPrompt as { rounds: Record<number, { frames: number; bad: string | null; text: string | null }>; taunts: string[] });
}

/** Your profile says you're an admin (as /api/me does for an email in ADMIN_EMAILS). */
async function asAdmin(page: Page) {
  await page.route("**/api/me*", async (route) => {
    if (!readsProfile(route.request())) return route.continue();
    const res = await route.fetch();
    const body = await res.json().catch(() => null);
    await route.fulfill({ response: res, json: body ? { ...body, admin: true } : body });
  });
}

test("Hollow's Lights out (the admins' trigger): the night over every square, a piece found, a wrong square, 10 a miss, the lights back", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asAdmin(page);
  await page.goto("/?debug&clock=60&boss=hollow&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  const atRest = await places(page);
  // Pressed during your turn: it comes at the start of his turn, after your move.
  const btn = page.locator(".ult-test");
  await expect(btn).toHaveAccessibleName("Trigger ultimate (testing)");
  await btn.click();
  await expect(btn).toHaveAccessibleName("Ultimate next turn (testing)");
  const banner = await watchFor(page, { lights: { selector: ".fight-banner.power-cut", text: /LIGHTS OUT!/ } });
  await play(page, "e2e4", { timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => !!(window as any).match.phase.lights), { timeout: 20_000 }).toBe(true);
  const prompts = await watchPrompt(page);
  const lights = await page.evaluate(() => (window as any).match.phase.lights);
  expect(lights.rounds.map((r: { pieces: string[] }) => r.pieces.length)).toEqual([1, 2, 3]);
  // The clocks stopped: he hasn't moved yet.
  expect(await page.evaluate(() => (window as any).match.boss.board.history.length)).toBe(1);
  const before = await myPoints(page);
  const c = new Chess(await page.evaluate(() => (window as any).match.boss.board.fen as string));
  // The squares answering a target: his pieces of its type (a pawn: on its file).
  const his = (t: { type: string; file?: string }) => "abcdefgh".split("").flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`)).filter((s) => c.get(s as never)?.color === "b" && c.get(s as never)?.type === t.type && (!t.file || s[0] === t.file));
  // Round 1 opens: night over every square (opaque at each middle), his prompt; every square takes a tap.
  await expect(page.locator('.lo-marks[data-round="0"][data-open="1"]')).toHaveCount(1, { timeout: 15_000 });
  expect((await banner.seen()).lights).toBe(true);
  for (const s of ["a1", "h8", "e4", "d5"]) expect(await covered(page, s, ".lo-board canvas"), s).toBe(255);
  await expect(page.locator(".boss-dock")).toContainText(/Find (my|one of my|:)/);
  // The round's prompt sits in the dock, whole and in view, below the boss bar; the crowd's meter beside the line
  // (70%) it must hold, nothing settled yet.
  await expect(page.locator(".lo-dock .lo-prompt")).toContainText(/Find/);
  expect(await onScreen(page, ".lo-dock .lo-prompt")).toBe(true);
  // (The panel's words start under the admins' testing buttons, Dec 23.)
  const [words, tools] = await page.evaluate(() => {
    const r = document.createRange();
    r.selectNodeContents(document.querySelector(".bp .mv-empty")!);
    return [r.getBoundingClientRect().top, Math.max(...[...document.querySelectorAll(".boss-dock > .gk-tool")].map((e) => e.getBoundingClientRect().bottom))];
  });
  expect(words, "the panel's words are under the testing buttons").toBeGreaterThanOrEqual(tools!);
  const meter = page.locator(".lo-meter[role=meter]");
  await nothingMoved(page, atRest);
  await expect(meter).toBeVisible();
  await expect(meter).toHaveAttribute("data-settled", "0");
  const target = his(lights.rounds[0].targets[0])[0]!;
  await tap(page, target);
  await expect(page.locator(`.lo-found[data-square="${target}"][data-round="0"]`)).toHaveCount(1);
  // The meter moves with it: 1 of 1.
  await expect(meter).toHaveAttribute("aria-valuenow", "100");
  // One piece, one try: the round is over at once, its answers show.
  await expect.poll(() => page.evaluate(() => (window as any).match.phase.lights?.rounds[0].answers?.length ?? 0), { timeout: 5000 }).toBeGreaterThan(0);
  // Round 2: a wrong square (an empty one), then nothing more. The tap gives a second more: the bar bumps, "+1s".
  await expect(page.locator('.lo-marks[data-round="1"][data-open="1"]')).toHaveCount(1, { timeout: 15_000 });
  // Its prompt is the new round's, and stays whole and in view through the round (not typed out and gone).
  const prompt2 = await page.locator(".lo-dock .lo-prompt strong").textContent();
  expect(prompt2).not.toBe(null);
  const failed = await watchFor(page, { twice: { selector: ".fight-banner.power-cut", text: /TWICE!/ } });
  const bump = await watchFor(page, { plus: { selector: ".lo-plus", text: /\+1s/ } });
  const empty = empties(await page.evaluate(() => (window as any).match.boss.board.fen as string), ["e5", "e4", "a5", "h5"])[0]!;
  await tap(page, empty);
  await expect.poll(() => page.evaluate(() => (window as any).match.phase.lights?.mine[1].wrong), { timeout: 5000 }).toEqual([empty]);
  expect((await bump.seen()).plus).toBe(true);
  let checks = 0;
  for (let i = 0; i < 4 && (await page.locator('.lo-marks[data-round="1"][data-open="1"]').count()) === 1; i++, checks++) {
    expect(await page.locator(".lo-dock .lo-prompt strong").textContent()).toBe(prompt2);
    expect(await onScreen(page, ".lo-dock .lo-prompt")).toBe(true);
    await page.waitForTimeout(1000);
  }
  expect(checks).toBeGreaterThanOrEqual(2);
  // Its answers show as it ends; the lights come back, his move follows, and the misses cost 10 each. 1 found of 6
  // is under the line (70%): after his move, he moves again (TWICE!), a quiet move, before your turn.
  await expect.poll(() => page.evaluate(() => (window as any).match.phase.lights?.rounds[1].answers?.length ?? 0), { timeout: 15_000 }).toBeGreaterThan(0);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  expect((await failed.seen()).twice).toBe(true);
  // The row under the board: each round's sentence whole and on screen, every frame of the round; and a taunt of his a round, all different.
  const said = await prompts();
  for (const i of [0, 1, 2]) {
    expect(said.rounds[i]?.frames ?? 0, `round ${i + 1}: frames watched`).toBeGreaterThan(30);
    expect(said.rounds[i]!.bad, `round ${i + 1}: the prompt`).toBeNull();
    expect(said.rounds[i]!.text, `round ${i + 1}: his sentence`).toMatch(/^Find .+\.$/);
  }
  expect(new Set([0, 1, 2].map((i) => said.rounds[i]!.text)).size).toBe(3);
  expect([...said.taunts].sort()).toEqual([...HOLLOW_LINES.lightsFind!].sort());
  const end = await page.evaluate(() => (window as any).match.boss);
  expect(end.board.history.length).toBe(3);
  expect(end.powers.lightsExtra).toBe("played");
  expect(end.lastMove.move).toBe(end.board.history[2]);
  expect(new Chess(end.board.fen).turn()).toBe("w");
  // 1 found of 6: 5 missed.
  expect(await myPoints(page)).toBe(before - 50);
  const p = await powers(page);
  expect(p.lightsAt).toBe(1);
  // The meter spent: empty, held so through this turn (his extra move belonged to the ultimate), then filling again.
  expect(p.rage).toBe(0);
  expect(p.paused).toBe(true);
  await expect(page.locator(".rage-meter.paused")).toBeVisible();
  await expect(btn).toHaveAccessibleName("Ultimate under way (testing)");
  expect(errors).toEqual([]);
});

test("Lights out: Hollow whole on the screen and his words inside the page, on both tablets and Eric's laptop (Dec 23: his head was past the window's top, his words under a sideways tablet's black bar)", async ({ browser }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough: it opens its own screens");
  test.setTimeout(6 * 60_000);
  // (`strip`: a bar across the page's top (`--banner-h`: the maintenance banner's, a tutorial's Skip bar), watched to the last round's longer line.)
  for (const [width, height, touch, strip] of [[768, 1024, true, 0], [1024, 768, true, 0], [1536, 730, false, 0], [1920, 1080, false, 28]] as const) {
    const at = `${width} x ${height}${strip ? `, ${strip} px strip` : ""}`;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    const page = await context.newPage();
    await page.goto("/?debug&clock=60&boss=hollow&laststand=0&power=lightsout");
    if (strip) await page.addStyleTag({ content: `html { --maint-h: ${strip}px !important; }` });
    await bossAloneFromHome(page);
    // (Lights out comes on turn 2.)
    await playQuiet(page, { timeout: 60_000 });
    await playQuiet(page, { timeout: 60_000 });
    await expect(page.locator('.lo-marks[data-round="0"][data-open="1"]')).toHaveCount(1, { timeout: 30_000 });
    // Every frame of the first round (or of all three): how far his drawing and his box are inside the page (a sideways tablet's lies between its black bars).
    const seen = await page.evaluate(
      (strip) =>
        new Promise<{ frames: number; figure: number; words: number; anims: string[] }>((done) => {
          const out = { frames: 0, figure: Infinity, words: Infinity, anims: [] as string[] };
          const inside = (top: number, bottom: number) => {
            const page = document.querySelector("html.tablet-across")?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight };
            return Math.min(top - page.top - strip, page.bottom - bottom);
          };
          const look = () => {
            const round = document.querySelector<HTMLElement>(".lo-marks")?.dataset.round;
            if (!round || (round !== "0" && !strip)) return done(out);
            const cv = [...document.querySelectorAll<HTMLCanvasElement>("canvas.boss-moment, .boss-char-sprite")].find((c) => c.getClientRects().length && getComputedStyle(c).visibility !== "hidden");
            const box = [...document.querySelectorAll(".bc-bubble")].find((e) => e.getClientRects().length)?.getBoundingClientRect();
            if (cv && box) {
              const r = cv.getBoundingClientRect();
              const { data, width: w, height: h } = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height);
              const rows = Array.from({ length: h }, (_, y) => y).filter((y) => data.subarray(y * w * 4, (y + 1) * w * 4).some((v, i) => i % 4 === 3 && v > 40));
              out.frames++;
              out.figure = Math.min(out.figure, inside(r.top + (rows[0]! * r.height) / h, r.top + ((rows.at(-1)! + 1) * r.height) / h));
              out.words = Math.min(out.words, inside(box.top, box.bottom));
              const anim = cv.closest<HTMLElement>("[data-anim]")?.dataset.anim;
              if (anim && !out.anims.includes(anim)) out.anims.push(anim);
            }
            requestAnimationFrame(look);
          };
          look();
        }),
      strip,
    );
    expect(seen.frames, `${at}: frames watched`).toBeGreaterThan(20);
    expect.soft(seen.figure, `${at}: his drawing inside the page (px)`).toBeGreaterThanOrEqual(0);
    expect.soft(seen.words, `${at}: his words inside the page (px)`).toBeGreaterThanOrEqual(0);
    // (Beside a computer's board he plays the test's own countdown where he stands.)
    if (width > 768) expect(seen.anims.some((a) => /^test\d$/.test(a)), `${at}: his countdown, ${seen.anims}`).toBe(true);
    await context.close();
  }
});

for (const touch of [true, false])
  test(`Lights out: his words cover no word of the bar, the top line or the row under the board, nor a square to tap, at every key size (Dec 23, finding 96): ${touch ? "phones and tablets" : "computers"}`, async ({ browser }) => {
    test.skip(test.info().project.name !== "phone", "one run is enough: it opens its own screens");
    test.setTimeout(6 * 60_000);
    // (A short phone too: its board is smaller, and the row under it is as wide as the board.)
    for (const { name, width, height } of [...KEY_SIZES, { name: "short phone", width: 390, height: 664, mobile: true }].filter((s) => s.mobile === touch)) {
      const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
      const page = await context.newPage();
      await asAdmin(page);
      await page.goto("/?debug&clock=60&boss=hollow&laststand=0");
      await bossAloneFromHome(page);
      await yourMove(page, { timeout: 60_000 });
      await page.locator(".ult-test").click();
      await play(page, "e2e4", { timeout: 60_000 });
      await expect(page.locator('.lo-marks[data-round="0"]')).toHaveCount(1, { timeout: 30_000 });
      // Every 50 ms of the three rounds: his box against each word, and the squares; the rounds it showed in; the row's sentence whole.
      const seen = await page.evaluate(
        (squares) =>
          new Promise<{ over: string[]; rounds: string[]; short: string[]; long: number[]; gap: number; past: number }>((done) => {
            const out = { over: new Set<string>(), rounds: new Set<string>(), short: new Set<string>() };
            // (The meter at 100%, finding 97: how far its number stands from the words beside it, and how far they run out of it.)
            const [pct, of, meter] = [".lo-meter-pct", ".lo-meter-of", ".lo-meter"].map((s) => document.querySelector<HTMLElement>(s)!) as [HTMLElement, HTMLElement, HTMLElement];
            const [number, was] = [pct.firstChild as Text, pct.textContent!];
            number.data = "100%";
            const gap = of.getBoundingClientRect().left - pct.getBoundingClientRect().right;
            const past = meter.scrollWidth - meter.clientWidth;
            number.data = was;
            // (The longest lists he can name, in the row's own box, with the points beside them as a round ends: their heights.)
            const dock = document.querySelector<HTMLElement>(".lo-dock")!;
            const row = dock.cloneNode(true) as HTMLElement;
            row.style.cssText = `position:absolute;visibility:hidden;width:${dock.getBoundingClientRect().width}px`;
            dock.after(row);
            const list = row.querySelector<HTMLElement>(".lo-prompt")!;
            list.className = "lo-prompt small";
            const long = ["one of my bishops, one of my knights and my pawn on the", "one of my knights, my pawn on the <span class=lo-word>g-file</span> and my pawn on the"].map((names) => {
              list.innerHTML = `<strong>Find ${names} <span class=lo-word>h-file.</span></strong> <span>−30</span>`;
              return list.scrollHeight;
            });
            row.remove();
            const look = () => {
              const round = document.querySelector<HTMLElement>(".lo-marks")?.dataset.round ?? "-1";
              if (round === "-1") return clearInterval(timer), done({ over: [...out.over], rounds: [...out.rounds], short: [...out.short], long, gap, past });
              const box = [...document.querySelectorAll(".bc-bubble, .lo-line")].find((e) => e.getClientRects().length)?.getBoundingClientRect();
              if (document.querySelector('.lo-prompt[data-fit="3"]')) out.short.add(round);
              if (!box) return;
              out.rounds.add(round);
              const hits = (r: DOMRect) => Math.min(r.right, box.right) - Math.max(r.left, box.left) > 0.5 && Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top) > 0.5;
              if (hits(document.querySelector(squares)!.getBoundingClientRect())) out.over.add(`round ${round}: the squares`);
              for (const part of document.querySelectorAll(".hud, .hud-row, .boss-bar, .boss-dock")) {
                const words = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
                while (words.nextNode()) {
                  const at = document.createRange();
                  at.selectNodeContents(words.currentNode);
                  const word = words.currentNode.nodeValue!.trim();
                  if (word && !words.currentNode.parentElement!.closest(".bc-bubble") && [...at.getClientRects()].some((r) => r.width > 1 && hits(r))) out.over.add(`round ${round}: "${word}"`);
                }
              }
            };
            const timer = setInterval(look, 50);
          }),
        BOARD_SEL.squares,
      );
      expect.soft(seen.over, `${name}: under his box`).toEqual([]);
      expect.soft(seen.rounds, `${name}: he spoke in each round`).toEqual(["0", "1", "2"]);
      expect.soft(seen.short, `${name}: rounds with the short list in place of his sentence`).toEqual([]);
      expect.soft(Math.max(...seen.long), `${name}: his longest lists in the row's two lines (px)`).toBeLessThanOrEqual(32);
      expect.soft(seen.gap, `${name}: "100%" clear of the words beside it (px)`).toBeGreaterThanOrEqual(5);
      expect.soft(seen.past, `${name}: the meter's words inside it`).toBeLessThanOrEqual(0);
      await context.close();
    }
  });

test("Hollow online: the server judges an attempt into the dark (-5, only for you) and runs Lights out", async ({ page }) => {
  test.setTimeout(6 * 60_000);
  test.skip(test.info().project.name !== "desktop", "one run is enough");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // What this device, the host, answers when the server asks for his extra move (a "bossMove" for an "x-" key).
  let extraAnswer: string | null = null;
  page.on("websocket", (ws) =>
    ws.on("framesent", (f) => {
      try {
        const m = JSON.parse(String(f.payload));
        if (m.t === "bossMove" && String(m.key).startsWith("x-")) extraAnswer = m.move;
      } catch {
        // (Not JSON: not ours.)
      }
    }),
  );
  await page.goto("/?debug&pace=quick&mode=raid&boss=hollow&power=lightsout&bossMoves=6&clock=40");
  await createLobbyFromHome(page);
  await page.getByRole("button", { name: /^Start with 1 player$/ }).click();
  await yourMove(page, { timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).match.boss.name)).toBe("Hollow");
  await play(page, "e2e4", { timeout: 60_000 });
  // Turn 2 is Lights out's (lightsAt 2): no cover beside it (Eric, Dec 13: nothing the turn before an ultimate, while it lasts or the
  // turn after). His first cover comes after the quiet, on turn 5.
  await yourMove(page, { timeout: 60_000 });
  expect((await powers(page)).dark ?? []).toEqual([]);
  const atRest = await places(page);
  await play(page, "d2d4", { timeout: 60_000 });
  // Lights out at the start of his turn (the meter full as this turn began): the server's rounds.
  await expect.poll(() => page.evaluate(() => !!(window as any).match.phase.lights), { timeout: 60_000 }).toBe(true);
  const lights = await page.evaluate(() => (window as any).match.phase.lights);
  const c = new Chess(await page.evaluate(() => (window as any).match.boss.board.fen as string));
  const t0 = lights.rounds[0].targets[0];
  const target = "abcdefgh".split("").flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`)).find((s) => c.get(s as never)?.color === "b" && c.get(s as never)?.type === t0.type && (!t0.file || s[0] === t0.file))!;
  await expect(page.locator('.lo-marks[data-round="0"][data-open="1"]')).toHaveCount(1, { timeout: 15_000 });
  // The crowd's count comes from the server: the meter shows it, against the line.
  expect(lights.crowd).toMatchObject({ found: 0, settled: 0 });
  await expect(page.locator(".lo-meter[role=meter]")).toBeVisible();
  await nothingMoved(page, atRest);
  await tap(page, target);
  await expect(page.locator(`.lo-found[data-square="${target}"][data-round="0"]`)).toHaveCount(1);
  await expect(page.locator(".lo-meter[role=meter]")).toHaveAttribute("data-found", "1");
  // The round's answers come from the server as it ends; then the lights, his move, your turn.
  await expect.poll(() => page.evaluate(() => (window as any).match.phase.lights?.rounds[0].answers?.length ?? 0), { timeout: 15_000 }).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as any).match.phase.lights.mine[0].found)).toEqual([target]);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  // -50 for the five pieces not found.
  expect(await myPoints(page)).toBe(-50);
  expect((await powers(page)).lightsAt).toBe(2);
  // 1 of 6 is under the line: after his move, the server asked the host's engine for his extra one, before your turn,
  // and played what it answered. With no quiet move within the cap he plays the quiet move closest to no gain, and he
  // skips it only when he has no quiet move at all (sureExtraMoveFrom, since PR #1301). His replies are his brain's, so the position
  // isn't the test's to choose: the outcome must be the host's answer (docs/decisions/2026-10-15-flaky-e2e-batch.md).
  // (The solo test above checks a played one, after 1.e4.)
  expect(extraAnswer, "the host answered the extra move's request").not.toBeNull();
  const end = await page.evaluate(() => (window as any).match.boss);
  if (extraAnswer) {
    expect(end.powers.lightsExtra).toBe("played");
    expect(end.board.history.length).toBe(5);
    expect(end.board.history[4]).toBe(extraAnswer);
  } else {
    expect(end.powers.lightsExtra).toBe("skipped");
    expect(end.board.history.length).toBe(4);
  }
  expect(new Chess(end.board.fen).turn()).toBe("w");
  // Turns 3 (Lights out's last) and 4 (the turn after) quiet: no cover.
  for (let turn = 3; turn <= 4; turn++) {
    expect((await powers(page)).dark ?? [], `turn ${turn}`).toEqual([]);
    await playQuiet(page, { timeout: 60_000 });
    await yourMove(page, { timeout: 60_000 });
  }
  // Turn 5: his first cover, sent to everyone with the battle.
  const sq: string = (await powers(page)).dark[0].square;
  await tap(page, sq);
  await expect(page.locator(".board-wrap").first()).toHaveAttribute("data-dark-sel", sq);
  // (An empty square no move from the dark square reaches: a wrong attempt whatever stands under the cover.)
  const fen5 = await fenNow(page);
  const reach = new Chess(fen5).moves({ square: sq as never, verbose: true }).map((m) => m.to);
  await tap(page, empties(fen5, ["a3", "h3", "a4", "h4", "a5", "h5", "a6", "h6"]).find((s) => !reach.includes(s as never))!);
  // The server's answer: wrong, -5, pick again.
  await expect(page.locator(".pw-cost")).toHaveText("−5");
  await expect(page.locator(".dark-note")).toContainText("4 tries left");
  // His taunt in a crowd too; and no bulbs online (a crowd keeps the points: Eric, Nov 5).
  await expect.poll(() => bubbleLine(page), { timeout: 15_000 }).toMatch(TAUNTS);
  expect((await powers(page)).strand).toBeUndefined();
  await expect(page.locator(".life-strip")).toHaveCount(0);
  expect(await phase(page)).toBe("play");
  // -5 for the wrong attempt, on top of the -50: the standings settle as the turn ends.
  await playQuiet(page, { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  expect(await myPoints(page)).toBe(-55);
  expect(errors).toEqual([]);
});
