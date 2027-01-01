import { devices, expect, type Page } from "@playwright/test";
import { Chess, type Move } from "chess.js";
import { BOARD_SEL, asAdmin, chatTyper, engineTop, named, submitMove, test, bossAloneFromHome, openBossRaid, settled as heldStill } from "./helpers.ts";
import { phase, playQuiet, yourMove } from "./boss-battle.ts";
import { VIEWPORTS, viewportContext } from "./viewports.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { LONGEST_LINE } from "../packages/app/src/power-tips.ts";

/**
 * The boss battle's dock under the board, on every screen (Eric, Oct 15, after his Hidden Boss playtest):
 * - the row (« status ») exactly the board's width, under its left and right edges, at every width;
 * - the God King on a line of his own under the row, in its middle, on a phone or a tablet upright; beside the row where
 *   the screen's column has room right of the board (a phone on its side); by the board's corner on a computer;
 * - your clock bold at the status box's right, on every boss's screens: counting down on your move, holding what was
 *   left once it's in, never gone and never moving between moves; the words, centered, without the time.
 */

/** Boss alone against Ginger (any boss's dock is the same component), a minute a move so nothing runs out. */
/**
 * playQuiet's options here: a minute for your move; the moves the runner allows (a quiet one when there is one, a pawn's first; in
 * check, every answer can be a capture (PR #300's CI: Ginger had taken the queen with check), and then any allowed move; never one
 * that lets the boss mate at once).
 */
const QUIET = { wait: { timeout: 60_000, settle: false }, from: "runner", prefer: (m: Move) => m.piece === "p" } as const;

async function intoBattle(page: Page) {
  await page.goto("/?debug&laststand=0&boss=gingerbread&clock=60");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 120_000, settleTimeout: 15_000 });
}

/** He's out of charges and tapped: what he shows from then on, "nope" for the shake, else each animation's name. */
async function tappedSpent(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    const r = w.match.runner;
    r.state = { ...r.state, boss: { ...r.boss, kingCharges: 0 } };
    w.match.emit();
    w.__cant = [];
    const unit = document.querySelector(".boss-dock .gk-unit")!;
    new MutationObserver(() => w.__cant.push(unit.classList.contains("nope") ? "nope" : unit.querySelector("[data-anim]")!.getAttribute("data-anim"))).observe(unit, { subtree: true, attributes: true, attributeFilter: ["class", "data-anim"] });
  });
  await expect(page.locator(".boss-dock .gk-unit.spent")).toBeVisible();
  await page.locator(".boss-dock .gk-unit-btn").click();
  return () => page.evaluate(() => (window as any).__cant as string[]);
}

for (const [champion, name, chroma, them] of [["storm-wizard", "Storm Wizard", "", "him"], ["ninja", "Ninja", "pearl", "him"], ["reina", "Reina", "opal", "her"], ["god-queen", "God Queen", "inferno", "her"], ["goose", "Goose", "opal", "him"], ["bunny", "Bunny", "sage", "him"], ["baboon", "Baboon", "inferno", "him"], ["abominable-snowman", "Snowman", "opal", "him"], ["turtle", "Turtle", "cobalt", "him"], ["sumo", "Sumo Wrestler", "royal", "him"], ["t-rex", "T-Rex", "cobalt", "him"], ["octopus", "Octopus", "royal", "him"], ["stargazer", "Vela", "opal", "her"]] as const)
test(`another champion (?champion=${champion}) stands in the God King's place at his size, strikes at his call, and nothing throws (Eric, Dec 21)`, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await intoBattle(page);
  const king = page.locator(".boss-dock .gk-canvas");
  /** His figure as drawn: its box names the animation, and the champion when it isn't the God King. */
  const figure = page.locator(".boss-dock [data-anim]:has(> .gk-canvas)");
  await settled(page);
  const his = (await king.boundingBox())!;
  await expect(page.locator(".boss-dock .gk-unit-btn")).toHaveCSS("background-image", "none");
  await expect(figure).toHaveCount(1);
  await expect(page.locator("[data-champion]")).toHaveCount(0);
  // The God King, out of charges: he shakes.
  const kings = await tappedSpent(page);
  await expect.poll(kings).toContain("nope");
  expect(await kings()).not.toContain("cant");
  await page.goto(`/?debug&laststand=0&boss=gingerbread&clock=60&champion=${champion}&chroma=${chroma}&colors=secondary`);
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 120_000, settleTimeout: 15_000 });
  await expect(figure).toHaveAttribute("data-champion", champion);
  // (The colors chosen, whichever side the crowd plays: his chroma's, or his own look's.)
  await expect(figure).toHaveAttribute("data-look", chroma ? `${chroma}-secondary` : "black");
  await settled(page);
  // (No shadow drawn under a figure beside the board, Eric, Dec 13: the button he stands on has no background.)
  await expect(page.locator(".boss-dock .gk-unit-btn")).toHaveCSS("background-image", "none");
  const box = (await king.boundingBox())!;
  for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(box[k] - his[k]), k).toBeLessThan(1);
  await expect(page.locator(".boss-dock .gk-unit-btn")).toHaveAttribute("aria-label", `${name}: tap to summon ${them}`);
  // (What his strike draws, kept as it's drawn: a bolt is gone in about a tenth of a second, between two looks of a test's.)
  await page.evaluate(() => {
    const seen = ((window as any).__fx = new Set<string>());
    new MutationObserver(() => {
      if (document.querySelector(".kc-fx polygon, .kc-fx ellipse, .kc-fx rect")) seen.add("own"); // (the Ninja's cuts, the wizard's scorch, the Bunny's paint)
      if (document.querySelector(".kc-fx .ks-bolt")) seen.add("king's");
    }).observe(document.body, { subtree: true, childList: true });
  });
  await page.evaluate(() => (window as any).match.callKing(true));
  await expect(page.locator(".king-cut .gk-portrait")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".king-cut .kc-label")).toHaveText(name);
  // The hits on the board: the champion's own (`fx` in champions.ts), never the God King's bolts.
  const drawn = () => page.evaluate(() => [...(window as any).__fx] as string[]);
  await expect.poll(drawn, { timeout: 15_000 }).toEqual(["own"]);
  await yourMove(page, { timeout: 60_000 });
  await expect(figure).toHaveAttribute("data-champion", champion);
  // No charges left: his own "can't" (`cant`), in place of the God King's shake.
  const no = await tappedSpent(page);
  await expect.poll(no).toContain("cant");
  expect(await no()).not.toContain("nope");
  await expect(figure).toHaveAttribute("data-anim", "idle");
  expect(await drawn(), "and nothing of the other kind, the whole strike long").toEqual(["own"]);
  expect(errors).toEqual([]);
});

