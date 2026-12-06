# The town stutters on Eric's laptop on battery (Dec 6)

Eric, Dec 6: "I know it's the battery ... I'm at 90% and I'm not on like efficient mode or anything. So I'm sure there's something in the
code that's sloppy." "I did run past Folio, trust me it's nothing to do with the buildings." Snow is not it (he tested before).

His two frame reports (`/town?report`, Edge 158, Windows, 1360 x 948, ratio 1, WebGL, ~60 Hz):
- **On battery, walking the street by Folio's Folded House:** 60 fps median, 5th % 30, 1st % 30; 13% of frames over 20 ms, 5% over 33 ms.
  Ours per frame (All): Town logic 0.3, Ground 2.1, Placing & sorting 1.3, Buildings 2.2, Props 1.2, Lights & tint 0.9, Other players 0.3,
  the rest under 0.3; **Stalls outside our code 2.1 (worst 18)**; Waiting for the screen 7.3. Whole frame 19 (worst 50). **All 10 worst
  frames: "Stall 14 to 18 ms", walking** (one missed refresh each). "Between frames: 7 made, 7 uploaded (20 ms)".
- **Plugged in, the open square:** 60 / 60 / 59, 0% over 20 ms. Ours about 3.5 ms (Ground 0.8, Buildings 0.8, Placing 0.5); stalls 0.0.

## Job
Find why frames stall on a laptop on battery, and fix the cause in our code.
1. Reproduce: Playwright Chromium at 1360 x 948, the town at `/town?report`, the same walk past Folio's Folded House, with CPU throttling
   (CDP `Emulation.setCPUThrottlingRate` 2 and 3, as battery clocks) and without. Read `__townReport()` and the frame report's rows.
2. Find the stalls: record a Chrome trace (CDP Tracing, with `disabled-by-default-v8.gc` and `devtools.timeline`) of the walk and look
   for major/minor GC, long tasks, and the GPU side. Count JS heap growth per second while walking (allocation per frame in the frame
   loop: Ground, Placing & sorting, Buildings, Props, Lights). Eric suspects sloppy code; prove or disprove with numbers.
3. Fix the cause (allocations in the frame loop, redundant per-frame work), the simplest change that removes it (CLAUDE.md: simple beats
   flashy). No visual change.
4. Prove it: the same walk before and after, throttled and not: fps percentiles, % frames over 20 ms, heap growth per second, the
   frame report's rows. Run the town's `@perf` specs (`npx playwright test --grep @perf --project phone` for the town ones).
Read `docs/areas/` for the town (its page names the frame report and the perf specs) and `.claude/LESSONS.md` first.

## Output
Branch `claude/town-stutter` from main; push at each real step. Lane: targeted (the frame loop changes, so frame rate is measured).
Write the PR body (cause found with its numbers, the fix, before/after table, checks changed old → new) to `docs/ideas/town-stutter-pr.md`
on your branch. Commit messages end with only `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`.

## Eric's Edge Performance trace on battery (Dec 6, 00:23 his time; the director's read of it)
7.4 s of walking in the town on battery, the production build. Measured from the trace:
- **The main thread is nearly never idle:** of 5.15 s profiled, our JavaScript 2.31 s (45%), the browser's own rendering work
  ("(program)": style, layout, layerize, paint, commit) 2.38 s (46%), idle 0.44 s (9%).
- **Garbage collection is NOT the cause:** 3 minor GCs in 7.4 s (max 6.4 ms), GC 0.02 s total. Skip the allocation hunt unless you
  find otherwise.
- **The browser's rendering work is as big as all of ours, and the town frame report can't see it** (it shows as "Stalls outside our
  code"). Per frame (244 frames): `Layerize` median 2.3 ms (p90 4.8, max 7.5) with about **53 `UpdateLayer` per frame**;
  `UpdateLayoutTree` (style) median 0.8 ms (p90 1.9); Paint + PrePaint + Commit about 1 ms. So some 50 composited DOM layers are touched
  every frame, and something writes the DOM each frame (`setAttribute` shows 18 ms in the profile). Find which elements (labels,
  bubbles, chips, minimap, the pad, the chat column, the report itself?) are written or moved every frame, and make them write only on a
  change, or stop being their own layers.
- **Our rAF JS per frame:** `FireAnimationFrame` median 8.4 ms, p90 14.4, max 23.7. Main-thread tasks over 12 ms: 169 of about 244
  frames. A typical slow frame: rAF 12 to 15 ms + Layerize 2 to 4 + style 1 to 2 + paint/commit 1 = 18 to 23 ms.
- **Hottest JS (self time, 5.15 s):** `emitPoly` 210 ms, `quads` 83, `coverT` 82, `bufferSubData` 65, `drawThings` 64, `clipPoly` 60,
  `drawImage` 51, `strokeStrip` 47, `paintBoard` 34, `VI.drawSquare` 32, `ellipse` 29, `drawWall` 25, `planBoxes` 25, `place` 25,
  `quadSolid` 24, `partPos` 22, `clip` 21, `save`/`restore` 17 each (Town and you-look bundles). Geometry looks re-emitted every frame
  (polygons clipped and turned into quads, the chess tables' boards repainted): cache what doesn't change between frames.
- Two 150 to 200 ms hitches at the start are DevTools' own profiler starting and a V8 deopt; ignore them.
Aim: the main thread's whole frame (our JS plus the browser's rendering) under about 10 ms on battery on that walk, with no visual change.
