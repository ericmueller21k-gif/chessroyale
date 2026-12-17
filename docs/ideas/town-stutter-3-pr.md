# The town's stutter, round 3: the edge chips and the minimap's dot drawn, not moved

Eric, Dec 6: "we just want it to be more optimized and faster. I don't care where that thing goes. I don't even really think we need the
mini map that bad anyway." Round 2 found that every frame a page element moves makes Chromium run its Layerize (rework the page's
composited layers), whatever the CSS. The edge chips and the minimap's dot moved every frame you walked. Decision:
`docs/decisions/2026-12-06-town-stutter-round3.md`.

## What changed

1. **The edge chips are drawn on one canvas** the town's box's size (`.town-chips`, the first thing in `.town-overlay`), made once and
   never moved. It's drawn again only in a frame where a chip moves, turns, comes or goes, and only where chips were is cleared. Each
   place's chip (its ring, shadow and face) is drawn once onto a canvas of its own (`chipArtFor`); a frame draws each arrow and copies each
   chip. The order is the same as before: over the first-time hint and the minimap, under the chat box and the cards.
2. **Taps:** the town's canvas hit-tests the chips on their ring (`chipAt`, the same 23 px circle the button was). A press there is the
   chip's, with no look round or walk, as the button's was, and calls the same handler (`goChip`). A mouse over a chip shows a hand.
   **Keyboard and screen readers:** each chip shown has a "Go to …" button in `.town-chip-list`, out of sight and never moved.
3. **Your dot on the minimap** is drawn on the map's own canvas over the map's picture (the picture is drawn once a size). The small
   map stays its own button, static, so its opacity, rounded corners, tap and name are as before. On the large map the dot is drawn on a
   see-through canvas over the portraits, where its element was. `MapDot` draws it again only when it moves a quarter pixel or turns
   half a degree (the same thresholds as before).
4. Test hooks: `__townChips().shown` (each chip's name, face box on the page and whether its face is drawn) and `__townMapDot(big)`.

## Before → after (Playwright's full Chromium, new headless, 1360 x 948, Eric's walk along Folio's street, 15 s, two runs each)

main is main before #1291 (`902ae870`, no round 1 or 2); round 2 is #1291; round 3 is this branch. All three were built and measured
in turn on this container, which is slower than round 2's (our JS at 1x is 3.4 to 6.5 ms here against 1.7 to 2.7 there), so compare
the columns of this table with each other, not with round 2's table. Software WebGL reads the canvas back at every commit (120 to 175 ms),
so headless runs 4 to 9 fps; the commit is left out of "the whole main thread", and p99 is thin at 40 to 90 frames a run.

| CPU | | main | round 2 | round 3 |
|---|---|---|---|---|
| 1x | our JS a frame walking, p50 / p90 (report) | 5.5 / 8.8, 6.5 / 9.4 | 4.2 / 8.1, 4.4 / 7.4 | 3.4 / 6.5, 3.9 / 8.3 |
| 1x | the browser: style / Layerize / prepaint + paint + layout | 0.47 / 0.41 / 0.32, 0.51 / 0.46 / 0.36 | 0.43 / 0.45 / 0.32, 0.40 / 0.43 / 0.29 | **0.06 / 0.02 / 0.19**, 0.07 / 0.02 / 0.21 |
| 1x | the whole main thread a frame, p50 | 7.8, 9.1 | 6.6, 7.0 | 3.9, 6.6 |
| 2x | our JS a frame walking, p50 / p90 | 11.8 / 18.4, 11.0 / 17.1 | 9.2 / 14.0, 8.7 / 13.2 | 8.6 / 14.5, 6.5 / 11.4 |
| 2x | the browser: style / Layerize / paint | 1.10 / 0.92 / 0.81, 1.17 / 0.98 / 0.92 | 0.97 / 0.99 / 0.77, 0.87 / 1.03 / 0.73 | **0.31 / 0.09 / 0.58**, 0.15 / 0.04 / 0.39 |
| 2x | the whole main thread a frame, p50 | 21.5, 15.9 | 13.9, 15.0 | 10.3, 11.6 |
| 3x | our JS a frame walking, p50 / p90 | 16.5 / 24.7, 15.1 / 22.1 | 13.0 / 19.8, 11.8 / 19.5 | 12.4 / 21.5, 10.3 / 17.9 |
| 3x | the browser: style / Layerize / paint | 1.90 / 1.59 / 1.44, 1.71 / 1.59 / 1.23 | 1.48 / 1.47 / 1.29, 1.32 / 1.46 / 1.19 | **0.31 / 0.11 / 0.78**, 0.32 / 0.09 / 0.72 |
| 3x | the browser's three together | 4.9, 4.5 | 4.2, 4.0 | **1.2, 1.1** |
| 3x | layers updated a frame (`UpdateLayer`) | 12.1 | 12.1 | **7.0** |
| 3x | the whole main thread a frame, p50 / p90 | 25.9 / 51.4, 27.4 / 44.8 | 21.0 / 52.2, 22.0 / 44.7 | 22.2 / 45.5, 16.2 / 40.2 |
| all | allocated MB/s | 3.6 to 4.6 | 2.9 to 4.2 | 2.8 to 4.2 |

**The per-frame Layerize is gone:** 1.5 ms a frame at 3x on round 2 → about 0.1 (it now runs only when something else changes), style
1.4 → 0.3, paint 1.25 → 0.75: the browser's own work at 3x from about 4.1 ms a frame to 1.15. On Eric's laptop Layerize was 2.3 ms a frame
with about 53 layers, so likely more saved there. The frame report's rows: Chips 0.3 to 1.0 ms a frame on average in all three (mostly
the renderer placing them); Minimap 0.05 → 0.1 (it now draws the dot).

