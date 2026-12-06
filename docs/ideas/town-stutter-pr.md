# The town's stutter on battery: the ground on the GPU, less work for the browser, two V8 fixes

Eric, Dec 6: the town stutters on his laptop on battery ("I'm sure there's something in the code that's sloppy"). His `?report` walking
past Folio's Folded House: 60 fps median, 5th percentile 30, 13% of frames over 20 ms, our JS about 10 ms a frame, every worst frame a
"stall" of 14 to 18 ms. Plugged in: ours 3.5 ms, no stalls. The aim: the main thread's whole frame (our JS plus the browser's rendering)
under about 10 ms on battery on that walk, with no visual change. Decisions: `docs/decisions/2026-12-06-town-stutter.md` (round 1) and
`docs/decisions/2026-12-06-town-stutter-round2.md` (round 2).

## The cause, with its numbers

- **A stall is one missed refresh**, not a pause: a frame that misses the 16.7 ms refresh shows as 33.3 ms, so its "stall" reads 16.7.
  13% of frames missing one gives Eric's 2.1 ms a frame.
- **Garbage isn't it:** about one young GC a second (1 to 4 ms at CPU 3x), no major GC on any walk.
- **What misses the refresh is the heavier frames of an ordinary walk on battery clocks** (about 2.9 times slower: 3.5 → 10 ms):
  our JS's tail (at CPU 3x on main: median 7.9 ms, 99th percentile 13.6, worst 18.4) plus the browser's own work (about 2 ms at 3x:
  style, Layerize, prepaint, paint).

## What changed

**Round 2 (this round):**
1. **The ground on the GPU** (`town/ground-gl.ts`, new). The ground's squares are one mesh made once; the vertex shader does what
   `turnedSquares` and `drawSquare` did on the CPU each frame, number for number (the projection, which squares are left out, the
   haze's step, the kind of ground, the seam's inset). A frame sets about twenty numbers; each square's kind and sight (a byte) are
   uploaded only when they change. The 2D canvas keeps the CPU's way, and so does WebGL with `?ground=cpu` or `__townGround(true)`.
   The ground's part of our frame at CPU 3x: 1.9 ms on main → 0.9 (what's left is mostly the sky's draws, sent now before the ground
   instead of at the frame's end, and the horizon's haze).
2. **A chip's face is copied into its own canvas**, not swapped into the page. The swap (a node out, one in, about every fifth frame
   on the walk) restyled the whole page each time through styles.css's `body:has(...)` and changed the compositor's layers. Page-wide
   restyles while walking: 0.46 a frame → 0.07; style recalc at 3x 0.81 → 0.67 ms a frame.
3. **Garbage:** the park boards' slab quads and a game's pieces no longer make new arrays (and a closure) every frame.

**Round 1 (kept):**
4. `vite.config.ts`: `esbuild.supported["class-field"] = true`. **Why a shared foundation changes:** lowered for es2020, public class
   fields became `__publicField(this, …)` keyed stores, which turn any class with about a dozen fields or more into a slow V8 dictionary;
   the town's `Renderer` (180 fields), its WebGL painter and the ground's frame were all such dictionaries (every field read in the frame
   a hash lookup). The setting only stops esbuild lowering a syntax every browser the app supports has (Safari 14.1, Chrome 72; the app
   already needs Safari 15.4). Same semantics (define), measured faster (the table: main → round 1).
5. `camera.ts` / `world.ts`: the frame's scratch points are classes (`newPt`, `newXY`, `newPose`), not literals sharing the JSX's shape.

## Before → after (headless Chromium, 1360 x 948, the walk along Folio's street facing east, 15 s; main, round 1 and round 2 built
minified and served in turn; two runs each)

