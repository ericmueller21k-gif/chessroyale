import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { BOSS_CLOCK, BOSS_POWERS, DASH_HANG_ON, DASH_STALL, DASH_TAP } from "@chessroyale/core";
import { hangOnTimeline, stallTimeline } from "@chessroyale/chess";
import { DASH_FIT_LINES, DASH_HANG_ON_LINES, DASH_LOVE_LINES, DASH_POPOFF_LINES, DASH_RUSH_LINES, DASH_STALL_LINES, DASH_TAP_BORED_LINES, DASH_TAP_JOKE_LINES, DASH_TAP_LINES } from "../packages/app/src/characters/dash-lines.ts";
import { DASH_LIE, DASH_LIE_AT } from "../packages/app/src/characters/dash-lie.ts";
import { BOARD_SEL, asAdmin, inText, openBossRaid, submitMove, test, expectSameBoxes } from "./helpers.ts";
import { phase, playQuiet, yourMove } from "./boss-battle.ts";

/**
 * Dash, the cheetah (docs/decisions/2026-11-03-dash.md), in the game for admins first (BOSS_ADMIN_FIRST): his tile only on an
 * admin's Boss raid screen; Boss alone (Boss Battle's clock: the bank) with the test switches: his Clock Slap (`&power=clockslap`:
 * his first move slaps as a capture would) taking slapBankSeconds off your bank, the time flying from your clock to him, Tick's
 * tally; Time Scramble (the admins' trigger): its banner, then 5 seconds a move (its first use's) with the big count over the board; a scrambled move
 * left to run out: a move played for you (never a loss), his jab; nothing on screen moving all along.
 */