test("a champion's raised sword passes behind the clock on phones, and he stays in front of the panel (Dec 22)", async ({ browser }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough: it opens its own phones");
  test.setTimeout(3 * 60_000);
  for (const [width, height, champion] of [[390, 844, ""], [430, 932, ""], [390, 844, "ninja"]] as const) {
    const at = `${champion || "god-king"} at ${width} x ${height}`;
    const ctx = await browser.newContext({ ...devices["iPhone 13"], viewport: { width, height } });
    const page = await ctx.newPage();
    await page.goto(`/?debug&laststand=0&boss=gingerbread&clock=60${champion ? `&champion=${champion}` : ""}`);
    await bossAloneFromHome(page);
    await yourMove(page, { timeout: 120_000, settleTimeout: 15_000 });
    // Every frame of his command from his spot: what is drawn on top where his figure's box crosses the clock's, the status box's and the panel's.
    await page.evaluate(() => {
      const seen = ((window as any).__over = { clock: 0, box: 0, panel: 0, wrong: [] as string[] });
      const css = document.createElement("style");
      css.textContent = ".boss-dock .gk-unit :is(.god-king, .gk-canvas) { pointer-events: auto !important; }"; // (so a point finds his drawing's box)
      document.head.append(css);
      const look = () => {
        const his = document.querySelector(".boss-dock .gk-unit.acting .gk-canvas");
        const r = his?.getBoundingClientRect();
        for (const [k, sel] of [["clock", ".dk-clock"], ["box", ".boss-dock-status"], ["panel", ".dk-panel"]] as const) {
          const b = document.querySelector(sel)?.getBoundingClientRect();
          if (!r || !b) continue;
          const [l, t, right, foot] = [Math.max(r.left, b.left), Math.max(r.top, b.top), Math.min(r.right, b.right), Math.min(r.bottom, b.bottom)];
          if (right - l < 2 || foot - t < 2) continue;
          const all = document.elementsFromPoint((l + right) / 2, (t + foot) / 2);
          const [a, c] = [all.findIndex((e) => his!.contains(e)), all.findIndex((e) => !!e.closest(sel))];
          if (a < 0 || c < 0) continue;
          seen[k]++;
          if (k === "panel" ? a > c : a < c) seen.wrong.push(k);
        }
        requestAnimationFrame(look);
      };
      look();
      (window as any).match.callKing(false);
    });
    await expect(page.locator(".boss-dock .gk-unit.acting")).toHaveCount(1, { timeout: 30_000 });
    await expect(page.locator(".boss-dock .gk-unit.acting")).toHaveCount(0, { timeout: 30_000 });
    const over = await page.evaluate(() => (window as any).__over);
    expect(over.wrong, at).toEqual([]);
    expect(over.clock, `${at}: frames his figure's box crosses the clock`).toBeGreaterThan(0);
    expect(over.panel, `${at}: frames it crosses the panel`).toBeGreaterThan(0);
    await ctx.close();
  }
});

test("a tablet on its side: his Strike lands on the boss's king and his Play move on the piece he moves (Dec 22: both landed two squares low, the page's frame counted twice)", async ({ browser }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough: it opens its own screen");
  test.setTimeout(3 * 60_000);
  const { width, height } = KEY_SIZES.find((k) => k.name === "tablet across")!;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await intoBattle(page);
  await expect(page.locator("html.tablet-across")).toBeAttached();
  /** Where his hit's ring shows, as a square of the board (a1 is 0.5, 0.5), kept from the first frame it's drawn. */
  const hit = async (strike: boolean) => {
    // (He can be called while his last act still shows: its ring is let go first.)
    await expect(page.locator(".king-command-fx")).toHaveCount(0, { timeout: 30_000 });
    await expect.poll(() => page.evaluate((s) => (window as any).match.kingCan(s), strike), { timeout: 60_000 }).toBe(true);
    return page.evaluate(
      ({ sel, strike }) =>
        new Promise<{ x: number; y: number; played?: string }>((done) => {
          const look = () => {
            const ring = document.querySelector(".kc-fx .ks-hit")?.getBoundingClientRect();
            if (!ring) return void requestAnimationFrame(look);
            const b = document.querySelector(sel)!.getBoundingClientRect();
            done({ x: ((ring.left + ring.width / 2 - b.left) / b.width) * 8, y: ((b.bottom - ring.top - ring.height / 2) / b.height) * 8, played: (window as any).match.phase.mine?.result?.playedMove });
          };
          look();
          (window as any).match.callKing(strike);
        }),
      { sel: BOARD_SEL.squares, strike },
    );
  };
  const near = (at: { x: number; y: number }, square: string) => {
    expect(Math.abs(at.x - (square.charCodeAt(0) - 96.5)), `across, from ${square}'s middle`).toBeLessThan(0.5);
    expect(Math.abs(at.y - (Number(square[1]) - 0.5)), `up, from ${square}'s middle`).toBeLessThan(0.5);
  };
  near(await hit(true), "e8");
  const move = await hit(false);
  expect(move.played, "his move on the board as it hits").toBeTruthy();
  near(move, move.played!.slice(0, 2));
  await context.close();
});

test("a tablet on its side: the God King's and the boss's words are 8 px or more as drawn, a long tip 11 px in the plain font and off the move list as before (Dec 22: they came out at 6.75)", async ({ browser }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough: it opens its own screen");
  test.setTimeout(2 * 60_000);
  const { width, height } = KEY_SIZES.find((k) => k.name === "tablet across")!;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await intoBattle(page);
  await expect(page.locator("html.tablet-across")).toBeAttached();
  const say = async (hook: "sayKing" | "sayBoss", line: string) => {
    await page.evaluate(([h, l]) => (window as any)[h](l), [hook, line] as const);
    const box = page.locator(`${hook === "sayKing" ? ".gk-bubble" : ".place-side .bc-bubble"}[aria-label="${line}"]`);
    await expect(box).toBeVisible();
    return box.evaluate((e) => {
      const f = getComputedStyle(e.querySelector(".speech-line")!);
      const b = e.getBoundingClientRect();
      const list = document.querySelector(".mv-side")!.getBoundingClientRect();
      return { pixel: f.fontFamily.includes("Press Start"), px: (parseFloat(f.fontSize) * Math.max(screen.width, screen.height)) / innerWidth, overList: Math.max(0, list.bottom - b.top), rows: Math.round(e.querySelector<HTMLElement>(".speech-line")!.offsetHeight / parseFloat(f.lineHeight)) };
    });
  };
  for (const [hook, line] of [["sayBoss", "You'll never catch me!"], ["sayKing", "Your steel's ready. Say the word."]] as const) {
    const words = await say(hook, line);
    expect(words.pixel, line).toBe(true);
    expect(words.px, line).toBeGreaterThanOrEqual(8);
  }
  // (A short line stays on one row, as at 6.75 px: its box is wider by as much as its letters.)
  expect((await say("sayBoss", "Gotcha, gingersnap!")).rows, "Gotcha, gingersnap!").toBe(1);
  const tip = await say("sayKing", LONGEST_LINE);
  expect(tip.pixel, LONGEST_LINE).toBe(false);
  expect(tip.px, LONGEST_LINE).toBeGreaterThanOrEqual(10.99);
  // (Page px. It reached 32 px over the list at 6.75 px.)
  expect(tip.overList, LONGEST_LINE).toBeLessThanOrEqual(33);
  await context.close();
});

