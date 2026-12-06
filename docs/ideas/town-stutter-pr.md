# The town's stutter on battery: what it is, two V8 fixes, and what's left

Eric, Dec 6: the town stutters on his laptop on battery ("I'm sure there's something in the code that's sloppy"). His `?report`
walking past Folio's Folded House: 60 fps median, 5th percentile 30, 13% of frames over 20 ms, ours about 10 ms, every worst frame a
"stall" of 14 to 18 ms. Plugged in: ours 3.5 ms, no stalls. Decision: `docs/decisions/2026-12-06-town-stutter.md`.

## The cause, with its numbers

- **A stall is one missed refresh.** The report counts as stall the part of a frame past one refresh (`splitParts`). A missed frame
  is 33.3 ms, so its stall reads 16.7 whatever the reason. 13% of frames missing one gives 2.2 ms a frame, Eric's 2.1.
- **Garbage isn't it.** Walking allocates about 0.35 MB a frame (headless, minified). At 60 fps that is about one young GC a
  second, 1 to 4 ms each at CPU 3x, and 0.07 ms a frame on average in the traces. There was no major GC in any 15 s walk. At most about
  one stall in six can be a GC.
- **What does miss the refresh** is the heavier frames of an ordinary walk on battery clocks, which run about 2.9 times slower
  (3.5 → 10 ms):
  - **Our tail.** At 3x our time a frame has a median of 5.4 ms, a 90th percentile of 8.1, a 99th of 11.5 and a worst of 17.5
    (Ground, Placing). Scaled to Eric's battery, the slowest tenth of frames run about 15 ms of ours.
  - **The browser's own work** adds 2.75 ms a frame at 3x (style 1.0, Layerize 0.9, PrePaint 0.4, Paint 0.1). Of that, 1.6 ms is
    caused by our per-frame DOM writes: the chips' transforms (0.8 alone) and the minimap's dot each force a full Layerize. With both
    hidden it is 1.19 ms. `will-change: transform` doesn't help (tried both ways).
- **Two real V8 problems were found and fixed**, though neither moves the walk measurably (table below):
  1. The es2020 build lowered class fields to `__publicField` (keyed stores). That made the town's `Renderer` (180 fields) and its
     WebGL painter (46) slow dictionaries (`%HasFastProperties` false), and every class in the app with about a dozen fields was the
     same.
  2. The town's `{x, y, …}` scratch points shared V8's literal shape with the app's JSX (`<rect x="4" …/>`), so `x` and `y` boxed
     every fraction stored: 0.9 MB/s from `proj` alone.

## The fix

- `vite.config.ts`: `esbuild.supported["class-field"] = true`. Public instance fields stay as written, with es2020 kept for
  everything else. Safari 14.1 and Chrome 72 have them, and the app already needs Safari 15.4 (`.at()`, 35 uses) and WebGL 2.
  The semantics are the same (define, as `__publicField`). Afterwards both objects are fast.
- `camera.ts`: `Pt` and a new `XY` are classes (`newPt`, `newXY`). `world.ts`: `Pose` is a class (`newPose`). The frame's scratch
  points in `boxes.ts`, `Town.tsx` and `render.ts` are made by them. Afterwards `proj` and the ground's `scanRow` allocate nothing
  (0.92 + 0.55 MB/s → 0 + 0.09, unminified, sampled).
- `scripts/town-stutter.mjs`: Eric's walk at 1360 x 948, the CPU slowed. It records fps percentiles, % over 20/33 ms, allocation a
  second, GCs, long tasks, the frame report's rows and our time's tail; with `alloc=1` the allocating functions, `profile=1` our JS a
  frame, `trace=` the raw trace, `css=` a style to try, `heading=`/`route=` the walk.
- No visual change.

## Before → after (main's build and this branch's, minified, served in turn; headless Chromium, 1360 x 948, 15 s walks)

| | CPU 1x before | CPU 1x after | CPU 3x before | CPU 3x after |
|---|---|---|---|---|
| fps median / 5th / 1st | 20 / 20 / 20 | 20 / 20 / 20 | 15 / 12 / 12 | 15 / 12 / 12 |
| frames over 20 ms | 100% | 100% | 100% | 100% |
| ours a frame (report, walking; 3 runs) | 1.65, 2.15, 2.11 | 2.04, 2.17, 2.26 | 5.59, 6.85, 6.12 | 6.81, 5.69, 5.24 |
| allocated, MB/s | 8.8, 7.9, 7.8 | 8.2, 8.1, 7.8 | 5.2, 6.2, 6.3 | 6.4, 6.6, 6.4 |
| young GCs in 15 s (their ms) | 8, 7, 7 (5.0, 7.6, 3.9) | 7, 7, 7 (3.9, 5.1, 4.4) | 5, 5, 6 (10.6, 9.8, 11.5) | 6, 6, 5 (11.1, 9.2, 11.6) |
| our JS a frame, profiled (4 runs) | | | 10.6, 11.7, 10.4, 10.8 | 11.8, 10.2, 11.0, 11.0 |

Headless WebGL is software, and each frame's commit reads the canvas back (about 50 ms). That caps headless at 20 fps (15 at 3x),
so its fps and percent-over-20-ms rows are its limits, not ours: Eric's `?report` on his laptop is the real check. The frame report's
rows at 3x on the walk, after: Ground 1.37, Placing 1.30, Props 0.86, Buildings 0.54, Chips 0.37, Lights 0.33, Submit 0.29, Logic
0.26; before, in the same runs, the same within noise. The GPU's own time isn't seen here.

## What would remove the stalls (measured size at 3x; left as jobs, the director's call)

1. The chips and the minimap's dot without a per-frame Layerize: 1.6 ms a frame. They are DOM moved every frame; drawn in the canvas,
   or moved less often, which changes how they move, so it's Eric's to see.
2. The ground on the GPU (the area page's next step): the biggest part on battery, 2.1 ms of Eric's 10.
3. The rest of the garbage: the park boards' `quad([[…]])` arrays and the pieces' `filter().sort()` each frame, and the snow's
   `fillRect` arguments.

## Player-visible changes

None.

## Checks changed (old → new)

None changed or removed. Run: `npm run typecheck`; `vitest packages/app` (242 files, 3464 tests, all pass); `npx playwright test
e2e/perf.spec.ts --grep "Chess Town" --project phone` (6 passed: slow phone load, baked pictures, busy, busy wearing, doubled). The
vite config is a shared foundation, so CI runs the whole e2e suite. Lane: targeted (the frame loop's code changed), plus the build
change; the director decides.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
