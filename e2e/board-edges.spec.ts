import { expect, type Page } from "@playwright/test";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { BOARD, inkGaps, inkUnderFrame, type EdgePart } from "./board-ink.ts";
import { BOARD_SEL, expectSameBoxes, settled, test } from "./helpers.ts";

/**
 * Everything around a board is one distance from it and flush with its edges, in every mode, at every key size (Eric, Dec 30: "be that same
 * distance from the board", "not random distances from it. There's not random fucking boxes"), with every piece taken and with none: nothing
 * moves as they're taken. A mode's screens are a line each in SCREENS. docs/decisions/2026-12-30-board-edges.md.
 */
const EDGE = 7;

interface Screen {
  /** Its scene (packages/app/src/scenes.ts), drawn with `&all` and `&none`. */
  scene: string;
  /** What stands next to the board, measured from it: `inkGaps`. Every one must be there; `on`: in that layout alone (a computer's from the tablet across; the small window has neither). */
  next: readonly (EdgePart & { on?: "phone" | "computer" })[];
  /** What runs from the board's left edge to its right (`least`: no narrower than that, so centered on a smaller board). `beside`: where the pieces taken stand beside the arrows (not a phone or the small window). */
  flush: readonly { at: string; on?: "phone" | "computer" | "beside"; least?: number }[];
  /** No captured pieces: a vote, a puzzle. */
  bare?: true;
  /** Its board, where it isn't a game's (`BOARD`), and a line drawn round it (`inkGaps`). */
  board?: string;
  rim?: number;
  /** A replay, on a page that scrolls: opened at its last move with these, in place of `&all`, `&none` and a few taken. */
  replay?: readonly string[];
  /** Only up to this window's width (a computer has none of it). */
  upTo?: number;
}