type Box = { x: number; r: number; y: number; b: number };
const boxes = (page: Page) =>
  page.evaluate((sel) => {
    const r = (s: string): Box | null => {
      const e = document.querySelector(s);
      if (!e) return null;
      const b = e.getBoundingClientRect();
      return { x: b.left, r: b.right, y: b.top, b: b.bottom };
    };
    return { board: r(`.board-area .board-row > .board-wrap ${sel}`), row: r(".boss-dock-main"), status: r(".boss-dock-status"), clock: r(".dk-clock"), king: r(".gk-unit-btn"), unit: r(".boss-dock > .gk-unit"), pawn: r(".boss-dock > .you-pawn"), panel: r(".boss-dock > .dk-panel"), stacked: !!document.querySelector(".boss-dock.dk-stack") };
  }, BOARD_SEL.container);

/**
 * Resolves once the board's, the row's and the God King's boxes have been the same for three painted frames in a row (or after
 * 2 s, if something there keeps moving: the checks that follow then decide).
 */
const settled = (page: Page) =>
  page.evaluate((sel) => {
    const key = () =>
      [`.board-area .board-row > .board-wrap ${sel}`, ".boss-dock-main", ".gk-unit-btn"]
        .map((s) => JSON.stringify(document.querySelector(s)?.getBoundingClientRect() ?? null))
        .join();
    return new Promise<void>((done) => {
      let last = "";
      let same = 0;
      const until = performance.now() + 2000;
      const look = () => {
        const k = key();
        same = k === last ? same + 1 : 0;
        last = k;
        if (same >= 3 || performance.now() > until) done();
        else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
  }, BOARD_SEL.container);

test("the row is exactly the board's width under its edges at every width; the God King under it (phone, tablet upright: stacked over your pawn where the strip is tall enough, Eric, Nov 11), beside it with room (a phone on its side), by the board's corner (computer)", async ({ browser }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough: it opens its own screens");
  test.setTimeout(6 * 60_000);
  const sizes = [
    { name: "320", viewport: { width: 320, height: 640 }, phone: true, king: "stack" },
    { name: "390", viewport: { width: 390, height: 664 }, phone: true, king: "under" },
    // (Eric's iPhone 14 Plus, Nov 11: the strip tall enough for the two, one above the other; the bar collapsed and not.)
    { name: "428x746", viewport: { width: 428, height: 746 }, phone: true, king: "stack" },
    { name: "428x926", viewport: { width: 428, height: 926 }, phone: true, king: "stack" },
    // (A touch screen here, as the phone project's browser is: an upright tablet. Since Dec 2 its board is the window's full width less the
    // gutters (694 px; 532 before, in the phone's 560 px column), so the strip under it is too short to stack: side by side. media.ts.)
    { name: "768", viewport: { width: 768, height: 1024 }, phone: false, king: "under" },
    { name: "844x390", viewport: { width: 844, height: 390 }, phone: true, king: "beside" },
    { name: "1024", viewport: { width: 1024, height: 768 }, phone: false, king: "corner" },
    { name: "1280", viewport: { width: 1280, height: 800 }, phone: false, king: "corner" },
    // (An upright tablet works like the phone, at its full width (Eric, Dec 2; media.ts): the board across the window, the dock under it.)
    { name: "tablet 1024x1366", viewport: { width: 1024, height: 1366 }, phone: true, king: "stack", tablet: true },
  ] as const;
  for (const s of sizes) {
    // (A phone on its side is covered by the "turn upright" panel since Nov 11, so the battle is entered upright and the phone is
    // turned after; the layout is measured the same.)
    const upright = s.phone && s.viewport.width > s.viewport.height ? { width: 390, height: 664 } : s.viewport;
    const ctx = "tablet" in s ? await viewportContext(browser, VIEWPORTS.tablet) : await browser.newContext(s.phone ? { ...devices["iPhone 13"], viewport: upright } : { viewport: s.viewport });
    const page = await ctx.newPage();
    await intoBattle(page);
    if (upright !== s.viewport) {
      await page.setViewportSize(s.viewport);
      // (The row is lined up with the board by a ResizeObserver, which runs before the turned screen's first paint, and the God
      // King stepping beside the row shrinks the board a frame later. Measured straight after the resize, a forced layout read the
      // row where it stood upright, 122 px off (main's run 43016010621, and 2 of 3 locally): measure once the frames stop changing.)
      await settled(page);
    }
    const b = await boxes(page);
    expect(b.board && b.row && b.status && b.clock && b.king, s.name).toBeTruthy();
    // The row's edges are the board's, within a pixel.
    expect(Math.abs(b.row!.x - b.board!.x), `${s.name}: left edge`).toBeLessThanOrEqual(1);
    expect(Math.abs(b.row!.r - b.board!.r), `${s.name}: right edge`).toBeLessThanOrEqual(1);
    // The clock inside the status box, at its right.
    expect(b.clock!.r, `${s.name}: clock inside the box`).toBeLessThanOrEqual(b.status!.r);
    expect(b.status!.r - b.clock!.r, `${s.name}: clock at the box's right`).toBeLessThan(16);
    await expect(page.locator(".dk-clock.running .dk-time")).toHaveText(/^\d:\d\d$/);
    if (s.king === "under" || s.king === "stack") {
      // (Under the row at the strip's far right, the panel to his left, since Oct 25: docs/decisions/2026-10-25-board-layout.md.)
      expect(b.king!.y, `${s.name}: the God King under the row`).toBeGreaterThanOrEqual(b.row!.b);
      expect(Math.abs(b.king!.r - b.row!.r), `${s.name}: at the row's right edge`).toBeLessThanOrEqual(1);
      const [unit, pawn, panel] = [b.unit!, b.pawn!, b.panel!];
      expect(b.stacked, `${s.name}: stacked`).toBe(s.king === "stack");
      if (s.king === "stack") {
        // Stacked (Eric, Nov 11: "put the king and pawn vertical… the king on top"): your pawn under him in his column, as big as
        // he is, each bigger than side by side (58 px wide), both in the strip and on the screen, the panel left of them.
        expect(Math.abs(pawn.x - unit.x) + Math.abs(pawn.r - unit.r), `${s.name}: your pawn in his column`).toBeLessThanOrEqual(1);
        expect(pawn.y, `${s.name}: your pawn under him`).toBeGreaterThanOrEqual(unit.b - 0.5);
        expect(Math.abs(pawn.b - pawn.y - (unit.b - unit.y)), `${s.name}: as tall as he is`).toBeLessThanOrEqual(1);
        expect(unit.r - unit.x, `${s.name}: bigger than side by side`).toBeGreaterThan(58);
        expect(pawn.b, `${s.name}: inside the strip`).toBeLessThanOrEqual(panel.b + 0.5);
        expect(pawn.b, `${s.name}: on the screen`).toBeLessThanOrEqual(s.viewport.height);
        expect(panel.r, `${s.name}: the panel left of them`).toBeLessThanOrEqual(unit.x + 0.5);
      } else {
        // (A strip too short for the two one above the other: side by side, your pawn just left of him, Oct 28.)
        expect(Math.abs(pawn.r - unit.x), `${s.name}: your pawn just left of him`).toBeLessThanOrEqual(1);
        expect(Math.abs(pawn.y - unit.y), `${s.name}: on his line`).toBeLessThanOrEqual(1);
        // (An upright tablet's as big as the strip lets them be, Dec 22: 58 px wide looked tiny under a 694 px board.)
        if (s.name === "768") expect(unit.r - unit.x, `${s.name}: bigger than a phone's`).toBeGreaterThan(100);
        expect(unit.b, `${s.name}: he's inside the strip`).toBeLessThanOrEqual(panel.b + 0.5);
      }
    } else if (s.king === "beside") {
      expect(b.king!.x, `${s.name}: beside the row`).toBeGreaterThanOrEqual(b.row!.r);
      expect(b.king!.y, `${s.name}: on the row's line`).toBeLessThan(b.row!.b);
    } else {
      expect(b.king!.x, `${s.name}: by the board's corner`).toBeGreaterThanOrEqual(b.board!.r);
      expect(b.king!.b, `${s.name}: his feet by the board's bottom edge`).toBeLessThanOrEqual(b.row!.y);
    }
    if ("tablet" in s) {
      // The phone's layout scaled to the width (the computer's side columns left it 464 px wide, the bottom 55% empty: the Dec 2 audit):
      // the board at least 90% of the window's width, and the dock under it reaching the bottom fifth of the window, inside it.
      const { width: w, height: h } = s.viewport;
      expect(b.board!.r - b.board!.x, `${s.name}: the board's width share`).toBeGreaterThanOrEqual(0.9 * w);
      const bottom = Math.max(b.row!.b, b.panel!.b, b.pawn!.b);
      expect(bottom, `${s.name}: no empty bottom half`).toBeGreaterThanOrEqual(0.8 * h);
      expect(bottom, `${s.name}: the dock on the screen`).toBeLessThanOrEqual(h);
    }
    // Everything in view across (nothing past the screen's edges). Against the page's laid-out width: a tablet on its side lays the
    // page out 1366 wide and the browser scales it to the screen (tablet-across.ts, Dec 8), so at "1024" that's 1366, not 1024.
    const across = await page.evaluate(() => document.documentElement.clientWidth);
    expect(b.king!.r, `${s.name}: the God King in view`).toBeLessThanOrEqual(across);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${s.name}: no sideways scroll`).toBeLessThanOrEqual(0);
    await ctx.close();
  }
  // (A phone whose board grew as the scoreboard was minimized was checked here: since Oct 25 a boss screen on a phone has no
  // scoreboard to minimize (the panel beside the God King keeps one size; Boss alone has none at all), so nothing changes
  // the board's size there. The row's edges at each size are checked above. docs/decisions/2026-10-25-board-layout.md.)
});

test("your clock: bold at the box's right on every boss's screens, counting down on your move, holding what was left once it's in, never gone and never moving", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await intoBattle(page);
  // Every frame from here: the clock's text, its state and its box, and the words beside it.
  await page.evaluate(() => {
    const w = window as any;
    w.__clock = [];
    const tick = () => {
      const c = document.querySelector(".dk-clock");
      const t = c?.querySelector(".dk-time");
      const b = c?.getBoundingClientRect();
      const row = document.querySelector(".boss-dock-main")?.getBoundingClientRect();
      const p = w.match?.phase;
      w.__clock.push({
        t: Date.now(),
        kind: p?.kind,
        left: p?.kind === "play" ? p.deadline - Math.max(Date.now(), p.startsAt) : null,
        text: t?.textContent ?? null,
        running: !!c?.classList.contains("running"),
        r: b ? Math.round(b.right) : null,
        row: row ? `${Math.round(row.left)}-${Math.round(row.right)}@${Math.round(row.top)}` : null,
        words: document.querySelector(".dk-text")?.textContent ?? "",
      });
      if (w.__clock.length < 20_000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(1200 + 400 * i);
    await playQuiet(page, QUIET);
  }
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  await page.waitForTimeout(500);
  const frames = await page.evaluate(() => (window as any).__clock as { t: number; kind: string; left: number | null; text: string | null; running: boolean; r: number | null; row: string | null; words: string }[]);
  expect(frames.length).toBeGreaterThan(100);
  const secs = (s: string) => Number(s.split(":")[0]) * 60 + Number(s.split(":")[1]);
  // Never gone, never moving: every frame shows m:ss at the same right edge.
  expect(frames.filter((f) => !f.text || !/^\d:\d\d$/.test(f.text))).toEqual([]);
  expect(new Set(frames.map((f) => f.r)).size, "the clock's right edge never moves").toBe(1);
  // Nor the row, on any frame, as one screen hands over to the next (each lines it up before its first paint).
  expect([...new Set(frames.map((f) => f.row))], "the row never moves").toHaveLength(1);
  // The words never carry the time.
  expect(frames.filter((f) => /\d:\d\d/.test(f.words))).toEqual([]);
  // On your move it runs, and says what's left (whole seconds rounded up, as the big 3-2-1); otherwise it holds. (Not
  // counting a phase's first two frames: the new screen may draw a frame after the match moves on.)
  for (const [i, f] of frames.entries()) {
    if (i < 2 || frames[i - 1]!.kind !== f.kind || frames[i - 2]!.kind !== f.kind) continue;
    if (f.kind === "play") {
      expect(f.running).toBe(true);
      // (Within a second: the clock redraws itself a few times a second.)
      expect(Math.abs(secs(f.text!) - Math.ceil(f.left! / 1000))).toBeLessThanOrEqual(1);
    } else expect(f.running, f.kind).toBe(false);
  }
  // What it holds through the boss's turn is what was left as your move went in.
  for (let i = 1; i < frames.length; i++) {
    if (frames[i - 1]!.kind === "play" && frames[i]!.kind !== "play") {
      const held = frames.slice(i).find((f) => f.kind !== "play" && f.text)!;
      expect(Math.abs(secs(held.text!) - secs(frames[i - 1]!.text!))).toBeLessThanOrEqual(1);
      for (const f of frames.slice(i)) {
        if (f.kind === "play") break;
        expect(f.text).toBe(held.text);
      }
    }
  }
  expect(errors).toEqual([]);
});

test("your pick the best move: the dock's line says so (\"Best move · You: …\"), in one line; another pick names the best", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough: the phone's 390 px");
  test.setTimeout(6 * 60_000);
  // A Solo raid (you and 49 bots: a reveal after each crowd move, as in a raid or the Crowd's boss battle).
  await page.goto("/?debug&pace=quick&clock=30&bossMoves=6&laststand=0");
  await openBossRaid(page);
  await page.getByRole("button", { name: /^Play with bots/ }).click();
  // Every line of yours the dock shows, every frame from before it can appear, with what the reveal says: your move,
  // its loss and score, the best move (docs/decisions/2026-10-16-the-best-move-is-the-highest-scored.md).
  await page.evaluate(() => {
    const w = window as any;
    w.__dockLines = [];
    const tick = () => {
      const p = w.match?.phase;
      for (const e of document.querySelectorAll(".boss-dock-status .dock-line.muted")) {
        const text = e.textContent ?? "";
        if (!/^Best (move|was) /.test(text) || p?.kind !== "reveal" || w.__dockLines.some((x: { text: string; fen: string }) => x.text === text && x.fen === p.mine.fenBefore)) continue;
        const me = p.mine.result.players.find((x: { playerId: string }) => w.match.isYou(x.playerId));
        w.__dockLines.push({ text, spill: e.scrollWidth - e.clientWidth, fen: p.mine.fenBefore, best: p.mine.bestMove, move: me?.move, loss: me?.loss, score: me?.roundScore });
      }
      if (w.__dockLines.length < 200) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // The engine's first line on each move, until the dock has said "Best move" (a bot's pick can score above it now and then).
  type Line = { text: string; spill: number; fen: string; best: string; move: string; loss: number; score: number };
  const lines = () => page.evaluate(() => (window as any).__dockLines as Line[]);
  const stopAt = Date.now() + 4 * 60_000;
  while (Date.now() < stopAt && !(await lines()).some((l) => l.text.startsWith("Best move · ")) && (await phase(page)) !== "results") {
    if ((await phase(page)) === "play") {
      await page
        .evaluate(async () => {
          const m = (window as any).match;
          if (m.phase.kind !== "play" || Date.now() < m.phase.startsAt) return;
          const fen = m.phase.board.fen;
          const [top] = await m.runner.topMovesFor(fen);
          if (m.phase.kind === "play" && m.phase.board.fen === fen) m.submit(top.move);
        })
        .catch(() => undefined);
    }
    await page.waitForTimeout(300);
  }
  const seen = await lines();
  const san = (fen: string, m: string) => new Chess(fen).move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san;
  // (A raid's points are 50 v 50's, to 2 decimals since Oct 25: docs/decisions/2026-10-25-raid-scoring.md.)
  const fmt = (x: number) => (x >= 0 ? "+" : "") + x.toFixed(2);
  const best = seen.filter((l) => l.move === l.best);
  expect(best.length, JSON.stringify(seen)).toBeGreaterThan(0);
  for (const l of seen) {
    if (l.move === l.best) {
      // Never charged, and said in one line.
      expect(l.loss).toBe(0);
      expect(l.text).toBe(`Best move · You: ${san(l.fen, l.move)} (${fmt(l.score)})`);
      expect(l.spill, l.text).toBeLessThanOrEqual(0);
    } else expect(l.text).toBe(`Best was ${san(l.fen, l.best)} · You: ${san(l.fen, l.move)} (${fmt(l.score)})`);
  }
});

/** Into a Solo raid's first reveal with your pick in it, then frozen there (the match halted: nothing moves on). */
async function intoFrozenReveal(page: Page) {
  await page.goto("/?debug&pace=quick&clock=30&bossMoves=6&laststand=0");
  await openBossRaid(page);
  await page.getByRole("button", { name: /^Play with bots/ }).click();
  // Watched from before it can appear: the first frame of a reveal whose dock line has your pick, then halted.
  await page.evaluate(() => {
    const w = window as any;
    const tick = () => {
      const line = document.querySelector(".boss-dock-status .dock-line.muted .dk-verdict");
      if (w.match?.phase.kind === "reveal" && line) {
        w.match.halt();
        w.__frozen = true;
      } else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // The engine's first line each move: a weak pick in the opening can show the opening allowance's note instead.
  const stopAt = Date.now() + 3 * 60_000;
  while (Date.now() < stopAt && !(await page.evaluate(() => (window as any).__frozen === true))) {
    if ((await phase(page)) === "play" && (await page.evaluate(() => Date.now() >= (window as any).match.phase.startsAt))) {
      const { fen, top } = await engineTop(page).catch(() => ({ fen: "", top: [] as { move: string }[] }));
      if (top[0] && (await phase(page)) === "play") await submitMove(page, top[0].move, fen).catch(() => undefined);
    }
    await page.waitForTimeout(300);
  }
  expect(await page.evaluate(() => (window as any).__frozen === true), "a reveal with your pick").toBe(true);
}

test("the dock's line under the reveal: the verdict first and whole at 320, 360 and 390 px, with the widest move and number", async ({ page }) => {
  // It was "You: Nbxd7+ ⚡ (+45.3) · the best": 182 px in a room of 112 at 320, cut in the verdict itself.
  test.skip(test.info().project.name !== "phone", "a phone's widths");
  test.setTimeout(5 * 60_000);
  await intoFrozenReveal(page);
  const measure = () =>
    page.evaluate(() => {
      const line = document.querySelector(".boss-dock-status .dock-line.muted")!;
      const v = line.querySelector(".dk-verdict")!;
      const a = line.getBoundingClientRect();
      const b = v.getBoundingClientRect();
      return { text: line.textContent, verdict: v.textContent, first: line.firstElementChild === v && line.firstChild === v, line: [a.left, a.right], box: [b.left, b.right] };
    });
  // The real line first: the verdict leads, in the reveal's words.
  const real = await measure();
  expect(real.first, JSON.stringify(real)).toBe(true);
  expect(real.verdict, JSON.stringify(real)).toMatch(/^(Best move|Best was \S+)$/);
  // (A raid's points to 2 decimals since Oct 25: docs/decisions/2026-10-25-raid-scoring.md.)
  expect(real.text, JSON.stringify(real)).toMatch(/^Best (move|was \S+) · You: \S+( ⚡)? \([+-]\d+\.\d\d\)$/);
  // Then the widest: the longest SAN either side (a capture with both disambiguation and check) and a big score (a raid's
  // widest is a piece hung, which the cap leaves whole, to 2 decimals).
  const widest = [
    { verdict: "Best was Nbxd7+", rest: " · You: Qxe7+ ⚡ (-45.30)" },
    { verdict: "Best was Qxe7+", rest: " · You: Nbxd7+ ⚡ (-45.30)" },
    { verdict: "Best move", rest: " · You: Nbxd7+ ⚡ (-45.30)" },
  ];
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 664 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const w of widest) {
      const m = await page.evaluate((w) => {
        const line = document.querySelector(".boss-dock-status .dock-line.muted")!;
        const v = line.querySelector(".dk-verdict")!;
        v.textContent = w.verdict;
        v.nextSibling!.textContent = w.rest;
        const a = line.getBoundingClientRect();
        const b = v.getBoundingClientRect();
        return { text: line.textContent, line: [a.left, a.right], box: [b.left, b.right], vw: window.innerWidth, scroll: document.documentElement.scrollWidth - window.innerWidth };
      }, w);
      const where = `${width} px: ${JSON.stringify(m)}`;
      expect(m.text, where).toBe(w.verdict + w.rest);
      expect(m.box[0]!, where).toBeGreaterThanOrEqual(m.line[0]! - 0.5);
      expect(m.box[1]!, `${where}: the verdict whole`).toBeLessThanOrEqual(m.line[1]! + 0.5);
      expect(m.line[1]!, where).toBeLessThanOrEqual(m.vw);
      expect(m.scroll, where).toBeLessThanOrEqual(0);
    }
  }
  // Every line whole (Dec 22, DockWords.tsx): the longest champion's name and moves in the dock's own marks, fitted again as the width
  // changes. Fewer words, then smaller letters (never under 11 px), then the second part left out: never a "…".
  const long = (x: string) => `<span class="dk-long">${x}</span>`;
  const short = (x: string) => `<span class="dk-short" data-s="${x}"></span>`;
  const lines = [
    [`<strong>He takes ${long("the blow")}${short("it")}!</strong>`, `a3 ${long("is ")}taken back`],
    [`<strong>${long("The Storm Wizard")}${short("He")} has fallen</strong>`, `${long("The crowd picks")}${short("Pick")} again`],
    [`${long("3.8 not counted · opening")}${short("3.8 not counted")}`, `<strong>Crowd${long(" plays")}${short(":")} Nf3</strong>${long(" · 34/50")}`],
    [`<strong>${long("Storm Wizard")}${short("He")} plays Nbxd7+</strong>`, `${long("35 of 50 called him · ")}no score`],
  ];
  // What's about you stays before the crowd's move (`dk-crowd`): your points and the reason whole, the move there only when all of it fits. (In the
  // full words or the shorter ones, by the width of the device's own font: CI's is narrower.)
  const crowd = `Crowd${long(" plays")}${short(":")} Nbxd7+${long(" · 34/50")}`;
  const yours = [
    [`<span class="dk-verdict">Best was Nf3</span>${long(" · You: Nbxd7+")}<span class="dk-extra"> (+45.30)</span>`, /^Best was Nf3( · You: Nbxd7\+)? \(\+45\.30\)$/],
    [`${long("counted in full · gave up material")}${short("counted in full")}`, /^counted in full · gave up material$/],
    [`${long("Missed: a random move was picked (3 of 3)")}${short("Missed: a random pick (3 of 3)")}`, /^Missed: a random (pick|move was picked) \(3 of 3\)$/],
  ] as const;
  // (The words are written straight into the dock here, so only a new width has them fitted at once; the game's own are fitted as they're
  // drawn. The page must have drawn each width: 410 and 390 px once came with no frame between, and the line kept the last one's fit, 24 px
  // too wide. Dec 30.)
  const drawnAt = (width: number) =>
    page.evaluate(async (width) => {
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      do await frame();
      while (innerWidth !== width);
      await frame();
    }, width);
  for (const [you, want] of yours) {
    await page.setViewportSize({ width: 410, height: 844 });
    await page.evaluate(([you, crowd]) => (document.querySelector(".boss-dock .dk-text")!.innerHTML = `<span class="dock-line">${you}</span><span class="dock-line dk-crowd">${crowd}</span>`), [you, crowd]);
    await drawnAt(410);
    await page.setViewportSize({ width: 390, height: 844 });
    await drawnAt(390);
    const shown = await page.evaluate(() => {
      const words = (n: Node): string => (n instanceof HTMLElement ? (getComputedStyle(n).display === "none" ? "" : (n.dataset.s ?? [...n.childNodes].map(words).join(""))) : (n.textContent ?? ""));
      const t = document.querySelector<HTMLElement>(".boss-dock .dk-text")!;
      return { words: words(t), cut: Math.max(t.scrollWidth - t.clientWidth, ...[...t.children].map((e) => e.scrollWidth - e.clientWidth)) };
    });
    expect(shown.words).toMatch(want);
    expect(shown.cut, shown.words).toBeLessThanOrEqual(0);
  }
  for (const [i, line] of lines.entries()) {
    for (const [width, height] of [[430, 932], [390, 844], [360, 640]] as const) {
      await page.evaluate((line) => (document.querySelector(".boss-dock .dk-text")!.innerHTML = line.map((x) => `<span class="dock-line">${x}</span>`).join("")), line);
      await page.setViewportSize({ width: width + 20, height });
      await drawnAt(width + 20);
      await page.setViewportSize({ width, height });
      await drawnAt(width);
      const m = await page.evaluate(() => {
        const shown = [...document.querySelectorAll<HTMLElement>(".boss-dock .dk-text > .dock-line")].filter((e) => e.offsetWidth);
        return { shown: shown.length, cut: shown.map((e) => e.scrollWidth - e.clientWidth), size: Math.min(...shown.map((e) => parseFloat(getComputedStyle(e).fontSize))), cls: shown[0]!.parentElement!.className };
      });
      const where = `line ${i} at ${width} px: ${JSON.stringify(m)}`;
      expect(Math.max(...m.cut), where).toBeLessThanOrEqual(0);
      expect(m.size, where).toBeGreaterThanOrEqual(11);
      expect(m.shown, `${where}: both parts`).toBe(2);
    }
  }
});

/**
 * The admins' testing tools in Boss alone (Eric, Oct 24: "tiny icons next to the king's head, a fish for engine move and a
 * lightning bolt for ult"): on a phone, a ⚡ and a 🐟 beside the God King's head, inside the viewport and below the status
 * box, each working, the brain's line hidden (its words are the 🐟's title); on a computer, the title line's tools as before.
 */
test("the admins' ⚡ and 🐟: on a phone, tiny icons beside the God King's head, inside the viewport, each working; the brain's line hidden. On a computer, the title line's tools", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const phone = test.info().project.name === "phone";
  await asAdmin(page);
  await page.goto("/?debug&laststand=0&boss=gingerbread&clock=60");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  const ult = page.getByRole("button", { name: "Trigger ultimate (testing)", exact: true });
  const fish = page.getByRole("button", { name: "Engine move", exact: true });
  await expect(ult).toBeVisible();
  await expect(fish).toBeVisible();
  if (!phone) {
    // A computer (Eric, Oct 25: as on a phone): the same tiny ⚡ and 🐟, in the title line; the brain's line hidden, its words
    // the 🐟's title.
    await expect(page.locator(".match-tools > .ult-test.gk-tool [data-glyph=bolt]")).toBeVisible();
    await expect(page.locator(".match-tools > .engine-move.gk-tool [data-glyph=fish]")).toBeVisible();
    await expect(page.locator(".match-tools .brain-debug")).toBeHidden();
    await expect(fish).toHaveAttribute("title", /^Engine move \(Stockfish\) · Boss: .*Maia/, { timeout: 30_000 });
    await expect(page.locator(".boss-dock .gk-tool")).toHaveCount(0);
    return;
  }
  const box = () =>
    page.evaluate(() => {
      const r = (s: string) => {
        const b = document.querySelector(s)?.getBoundingClientRect();
        return b ? { l: b.left, r: b.right, t: b.top, b: b.bottom } : null;
      };
      return {
        ult: r(".boss-dock > .ult-test.gk-tool"),
        fish: r(".boss-dock > .engine-move.gk-tool"),
        king: r(".boss-dock .gk-unit-btn"),
        pawn: r(".boss-dock .you-pawn"),
        status: r(".boss-dock-status"),
        view: { w: innerWidth, h: innerHeight },
        opacity: getComputedStyle(document.querySelector(".boss-dock > .ult-test.gk-tool")!).opacity,
      };
    });
  const g = await box();
  expect(g.ult && g.fish && g.king && g.status, "the icons and the God King are on the screen").toBeTruthy();
  const { ult: u, fish: f, king: k, status: s } = { ult: g.ult!, fish: g.fish!, king: g.king!, status: g.status! };
  // (Your pawn stands between him and them since Oct 28: they stay left of it, over no part of it.)
  expect(g.pawn, "your pawn is in the strip").toBeTruthy();
  for (const [name, t] of [["⚡", u], ["🐟", f]] as const) {
    expect(t.r - t.l, `${name} tap target`).toBeGreaterThanOrEqual(28);
    expect(t.b - t.t, `${name} tap target`).toBeGreaterThanOrEqual(28);
    expect(t.l, `${name} inside the viewport`).toBeGreaterThanOrEqual(0);
    expect(t.r, `${name} inside the viewport`).toBeLessThanOrEqual(g.view.w);
    expect(t.t, `${name} below the status box, never over the board`).toBeGreaterThanOrEqual(s.b - 1);
    expect(t.r, `${name} beside his head, on his left`).toBeLessThanOrEqual(k.l + 1);
    expect(t.r, `${name} clear of your pawn`).toBeLessThanOrEqual(g.pawn!.l + 1);
    expect((t.t + t.b) / 2, `${name} level with his head`).toBeLessThanOrEqual(k.t + (k.b - k.t) / 2);
  }
  expect(f.r, "the 🐟 beside the ⚡, not over it").toBeLessThanOrEqual(u.l + 1);
  expect(Number(g.opacity), "muted at rest").toBeCloseTo(0.6, 1);
  // The brain's line: hidden on a phone, its words in the 🐟's title.
  await expect(page.locator(".brain-debug")).toBeHidden();
  await expect(fish).toHaveAttribute("title", /^Engine move \(Stockfish\) · Boss: Maia \d+ · no guard/, { timeout: 30_000 });
  // ⚡ triggers the ultimate (its name says so); 🐟 plays the engine's move as yours.
  await ult.click();
  await expect(page.getByRole("button", { name: "Ultimate next turn (testing)", exact: true })).toBeVisible();
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("play");
  const before = await page.evaluate(() => (window as any).match.moves.length as number);
  await fish.click();
  await expect.poll(() => page.evaluate(() => (window as any).match.moves.length as number), { timeout: 60_000 }).toBe(before + 1);
});

test("Boss alone on Boss Battle's 10 + 10 (Eric, Oct 30): the clock from the first move, 10:10, \"+10\" as a move begins; what a move leaves stays", async ({ page }) => {
  await page.goto("/?debug&laststand=0&boss=gingerbread");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  const first = await page.evaluate(() => {
    const p = (window as any).match.phase;
    return p.deadline - p.startsAt;
  });
  expect(first).toBe(610_000);
  await expect(page.locator(".boss-dock-status .dk-clock.running .dk-time")).toHaveText(/^10:(10|0\d)$/);
  // (The "+10" on top of everything, Eric, Nov 16: the status box clipped it. Read as it's drawn, the frame after it goes in: at its
  // middle the page's topmost element is the "+10" itself (made tappable for the look: elementFromPoint skips what takes no taps), and
  // it stands whole in the window, just over the clock's number, its right edge on the number's.)
  await page.evaluate(() => {
    const w = window as any;
    w.__plusTop = null;
    const obs = new MutationObserver(() => {
      const el = document.querySelector<HTMLElement>("body > .dk-plus");
      if (!el || w.__plusTop) return;
      obs.disconnect();
      requestAnimationFrame(() => {
        el.style.pointerEvents = "auto";
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const t = document.querySelector(".dk-clock .dk-time")!.getBoundingClientRect();
        el.style.pointerEvents = "";
        // (Not over a sheet or menu that's open, as the resign confirm is (the review of #744, m4): one like it laid over the page, then gone.)
        const sheet = Object.assign(document.createElement("div"), { className: "mm-confirm" });
        sheet.setAttribute("role", "alertdialog");
        sheet.setAttribute("aria-modal", "true");
        document.body.append(sheet);
        const underSheet = getComputedStyle(el).visibility;
        sheet.remove();
        w.__plusTop = { on: !!hit && (hit === el || el.contains(hit)), text: el.textContent, underSheet, after: getComputedStyle(el).visibility, left: r.left, top: r.top, right: r.right, bottom: r.bottom, timeTop: t.top, timeRight: t.right, vw: innerWidth };
      });
    });
    obs.observe(document.body, { childList: true });
  });
  await playQuiet(page, QUIET);
  // His reply, then your next move: the bank less what you used, plus 10 s, and the "+10" rising over it.
  const plus = page.locator("body > .dk-plus");
  await expect(plus).toHaveText("+10", { timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => (window as any).__plusTop), { timeout: 5_000 }).not.toBeNull();
  const top = await page.evaluate(() => (window as any).__plusTop);
  expect(top).toMatchObject({ on: true, text: "+10", underSheet: "hidden", after: "visible" });
  expect(top.top).toBeGreaterThanOrEqual(0);
  expect(top.left).toBeGreaterThanOrEqual(0);
  expect(top.right).toBeLessThanOrEqual(top.vw);
  // (Its rise starts 6 px low and small, so within a few pixels of where it settles: over the number, at its right.)
  expect(top.bottom).toBeLessThanOrEqual(top.timeTop + 8);
  expect(Math.abs(top.right - top.timeRight)).toBeLessThanOrEqual(8);
  const next = await page.evaluate(() => {
    const p = (window as any).match.phase;
    return p.deadline - p.startsAt;
  });
  expect(next).toBeGreaterThan(600_000);
  expect(next).toBeLessThanOrEqual(620_000);
});

test("a battle with others on a phone (Dec 24): the Chat tab shows two whole lines, the field shows what you type with its three buttons in place, and the admins' icons lie over nothing you tap", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await named(page, "Player");
  const url = `/?debug&pool=strip-${Date.now().toString(36)}`;
  await page.goto(url);
  await chatTyper(page);
  await asAdmin(page);
  await page.goto(url);
  await openBossRaid(page);
  await page.getByRole("button", { name: /^Join a Boss Battle/ }).click();
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  const tab = (name: string) => page.locator(".dk-panel .bp-tab", { hasText: name });
  const place = () => page.evaluate(() => [".bp-tabs", ".board-row > .board-wrap"].map((s) => { const b = document.querySelector(s)!.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(" "); }));
  /** The typing row's three buttons, each its place; one that isn't shown, "gone". */
  const buttons = () =>
    page.evaluate(() =>
      [".qtype-quick", ".qtype-emo", ".qtype-send"].map((s) => {
        const e = document.querySelector<HTMLElement>(`.dk-panel ${s}`)!;
        const [b, row] = [e, e.parentElement!].map((x) => x.getBoundingClientRect()) as [DOMRect, DOMRect];
        return e.checkVisibility() && b.width >= 24 && b.right <= row.right + 0.5 ? `${s} ${Math.round(b.x)} ${Math.round(b.width)}` : `${s} gone`;
      }),
    );
  // (At 320 px the field is shorter, Send its arrow: it scrolls as you type.)
  for (const [width, height, letters] of [[440, 786, 10], [390, 664, 10], [360, 640, 10], [320, 568, 6]] as const) {
    const at = `${width} × ${height}`;
    await page.setViewportSize({ width, height });
    await tab("Players").click();
    const before = await place();
    await tab("Chat").click();
    expect(await place(), `${at}: the tabs and the board stay`).toEqual(before);
    const field = page.locator(".dk-panel .qtype-field");
    const resting = await buttons();
    expect(resting.join(), `${at}: the three buttons`).not.toContain("gone");
    await field.click();
    expect(await buttons(), `${at}: with the field tapped`).toEqual(resting);
    await field.fill("good moves");
    expect(await buttons(), `${at}: with words typed`).toEqual(resting);
    await expect(page.locator(".dk-panel").getByRole("button", { name: "Send", exact: true }), `${at}: Send's name`).toBeVisible();
    const seen = await page.evaluate(() => {
      const q = (s: string) => document.querySelector<HTMLElement>(s)!;
      const feed = getComputedStyle(q(".dk-panel .qfeed"));
      const tools = [...document.querySelectorAll<HTMLElement>(".boss-dock > .gk-tool")].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect());
      const taps = [...document.querySelectorAll<HTMLElement>(".dk-panel .bp-tab, .dk-panel .qhead-btn, .dk-panel .qtype-row > *")].filter((e) => e.checkVisibility());
      return {
        room: q(".dk-panel .qfeed").clientHeight - parseFloat(feed.paddingTop) - parseFloat(feed.paddingBottom),
        letters: (() => {
          const f = q(".dk-panel .qtype-field") as HTMLInputElement;
          const c = document.createElement("canvas").getContext("2d")!;
          c.font = getComputedStyle(f).font;
          const room = f.clientWidth - 2 * parseFloat(getComputedStyle(f).paddingLeft);
          return [...f.value].filter((_, i) => c.measureText(f.value.slice(0, i + 1)).width <= room).length;
        })(),
        tools: tools.length,
        under: taps.filter((e) => { const b = e.getBoundingClientRect(); return tools.some((t) => t.left < b.right && t.right > b.left && t.top < b.bottom && t.bottom > b.top); }).map((e) => e.textContent || e.className),
        out: tools.filter((t) => t.right > innerWidth || t.bottom > innerHeight).length,
      };
    });
    expect(seen.room, `${at}: room for two lines of 22 px`).toBeGreaterThanOrEqual(44);
    expect(seen.letters, `${at}: letters of "good moves" in view`).toBeGreaterThanOrEqual(letters);
    expect(seen.tools, `${at}: the admins' icons`).toBeGreaterThan(0);
    expect({ under: seen.under, out: seen.out }, `${at}: under or past the edge`).toEqual({ under: [], out: 0 });
    await field.fill("");
  }
  // (With the quick lines or the emoji open, the champion's one-row words lie over the older messages, off the tabs, as with both closed:
  // the feed shrank to 6 px and sent them over the tabs.)
  await page.setViewportSize({ width: 440, height: 786 });
  await page.evaluate(() => { const m = (window as any).match, ids = m.standings().map((s: any) => s.id); ["Good luck", "gg"].forEach((text, i) => m.chat.onLine({ n: 9e5 + i, from: ids[i], say: "", text, to: "all", team: null, at: Date.now() })); m.emit(); });
  const line = "My power... it won't take hold!";
  for (const picker of [".qtype-quick", ".qtype-emo"]) {
    await page.locator(`.dk-panel ${picker}`).click();
    await expect(async () => {
      await page.evaluate((l) => (window as any).sayKing(l), line);
      await page.waitForTimeout(600);
      const at = await page.evaluate((l) => {
        const b = document.querySelector<HTMLElement>(`.dk-strip .gk-bubble[aria-label="${l}"]`)!;
        const last = [...document.querySelectorAll(".dk-panel .qfeed > .qline")].at(-1)!.getBoundingClientRect();
        return { shown: getComputedStyle(b).visibility, top: b.getBoundingClientRect().top, bottom: b.getBoundingClientRect().bottom, tabs: document.querySelector(".dk-panel .bp-tabs")!.getBoundingClientRect().bottom, last: last.top };
      }, line);
      expect(at.shown, `${picker}: his words shown`).toBe("visible");
      expect(at.top, `${picker}: under the tabs`).toBeGreaterThanOrEqual(at.tabs);
      expect(at.bottom, `${picker}: over the newest message`).toBeLessThanOrEqual(at.last);
    }).toPass({ timeout: 20_000 });
    await page.locator(`.dk-panel ${picker}`).click();
  }
  // (A quick line is what a finger on it touches, and the typing row stays in the panel under the lines and under the emoji: the messages
  // lay over the lines, and a tap opened a player's menu.)
  for (const [width, height] of [[440, 786], [390, 664], [360, 640], [320, 568]] as const) {
    await page.setViewportSize({ width, height });
    for (const [picker, first] of [[".qtype-quick", ".qbuttons .qchip"], [".qtype-emo", ".chat-emo-pick"]] as const) {
      const at = `${width} × ${height}, ${picker}`;
      // (Settled first: the dock is laid out again a moment after the window's new size.)
      const still = await heldStill(page, () => page.locator(".dk-panel .qtype-row").boundingBox());
      await page.locator(`.dk-panel ${picker}`).click();
      const one = (await page.locator(`.dk-panel ${first}`).first().boundingBox())!;
      const [x, y] = [one.x + one.width / 2, one.y + one.height / 2];
      const seen = await page.evaluate(([x, y, first]) => ({
        hit: !!document.elementFromPoint(x as number, y as number)?.closest(`.dk-panel ${first}`),
        row: document.querySelector(".dk-panel .qtype-row")!.getBoundingClientRect().bottom,
        panel: document.querySelector(".dk-panel")!.getBoundingClientRect().bottom,
      }), [x, y, first] as const);
      expect(seen.hit, `${at}: the first one under a finger`).toBe(true);
      expect(seen.row, `${at}: the typing row inside the panel`).toBeLessThanOrEqual(seen.panel);
      expect(await page.locator(".dk-panel .qtype-row").boundingBox(), `${at}: the typing row stays put`).toEqual(still);
      if (width === 390 && picker === ".qtype-quick") {
        const mine = page.locator(".dk-panel .qline.you", { hasText: "Good luck!" });
        const before = await mine.count();
        await page.touchscreen.tap(x, y);
        await expect(mine, `${at}: a tap sends "Good luck!"`).toHaveCount(before + 1);
        await expect(page.locator(".dk-panel .qbuttons")).toHaveCount(0);
      } else await page.locator(`.dk-panel ${picker}`).click();
    }
  }
  // (A tower party's panel at 320 px is 120 px wide, your pawn beside it: the three buttons are still all there.)
  await page.addStyleTag({ content: ".dk-panel { width: 120px !important; flex: none !important; }" });
  expect(await page.locator(".dk-panel").evaluate((e) => Math.round(e.getBoundingClientRect().width))).toBe(120);
  expect((await buttons()).join(), "a party's row at 320 px").not.toContain("gone");
});