/** Every frame: the power events, the banners' words, the countdown's seconds, the flight's words, the boxes that must stay put. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    w.__dash = { kinds: [] as string[], banners: [] as string[], secs: [] as string[], fly: [] as string[], flyOut: [] as string[], flyEnd: "", tally: [] as string[], board: [] as string[], clock: [] as string[], caster: 0, hidden: 0, over: [] as string[] };
    const box = (el: Element | null) => {
      if (!el) return "";
      const r = el.getBoundingClientRect();
      return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`;
    };
    const add = (a: string[], v: string | null | undefined) => v && !a.includes(v) && a.push(v);
    const look = () => {
      const r = w.__dash;
      for (const e of w.match?.boss?.powers?.events ?? []) add(r.kinds, e.kind);
      for (const b of document.querySelectorAll(".fight-banner")) add(r.banners, (b.textContent ?? "").replace(/\s+/g, " ").trim());
      add(r.secs, (document.querySelector(".dash-count") as HTMLElement | null)?.dataset.secs);
      add(r.fly, document.querySelector(".dash-fly")?.textContent);
      // (The time he took stays inside the window all the way, and ends in his clock: Tick's, in the boss bar. Eric, Dec 2.)
      const fl = document.querySelector(".dash-fly")?.getBoundingClientRect();
      if (fl && fl.width) {
        if (fl.left < 0 || fl.top < 0 || fl.right > innerWidth || fl.bottom > innerHeight) add(r.flyOut, `${Math.round(fl.left)},${Math.round(fl.top)},${Math.round(fl.right)},${Math.round(fl.bottom)}`);
        r.flyEnd = `${fl.left + fl.width / 2},${fl.top + fl.height / 2}`;
      }
      add(r.tally, box(document.querySelector(".tk-tally")));
      add(r.board, box(document.querySelector(".board-wrap")));
      // (Your clock's right edge and top: its numbers are right aligned, so its width follows "10:00" or "0:03".)
      const ck = document.querySelector(".dk-clock")?.getBoundingClientRect();
      add(r.clock, ck ? `${Math.round(ck.right)},${Math.round(ck.top)}` : "");
      // (He never steps up to the board's corner, his figure is never hidden, and its drawn box never covers a square: on a phone it
      // sits in the bar over the board, on a computer beside it.)
      if (document.querySelector(".pm-caster")) r.caster++;
      const fig = document.querySelector(".boss-char .boss-char-sprite");
      // (Except while he lies by your clock, his clock tap: then he's there, Nov 17.)
      if (fig && getComputedStyle(fig).visibility === "hidden" && !document.querySelector(".dash-lie")) r.hidden++;
      const b = document.querySelector(".board-wrap")?.getBoundingClientRect();
      const f = fig?.getBoundingClientRect();
      if (b && f && f.width > 0) {
        const cs = getComputedStyle(fig!);
        // (The canvas's own box: his frame, his feet at its foot; drawn pixels inside it. Counted by its overlap with the board.)
        const ox = Math.min(f.right, b.right) - Math.max(f.left, b.left);
        const oy = Math.min(f.bottom, b.bottom) - Math.max(f.top, b.top);
        if (ox > 1 && oy > 1 && cs.visibility !== "hidden") add(r.over, `${w.match?.boss?.powers?.events?.map((e: { kind: string }) => e.kind).join("+")}:${Math.round(ox)}x${Math.round(oy)}`);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}
type Seen = { kinds: string[]; banners: string[]; secs: string[]; fly: string[]; flyOut: string[]; flyEnd: string; tally: string[]; board: string[]; clock: string[]; caster: number; hidden: number; over: string[] };
const seen = (page: Page) => page.evaluate(() => (window as any).__dash as Seen);
const dash = (page: Page) => page.evaluate(() => (window as any).match.boss.powers.dash);

test.describe("Dash", () => {
  test("admins first: no tile for a player; an admin's Boss raid screen has his tile", { tag: "@phone-only" }, async ({ page }) => {
    await page.goto("/?debug&mode=raid");
    await openBossRaid(page);
    const tiles = page.getByRole("radiogroup", { name: "Bosses" });
    await expect(tiles.getByRole("radio", { name: "Folio", exact: true })).toBeVisible();
    await expect(tiles.getByRole("radio", { name: "Dash", exact: true })).toHaveCount(0);
    await asAdmin(page);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
    await expect(tiles.getByRole("radio", { name: "Dash", exact: true })).toBeVisible();
  });

  test("Clock Slap takes time off your bank and flies it across the board into his clock; Time Scramble: 5 s a move (its first use) counted down over the board; out of time, a move is played for you, never a loss; nothing moves", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=clockslap&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page, { settle: 100 });
    await watch(page);
    expect(await page.evaluate(() => (window as any).match.boss.id)).toBe("dash");
    // Boss alone plays on Boss Battle's clock (the bank): Tick and the tally ("−0:00", nothing stolen yet) in his bar.
    expect(await page.evaluate(() => (window as any).match.settings.bossClock)).toBe(true);
    await expect(page.locator(".tk-tally canvas")).toBeVisible();
    await expect(page.locator(".tk-tally .tk-text")).toHaveText("−0:00");
    // Your move; his first move slaps (the test switch): slapBankSeconds off your bank, the time flying to him at the corner.
    const bank0 = await page.evaluate(() => (window as any).match.standings().find((s: any) => s.isYou)?.bankMs ?? null);
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    await yourMove(page, { settle: 100 });
    const d1 = await dash(page);
    expect(d1.slap).toMatchObject({ ms: BOSS_POWERS.slapBankSeconds * 1000, bank: true });
    expect(d1.slaps).toBe(1);
    let s = await seen(page);
    expect(s.kinds).toContain("slap");
    expect(s.fly).toContain(`−${BOSS_POWERS.slapBankSeconds}s`);
    // It flew from your clock across the board into his clock (Tick's) and never left the window.
    expect(s.flyOut, "the flying time outside the window").toEqual([]);
    const tick = (await page.locator(".tk-tally .tk-tick").boundingBox())!;
    const [ex, ey] = s.flyEnd.split(",").map(Number);
    expect(Math.abs(ex! - (tick.x + tick.width / 2)), "it lands in his clock").toBeLessThan(6);
    expect(Math.abs(ey! - (tick.y + tick.height / 2)), "it lands in his clock").toBeLessThan(6);
    await expect(page.locator(".tk-tally .tk-text")).toHaveText(`−0:${String(BOSS_POWERS.slapBankSeconds).padStart(2, "0")}`);
    const bank1 = await page.evaluate(() => (window as any).match.standings().find((s: any) => s.isYou)?.bankMs ?? null);
    if (bank0 !== null && bank1 !== null) expect(bank1).toBeLessThanOrEqual(bank0 + BOSS_CLOCK.incrementSeconds * 1000 - BOSS_POWERS.slapBankSeconds * 1000);
    // Time Scramble by the admins' trigger: after his next move, TIME SCRAMBLE!, then your move has 5 seconds (the battle's first: Eric,
    // Nov 26, 5 s for 3 moves the first time, 3 s the second).
    await page.locator(".ult-test").click();
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    await yourMove(page, { settle: 100 });
    const clock = await page.evaluate(() => ({ ms: (window as any).match.phase.deadline - (window as any).match.phase.startsAt }));
    expect(clock.ms).toBe(BOSS_POWERS.scrambleSeconds[0]! * 1000);
    s = await seen(page);
    expect(s.kinds).toContain("scramble");
    expect(s.banners.some((b) => /TIME SCRAMBLE!/.test(b) && /next 3 moves: 5 seconds each/.test(b))).toBe(true);
    // Left to run out: 5 … 3, 2, 1 over the board, then a move played for you (a move of yours on the board, no submit), and play goes on.
    const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
    await expect(page.locator(".dash-count")).toBeVisible();
    await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
    await yourMove(page, { settle: 100 });
    const d2 = await dash(page);
    expect(d2.flags).toBe(1);
    expect(new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""))).toContain(d2.flag.move);
    expect(await page.evaluate(() => (window as any).match.boss.result ?? null)).toBeNull();
    s = await seen(page);
    expect(s.secs).toEqual(expect.arrayContaining(["3", "2", "1"]));
    expect(s.kinds).toContain("flag");
    // Still scrambled: this move too has 5 seconds and its countdown; a move in time is played as ever.
    expect(await page.evaluate(() => (window as any).match.phase.deadline - (window as any).match.phase.startsAt)).toBe(BOSS_POWERS.scrambleSeconds[0]! * 1000);
    await expect(page.locator(".dash-count")).toHaveAttribute("data-left", String(BOSS_POWERS.scrambleMoves - 1));
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    // Nothing shifts: the board, your clock and Tick's tally kept their places and sizes all along.
    s = await seen(page);
    expect(s.board).toHaveLength(1);
    expect(s.tally).toHaveLength(1);
    expect(s.clock).toHaveLength(1);
    // He stayed in his place through the slap, the warning, the scramble and his jab: never at the board's corner, never hidden.
    expect(s.caster).toBe(0);
    expect(s.hidden).toBe(0);
    expect(s.over, "his figure's box over the board").toEqual([]);
    expect(errors).toEqual([]);
  });

  test("his figure and the countdown on a phone at 320 px: the board whole, the count inside it", async ({ page }) => {
    test.setTimeout(120_000);
    test.skip(test.info().project.name !== "phone", "the phone's narrowest width");
    await page.setViewportSize({ width: 320, height: 640 });
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=scramble&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    // (The test switch: its warning as the second turn begins, the scramble as the third does.)
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    await yourMove(page, { settle: 100 });
    await expect(page.locator(".dash-count")).toBeVisible();
    const [count, board] = await Promise.all([page.locator(".dash-count").boundingBox(), page.locator(BOARD_SEL.wrap).boundingBox()]);
    expect(count!.x).toBeGreaterThanOrEqual(board!.x - 1);
    expect(count!.x + count!.width).toBeLessThanOrEqual(board!.x + board!.width + 1);
    expect(board!.x).toBeGreaterThanOrEqual(0);
    expect(board!.x + board!.width).toBeLessThanOrEqual(320);
  });

  test("his words and the God King's stand by their heads (Eric, Dec 2): above where there's room, never over a head, on the screen", async ({ page }) => {
    test.setTimeout(120_000);
    // (A phone and Eric's wide computer: on the phone Dash speaks in his bar and the God King beside himself; on the computer both above.)
    const phone = test.info().project.name === "phone";
    await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 2048, height: 1152 });
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page, { settle: 1500 });
    for (const [hook, sel, fig] of [
      ["sayBoss", phone ? ".bc-bar-bubble" : ".place-side .bc-bubble", ".boss-char .boss-char-sprite"],
      ["sayKing", ".gk-bubble", ".gk-unit .gk-canvas"],
    ] as const) {
      const r = await page.evaluate(
        async ([hook, sel, fig]) => {
          (globalThis as any)[hook]("Bro, I already know my move. No cap.");
          // (Typed out, placed, and held a few frames.)
          await new Promise((res) => setTimeout(res, 2200));
          const b = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.getBoundingClientRect().width > 0)!.getBoundingClientRect();
          const cv = [...document.querySelectorAll<HTMLCanvasElement>(fig)].find((e) => e.getBoundingClientRect().width > 0)!;
          // His head as drawn: the top 30% of his drawn pixels (mirrored or not, the box is symmetric enough to take its columns' span).
          const c = cv.getBoundingClientRect();
          const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
          let [x0, y0, x1, y1] = [cv.width, cv.height, -1, -1];
          for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3]! > 40) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
          const k = c.width / cv.width;
          const yH = y0 + Math.round((y1 - y0) * 0.3);
          const head = { left: c.left + x0 * k, right: c.left + (x1 + 1) * k, top: c.top + y0 * k, bottom: c.top + yH * k };
          let [hx0, hx1] = [cv.width, -1];
          for (let y = y0; y < yH; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3]! > 40) [hx0, hx1] = [Math.min(hx0, x), Math.max(hx1, x)];
          const mirrored = new DOMMatrixReadOnly(getComputedStyle(cv).transform).a < 0;
          [head.left, head.right] = mirrored ? [c.right - (hx1 + 1) * k, c.right - hx0 * k] : [c.left + hx0 * k, c.left + (hx1 + 1) * k];
          const over = b.left < head.right && b.right > head.left && b.top < head.bottom && b.bottom > head.top;
          const on = b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
          return { over, on, above: b.bottom <= head.top, box: [b.left, b.top, b.right, b.bottom].map(Math.round), head: [head.left, head.top, head.right, head.bottom].map(Math.round) };
        },
        [hook, sel, fig] as const,
      );
      expect(r.over, `${hook}: the bubble over his head ${JSON.stringify(r)}`).toBe(false);
      expect(r.on, `${hook}: the bubble on the screen ${JSON.stringify(r)}`).toBe(true);
      // (On the computer there's room above both: their words go there.)
      if (!phone) expect(r.above, `${hook}: above his head ${JSON.stringify(r)}`).toBe(true);
    }
  });
});

/**
 * Dash v2's Scramble Rush (Eric, Nov 6; docs/decisions/2026-11-06-dash-v2.md), Boss alone on a phone and a computer with real taps
 * and a drag (`&power=rush`: warned as your second turn begins, it comes as your third does; Eric, Nov 6: RAGE!, "Next turn:
 * Scramble Rush" and his line, your one move as ever between): "1.00" counting down while his five copies sweep the board, then
 * ten seconds to put the six swept pieces back: green edges where right, a red one and his word where wrong; each piece at most
 * movesPerPiece times (a third try: it shakes, "No more tries", it stays). 4 back: the God King's word and your turn on the board
 * as it was; 3 or none: his extra move at once. Read from the page: the board's own pieces (the DOM) against the game's position.
 */
