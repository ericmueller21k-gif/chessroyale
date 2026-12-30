import { expect, type Page } from "@playwright/test";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { BOARD, inkGaps, type EdgePart } from "./board-ink.ts";
import { expectSameBoxes, test } from "./helpers.ts";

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
  /** What runs from the board's left edge to its right. */
  flush: readonly { at: string; on?: "phone" | "computer" }[];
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
  flush: [{ at: ".boss-bar" }, { at: ".boss-dock-main" }],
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
          const here = <T extends { on?: "phone" | "computer" }>(list: readonly T[]) => list.filter((p) => !p.on || (p.on === "phone" ? size.width < 900 : size.width >= 1024));
          const parts = here(next);
          for (const p of parts) if (pieces !== "&none" || p !== TAKEN) await expect(page.locator(p.at).first(), `${at}: ${p.what}`).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          // (The clock bars lie on the board's edges, inside the 7 px: measured, then hidden, or they'd be the nearest ink. Speech too, which comes and goes, and your pawn, whose foot reaches a pixel under the board's corner.)
          const page0 = await page.evaluate(({ flush, at }) => {
            const box = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
            const board = box(document.querySelector(at)!);
            const bars = [...document.querySelectorAll(".board-area .timer-bar")].map(box);
            const rows = flush.map((q) => ({ q, ...box(document.querySelector(q)!) }));
            const boxes = [at, ".cap", ".ac-side", ".ac-bench", ".ac-dock", ".boss-bar", ".boss-dock-main", ".boss-dock-status", ".dk-panel", ".gk-unit", ".you-pawn", ".play-footer", ".mini-tower"]
              .flatMap((q) => [...document.querySelectorAll(q)])
              .map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); });
            document.head.append(Object.assign(document.createElement("style"), { textContent: ".timer-bar, .gk-bubble, .bc-bubble, .you-pawn { visibility: hidden !important }" }));
            return { board, bars, rows, boxes, scroll: document.scrollingElement!.scrollHeight - innerHeight };
          }, { flush: here(flush).map((f) => f.at), at: board });
          const { board: on, bars, rows, boxes } = page0;
          if (!replay) expect(page0.scroll, `${at}: the page doesn't scroll`).toBeLessThanOrEqual(0);
          for (const b of bars) expect(Math.min(Math.abs(b.b - on.t), Math.abs(b.t - on.b)) + (b.b - b.t), `${at}: a clock bar on the board's edge, 4 px thick`).toBeLessThanOrEqual(4.6);
          for (const r of rows) {
            expect(Math.abs(r.l - on.l), `${at}: ${r.q}'s left edge on the board's`).toBeLessThanOrEqual(1);
            expect(Math.abs(r.r - on.r), `${at}: ${r.q}'s right edge on the board's`).toBeLessThanOrEqual(1);
          }
          for (const g of await inkGaps(page, pieces === "&none" ? parts.filter((p) => p !== TAKEN) : parts, { board, rim })) {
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