| CPU | | main | round 1 | round 2 |
|---|---|---|---|---|
| 1x | our JS a frame walking (report) | 2.93, 3.01 | 2.09, 2.15 | 1.88, 1.99 |
| 1x | its tail p50 / p90 / p99 / worst | 2.7 / 4.0 / 7.0 / 17.6 | 1.9 / 2.8 / 6.8 / 12.3 | 1.7 / 2.8 / 6.8 / 7.9 |
| 1x | the ground | 0.83 | 0.60 | 0.36 |
| 2x | our JS a frame walking | 5.61, 5.20 | 4.03, 4.05 | 3.64, 3.54 |
| 2x | its tail p50 / p90 / p99 / worst | 5.3 / 7.2 / 10.8 / 16.2 | 3.9 / 5.0 / 8.0 / 13.5 | 3.4 / 4.7 / 6.7 / 8.8 |
| 2x | the ground | 1.46 | 1.05 | 0.65 |
| 3x | our JS a frame walking | 7.66, 7.34 | 5.44, 5.48 | 5.12, 5.41 |
| 3x | its tail p50 / p90 / p99 / worst | 7.9 / 10.1 / 13.6 / 18.3 | 5.5 / 7.2 / 10.3 / 11.3 | 5.1 / 6.7 / 9.4 / 10.9 |
| 3x | the ground / placing / buildings | 1.90 / 1.73 / 1.29 | 1.36 / 1.34 / 0.78 | 0.91 / 1.46 / 0.81 |
| 3x | the browser: style / Layerize / prepaint + paint + layout (trace) | 0.81 / 0.81 / 0.48 | 0.84 / 0.84 / 0.59 | 0.67 / 0.83 / 0.41 |
| 3x | the whole main thread, median (ours + the browser's) | about 9.6 | about 7.7 | about 7.2 |
| 3x | allocated MB/s; young GCs in 15 s | 5.3; 5, 5 | 4.1; 4, 4 | 3.9; 4, 4 |
| all | fps median / 5th / 1st | 15–30 / 12–20 / 12–20 | the same | the same |

Headless WebGL is software, and each frame's commit reads the canvas back (about 50 ms), so headless runs at 15 to 30 fps whatever we do:
its fps and percent-over-20-ms rows are its limits, not ours. Our JS (the frame report's rows) and the browser's main-thread work (the
trace) are what compare. Eric's laptop on battery ran our JS about 2.9 times slower than plugged in, so CPU 3x is its stand-in: the
median frame's main thread there went from about 9.6 ms to about 7.2, and the slowest tenth from about 12 to about 8.6 (its 99th
percentile from about 15.7 to about 11.5).

**eric.md's frame-rate guard** (`scripts/perf-town.mjs rate=1 secs=5 runs=4`, medians of four; main's runs then round 2's):

| | fps walking | script ms a frame walking | at rest | the draw alone (`__townBench`) |
|---|---|---|---|---|
| phone 390 x 844, main → round 2 | 24.1 → 23.6 | 2.84 → 2.32 | 2.03 → 1.52 | 1.37 → 0.82 ms |
| computer 1440 x 900, main → round 2 | 23.3 → 23.1 | 3.13 → 2.43 | 2.60 → 1.70 | 1.78 → 0.86 ms |

(Headless fps is the software renderer's limit, the same within noise; our script time a frame is down 18 to 35%.)

**The town's `@perf` specs** (`npx playwright test e2e/perf.spec.ts --grep "Chess Town" --project phone`): 6 passed (slow phone load x 3,
baked pictures, busy, busy wearing, doubled: our frame 7.5 ms today's town, 8.2 doubled, slowed 4x).

## Same pixels

The held frame drawn with the CPU's ground and then the GPU's (`__townGround`, `__townBench(1)`), compared pixel by pixel: at 1360 x 948
and on a 390 x 844 phone at 3x, by day, at dusk with snow, at night and at dawn, facing 0, 45, 90 and 180 degrees, at two zoom steps.
In 7 of the 10 views not one pixel differs; in the other three 1, 3 and 106 pixels of 0.8 to 2.8 million (at most 0.004%), each a seam's
antialiased edge a step lighter or darker (the GPU works in float32, the CPU in float64: a corner moves about a thousandth of a pixel).
The boards' and pieces' changes do the same arithmetic in the same order (a stable sort for a stable sort), and a chip's face is copied
at 1:1 (`drawImage`, the same pixels).

## What's still over the aim, and why

- **The chips and the minimap's dot (left in the page, the director's item 2).** Every way of moving a page element each frame makes
  Chromium run its Layerize (measured in a small page: `translate3d`, `will-change`, a plain `translate`, `left`/`top` with an SVG arrow,
  inside a `contain` or `will-change` layer; only a frame where nothing moves skips it). Drawn in the canvas, the chips would lie under
  the first-time hint where today they're over it, three e2e checks that read them as page elements would change (`town-desktop` every
  chip inside the box, `town-chat` every chip's face drawn, `town-controls`), and taps and screen readers would need new code: a visible
  change and guard-test edits, so the director's and Eric's call. Its size at 3x: Layerize 0.87 → 0.59 ms and style 0.94 → 0.59 with the
  chips and the minimap hidden (headless; on Eric's GPU Layerize was 2.3 ms with about 53 layers, so likely bigger there).
- **Placing & sorting and the buildings** (1.5 and 0.8 ms at 3x) are the biggest of ours now: the boxes' walls and roofs worked out on the
  CPU every frame the camera moves (`planBoxes`, `planBox`), the next candidate for the GPU.
- **The snow's `fillRect` calls** box their numbers (about 0.5 MB/s): seasonal, and garbage isn't the cause.
- Headless can't show the GPU's own time or Eric's Layerize; his `?report` (and an Edge performance trace) on battery is the real check.

## Player-visible changes

None.

## Checks changed (old → new)

None changed or removed. Added: the test hook `__townGround(cpu)` and the switch `?ground=cpu`. Run: `npm run typecheck`; `vitest
packages/app` (242 files, 3464 tests, all pass); the town's `@perf` specs (6 passed). Lane: targeted (the frame loop's code changed),
plus round 1's build change (vite.config.ts is a shared foundation, so CI runs the whole e2e suite); the director decides.
Scripts: `scripts/town-stutter.mjs` (`chrome=full` added: Playwright's full Chromium instead of the headless shell).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