type RushSeen = { stages: string[]; copies: number; counts: string[]; doneBoards: string[]; said: string[]; banners: string[]; warnAt: number; rushAt: number; playAfterWarn: boolean; shook: string[]; nope: string[] };
async function watchRush(page: Page) {
  await page.evaluate((pieceSel) => {
    const w = window as any;
    w.__rush = { stages: [], copies: 0, counts: [], doneBoards: [], said: [], banners: [], warnAt: 0, rushAt: 0, playAfterWarn: false, shook: [], nope: [] } as RushSeen;
    const add = (a: string[], v: string | null | undefined) => v && !a.includes(v) && a.push(v);
    const look = () => {
      const r = w.__rush as RushSeen;
      const layer = document.querySelector(".rush-layer") as HTMLElement | null;
      add(r.stages, layer?.dataset.stage);
      r.copies = Math.max(r.copies, document.querySelectorAll(".rush-copy:not(.ghost)").length);
      add(r.counts, document.querySelector(".rb-count")?.textContent?.slice(0, 3));
      add(r.said, document.querySelector(".bc-bubble")?.textContent?.trim());
      // (The warning: its banner's words, when it first showed; your move after it, before the Rush; the Rush's start.)
      for (const b of document.querySelectorAll(".fight-banner")) add(r.banners, (b.textContent ?? "").replace(/\s+/g, " ").trim());
      if (!r.warnAt && r.banners.some((b) => b.includes("Next turn: Scramble Rush"))) r.warnAt = performance.now();
      if (r.warnAt && !r.rushAt && w.match?.phase?.kind === "play") r.playAfterWarn = true;
      if (!r.rushAt && layer) r.rushAt = performance.now();
      for (const p of document.querySelectorAll("piece.rush-shake")) add(r.shook, (p as HTMLElement).dataset.square);
      for (const n of document.querySelectorAll(".rush-nope")) add(r.nope, `${(n as HTMLElement).dataset.square}:${n.textContent}`);
      if (layer?.dataset.stage === "done") {
        // The board as drawn: each piece's square (by its box in the squares' box, either way up) and kind.
        const box = document.querySelector(".hb-board")!.getBoundingClientRect();
        const white = !!document.querySelector(".hb.orientation-white");
        const list = [...document.querySelectorAll(pieceSel)]
          .filter((p) => !p.classList.contains("fading"))
          .map((p) => {
            const b = p.getBoundingClientRect();
            const col = Math.round(((b.left + b.width / 2 - box.left) / box.width) * 8 - 0.5);
            const row = Math.round(((b.top + b.height / 2 - box.top) / box.height) * 8 - 0.5);
            const sq = white ? `${"abcdefgh"[col]}${8 - row}` : `${"abcdefgh"[7 - col]}${row + 1}`;
            const role = ["pawn", "knight", "bishop", "rook", "queen", "king"].find((k) => p.classList.contains(k))!;
            return `${sq}:${p.classList.contains("white") ? "w" : "b"}${role === "knight" ? "n" : role[0]}`;
          })
          .sort()
          .join(" ");
        add(r.doneBoards, list);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, BOARD_SEL.piece);
}
/** The position's pieces as the watcher lists them. */
const piecesOf = (fen: string) =>
  new Chess(fen)
    .board()
    .flat()
    .filter((p): p is NonNullable<typeof p> => !!p)
    .map((p) => `${p.square}:${p.color}${p.type}`)
    .sort()
    .join(" ");

for (const [right, held] of [
  [4, true],
  [3, false],
  [0, false],
] as const)
  test(`Scramble Rush: ${right} of 6 put back (${right === 0 ? "none" : "taps and a drag"}): ${held ? "held, your turn on the board as it was" : "his extra move at once"}`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=rush&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page, { settle: 100 });
    await watchRush(page);
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    // His move, then the warning a turn ahead: RAGE!, "Next turn: Scramble Rush", his line; nothing swept, your move as ever.
    await yourMove(page, { settle: 100 });
    expect(await page.evaluate(() => (window as any).match.boss.powers.dash.rush ?? null)).toBeNull();
    const early = (await page.evaluate(() => (window as any).__rush)) as RushSeen;
    expect(early.banners.some((b) => /RAGE!/.test(b) && /Next turn: Scramble Rush/.test(b))).toBe(true);
    await expect.poll(async () => ((await page.evaluate(() => (window as any).__rush)) as RushSeen).said.some((x) => (DASH_RUSH_LINES.warn as readonly string[]).includes(x)), { timeout: 10_000 }).toBe(true);
    expect(early.rushAt).toBe(0);
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    // His move, then the Rush: the game's position frozen as it began.
    await expect.poll(() => page.evaluate(() => !!(window as any).match.phase.rush), { timeout: 60_000 }).toBe(true);
    const start = await page.evaluate(() => {
      const m = (window as any).match;
      return { fen: m.boss.board.fen as string, plies: m.boss.board.history.length as number, moves: m.boss.powers.dash.rush.moves as { from: string; to: string; piece: string }[], side: m.boss.crowdSide as "w" | "b" };
    });
    expect(start.moves).toHaveLength(6);
    // Your ten seconds.
    await expect(page.locator('.rush-layer[data-stage="place"]')).toBeVisible({ timeout: 15_000 });
    const box = (await page.locator(BOARD_SEL.squares).first().boundingBox())!;
    const white = (await page.locator(".hb.orientation-white").count()) > 0;
    const at = (sq: string) => {
      const col = white ? sq.charCodeAt(0) - 97 : 104 - sq.charCodeAt(0);
      const row = white ? 8 - Number(sq[1]) : Number(sq[1]) - 1;
      return { x: box.x + (col + 0.5) * (box.width / 8), y: box.y + (row + 0.5) * (box.height / 8) };
    };
    const free = (except: string[]) => {
      const taken = new Set([...new Chess(start.fen).board().flat().filter(Boolean).map((p) => p!.square), ...start.moves.map((x) => x.to), ...except]);
      return ["a3", "b3", "c3", "d3", "e3", "f3", "g3", "h3", "a6", "b6", "c6", "d6", "e6", "f6", "g6", "h6", "a4", "h4", "a5", "h5"].filter((s) => !taken.has(s));
    };
    if (held) {
      // The last piece (not one of the 4 put back): moved twice to wrong squares, then a third try (to its own square) refused:
      // it shakes, "No more tries" over it, and it stays. Then the 4 still go back.
      const m = start.moves[5]!;
      const [w1, w2] = free([]);
      await page.mouse.click(at(m.to).x, at(m.to).y);
      await page.mouse.click(at(w1!).x, at(w1!).y);
      await page.mouse.click(at(w1!).x, at(w1!).y);
      await page.mouse.click(at(w2!).x, at(w2!).y);
      await expect.poll(() => page.evaluate((f) => (window as any).match.phase.rush.moved[f] ?? 0, m.from)).toBe(BOSS_POWERS.dashScramble.movesPerPiece);
      await page.mouse.click(at(w2!).x, at(w2!).y);
      await expect(page.locator(`.rush-nope[data-square="${w2}"]`)).toHaveText("No more tries");
      await page.mouse.click(at(m.from).x, at(m.from).y);
      const after = await page.evaluate((f) => ({ to: (window as any).match.phase.rush.places[f], moved: (window as any).match.phase.rush.moved[f] }), m.from);
      expect(after).toEqual({ to: w2, moved: BOSS_POWERS.dashScramble.movesPerPiece });
      // (The watcher samples once a frame; the refusal, its word and this read can all land within one frame under load: wait for
      // its next frame, as the shake lasts 360 ms.)
      await expect.poll(async () => ((await page.evaluate(() => (window as any).__rush)) as RushSeen).shook, { timeout: 2_000 }).toContain(w2);
    }
    for (const [i, m] of start.moves.slice(0, right).entries()) {
      const a = at(m.to);
      const b = at(m.from);
      if (i === 0) {
        // (A drag: the piece picked up and dropped on its square, slowly, as a finger: each move 4 px at most. It counts from where
        // it was picked up; counted from each last move, a slow drag never did and its drop was lost.)
        await page.mouse.move(a.x, a.y);
        await page.mouse.down();
        await page.mouse.move(b.x, b.y, { steps: Math.max(8, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4)) });
        await page.mouse.up();
      } else {
        await page.mouse.click(a.x, a.y);
        await page.mouse.click(b.x, b.y);
      }
    }
    await expect(page.locator(".rush-edge.right")).toHaveCount(right);
    if (held) await expect(page.locator(".rush-edge.wrong")).toHaveCount(1);
    if (right === 3) {
      // One more, put down on a wrong square (a free one of the middle ranks): a red edge, and his word.
      // (A drag whose press, moves and release all come in one task, with no re-render between them, the quickest a finger can be:
      // its moves once read the drag from before the press and the drop was lost, main run 1135's 2 of 3.)
      const m = start.moves[3]!;
      const sq = free([m.from])[0]!;
      await page.evaluate(([a, b]) => {
        const el = document.querySelector(".rush-taps")!;
        const at = (k: number) => ({ clientX: a!.x + ((b!.x - a!.x) * k) / 4, clientY: a!.y + ((b!.y - a!.y) * k) / 4 });
        const fire = (type: string, k: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: "mouse", isPrimary: true, ...at(k) }));
        fire("pointerdown", 0);
        for (let k = 1; k <= 4; k++) fire("pointermove", k);
        fire("pointerup", 4);
      }, [at(m.to), at(sq)] as const);
      await expect(page.locator(".rush-edge.wrong")).toHaveCount(1);
      await expect(page.locator(".rush-edge.right")).toHaveCount(3);
    }
    // Time's up: the verdict, the board as it was.
    await expect.poll(() => page.evaluate(() => (window as any).match.boss.powers.dash.rush.correct ?? null), { timeout: 30_000 }).toBe(right);
    expect(!(await page.evaluate(() => (window as any).match.boss.powers.dash.rush.extra))).toBe(held);
    await yourMove(page, { settle: 100 });
    // (Eric, Nov 8: the move list. Failed: two of his moves in a row, numbered as played, "13…" then "14…"; held: one, then yours.)
    const listed = await page.evaluate(() =>
      [...document.querySelector(".mv-list")!.querySelectorAll(".mv-row:not(.mv-opening)")].slice(-2).map((r) => ({ boss: r.classList.contains("mv-boss"), no: r.querySelector(".mv-no")!.textContent! })),
    );
    expect(listed.map((r) => r.boss)).toEqual(held ? [false, true] : [true, true]);
    if (!held) expect(Number.parseInt(listed[1]!.no)).toBe(Number.parseInt(listed[0]!.no) + 1);
    const rush = await page.evaluate(() => (window as any).match.boss.powers.dash.rush);
    const after = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, plies: (window as any).match.boss.board.history.length as number }));
    if (held) expect(after.fen).toBe(start.fen);
    else {
      // (He moved again: one move more on the board, his, from the position the Rush froze; the crowd to move again.)
      expect(rush.extra).toBe("played");
      expect(after.plies).toBe(start.plies + 1);
      expect(after.fen.split(" ")[1]).toBe(start.fen.split(" ")[1]);
      const hist = await page.evaluate(() => (window as any).match.boss.board.history.at(-1) as string);
      expect(new Chess(start.fen).get(hist.slice(0, 2) as any)?.color).toBe(start.side === "w" ? "b" : "w");
    }
    const seen = (await page.evaluate(() => (window as any).__rush)) as RushSeen;
    expect(seen.stages).toEqual(expect.arrayContaining(["sweep", "place", "done"]));
    // (The warning came first, your move after it, then the Rush: never at once.)
    expect(seen.warnAt).toBeGreaterThan(0);
    expect(seen.playAfterWarn).toBe(true);
    expect(seen.rushAt).toBeGreaterThan(seen.warnAt);
    if (held) expect(seen.nope.length).toBeGreaterThan(0);
    // (Five copies of him running, the countdown from "1.0" or "0.9…" down; the board drawn as the game's, piece for piece, once time's up.)
    expect(seen.copies).toBeGreaterThanOrEqual(3);
    expect(seen.copies).toBeLessThanOrEqual(5);
    expect(seen.counts.some((c) => c === "1.0" || c === "0.9")).toBe(true);
    expect(seen.doneBoards.length).toBeGreaterThan(0);
    for (const b of seen.doneBoards) expect(b).toBe(piecesOf(start.fen));
    if (right === 3) expect(seen.said.some((s) => inText([...DASH_RUSH_LINES.close, ...DASH_RUSH_LINES.far]).test(s))).toBe(true);
    expect(errors).toEqual([]);
  });