const CLOCKS = [{ what: "the clock", at: ".board-clock .bc-turn" }, { what: "the bank", at: ".board-clock .bc-bank" }];
const TAKEN = { what: "the pieces taken", at: ".board-area .cap, .boss-dock-main > .cap" };
const BOSS: Omit<Screen, "scene"> = {
  next: [{ what: "the boss's bar", at: ".boss-bar", box: true }, TAKEN],
  // (His bar is never narrower than a phone's column, 360 px at most: over the smallest phone's board it's wider, centered.)
  flush: [{ at: ".boss-bar", least: 360 }, { at: ".boss-dock-main" }],
};
/** An end page's replay, the line above its board, and the pieces taken under it. */
function replay(above: EdgePart): Omit<Screen, "scene"> {
  return { board: ".breakdown.inline .hb-container", next: [above, { what: "the pieces taken", at: ".breakdown.inline .cap" }], flush: [{ at: ".breakdown.inline .bm-step" }, { at: ".breakdown.inline .cap-line" }] };
}
const toTheLastMove = async (page: Page) => {
  const next = page.locator(".bm-step .nav-btn").last();
  while (await next.isEnabled()) await next.click();
  await page.locator(".breakdown.inline").evaluate((e) => e.scrollIntoView({ block: "end" }));
};
/** Squads: what's said over the board, its letters' feet on the 7 px line (the tails of a "y" or a "p" reach 2.5 px under it: `look` draws them without); the pieces taken under it, or beside the arrows on a computer. */
const SQUADS: Omit<Screen, "scene"> = {
  next: [{ what: "what's said", at: ".sq-status" }, { what: "the board's number", at: ".sq-board-no" }, TAKEN],
  flush: [{ at: ".sq-status-row" }, { at: ".cap-line", on: "phone" }, { at: ".history-nav", on: "computer" }],
};
const SCREENS: readonly Screen[] = [
  {
    scene: "crowd-play",
    next: [...CLOCKS, { what: "your place", at: ".cf-row .hud-rank", on: "computer" }, { what: "your points", at: ".cf-row .hud-score", on: "computer" }, TAKEN],
    flush: [{ at: ".cap-line" }, { at: ".screen > .play-footer", on: "phone" }, { at: ".screen > .under-board", on: "phone" }],
  },
  { scene: "crowd-vote", next: [{ what: "the vote's cards", at: ".vote-cards", box: true, on: "phone" }], flush: [{ at: ".vote-cards", on: "phone" }], bare: true },
  { scene: "boss-play", ...BOSS },
  { scene: "raid-play", ...BOSS },
  { scene: "tower-four", ...BOSS },
  // (A floor of several bosses: the split bar's own edge, not its parts'.)
  {
    scene: "tower-four&boss=clown,moo,tiger",
    next: [{ what: "the split bar", at: ".tw-bar", box: true }, TAKEN],
    flush: [{ at: ".tw-bar", least: 360 }, { at: ".boss-dock-main" }],
  },
  { scene: "squads-relay", next: SQUADS.next.filter((p) => p.at !== ".sq-board-no"), flush: SQUADS.flush },
  { scene: "squads-pairs", ...SQUADS },
  { scene: "squads-final", next: SQUADS.next.filter((p) => p.at !== ".sq-board-no"), flush: SQUADS.flush },
  {
    // (The first of the two; the other is drawn by the same styles.)
    scene: "two-boards",
    next: [{ what: "the boss's bar", at: '[data-board="0"] .boss-bar', box: true, on: "computer" }, { what: "the pieces taken", at: '[data-board="0"] .cap' }],
    flush: [{ at: '[data-board="0"] .cap-line' }, { at: '[data-board="0"] .boss-bar', on: "computer" }, { at: '[data-board="0"] .boss-dock-main', on: "computer" }],
  },
  // (Where the pieces have a line of their own, the dock's row under them is as wide as his square of four.)
  { scene: "hidden-four", next: [{ what: "the small boards", at: ".rc-mini .hb-container", box: true }, TAKEN], flush: [{ at: ".boss-dock-main", on: "beside" }] },
  {
    scene: "autochess-play",
    board: ".ac-frame",
    rim: 1,
    next: [{ what: "their bench", at: ".ac-bench.them", box: true }, { what: "your bench", at: ".ac-bench.you", box: true }, { what: "their name and bars", at: ".ac-opp .ac-info" }, { what: "your name and bars", at: ".ac-me .ac-info" }],
    flush: [{ at: ".ac-took" }, { at: ".ac-dock" }],
  },
  {
    scene: "duel-search-puzzle",
    board: ".dv-pz-board .hb-container",
    next: [{ what: "Difficulty", at: ".dv-pz-level > .fit" }, { what: "the stars", at: ".dv-pz-stars" }, { what: "the box", at: ".dv-pz-box" }, { what: "Hide puzzles", at: ".dv-pz-hide > .fit" }, { what: "Retry", at: ".dv-pz-retry" }],
    flush: [{ at: ".dv-pz-head" }, { at: ".dv-pz-foot" }],
    bare: true,
  },
  { scene: "boss-win", ...replay({ what: "the estimate", at: ".breakdown.inline .bm-est" }), replay: ["&mid", "&all"] },
  { scene: "duel-win", ...replay({ what: "the move's row", at: ".breakdown.inline .bm-step", box: true }), replay: ["&mid", "&all"], upTo: 800 },
];

