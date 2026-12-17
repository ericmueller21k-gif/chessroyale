# The town's stutter on Eric's laptop on battery (Dec 6, 2026)

**Eric:** "I know it's the battery ... I'm at 90% and I'm not on like efficient mode or anything. So I'm sure there's something in the
code that's sloppy." His `?report` walking past Folio's Folded House on battery: 60 fps median, 5th percentile 30, 13% of frames over
20 ms; ours about 10 ms a frame; "Stalls outside our code 2.1 (worst 18)", every one of the 10 worst frames a stall of 14 to 18 ms.
Plugged in, ours 3.5 ms and no stalls.

**What a stall is.** The report's stall is the part of a frame past one refresh (`splitParts`). A frame that misses the refresh takes
33.3 ms, and its stall reads 16.7 ms however it was missed, so "Stall 14 to 18 ms" is one missed refresh. 13% of frames missing one is
2.2 ms a frame on average, which is the 2.1 he saw. A stall therefore says *that* a frame missed, not *why*.

**What was measured** (`scripts/town-stutter.mjs`: headless Chromium at 1360 x 948, the CPU slowed 1x, 2x and 3x, a Chrome trace
with V8's GC events, V8's sampling heap and CPU profilers, the frame report's raw rows):
- **Garbage.** About 0.35 MB per frame walking, mostly fractions V8 boxes as they're passed between functions. At 60 fps that is
  about one young-generation GC a second, 1 to 4 ms each at 3x. In the traces that averages 0.07 ms a frame, with no major GC in any
  15 s walk. Garbage can explain at most about one stall in six. Eric's guess is half right: it's real, but it isn't the stutter.
- **Two V8 problems, both fixed.**
  1. The es2020 build lowered every class field to `__publicField(this, "x", v)`, a keyed store. V8 sizes an object for the
     `this.x =` it sees in its constructor (none), and after about 12 keyed adds it turns the object into a slow dictionary. The town's
     `Renderer` (180 fields) and its WebGL painter `GLCtx` (46) were dictionaries (`%HasFastProperties`: false). That meant a hash lookup
     for every `this.camX` in the frame and a new heap number for every fraction stored. Now `esbuild.supported["class-field"]` keeps
     public instance fields as written, and both objects are fast. Every browser the app runs on has them: Safari 14.1 and Chrome 72.
     The app already needs Safari 15.4 (`.at()`, 35 uses) and WebGL 2. The semantics are the same: define, as
     `__publicField` did.
  2. V8 gives every object literal with the same keys in the same order one shape, so the town's `{ x, y, k, depth }` and `{ x, y }`
     scratch points share it with JSX props (`<rect x="4" y="2" …/>`). The strings there made `x` and `y` "tagged", so each fraction
     stored allocated about 12 bytes: `proj`'s four stores a call, thousands of calls a frame (0.9 MB/s of the sampled 9.4). `Pt`,
     `XY` (camera.ts) and `Pose` (world.ts) are classes now, and the frame's scratch points are made by `newPt` / `newXY` / `newPose`.
- **Neither fix moves the walk measurably** in headless runs taken in turn. At 3x, ours a frame was 5.6 to 6.9 ms before and 5.2 to
  6.8 after, and our profiled JS 10.4 to 11.7 before and 10.2 to 11.8 after. The table is in the PR body
  (`docs/ideas/town-stutter-pr.md`). They are kept because they are correct, app-wide and invisible: every class with a dozen fields
  was a dictionary.
- **What does stall the frames.** Our time a frame has a broad tail. At 3x on the walk: median 5.4 ms, 90th percentile 8.1, 99th
  11.5, worst 17.5 (Ground and Placing). Scaled to Eric's battery (his mean ≈ 10 ms), the slowest tenth of frames run about 15 ms of
  ours. On top of that comes the browser's own main-thread work. At 3x that is 2.75 ms a frame (style 1.0, Layerize 0.9, PrePaint 0.4,
  Paint 0.1), and 1.6 ms of it is caused by our per-frame DOM writes: the chips' `translate3d` and `rotate` (0.8 ms alone) and the
  minimap's dot, each forcing a full Layerize. `will-change: transform` doesn't avoid it (tried). Hiding both drops it to 1.19 ms. So
  the stutter is the heavier frames of an ordinary walk crossing 16.7 ms on battery clocks, about 2.9 times slower than plugged in
  (3.5 → 10 ms).
- **Not seen here:** the GPU. Headless WebGL is software, and each frame's commit reads the canvas back (about 50 ms), so headless
  runs at 15 to 20 fps and its fps and percent-over-20-ms are its own limits, not ours. No sync point of ours runs in the frame:
  `settle`'s `readPixels` is only on the loading screen.

**Calls made.**
- Keep es2020 for everything but public class fields (the narrowest change), rather than raising the target.
- No frame-pacing change (a steady 30 fps on battery) and no visual change: both are Eric's to ask for.
- The next levers, in order of measured size, left as jobs: (1) the chips and the minimap dot drawn without a per-frame Layerize
  (drawn into the canvas, or kept still while walking): about 1.6 ms a frame at 3x; (2) the ground on the GPU, the area page's
  next step (Ground is the largest part on battery, 2.1 ms); (3) the rest of the garbage (the park boards' `quad([[…]])` arrays and
  piece `filter().sort()` each frame, the snow's `fillRect` arguments).