/**
 * Dash's clock (Eric, Nov 7; docs/decisions/2026-11-07-dash-clock.md), Boss alone on a phone and a computer. His multi-hit
 * (`&power=clockfit`: five quick smacks and a line, on his second turn) and his pop-off (`&power=popoff`: on his second and eighth turns, three
 * smacks and "I gotta pop off", then ten fast smacks and a love line, while he thinks, before his move lands). Read from the page:
 * each moment's key, kind and count as it first shows, and the lines said on screen (the same text as the lines' files).
 */
type ClockSeen = {
  moments: Record<string, { kind: string; count: string; at: number }>;
  lines: string[];
  plays: number[];
  /** When each line first showed on the page (ms, the page's clock). */
  lineAt: Record<string, number>;
  /** Each frame's sample: the move list's rows and whether the square ring (his move landed) is drawn. */
  samples: { t: number; rows: number; ring: boolean; last: string; phase: string }[];
  /** The figure's clicks: `anim:click` counted as the figure enters each click frame (a smack is one click frame). */
  cues: Record<string, number>;
  /** The boss figure's cues heard (its `bc-cue`, `anim:cue`): one a slow tick jumped past is heard late, never drawn (Dec 21). */
  heard: Record<string, number>;
};
const ALL_CLOCK_LINES = [...DASH_FIT_LINES, ...DASH_POPOFF_LINES, ...DASH_LOVE_LINES, ...Object.values(DASH_HANG_ON_LINES).flat()];
async function watchClock(page: Page) {
  await page.evaluate((lines: string[]) => {
    const w = window as any;
    const seen = { moments: {} as Record<string, { kind: string; count: string; at: number }>, lines: [] as string[], plays: [] as number[], lineAt: {} as Record<string, number>, samples: [] as { t: number; rows: number; ring: boolean; last: string; phase: string }[], cues: {} as Record<string, number>, heard: {} as Record<string, number> };
    w.__clock = seen;
    // (Every cue the boss figure plays, each once: a busy page's slow tick can jump past a 90 ms click frame, so it never shows in
    // data-cue below, but the figure still plays it, late (BossCharacter's skippedFrames). CI, Dec 21: a pop-off read 2 smacks of 3.)
    document.addEventListener("bc-cue", (e) => {
      const d = (e as CustomEvent<{ anim: string; cue: string }>).detail;
      seen.heard[`${d.anim}:${d.cue}`] = (seen.heard[`${d.anim}:${d.cue}`] ?? 0) + 1;
    });
    // (Every smack: the figure's frame cue set as its frame changes; a click is one smack. Only the figure on screen counts: the
    // boss screen mounts a second figure beside the board (BossSide, display none on a phone) that runs the same frames, so
    // counting every element would count each smack twice.)
    // A click counts once per frame it's on: the figure sets data-cue again whenever its picture changes on the same frame (his
    // look or the lights: BossCharacter's id), the same "click", and each set is a mutation, so a smack is counted as its
    // element enters a click frame (its anim and frame), not at each set.
    const onFrame = new WeakMap<HTMLElement, string>();
    new MutationObserver((muts) => {
      for (const m of muts) {
        const el = m.target as HTMLElement;
        const at = `${el.dataset.anim}:${el.dataset.frame}:${el.dataset.cue}`;
        if (onFrame.get(el) === at) continue;
        onFrame.set(el, at);
        if (el.dataset.cue === "click" && el.getBoundingClientRect().width > 0) {
          const k = `${el.dataset.anim}:click`;
          seen.cues[k] = (seen.cues[k] ?? 0) + 1;
        }
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-cue"] });
    setInterval(() => {
      seen.samples.push({ t: Date.now(), rows: document.querySelectorAll(".mv-row").length, ring: !!document.querySelector(".square-ring"), last: (document.querySelectorAll(".mv-row").item(document.querySelectorAll(".mv-row").length - 1) as HTMLElement | null)?.className ?? "", phase: (w.match?.phase?.kind ?? "") + ":" + (w.match?.phase?.thinking ? "T" : "") });
      // (Each turn's clock as it starts: the play phase's startsAt, once per turn.)
      const ph = w.match?.phase;
      if (ph?.kind === "play" && ph.startsAt && !seen.plays.includes(ph.startsAt)) seen.plays.push(ph.startsAt);
      for (const el of document.querySelectorAll<HTMLElement>(".power-moment[data-key]")) {
        const key = el.dataset.key!;
        if (!seen.moments[key]) seen.moments[key] = { kind: el.dataset.kind ?? "clockFit", count: el.dataset.count ?? "", at: Date.now() };
      }
      const text = document.body.textContent ?? "";
      for (const l of lines) if (text.includes(l) && !seen.lines.includes(l)) {
        seen.lines.push(l);
        seen.lineAt[l] = Date.now();
      }
    }, 30);
  }, ALL_CLOCK_LINES);
}

test.describe("Dash's clock", () => {
  test("the clock multi-hit: five quick smacks and a line on his turn (Eric, Nov 7: every four or five of his moves)", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=clockfit&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page, { settle: 100 });
    await watchClock(page);
    // (The test switch: the multi-hit comes on his second turn.)
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    await yourMove(page, { settle: 100 });
    const seen = await page.evaluate(() => (window as any).__clock as ClockSeen);
    const hits = Object.values(seen.moments).filter((m) => m.kind === "clockFit");
    expect(hits.length).toBeGreaterThanOrEqual(1);
    for (const m of hits) expect(m.count).toBe("5");
    // (Always a line: one of his clock lines is said as the multi-hit plays.)
    expect(seen.lines.filter((l) => DASH_FIT_LINES.includes(l)).length).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test("the pop-off: three smacks and 'I gotta pop off', ten fast smacks and a love line, while he thinks; your clock starts after it", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=popoff&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page, { settle: 100 });
    await watchClock(page);
    // (The test switch: the pop-off is his second turn's; his fourth's is his "Hang on" since Nov 26, its own test below. His pop-off
    // comes as your move before his turn does, so two of your moves reach it.)
    for (let i = 0; i < 2; i++) await playQuiet(page, { wait: { settle: 100 }, byName: true });
    await yourMove(page, { settle: 100 });
    const seen = await page.evaluate(() => (window as any).__clock as ClockSeen);
    const pops = Object.values(seen.moments).filter((m) => m.kind === "popOff").sort((x, y) => x.at - y.at);
    const fast = Object.values(seen.moments).filter((m) => m.kind === "popOffFast").sort((x, y) => x.at - y.at);
    expect(pops).toHaveLength(1);
    expect(fast).toHaveLength(1);
    for (const m of [...pops, ...fast]) expect(m.count).toBe(m.kind === "popOff" ? "3" : "10");
    expect(seen.lines.some((l) => DASH_POPOFF_LINES.includes(l))).toBe(true);
    expect(seen.lines.some((l) => DASH_LOVE_LINES.includes(l))).toBe(true);
    // (Its two beats play one after the other, 4.6 s; your clock starts only after them, so nobody's time goes while he thinks.)
    const { popMs, loveMs } = BOSS_POWERS.dashPopOff;
    const total = popMs + loveMs;
    const beatStart = pops[0]!.at;
    const beatEnd = fast[0]!.at + loveMs;
    expect(fast[0]!.at - beatStart).toBeGreaterThanOrEqual(popMs - 300);
    // (The first clock to start after it: your turn's, once its beats are over and his move has shown.)
    const after = seen.plays.find((t) => t > beatStart);
    expect(after).toBeDefined();
    expect(after! - beatStart).toBeGreaterThanOrEqual(total - 300);
    expect(after! - beatStart).toBeLessThanOrEqual(total + 3000);
    // (The bubble, in order: the pop-off line, then a love line, and his move lands only after both.)
    const popLine = DASH_POPOFF_LINES.find((l) => seen.lineAt[l] !== undefined);
    const loveLine = DASH_LOVE_LINES.find((l) => seen.lineAt[l] !== undefined);
    expect(popLine).toBeDefined();
    expect(loveLine).toBeDefined();
    expect(seen.lineAt[popLine!]!).toBeLessThan(seen.lineAt[loveLine!]!);
    // (His move lands when its row comes into the list: after the beats, and after the love line.)
    const before = seen.samples.filter((x) => x.t <= beatStart).at(-1)!.rows;
    const landed = seen.samples.find((x) => x.t > beatStart && x.rows > before)?.t;
    expect(landed).toBeDefined();
    expect(seen.lineAt[loveLine!]!).toBeLessThan(landed!);
    expect(landed!).toBeGreaterThanOrEqual(beatEnd - 300);
    // (The move list doesn't grow while the beats play: his move isn't in it until it lands.)
    for (const x of seen.samples) if (x.t >= beatStart && x.t < landed! - 50) expect(x.rows, `rows at ${x.t - beatStart} ms`).toBe(before);
    expect(seen.heard["fit10:click"]).toBe(BOSS_POWERS.dashPopOff.hits);
    expect(seen.heard["fit3:click"]).toBe(BOSS_POWERS.dashPopOff.smacks);
    expect(errors).toEqual([]);
  });

  test("his \"Hang on\" (Eric, Nov 26, the second pop-off's place): your piece back, his jump onto the board's middle and his clock routine there, your time given back, his zip back and your piece home, then his move; the game unchanged", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    // (The test switch: his "Hang on" on his second turn, no pop-off before it.)
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=hangon&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page, { settle: 100 });
    await watchClock(page);
    await playQuiet(page, { wait: { settle: 100 }, byName: true });
    await yourMove(page, { settle: 100 });
    // Your second move: what it is, and from then each frame the board's two squares, your clock as shown, the bank and the moves.
    const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
    const legal = new Chess(fen).moves({ verbose: true }).filter((m) => m.piece === "n" && !m.captured).map((m) => m.from + m.to).sort();
    const mine = legal[0] ?? new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to).sort()[0]!;
    await page.evaluate((mv: string) => {
      const w = window as any;
      const from = mv.slice(0, 2);
      const to = mv.slice(2, 4);
      w.__hang = [] as { t: number; from: boolean; to: boolean; clock: string; gag: boolean; bank: number | null; rows: number; thinking: boolean; fig: number[] | null; board: number[] | null; spot: string }[];
      const box = (el: Element | null) => {
        const r = el?.getBoundingClientRect();
        return r && r.width ? [r.left, r.top, r.width, r.height] : null;
      };
      const look = () => {
        w.__hang.push({
          fig: box(document.querySelector(".dash-hang")),
          board: box(document.querySelector(".hb-board")),
          spot: [...document.querySelectorAll(".boss-char .boss-char-sprite")].map((e) => getComputedStyle(e).visibility).join(","),
          t: Date.now(),
          from: !!document.querySelector(`.hb-board piece[data-square="${from}"]:not(.fading)`),
          to: !!document.querySelector(`.hb-board piece[data-square="${to}"]:not(.fading)`),
          clock: document.querySelector(".dk-clock .dk-time")?.textContent ?? "",
          gag: !!document.querySelector(".dk-clock[data-gag]"),
          bank: w.match?.standings?.().find((s: any) => s.isYou)?.bankMs ?? null,
          rows: document.querySelectorAll(".mv-row").length,
          thinking: !!w.match?.phase?.thinking,
        });
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, mine);
    await submitMove(page, mine, fen);
    await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
    await yourMove(page, { settle: 100 });
    const seen = await page.evaluate(() => (window as any).__clock as ClockSeen);
    const hang = await page.evaluate(() => (window as any).__hang as { t: number; from: boolean; to: boolean; clock: string; gag: boolean; bank: number | null; rows: number; thinking: boolean; fig: number[] | null; board: number[] | null; spot: string }[]);
    const tl = hangOnTimeline();
    // Its four beats, in order, at the timeline's times (no pop-off before it).
    const beat = (k: string) => Object.values(seen.moments).filter((m) => m.kind === k);
    expect(beat("popOff")).toHaveLength(0);
    for (const k of ["hangOn", "hangOnFast", "hangOnAlmost", "hangOnSorry"]) expect(beat(k), k).toHaveLength(1);
    const at0 = beat("hangOn")[0]!.at;
    for (const [k, t] of [["hangOnFast", tl.cheetahAt], ["hangOnAlmost", tl.almostAt], ["hangOnSorry", tl.windAt]] as const) {
      expect(Math.abs(beat(k)[0]!.at - at0 - t), k).toBeLessThan(400);
    }
    // His four lines, in order (each shown in full: the text on the page).
    // (Eric, Dec 13: each beat has several lines; the one said on each beat is the one on the page.)
    const order = [DASH_HANG_ON_LINES.start, DASH_HANG_ON_LINES.cheetah, DASH_HANG_ON_LINES.almost, DASH_HANG_ON_LINES.sorry].map(
      (set) => set.find((l) => seen.lineAt[l] !== undefined) ?? set[0]!,
    );
    for (const l of order) expect(seen.lineAt[l], l).toBeDefined();
    for (let i = 1; i < order.length; i++) expect(seen.lineAt[order[i]!]!).toBeGreaterThan(seen.lineAt[order[i - 1]!]!);
    // (Each on its beat, the sorry before his move: never queued behind the one before.)
    for (const [i, t] of [[1, tl.cheetahAt], [2, tl.almostAt], [3, tl.sorryAt]] as const) {
      expect(Math.abs(seen.lineAt[order[i]!]! - at0 - t), order[i]).toBeLessThan(600);
    }
    // His smacks (round 2, Nov 26: on the board's middle, each landing on the button): slow, then cheetah speed (head thrown back),
    // the fastest he has (dash-clock.test.ts compares the settings).
    expect(seen.cues["hangSlow:click"] ?? 0).toBeGreaterThanOrEqual(10);
    expect(seen.cues["hangFast:click"] ?? 0).toBeGreaterThanOrEqual(60);
    // He jumps onto the board's middle for it (Eric: "he should jump onto the middle of the board"): from his landing to his zip back,
    // his figure stands over the board's center (within a square), big (DASH_HANG_ON.boardShare of the board's height), whole on the
    // screen, his spot's figure away meanwhile; after his move, gone, his spot's figure back.
    const vp = page.viewportSize()!;
    const onBoard = hang.filter((x) => x.t >= at0 + tl.landAt + 100 && x.t < at0 + tl.returnAt - 100);
    expect(onBoard.length).toBeGreaterThan(30);
    for (const x of onBoard) {
      const [fx, fy, fw, fh] = x.fig! as [number, number, number, number];
      const [bx, by, bw, bh] = x.board! as [number, number, number, number];
      expect(Math.abs(fx + fw / 2 - (bx + bw / 2)), `${x.t - at0} ms in`).toBeLessThan(bw / 8);
      expect(Math.abs(fy + fh / 2 - (by + bh / 2)), `${x.t - at0} ms in`).toBeLessThan(bh / 8);
      expect(fh).toBeGreaterThanOrEqual(DASH_HANG_ON.boardShare * bh * 0.9);
      expect(fx >= 0 && fy >= 0 && fx + fw <= vp.width && fy + fh <= vp.height).toBe(true);
      expect(x.spot).not.toContain("visible");
    }
    // The board: your piece home as your move goes in, back on its square through the gag, home again before his move lands.
    const during = hang.filter((x) => x.t >= at0 + tl.backAt + 400 && x.t < at0 + tl.returnAt - 300);
    expect(during.length).toBeGreaterThan(30);
    for (const x of during) expect([x.from, x.to], `${x.t - at0} ms in`).toEqual([true, false]);
    // (His move lands as his thinking ends: solo's match already has it, the screen holding it back, as for the pop-off.)
    const landed = hang.find((x) => x.t > at0 && !x.thinking)?.t;
    expect(landed).toBeDefined();
    const home = hang.filter((x) => x.t >= at0 + tl.returnAt + 400 && x.t < landed!);
    expect(home.length).toBeGreaterThan(0);
    for (const x of home) expect(x.to).toBe(true);
    // His move lands only after it all (his thinking held for it): the move list as it was meanwhile (your move in it). Your move
    // stands: the game's moves, yours then his.
    expect(landed! - at0).toBeGreaterThanOrEqual(tl.total - 300);
    const rows = hang.find((x) => x.t >= at0)!.rows;
    for (const x of hang.filter((y) => y.t >= at0 && y.t < landed! - 50)) expect(x.rows, `rows at ${x.t - at0} ms`).toBe(rows);
    expect(await page.evaluate(() => (window as any).match.boss.board.history.at(-2))).toBe(mine);
    // Your clock as shown: it ticks down through the gag, then comes back to just what it held; the real bank never moved meanwhile.
    const held = hang.find((x) => x.t >= at0)!.clock;
    const shown = hang.filter((x) => x.t >= at0 && x.t < at0 + tl.total - 100);
    expect(shown.some((x) => x.gag && x.clock !== held)).toBe(true);
    expect(hang.filter((x) => x.t >= at0 + tl.upAt + 100 && x.t < landed!).every((x) => x.clock === held)).toBe(true);
    expect(new Set(shown.map((x) => x.bank)).size).toBe(1);
    expect(await page.evaluate(() => (window as any).match.boss.result ?? null)).toBeNull();
    const after = hang.filter((x) => x.t > landed! + 300);
    expect(after.length).toBeGreaterThan(0);
    for (const x of after) {
      expect(x.fig).toBeNull();
      expect(x.spot).toContain("visible");
    }
    expect(errors).toEqual([]);
  });

  test("his \"Hang on\" with a computer's two premoves queued (the review's nit 1, Nov 27): the one still waiting keeps its piece on its real square through the gag (its squares still colored), so only your move slides back and home; it plays after his move", async ({ page }) => {
    test.skip(test.info().project.name === "phone", "a phone holds one premove, played as your move: none waits through the gag");
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=hangon&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page, { settle: 100 });
    // Your first move a pawn's; then, while he answers, two clicked premoves with one knight: a to b (your second move, the gag's),
    // then b to c (waiting through his "Hang on").
    const fen0 = await page.evaluate(() => (window as any).match.phase.board.fen as string);
    const g0 = new Chess(fen0);
    const me = g0.turn();
    const pawn = g0.moves({ verbose: true }).filter((m) => m.piece === "p" && !m.captured && Math.abs(Number(m.to[1]) - Number(m.from[1])) === 1).map((m) => m.from + m.to).sort()[0]!;
    g0.move({ from: pawn.slice(0, 2), to: pawn.slice(2, 4) });
    const mine = (f: string) => new Chess(f.replace(/ [wb] /, ` ${me} `).replace(/ [a-h][36] /, " - "));
    const hops = (f: string, from: string) => mine(f).moves({ square: from as any, verbose: true }).filter((m) => !m.captured).map((m) => m.to);
    let plan: [string, string, string] | null = null;
    for (const m of mine(g0.fen()).moves({ verbose: true }).filter((x) => x.piece === "n" && !x.captured)) {
      const g = mine(g0.fen());
      g.move({ from: m.from, to: m.to });
      const c = hops(g.fen(), m.to).filter((sq) => (me === "w" ? Number(sq[1]) <= 4 : Number(sq[1]) >= 5) && sq !== m.from).sort()[0];
      if (c) {
        plan = [m.from, m.to, c];
        break;
      }
    }
    expect(plan).not.toBeNull();
    const [a, b, c] = plan!;
    const center = async (sq: string) => {
      const box = (await page.locator(BOARD_SEL.squares).boundingBox())!;
      const white = (await page.locator(BOARD_SEL.wrap).first().getAttribute("class"))!.includes("orientation-white");
      const col = white ? sq.charCodeAt(0) - 97 : 104 - sq.charCodeAt(0);
      const row = white ? 8 - Number(sq[1]) : Number(sq[1]) - 1;
      return { x: box.x + ((col + 0.5) * box.width) / 8, y: box.y + ((row + 0.5) * box.height) / 8 };
    };
    const pts = [await center(a), await center(b), await center(b), await center(c)];
    await page.evaluate(([sqs, color]) => {
      const w = window as any;
      w.__pre = [] as { t: number; on: string; gag: boolean; marks: number; thinking: boolean }[];
      const look = () => {
        const kn = [...document.querySelectorAll(".hb-board piece.knight")].filter((e) => e.classList.contains(color) && !e.classList.contains("fading"));
        const on = (sqs as readonly string[]).filter((sq) => kn.some((e) => e.getAttribute("data-square") === sq)).join(",");
        w.__pre.push({ t: Date.now(), on, gag: !!document.querySelector(".dk-clock[data-gag]"), marks: document.querySelectorAll(".hb-board square.premove").length, thinking: !!w.match?.phase?.thinking });
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, [[a, b, c], me === "w" ? "white" : "black"] as const);
    const n0 = await page.evaluate(() => (window as any).match.boss.board.history.length as number);
    await submitMove(page, pawn, fen0);
    await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
    for (const p of pts) await page.mouse.click(p.x, p.y);
    // (Your second move is the first premove; the second waits through his "Hang on".)
    const ply = (i: number) => page.evaluate((k: number) => ((window as any).match.boss.board.history as string[])[k] ?? null, n0 + i);
    await expect.poll(() => ply(2), { timeout: 30_000 }).not.toBeNull();
    expect(await ply(2)).toBe(a + b);
    await expect.poll(() => page.evaluate(() => (window as any).__pre.some((x: { gag: boolean }) => x.gag)), { timeout: 10_000 }).toBe(true);
    await expect.poll(() => page.evaluate(() => (window as any).__pre.some((x: { gag: boolean; thinking: boolean }, i: number, all: { gag: boolean }[]) => !x.thinking && all.slice(0, i).some((y) => y.gag))), { timeout: 30_000 }).toBe(true);
    const seen = await page.evaluate(() => (window as any).__pre as { t: number; on: string; gag: boolean; marks: number; thinking: boolean }[]);
    const gag = seen.filter((x) => x.gag);
    expect(gag.length).toBeGreaterThan(60);
    const g0t = gag[0]!.t;
    const tl = hangOnTimeline();
    // Through the gag: the knight never on the premove's square c; taken back to a while your move is (backAt to returnAt), home on b
    // otherwise; the premove's squares still colored all along.
    for (const x of gag) {
      expect(x.on, `${x.t - g0t} ms in`).not.toContain(c);
      expect(x.marks, `${x.t - g0t} ms in`).toBeGreaterThan(0);
    }
    for (const x of gag.filter((y) => y.t >= g0t + tl.backAt + 400 && y.t < g0t + tl.returnAt - 300)) expect(x.on, `${x.t - g0t} ms in`).toBe(a);
    // His move lands, then the premove plays as your third move.
    await expect.poll(() => ply(4), { timeout: 30_000 }).not.toBeNull();
    expect(await ply(4)).toBe(b + c);
    expect(errors).toEqual([]);
  });
});

test.describe("Dash's stall skit and clock tap (Eric, Nov 17)", () => {
  test("the stall skit (&power=stall): the slam, his fake move on the board and taken back, the clock stopped for both, your move refused meanwhile, once a battle", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=stall&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page, { settle: 100 });
    const before = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, deadline: (window as any).match.phase.deadline as number }));
    const stallOf = () => page.evaluate(() => (window as any).match.phase.stall ?? null);
    // (The slam, 1.5 s into your clock: his hurry-up line, the dock says the clock stopped, and the clock holds.)
    await expect.poll(async () => (await stallOf())?.beat ?? null, { timeout: 15_000 }).toBe("slam");
    const slam = await stallOf();
    expect(slam.until - slam.at).toBe(DASH_STALL.slamMs);
    expect(await page.evaluate(() => (window as any).match.phase.deadline)).toBe(before.deadline + DASH_STALL.slamMs);
    await expect(page.locator(".boss-dock")).toContainText("Clock stopped");
    await expect.poll(() => page.evaluate(() => document.body.textContent ?? "").then((t) => DASH_STALL_LINES.slam.some((l) => t.includes(l))), { timeout: 5_000 }).toBe(true);
    const held = await page.locator(".dk-clock .dk-time").textContent();
    await page.waitForTimeout(1500);
    expect(await page.locator(".dk-clock .dk-time").textContent()).toBe(held);
    // (His fake move, 3.5 s of your clock later: on the board, your move refused, the clock still; then back.)
    await expect.poll(async () => (await stallOf())?.beat ?? null, { timeout: 15_000 }).toBe("fake");
    const fake = await stallOf();
    const tl = stallTimeline();
    expect(fake.until - fake.at).toBe(tl.total);
    expect(await page.evaluate(() => (window as any).match.phase.deadline)).toBe(before.deadline + DASH_STALL.slamMs + tl.total);
    await expect(page.locator(`${BOARD_SEL.piece}[data-square="${fake.move.slice(2, 4)}"]`)).toHaveCount(1, { timeout: 2_000 });
    expect(await page.locator(`${BOARD_SEL.piece}[data-square="${fake.move.slice(0, 2)}"]`).count()).toBe(0);
    const legal = new Chess(before.fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
    await submitMove(page, legal.sort()[0], before.fen);
    expect(await phase(page)).toBe("play");
    await expect.poll(() => page.evaluate(() => document.body.textContent ?? "").then((t) => DASH_STALL_LINES.jk.some((l) => t.includes(l))), { timeout: 6_000 }).toBe(true);
    // (Back: the board as it was, the move recorded once, the clock where it stood.)
    await page.waitForTimeout(Math.max(0, fake.until - (await page.evaluate(() => Date.now())) + 300));
    await expect(page.locator(`${BOARD_SEL.piece}[data-square="${fake.move.slice(0, 2)}"]`)).toHaveCount(1);
    expect(await page.evaluate(() => (window as any).match.phase.board.fen)).toBe(before.fen);
    expect(await page.evaluate(() => (window as any).match.boss.powers.dash.stall)).toMatchObject({ move: fake.move });
    // (Once a battle: your next move has none.)
    await submitMove(page, legal.sort()[0], before.fen);
    await yourMove(page, { settle: 100 });
    await page.waitForTimeout(DASH_STALL.test.slamAt + 1500);
    expect(await stallOf()).toBeNull();
    expect(errors).toEqual([]);
  });

  /** Every frame from now: when his lying figure shows, by the crowd move, the ms of its clock (-1: not your move) and its beat. */
  const watchLie = (page: Page) =>
    page.evaluate(() => {
      const w = window as any;
      w.__lie = [] as { move: number; ms: number; at: number; beat: string | null }[];
      const look = () => {
        const ph = w.match?.phase;
        const lie = document.querySelector(".dash-lie");
        if (lie) w.__lie.push({ move: w.match?.boss?.crowdMoves ?? -1, ms: ph?.kind === "play" ? Date.now() - ph.startsAt : -1, at: Date.now(), beat: lie.getAttribute("data-beat") });
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
  const lies = (page: Page) => page.evaluate(() => (window as any).__lie as { move: number; ms: number; at: number; beat: string | null }[]);
  const beatOf = (page: Page) => page.evaluate(() => (window as any).match.phase.stall?.beat ?? null);
  const said = (page: Page, lines: readonly string[]) => page.evaluate(() => document.body.textContent ?? "").then((t) => lines.some((l) => t.includes(l)));

  test("the clock tap (&power=clocktap) only when you're slow: none on a quick move; at 10 s of the next he lies down beside your clock, big and over the board's edge (never a whole square), his words over him, his spot empty; he stays until you move, no slam or fake move on his move, bored at 20 s; a piece under him taken and moved by real taps, he staying put through the pick; the next slow move has the slam", async ({ page }) => {
    test.setTimeout(200_000);
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=clocktap&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await watchLie(page);
    // (Move 1, played at once: nothing. The king's pawn a square up, so the pieces of your back rank under him have moves.)
    await yourMove(page, { settle: 100 });
    const fen1 = await page.evaluate(() => (window as any).match.phase.board.fen as string);
    await submitMove(page, new Chess(fen1).moves({ verbose: true }).some((m) => m.lan === "e2e3") ? "e2e3" : new Chess(fen1).moves({ verbose: true })[0]!.lan, fen1);
    await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
    await yourMove(page, { settle: 100 });
    expect(await lies(page)).toEqual([]);
    // (Move 2, taking a while: at 10 s of it, not before.)
    const lie = page.locator(".dash-lie");
    await expect(lie).toBeVisible({ timeout: 15_000 });
    // (The recorder writes on its next frame after the lie shows: wait for its entry rather than read the list the moment the
    // lie is seen, which raced it on a busy CI runner, Nov 19.)
    await expect.poll(async () => (await lies(page)).length, { timeout: 5_000 }).toBeGreaterThan(0);
    const first = (await lies(page))[0]!;
    expect(first.move).toBe(1);
    expect(first.ms).toBeGreaterThanOrEqual(DASH_TAP.afterMs - 50);
    expect(first.ms).toBeLessThan(DASH_TAP.afterMs + 1000);
    expect(await beatOf(page)).toBe("tap");
    // (His taps tick aloud at first, silent DASH_TAP.tapMs after he's down: review of #775.)
    expect(await lie.getAttribute("data-quiet")).toBeNull();
    const t0 = await page.locator(".dk-clock .dk-time").textContent();
    await expect.poll(() => said(page, DASH_TAP_LINES), { timeout: 4_000 }).toBe(true);
    const say = page.locator(".dash-say");
    await expect(say).toBeVisible();
    const [box, board, time, bubble] = await Promise.all([lie.boundingBox(), page.locator(BOARD_SEL.squares).boundingBox(), page.locator(".dk-clock .dk-time").boundingBox(), say.boundingBox()]);
    // (Big, hanging over the board's edge (Eric, Nov 26: "scale him up ... where he's actually hanging over the board a bit"), by at most
    // DASH_TAP.overhang of a square, so never over the whole of one; never over the time's digits; whole on the screen.)
    const frameTop = box!.y + (box!.height * DASH_LIE_AT.top) / DASH_LIE.h;
    expect(frameTop).toBeLessThan(board!.y + board!.height);
    expect(frameTop).toBeGreaterThanOrEqual(board!.y + board!.height - (DASH_TAP.overhang * board!.height) / 8 - 1);
    expect(box!.x + box!.width <= time!.x + 1 || box!.x >= time!.x + time!.width - 1).toBe(true);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    // (His words over him (Eric: "it should show above him like over the board a bit"): above his cap and the time's digits, over his
    // figure's span, whole on the screen; the usual box away.)
    expect(bubble!.y + bubble!.height).toBeLessThanOrEqual(Math.min(frameTop, time!.y) + 1);
    expect(bubble!.y + bubble!.height).toBeGreaterThan(frameTop - 40);
    expect(bubble!.x < box!.x + box!.width && bubble!.x + bubble!.width > box!.x).toBe(true);
    expect(bubble!.x).toBeGreaterThanOrEqual(0);
    expect(bubble!.x + bubble!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    expect(await page.locator(".bc-bubble:not(.dash-say)").evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== "none").length)).toBe(0);
    await expect(page.locator(".boss-char .boss-char-sprite").first()).toHaveCSS("visibility", "hidden");
    await page.waitForTimeout(1500);
    expect(await page.locator(".dk-clock .dk-time").textContent()).not.toBe(t0);
    // (Still there past his slam's 20 s and his fake move's 30 s: neither comes on his move. Bored 20 s after he lay down.)
    await expect.poll(() => said(page, DASH_TAP_BORED_LINES), { timeout: 25_000 }).toBe(true);
    await expect(lie).toBeVisible();
    await expect(lie).toHaveAttribute("data-quiet", "");
    expect(await beatOf(page)).toBe("tap");
    // (Your move, by real taps on a piece under him (Eric, Nov 26: "you can still click on your own tiles that he's blocking ... he
    // shouldn't move"): the taps go through him to the board; picked, the piece shows its moves and he stays put, tapping; then the move
    // is in and he zips back to his spot.)
    const under = await page.evaluate(([b, l]) => {
      const sq = b.height / 8;
      const white = !!document.querySelector(".hb.orientation-white");
      const at = (f: number, r: number) => ({ x: b.x + (white ? f : 7 - f) * sq, y: b.y + (white ? 8 - r : r - 1) * sq });
      // (Your back rank's squares under his box, by how much of their bottom stretch he spans.)
      const out: { sq: string; x: number; y: number }[] = [];
      for (let f = 0; f < 8; f++) {
        const r = white ? 1 : 8;
        const p = at(f, r);
        const x0 = Math.max(p.x, l.x);
        const x1 = Math.min(p.x + sq, l.x + l.width);
        if (x1 - x0 < sq / 3) continue;
        const x = (x0 + x1) / 2;
        const y = b.y + b.height - 3;
        // (The tap lands on him, yet the board is what's there to take it.)
        const hit = document.elementFromPoint(x, y);
        if (hit?.closest(".dash-lie")) continue;
        out.push({ sq: "abcdefgh"[f]! + r, x, y });
      }
      return out;
    }, [board!, box!] as const);
    const fen2 = await page.evaluate(() => (window as any).match.phase.board.fen as string);
    const legal2 = new Chess(fen2).moves({ verbose: true });
    const pick = under.find((u) => legal2.some((m) => m.from === u.sq));
    expect(pick, `a piece of yours with a move under him: ${JSON.stringify(under)}`).toBeTruthy();
    const before2 = await lie.boundingBox();
    await page.mouse.click(pick!.x, pick!.y);
    await expect(page.locator(`${BOARD_SEL.square}.selected`)).toHaveCount(1);
    await expect(page.locator(`${BOARD_SEL.square}.move-dest`).first()).toBeAttached();
    await expect(lie).toBeVisible();
    await expect(lie).toHaveAttribute("data-beat", "tap");
    expectSameBoxes(await lie.boundingBox(), before2);
    const to = legal2.find((m) => m.from === pick!.sq)!.to;
    const toBox = await page.evaluate(([b, sqName]) => {
      const sq = b.height / 8;
      const white = !!document.querySelector(".hb.orientation-white");
      const f = sqName.charCodeAt(0) - 97;
      const r = Number(sqName[1]);
      return { x: b.x + ((white ? f : 7 - f) + 0.5) * sq, y: b.y + ((white ? 8 - r : r - 1) + 0.5) * sq };
    }, [board!, to] as const);
    await page.mouse.click(toBox.x, toBox.y);
    await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
    await expect(lie).toHaveCount(0, { timeout: 3_000 });
    await expect(page.locator(".boss-char .boss-char-sprite").first()).toHaveCSS("visibility", "visible");
    // (Move 3, slow again: once a battle, so no tap; the skit's slam at 20 s.)
    await yourMove(page, { settle: 100 });
    await expect.poll(() => beatOf(page), { timeout: 25_000 }).toBe("slam");
    // (Never lying on a later move. His getting up from your move 2 can run on past the count of moves: your move scored at once,
    // as when it's among the judge's top moves already searched, his turn starts within the get-up. Only that, never on your clock.)
    const later = (await lies(page)).filter((l) => l.move !== 1);
    expect(later.filter((l) => l.beat !== "up" || l.ms !== -1)).toEqual([]);
    if (later.length) expect(later[later.length - 1]!.at - later[0]!.at).toBeLessThan(1000);
    expect(await page.locator(".dash-lie").count()).toBe(0);
  });

  test("the clock tap's crawl always finishes (Eric, Nov 17: \"let the crawl finish\"): your move the moment he starts, he still lies down, says it's just a joke, then zips back", async ({ page }) => {
    test.setTimeout(120_000);
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=dash&power=clocktap&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page, { settle: 100 });
    // (Your move the moment he starts, sent from the page as it first sees the tap beat: his lie-down lasts tapLengths().down, about
    // half a second, and a poll then playQuiet's round trips missed it on a loaded runner (main, Nov 26), so no joke was due.)
    const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
    const legal = new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? "")).sort();
    await page.evaluate(
      ([mv, f]) =>
        new Promise<void>((done, fail) => {
          const quit = Date.now() + 15_000;
          const tick = () => {
            const m = (window as any).match;
            if (m.phase.kind === "play" && m.phase.board.fen === f && m.phase.stall?.beat === "tap") return m.submit(mv), done();
            if (Date.now() > quit) return fail(new Error("no tap beat"));
            setTimeout(tick, 5);
          };
          tick();
        }),
      [legal[0]!, fen] as const,
    );
    await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
    const lie = page.locator(".dash-lie");
    await expect(lie).toBeVisible();
    await expect.poll(() => said(page, DASH_TAP_JOKE_LINES), { timeout: 3_000 }).toBe(true);
    await expect(page.locator(".dash-say")).toBeVisible();
    await expect(lie).toHaveCount(0, { timeout: DASH_TAP.jokeMs + 2_000 });
    await expect(page.locator(".boss-char .boss-char-sprite").first()).toHaveCSS("visibility", "visible");
  });
});