for (const { scene, next, flush, bare, board = BOARD, rim = 0, replay, upTo = Infinity } of SCREENS)
  test(`${scene}: everything next to the board is 7 px from it and as wide as it, at every key size, and nothing moves as pieces are taken`, { tag: "@phone-only" }, async ({ browser }) => {
    test.setTimeout(3 * 60_000);
    const sizes = KEY_SIZES.filter((s) => s.width <= upTo);
    const run = async () => {
      for (let size; (size = sizes.shift()); ) {
        const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce" })).newPage();
        await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
        const look = async (pieces: string, most: number) => {
          await page.goto(`/?scene=${scene}${pieces}`);
          await expect(page.locator(`${board}${bare ? "" : " piece"}`).first()).toBeVisible({ timeout: 60_000 });
          if (replay) await toTheLastMove(page);
          const at = `${scene}${pieces}, ${size.name}`;
          const here = <T extends { on?: "phone" | "computer" | "beside" }>(list: readonly T[]) => list.filter((p) => !p.on || (p.on === "phone" ? size.width < 900 : p.on === "computer" ? size.width >= 1024 : size.width > 590 && size.width !== 900));
          const parts = here(next);
          for (const p of parts) if (pieces !== "&none" || p.what !== TAKEN.what) await expect(page.locator(p.at).first(), `${at}: ${p.what}`).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          // (The clock bars lie on the board's edges, inside the 7 px: measured, then hidden, or they'd be the nearest ink. A Squads board's ring with them. Speech too, which comes and goes, and your pawn, whose foot reaches a pixel under the board's corner.)
          const page0 = await page.evaluate(({ flush, at }) => {
            const box = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
            const board = box(document.querySelector(at)!);
            // (Two boards: the first one's.)
            const bars = [...(document.querySelector(".board-area")?.querySelectorAll(".timer-bar") ?? [])].map(box);
            const rows = flush.map(({ at: q, least = 0 }) => ({ q, spare: Math.max(0, (Math.min(least, innerWidth - 28) - (board.r - board.l)) / 2), ...box(document.querySelector(q)!) }));
            const boxes = [at, ".cap", ".ac-side", ".ac-bench", ".ac-dock", ".boss-bar", ".boss-dock-main", ".boss-dock-status", ".dk-panel", ".gk-unit", ".you-pawn", ".play-footer", ".mini-tower"]
              .flatMap((q) => [...document.querySelectorAll(q)])
              .map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); });
            for (const e of document.querySelectorAll(".sq-status")) {
              const words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
              while (words.nextNode()) words.currentNode.nodeValue = words.currentNode.nodeValue!.replace(/[gjpqy,;]/g, "o").replace(/Q/g, "O");
            }
            document.head.append(Object.assign(document.createElement("style"), { textContent: ".timer-bar, .gk-bubble, .bc-bubble, .you-pawn { visibility: hidden !important } .hb-container { outline: none !important; box-shadow: none !important }" }));
            return { board, bars, rows, boxes, scroll: document.scrollingElement!.scrollHeight - innerHeight };
          }, { flush: here(flush), at: board });
          const { board: on, bars, rows, boxes } = page0;
          if (!replay) expect(page0.scroll, `${at}: the page doesn't scroll`).toBeLessThanOrEqual(0);
          for (const b of bars) expect(Math.min(Math.abs(b.b - on.t), Math.abs(b.t - on.b)) + (b.b - b.t), `${at}: a clock bar on the board's edge, 4 px thick`).toBeLessThanOrEqual(4.6);
          for (const r of rows) {
            expect(Math.abs(r.l + r.spare - on.l), `${at}: ${r.q}'s left edge on the board's`).toBeLessThanOrEqual(1);
            expect(Math.abs(r.r - r.spare - on.r), `${at}: ${r.q}'s right edge on the board's`).toBeLessThanOrEqual(1);
          }
          for (const g of await inkGaps(page, pieces === "&none" ? parts.filter((p) => p.what !== TAKEN.what) : parts, { board, rim })) {
            expect(g.px, `${at}: ${g.what}, its distance from the board`).toBeGreaterThanOrEqual(EDGE - 1);
            expect(g.px, `${at}: ${g.what}, its distance from the board`).toBeLessThanOrEqual(most);
          }
          return boxes;
        };
        if (bare) await look("", EDGE + 1);
        else if (replay) for (const taken of replay) await look(taken, EDGE + 2.25);
        else {
          const none = await look("&none", EDGE + 1);
          const all = await look("&all", EDGE + 1);
          expectSameBoxes(all, none, `${scene}, ${size.name}: with every piece taken, where they were with none`);
          // (A few taken: all stand on one line, so a pawn, the shortest, is up to 2 px further off.)
          await look("", EDGE + 2.25);
        }
        await page.context().close();
      }
    };
    await Promise.all([run(), run(), run()]);
  });