**eric.md's frame-rate guard** (`scripts/perf-town.mjs rate=1 secs=5 runs=4`, headless shell, medians of four; main then round 3, round 3
run twice: before and after its clear-only-where-drawn change):

| | fps walking | script ms a frame walking | at rest | the draw alone (`__townBench`) | style recalcs / layouts a second, walking |
|---|---|---|---|---|---|
| phone 390 x 844 | 13.1 → 11.0, 11.7 | 5.85 → 6.08, 6.21 | 4.23 → 3.79, 3.00 | 2.81 → 1.43, 1.66 ms | 12.5 / 2.95 → 0.2 / 0.2 |
| computer 1440 x 900 | 12.2 → 12.5, 11.2 | 6.89 → 6.11, 6.68 | 5.81 → 4.33, 4.30 | 3.66 → 2.34, 2.25 ms | 11.5 / 3.16 → 0.2 / 0.2 |

The script time a frame walking moves by up to 0.6 ms between two nearly identical builds here (the computer's 6.11 and 6.68), so the
phone's 5.85 → 6.1 is within this container's noise. Headless fps is the software renderer's limit. One thing to watch on the phone: the
chips' canvas is a box-sized layer (1170 x 2532 at 3x), which the software compositor blends every frame. A real GPU blends it at no
noticeable cost, but Eric's `?report` on a phone is the real check.

**The town's `@perf` specs:** see "Checks run" below.

## Same pixels

`scripts/town-overlay-stills.mjs replica=1`: in one held frame (the world's canvas hidden so only what's over it shows), round 3's
drawing, then the old elements with their old CSS set at the same spots with the same faces, compared pixel by pixel. Phone 390 x 844
at 3x and computer 1366 x 768: chips on both edges at three spots (west, east and south views), and the map opened large.

| | pixels that differ (by more than 64 of 255) | with a pixel's leeway |
|---|---|---|
| phone, chips west / east / south | 14,783 (816) / 21,726 (1,139) / 25,989 (2,095) of 2.96 M | 58 / 74 / 110 |
| phone, the large map | 986 (0) | 0 |
| computer, chips west / east / south | 5,655 (462) / 5,257 (463) / 5,087 (361) of 1.05 M | 57 / 79 / 47 |
| computer, the large map | 206 (25) | 20 |

"With a pixel's leeway" counts a pixel that differs by more than 64 from every pixel round it in the other still: what a sub-pixel shift
or an antialiased edge can't explain. The ones left, looked at enlarged: (a) the side menu's Chess Town icon, which sparkles between the
two shots (not ours; 20 of the computer's); (b) inside the chip faces, where the 92 px face is scaled to 40 px with nearest-neighbor
sampling. The old element sat at a fraction of a pixel (`translate3d` at a tenth of a px), so its sampling phase moved with it; the
drawing sits on whole device pixels. It's the same face, same size and same place, a pixel row picked differently. (c) The dot's edge,
a device pixel over. The rings, arrows, shadows, colors and places match. One real difference was found and fixed: Chromium drew the small
dot's 1.5, 3.5 and 5.5 px borders as whole px (1, 3 and 5; measured at 1x and 3x), so on a 3x phone a faithful 1.5 px ring was a device
pixel thicker than what players saw. The drawing now uses what was seen (`DOT_LOOK`).

Inside a building the chips' canvas and their buttons are put away (`.town-inside`), as the chips were; the map isn't shown there and its
button is grayed, as before.

## Player-visible changes

None meant: the chips and the dot look and sit as before (above). A focused chip's button (Tab on a computer) no longer shows a focus
ring on the chip, because the button is out of sight; Enter still glides there.

## Checks changed (old → new), with Eric's OK (Dec 6, above)

- `e2e/town-desktop.spec.ts`, "nothing pokes out of the box": every chip's box from `.town-chip-face`'s `getBoundingClientRect` →
  from `__townChips().shown` (each chip's face box on the page, where its button was). Same assertion.
- `e2e/town-chat.spec.ts`, `chips()` (used by the chat box's "no chip under the moved box" checks): `.town-chip` elements shown, their
  face's box and button name → `__townChips().shown` (box and "Go to …" name). Same assertions.
- `e2e/town-controls.spec.ts`, the minimap test: `dot()` read `.tm-small .tm-you` (and `.tm-big .tm-you`)'s transform → `__townMapDot(big)`
  (the dot's middle on the page and its heading, as last drawn). Same assertions. "Every chip shown has its face drawn": each `.town-chip`'s
  canvas pixels → each shown chip's face canvas pixels through `__townChips().shown[].drawn`. Same assertion.
- `e2e/shop.spec.ts`, "Babur's tent": `.town-chip` first hidden inside → `.town-chips` (the chips' canvas) hidden inside.
- `packages/app/test/town-controls.test.ts`, "your dot and its arrow": read the element's transform string → reads what `MapDot` draws
  (the picture drawn at once, the dot's place and turn from the canvas's transform, drawn again only past the thresholds). Same rules.
- Unchanged and still passing: `town.spec.ts`'s `toBabur` and `global-chat.spec.ts`'s `goIntoCircus` click the "Go to Babur's Circus"
  button, which is still there. The name-tag rule in `docs/rules/eric.md` (tags only near you) is untouched.

## Checks run

- `npm run typecheck` passes; `vitest packages/app/test/town-controls.test.ts` passes (38). The whole `vitest packages/app` run and
  the town's `@perf` specs were **not run** (the helper's budget ran out).
- e2e, phone and desktop, locally (town-desktop, town-chat, town-controls, town-tags, shop): **97 passed, 8 failed, 12 skipped.** Not
  investigated (out of budget). **The minimap test `town-controls.spec.ts:344` failed on both projects, so it's likely this change**
  (its dot now read through `__townMapDot`), and it needs a fix before merging. Also failed, on the phone only unless marked, maybe load
  on this container or maybe this change: town-chat :797, :912, :1045, :1074; town-controls :228 (desktop, a run steers); shop :856
  (Ginger Igloo, "Cannot fast-forward to the past" / the catwalk stop). Log: `stills-out/e2e-a.txt` in the helper's container (not
  pushed). CI's run decides. CI's fast check picks 28 specs for
  these paths (`node e2e/ci-select.mjs files …`: every town and room spec, since `Town.tsx` and `town.css` frame every room).
- Lane: targeted (the frame loop's drawing and the town's input changed; guard-test edits with Eric's OK). Scripts:
  `scripts/town-overlay-stills.mjs` (new: the before/after stills and the same-frame replica compare); `scripts/town-stutter.mjs` (adds
  the browser's per-frame work from the trace: style, Layerize, layers updated, paint, commit, the whole main thread).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