test("hidden-four: the name of a teammate's board you watch, 16 letters long: whole at 11 px or more, between the small boards, clear of every board, heart, tag and clock, the small boards' names whole past 360 px, and a tap beside it still works, at every key size", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const sizes = [...KEY_SIZES];
  const run = async () => {
    for (let size; (size = sizes.shift()); ) {
      const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, colorScheme: "light", reducedMotion: "reduce" })).newPage();
      await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
      await page.goto("/?scene=hidden-four&long");
      for (const name of ["Opposition Ollie", "Grandmastermind1", "Fianchetto Fiona"]) {
        await page.getByRole("button", { name: `Watch ${name}'s board` }).click({ timeout: 60_000 });
        await expect(page.locator(".rc-big .rc-tag")).toHaveText(name);
        await page.evaluate(() => document.fonts.ready);
        const at = await page.evaluate(() => {
          const box = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
          const tag = document.querySelector<HTMLElement>(".rc-big .rc-tag")!;
          const words = document.createRange();
          words.selectNodeContents(tag);
          return {
            px: parseFloat(getComputedStyle(tag).fontSize),
            tag: box(tag),
            words: (({ left: l, right: r, top: t, bottom: b }) => ({ l, r, t, b }))(words.getBoundingClientRect()),
            big: box(document.querySelector(".rc-big .hb-container")!),
            // (Each small board's tag centered on it, inside the screen.)
            off: Math.max(...[...document.querySelectorAll(".rc-mini")].map((m) => { const [t, b] = [m.querySelector(".rc-tag")!, m.querySelector(".hb-container")!].map(box); return Math.max(Math.abs(t!.l + t!.r - b!.l - b!.r) / 2, -t!.l, t!.r - innerWidth); })),
            // (The small boards' names: their letters, and any cut short.)
            small: Math.min(...[...document.querySelectorAll(".rc-mini .rc-tag-name")].map((n) => parseFloat(getComputedStyle(n).fontSize))),
            cut: [...document.querySelectorAll<HTMLElement>(".rc-mini .rc-tag-name")].filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent),
            others: [...document.querySelectorAll(".rc-mini .hb-container, .rc-mini .rc-hearts, .rc-mini .rc-tag, .boss-bar")].map(box),
          };
        });
        const where = `${size.name}, ${name}: ${JSON.stringify(at.tag)}`;
        expect(at.px, `${where}: its letters`).toBeGreaterThanOrEqual(11);
        expect(at.off, `${where}: the small boards' tags centered on them`).toBeLessThanOrEqual(1);
        expect(at.small, `${where}: the small boards' names`).toBeGreaterThanOrEqual(size.width < 900 ? 10 : 11);
        // (Three of 16 letters don't fit side by side at 360 px.)
        if (size.width > 360) expect(at.cut, `${where}: the small boards' names whole`).toEqual([]);
        for (const k of ["l", "t"] as const) expect(at.words[k], `${where}: whole`).toBeGreaterThanOrEqual(at.tag[k] - 1);
        for (const k of ["r", "b"] as const) expect(at.words[k], `${where}: whole`).toBeLessThanOrEqual(at.tag[k] + 1);
        expect(at.tag.b, `${where}: over the big board`).toBeLessThanOrEqual(at.big.t);
        for (const o of at.others) expect(at.tag.r <= o.l || at.tag.l >= o.r || at.tag.b <= o.t || at.tag.t >= o.b, `${where}: clear of ${JSON.stringify(o)}`).toBe(true);
      }
      // (Yours, first in the row now, by its edge nearest the name.)
      const mine = page.locator(".rc-mini.you");
      const box = (await mine.boundingBox())!;
      await page.mouse.click(box.x + box.width - 2, box.y + box.height - 4);
      await expect(page.locator(".rc-big .rc-tag"), `${size.name}: back on your board`).toHaveCount(0);
      await page.context().close();
    }
  };
  await Promise.all([run(), run(), run()]);
});

test("crowd-play at 360 x 640: the scoreboard shows three rows or more, none cut at its foot, for Black, White and All", { tag: "@phone-only" }, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" })).newPage();
  await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  await page.goto("/?scene=crowd-play");
  for (const team of ["Black", "All", "White"]) {
    await page.locator(".mini-picks").getByRole("button", { name: team, exact: true }).click({ timeout: 60_000 });
    await expect(page.locator(".mini-pick.on")).toHaveText(team);
    const rows = () =>
      page.evaluate(() => {
        const foot = document.querySelector(".mini-tower-body")!.getBoundingClientRect().bottom;
        const feet = [...document.querySelectorAll(".mini-tower .tower-row")].map((r) => r.getBoundingClientRect().bottom);
        return { whole: feet.filter((b) => b <= foot).length, cut: feet.filter((b) => b > foot).length };
      });
    await expect.poll(rows, `${team}: rows cut at the box's foot`).toMatchObject({ cut: 0 });
    expect((await rows()).whole, `${team}: whole rows`).toBeGreaterThanOrEqual(3);
  }
});

/** The widest frame there is, Santa's Board's lights (the rank boards' are as thick over and under the board, thinner at its sides). */
test("a framed board: nothing around the board stands on its frame, and nothing moves as it's put on, on a phone and a computer", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  for (const size of KEY_SIZES.filter((s) => s.width === 390 || s.width === 1366))
    for (const scene of ["crowd-play&all", "raid-play&all"]) {
      const at = `${scene}, ${size.name}`;
      const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce" })).newPage();
      await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
      await page.goto(`/?scene=${scene}`);
      await expect(page.locator(`.board-area ${BOARD_SEL.container} piece`).first()).toBeVisible({ timeout: 60_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: ".timer-bar, .gk-bubble, .bc-bubble { visibility: hidden !important }" });
      const boxes = () =>
        page.evaluate(() =>
          [".board-area .hb-container", ".opening-name", ".cf-stat", ".board-clock", ".cap", ".boss-bar", ".boss-dock-main", ".gk-unit", ".play-footer", ".mini-tower"]
            .flatMap((q) => [...document.querySelectorAll(q)])
            .map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }),
        );
      const without = await boxes();
      const frame = await inkUnderFrame(page, "christmas");
      expect(frame.top, `${at}: it has a frame`).toBeGreaterThanOrEqual(3);
      expect(Math.max(frame.top, frame.side), `${at}: narrower than the ${EDGE} px`).toBeLessThan(EDGE);
      expect(frame.ink, `${at}: pixels of anything else on the frame`).toBe(0);
      expectSameBoxes(await boxes(), without, `${at}: with the framed board on, where they were without`);
      await page.context().close();
    }
});

/** A puzzle's board and a replay's: Santa's Board, and a rank board (all their frames are one width), whole on all four sides. */
for (const [scene, board, upTo] of [
  ["duel-search-puzzle", ".dv-pz-board .hb-container", Infinity],
  ["boss-win&all", ".breakdown.inline .hb-container", Infinity],
  // (A computer's 1 v 1 has no replay of its own: it steps through the game on the game's board.)
  ["duel-win&all", ".breakdown.inline .hb-container", 800],
] as const)
  test(`a framed board, ${scene}: its frame shows whole, on nothing, and nothing moves as it's put on, at every key size`, { tag: "@phone-only" }, async ({ browser }) => {
    test.setTimeout(3 * 60_000);
    const sizes = KEY_SIZES.filter((s) => s.width <= upTo);
    const run = async () => {
      for (let size; (size = sizes.shift()); ) {
        const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce" })).newPage();
        await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
        await page.goto(`/?scene=${scene}`);
        await expect(page.locator(`${board} piece`).first()).toBeVisible({ timeout: 60_000 });
        if (board.startsWith(".breakdown")) await toTheLastMove(page);
        await page.evaluate(() => document.fonts.ready);
        const boxes = () =>
          page.evaluate((board) => [board, ".dv-pz-head", ".dv-pz-foot", ".bm-step", ".bm-est", ".bm-text", ".cap", ".board-clock"].flatMap((q) => [...document.querySelectorAll(q)]).map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }), board);
        const without = await boxes();
        for (const colors of ["christmas", "paragon-board"]) {
          const at = `${scene}, ${size.name}, ${colors}`;
          // (Off again first: `inkUnderFrame` looks at the page before the frame is on.)
          await page.evaluate((board) => document.querySelector(board)!.closest(".board-wrap")!.setAttribute("data-board-colors", "classic"), board);
          const frame = await inkUnderFrame(page, colors, board);
          expect(frame.top, `${at}: it has a frame`).toBeGreaterThanOrEqual(3);
          expect(Math.max(frame.top, frame.side), `${at}: narrower than the ${EDGE} px`).toBeLessThan(EDGE);
          expect(frame.ink, `${at}: pixels of anything else on the frame`).toBe(0);
          expect(frame.shown, `${at}: how much of its least shown side is drawn`).toBeGreaterThan(0.9);
          expectSameBoxes(await boxes(), without, `${at}: with the framed board on, where they were without`);
        }
        await page.context().close();
      }
    };
    await Promise.all([run(), run(), run()]);
  });

/**
 * A resize the board measures half-way through the page's rearranging, which then ends at the width it had before (Jan 2, main 6b1c3230): from
 * 1023 to 1024 px the side menu comes in, for a moment with its labels, and against Timber the board and his bar stayed 256 px in a place of 440.
 */
test("a resize that ends at the same width: the board and the boss's bar fill the board's place, not one it had on the way", { tag: "@phone-only" }, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1023, height: 710 }, isMobile: false, hasTouch: false, reducedMotion: "reduce" })).newPage();
  await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  await page.goto("/?scene=raid-play&boss=timber&all");
  await expect(page.locator(`.board-area ${BOARD_SEL.container} piece`).first()).toBeVisible({ timeout: 60_000 });
  const widths = () => page.evaluate((c) => [".board-area .board-wrap", `.board-area ${c}`, ".boss-bar"].map((q) => Math.round(document.querySelector(q)!.getBoundingClientRect().width)), BOARD_SEL.container);
  const before = await settled(page, widths);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(500);
  const after = await widths();
  expect(after[0], "its place is as wide at both sizes (if the layout changes, pick two sizes where it is)").toBe(before[0]);
  expect(after).toEqual(before);
});

/** Turning a phone or resizing a window: the first frame of the new size has everything around the board at the board's new width (Dec 31). */
test("a resize: the first frame drawn has the rows around the board where they stay", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const phones = KEY_SIZES.filter((s) => s.mobile && s.width < 900);
  const computers = KEY_SIZES.filter((s) => !s.mobile);
  for (const scene of ["crowd-play&all", "raid-play&all", "tower-four&boss=clown,moo,tiger"])
    for (const sizes of [phones, computers]) {
      const page = await (await browser.newContext({ viewport: { width: sizes[0]!.width, height: sizes[0]!.height }, isMobile: sizes[0]!.mobile, hasTouch: sizes[0]!.mobile, reducedMotion: "reduce" })).newPage();
      await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
      await page.goto(`/?scene=${scene}`);
      await expect(page.locator(`.board-area ${BOARD_SEL.container} piece`).first()).toBeVisible({ timeout: 60_000 });
      await page.evaluate(() => {
        const w = window as any;
        w.__read = () =>
          Object.fromEntries(
            [".board-area .hb-container", ".boss-bar", ".boss-dock-main", ".cap-line", ".play-footer", ".under-board", ".dk-panel"].flatMap((q) => {
              const e = document.querySelector(q);
              const r = e?.getBoundingClientRect();
              return r?.width ? [[q, [r.x, r.y, r.width, r.height].map(Math.round)]] : [];
            }),
          );
        // (Before the frame is drawn, as its first callback sees it, and right after.)
        addEventListener("resize", () => requestAnimationFrame(() => { w.__first = { at: innerWidth, before: w.__read() }; setTimeout(() => (w.__first.drawn = w.__read())); }));
      });
      // (Round twice: up to the widest and back down.)
      for (const size of [...sizes.slice(1), ...[...sizes].reverse().slice(1), ...sizes.slice(1)]) {
        await page.setViewportSize({ width: size.width, height: size.height });
        await expect.poll(() => page.evaluate(() => (window as any).__first?.drawn && (window as any).__first.at)).toBe(size.width);
        const first = await page.evaluate(() => (window as any).__first);
        const at = `${scene}, ${size.name}`;
        const stays = await settled(page, () => page.evaluate(() => (window as any).__read()));
        expectSameBoxes(first.drawn, stays, `${at}: the first frame drawn`);
        // (The lists' heights are measured in that frame, and a computer's window changes its layout in it: both by its end.)
        const rows = (r: Record<string, number[]>) => Object.fromEntries(Object.entries(r).filter(([q]) => q !== ".under-board" && q !== ".dk-panel"));
        if (size.mobile) expectSameBoxes(rows(first.before), rows(stays), `${at}: as the frame begins`);
      }
      await page.context().close();
    }
});

/** (The side menu round a computer's battle takes its labels once the page is together, and the board moves over for them: the figures are measured after it.) */
test("a battle opens with the figures beside the board at their size and place from the first frame drawn", { tag: "@phone-only" }, async ({ browser }) => {
  for (const size of KEY_SIZES.filter((s) => s.width >= 900 && !s.mobile)) {
    const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: false, hasTouch: false, reducedMotion: "reduce" })).newPage();
    await page.addInitScript(() => {
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      const seen: string[] = ((window as any).__seen = []);
      const read = () => {
        const at = [".boss-dock > .you-pawn", ".boss-dock > .gk-unit", ".boss-side .boss-char"].map((q) => {
          const r = document.querySelector(q)?.getBoundingClientRect();
          return r?.width ? [r.x, r.y, r.width, r.height].map(Math.round).join(" ") : "";
        });
        if (at.every(Boolean) && seen.at(-1) !== at.join(", ")) seen.push(at.join(", "));
        requestAnimationFrame(read);
      };
      requestAnimationFrame(read);
    });
    await page.goto("/?scene=boss-play");
    await expect.poll(() => page.evaluate(() => (window as any).__seen.length), { timeout: 60_000 }).toBeGreaterThan(0);
    // (Past the last time they're measured as the battle opens, 1.2 s in: BossCharacter.tsx watchSides.)
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window as any).__seen), `${size.name}: your pawn, the champion and the boss, one place each`).toHaveLength(1);
    await page.context().close();
  }
});

/** (board-layout.spec.ts holds this online too, with whichever boss its raid draws.) */
test("a raid in a small window against Babur, whose bar is the tallest: the scoreboard under the board keeps its rows' room", { tag: "@phone-only" }, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 900, height: 700 }, isMobile: false, hasTouch: false, reducedMotion: "reduce" })).newPage();
  await page.goto("/?scene=raid-play&boss=tiger&all");
  await expect(page.locator(".mini-tower .tower-row").first()).toBeVisible({ timeout: 60_000 });
  const list = await settled(page, () => page.locator(".mini-tower").first().evaluate((e) => { const r = e.getBoundingClientRect(); return { h: r.height, foot: r.bottom }; }));
  expect(list.h).toBeGreaterThanOrEqual(130);
  expect(list.foot).toBeLessThanOrEqual(700);
  await page.context().close();
});
