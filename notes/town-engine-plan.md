# Chess Town: the core engine plan (Dec 6)

Planner's file (brief: `notes/briefs/town-engine-plan.md`). Read-only on code. Base: `main` at `b7d7ed19` plus the render pass,
`claude/town-render-pass` at `a93df0d6` (findings 1, 3a, 4 to 11 and the pixel switches; finding 2, the chips, is not in it). Nothing
here re-plans what the pass fixed.

## In short

- After the pass, our code still takes **4.5 ms a frame** on this machine at full speed, **9.3 ms** with the CPU slowed 2x and **22 ms**
  at 4x (1360 x 948, DPR 2, by day, snow on). Eric's laptop on battery sits between the 2x and 4x columns: his plugged-in frame was
  3.5 ms and on battery about 2.9 times that (`docs/decisions/2026-12-06-town-stutter.md`).
- About three quarters of that time is the same work every frame: every wall strip, roof face, tree, lamp, chip and snowflake is worked
  out again on the CPU and about 1 MB of triangles is sent to the GPU, though none of them moved. Only the camera did.
- The engine: **build the town once when it loads, keep it on the GPU, and each frame send only the camera's numbers, a few numbers a
  part, and the figures.** The ground already works this way since this morning (`ground-gl.ts`, round 2) and draws the same picture.
- Expected (estimate, from the measured parts): ours **22 → about 10 ms at 4x, 9.3 → about 4.5 at 2x, 4.5 → about 2.2 at 1x**. Seven
  PRs, biggest first, each the same pixels except two small named ones, each with an off switch (`?scene=cpu`) until the last.
- The GPU can't be measured here (software WebGL). PR 0 puts a GPU meter in `/town?report` so Eric's laptop tells us whether the GPU
  is a limit too; the pass's switches (`&msaa=0&dpr=1.5`) are the lever if it is.

## 1. Where the frame time goes after the pass

**Measured** (this container, the pass's head built as a deploy builds it, `wrangler dev` with the test switches; the pass's script,
`scripts/town-render-pass.mjs`, with one change, `deviceScaleFactor: 2`, as its computer mode runs DPR 1). One walk of the perf route each,
`?report`'s parts, ms a frame of **our main-thread time**. Software WebGL holds the frame rate at 3 to 5 fps, so each walk has only 60 to
70 frames: read each number as about ±10%. December, so the snow is on.

| Part (what's in it) | 1x day | 2x day | 2x night | 4x day | After the plan (4x, est.) |
| --- | ---: | ---: | ---: | ---: | ---: |
| logic (bots, bosses, walkers) | 0.21 | 0.47 | 0.43 | 0.92 | 0.92 |
| camera, sky | 0.18 | 0.38 | 0.42 | 0.76 | 0.76 |
| ground (`groundFrame`, the rim's clip, the haze's 10 strips, the trail's marks) | 0.55 | 1.09 | 1.09 | 2.16 | 1.2 (PR 6) |
| **plan** (`planBoxes`, `place` for every item in reach, `nearCut`, `sortFarFirst`) | 1.12 | 2.01 | 2.06 | 4.64 | 2.5 (PR 4) |
| **buildings** (walls' strips with their light cuts, roofs' faces, signs) | 0.83 | 1.81 | 1.77 | 4.16 | 0.5 (PRs 1, 3) |
| **props** (trees, lamps, benches, hedges, sheds; the park's boards) | 0.46 | 0.96 | 1.02 | 2.69 | 1.2 (PR 5) |
| figures (bosses, you, others) | 0.21 | 0.46 | 0.50 | 1.53 | 1.53 |
| lights (by day: the **snowfall**'s 3 rects a flake; at night also the light layer) | 0.35 | 0.81 | 0.83 | 1.76 | 0.15 (PR 7) |
| labels (tags, names, bubble), submit (`paint.done`) | 0.22 | 0.50 | 0.57 | 1.10 | 1.2 |
| **chips** (placed, then the window-size 2D canvas redrawn when one moves) | 0.35 | 0.75 | 0.90 | 2.18 | 0.3 (PR 2) |
| minimap's dot | 0.03 | 0.08 | 0.05 | 0.13 | 0.13 |
| **ours, a frame** | **4.49** | **9.30** | **9.64** | **22.0** | **about 10** |

The pass's own A/B numbers (its commits) agree in kind: on the 1360 x 948 window at 2x, placing and sorting 1.98 → 1.73 ms, the ground
1.25 → 1.11. 8 draw calls a frame. No uploads while walking.

**What's left is one pattern, not eleven bugs.** `render.ts` is an immediate-mode canvas: every frame it calls `drawImage`, `fill` and
`clip` for everything in reach, and `paint-gl.ts` (`GLCtx`) turns those calls into triangles in one stream (12 floats a vertex) and draws
it in about 8 calls. That is sound for things that move (figures, tags, marks) and wasteful for things that don't: a home's front is up to
24 strips (`boxes.ts`, `boxStripsFine`), each strip an affine worked out (`wallAffine`), its quad written (`drawT`) and its cut out of the
night's lights written (`coverT`); a roof is 1 to 2 affines a face, solved per frame; a tree is a sprite quad with its fades; each of up to
`flakesMax` snowflakes is three rects. The rounds and the pass made each step cheaper. The step itself is what's left: buildings,
plan, props, chips and snow are 15.6 of the 22 ms at 4x.

**GPU (measured, but not a real GPU's).** Headless WebGL is software (SwiftShader). Its GPU process takes 288 ms a frame by day at DPR 2,
and 270 ms of the renderer's wait is `ReadPixels`: headless reads every frame back to composite it, which a real browser never does.
What the software runs do tell is the *share* of pixel work: with `&msaa=0` the GPU process falls 288 → 167 ms a frame (−42%), and with
`&dpr=1` (a quarter of the pixels) 288 → 71 ms (−75%): the software GPU's time follows the pixel count almost exactly. A real GPU is not
SwiftShader, but it says the frame's pixel work is real work, and that DPR is its biggest lever. (Our own time moved too: 9.3 to 11.0 ms
at 2x by day across two runs, 7.2 at `&dpr=1`, partly because the software GPU's threads share this machine's four cores with the
page. `&opaque` changed nothing measurable here.)

**GPU (estimated for Eric's laptop).** The canvas is 2720 x 1896 (5.2 million pixels) with 4x multisampling (20.6 million samples).
Each frame covers it about 4 to 6 times over: the clear, the sky, the ground's seams and faces, the haze, the buildings (1 to 1.5 deep), at
dusk and night a full-window tint and the light layer laid on; then the browser blends the canvas (it has alpha) and the chips' canvas
(window-size, transparent) over the page. At 60 frames a second that is 1.2 to 2 billion pixels shaded and several times that in samples
blended: within an integrated GPU's reach plugged in, near its edge at battery clocks. **So the GPU may be a second limit on battery.**
That is exactly what PR 0 measures on his laptop before anyone changes a pixel for it.

## 2. The core engine

**The rule: what stands still is built once and lives on the GPU; a frame moves the camera and the figures.** Painter's order stays
(far to near, as today): no depth buffer. The town fades parts near the camera, smooths pixel-art edges with partial alpha and cuts fronts
between you and the camera; a depth buffer would change those edges and fades. Sorting a few hundred items a frame is cheap; building
their triangles is what costs.

| Module | Owns | New or kept |
| --- | --- | --- |
| `town/scene.ts` | **The static scene.** Built once per load from the plan (`boxes.ts` geometry, `buildings.ts` / `home-boxes.ts` art, `PROPS`): every wall as 24 strip slots, every roof face (whole or its two halves), every sign's lettering, every prop that never moves (trees, lamps, benches, bushes, beds, hedges, sheds, the statues' pedestals), each one's night glow and snow cap, in **one vertex buffer on the GPU**; and a table of **parts**: each part's box or prop, its kind (front, left, right, back, roof, glow, sign, prop), its range in the buffer and its sort anchor. Rebuilt only when the plan changes (an admin's homes; a district loaded). | New |
| `town/scene-gl.ts` | **Turning parts into pixels.** The scene's vertex shader reads each part's numbers for this frame from a small data texture (a row a part: a wall's two foot ends on screen and their scales, its strip count, its near cut `s0..s1`, its alpha, light step, smoothing and snow; a roof face's corners), and makes the strips and faces with today's formulas (`wallAffine`, `affine`, `halves`), number for number. The fragment side is the painter's textured build as it is (the atlas, the step, the snow). Draws a run of parts in one call (`WEBGL_multi_draw` where offered, else a `drawArrays` a run). | New, beside `ground-gl.ts` |
| `town/render.ts` (the frame) | The camera, the grid's reach, `planBox` per box (already cheap: 0.17 ms for 188 boxes at 1x), the far-first sort, the figures, tags, names, bubble and marks. Its output becomes a **draw list**: runs of scene parts and, between them, the figures' quads in the stream. Loses every per-strip, per-face, per-prop and per-flake loop. | Kept, slimmed |
| `town/paint-gl.ts` (the painter) | The context, the atlas, the picture service's door, `GLCtx` for what moves. Gains `scene(runs)`: flush the stream, draw the runs, carry on; at night the same runs drawn into the light layer as cuts. | Kept |
| `town/ground-gl.ts` | The ground (already). Gains the horizon's haze and the rim's edge in its shader, so the ground needs no clip. | Kept |
| Overlay (end of the frame) | The edge chips drawn in the WebGL frame, screen-space, after the labels; the hidden "Go to …" buttons and `chipAt` taps as they are. **One canvas.** | Moved from `.town-chips` |
| `town/snow.ts` | Flakes made once as a buffer; the shader moves them by time and the camera's turn. | Rewritten small |

**What stays per frame on the CPU:** the world's logic, the camera, the reach and the sort, a few floats for each part on screen (about
600 parts x 8 floats, about 20 KB, instead of about 1 MB of vertices), the figures and the labels. **What leaves:** everything per strip,
per face, per prop sprite and per flake.

**Why the CPU still plans each box and the GPU only builds the strips.** The plan's numbers (a wall's ends on screen, its strip count,
its near cut) are worked out once a wall, already cheap, and feed the sort, the taps (`pick`), the names and the tests' hooks
(`boxDraws`, `drawnBox`). Handing those same numbers to the shader means one copy of the camera's math (the ground's shader keeps its
own, as today), and the strips come out from the same float64 inputs rounded once to float32: about a thousandth of a pixel, as the
ground's move measured.

**Same pixels, proved and reversible.** Each PR keeps the CPU path behind `?scene=cpu` (as `?ground=cpu` does for the ground) and is
checked with `scripts/town-render-stills.mjs` (the pass's: stills of the same spots on the fake clock, build against build) by day, at
dusk, at night and in snow, at a turn of the camera. The last PR deletes the old paths. **Two named visible changes:** the signs'
lettering becomes one picture laid on its wall, so it no longer steps in size as you walk (the Battle Tower's jumping text, Eric's
report; PR 3), and the snowflakes come back in at the top in different places than today's random sequence picks (PR 7). Both small;
stills to Eric with the PR.

**How a new building plugs in:**
1. Draw its art (`houses/<id>.ts` or a look in `buildings.ts`), as today.
2. Place its box in the street plan (`home-boxes.ts` / `street-plan.json`) and its home in `world.ts`.
3. Nothing in the renderer: the scene builds its walls, roof, sign, glows and snow caps from the box. Its cost is a few hundred static
   vertices, once, and a row of numbers a frame while it's in reach.

A prop that never moves is a `PROPS` entry; the scene takes it. Something that moves (a cart, a pet, a ride) is a **figure**: an anchor
and a picture, drawn in the stream like a boss. Weather or a screen-wide effect is a shader with its numbers as uniforms, never a loop
over its pieces on the CPU. Pictures the device makes still go through the picture service; nothing makes a canvas inside a frame.

## 3. The build order: small PRs

Each: one Opus helper at effort high, a day or less, shippable alone, **targeted lane** (logic in the town's drawing; the PR's e2e run
picks the town's 21 specs). Each measured before → after with the pass's script at **1360 x 948, DPR 2, CPU 1x, 2x and 4x, day and
night** (interleaved A/B, medians of 3), plus the town's `@perf` specs (`e2e/perf.spec.ts`: "Chess Town on a slow phone…", "Chess Town
busy…" both, "Chess Town doubled") and `e2e/town-street-load.spec.ts`. Every PR's guards: stills against stills (0 changed pixels beyond
float32 rounding, except the named changes), `town-street-render`, `town-rows`, `town-street`, `town-tags`, `town-controls` specs, and
`?scene=cpu` drawing the old way.

| PR | What changes | Files | Risk | Expected (ours, 4x) |
| --- | --- | --- | --- | --- |
| **0. The GPU meter** (half a day; can run beside PR 1) | The frame report records the GPU: a `fenceSync` after each frame, checked at the next (WebGL 2, every browser: "GPU still busy as the next frame starts", a count), and `EXT_disjoint_timer_query_webgl2` where the browser offers it (GPU ms a frame). One line on the panel. The measuring script takes `dpr=`. | `frame-report.ts`, `frame-report-panel.ts`, `paint-gl.ts` (`frame`, `done`), `scripts/town-render-pass.mjs`, `test/town-frame-report.test.ts` | Low; no pixel; nothing without `?report` | none (the gauge) |
| **1. Walls from the scene** (the foundation) | `scene.ts` and `scene-gl.ts` built; every wall (fronts, sides, backs, sheds', hedges') drawn from its 24 slots with this frame's plan numbers; its cut out of the light layer from the same run. `drawWall`'s strip loop, `drawT` and `coverT` for walls gone (kept under `?scene=cpu`). Glows and signs stay on the CPU path for now. | new `scene.ts`, `scene-gl.ts`; `render.ts` (`drawWall`, `drawBoxFront`, `drawPart`, `drawBoxWhole`); `paint-gl.ts` (`scene`) | Medium: the strip math (`tall`, the near cut, the smoothing switch at 1.5x, the snow caps, the step) must match; night cuts | buildings 4.16 → about 1.6; **−2.5 ms** (−0.5 at 1x) |
| **2. The chips in the WebGL frame; one canvas** (can run beside PR 1) | The edge chips drawn at the frame's end in the GL canvas, exactly `CHIP_LOOK` (their faces are on the atlas); `.town-chips` gone; the hidden buttons and `chipAt` as they are. Eric's OK: Dec 6, "I don't care where that thing goes." The minimap stays as it is (0.13 ms; Eric's Dec 6 rule keeps it). | `render.ts` (`placeChips`, a `drawChips`), `Town.tsx` (the chips' canvas), specs that read the chips' canvas | Low to medium: the chips' look and taps | chips 2.18 → about 0.3; **−1.9 ms**, plus the browser's raster and blend of a window-size canvas each walking frame (not in "ours") |
| **3. Roofs and signs from the scene** | Roof faces (whole, or their halves along the diagonal) and the quarter's light step blend (the second pass) from slots; each sign's lettering one picture laid on its wall's slots, continuous. Glows of walls move with them. | `scene.ts`, `scene-gl.ts`; `render.ts` (`drawRoof`, `drawHalf`, `writeSignT`, `writeSign`, `lightT`) | Medium: the halves and the blend; the signs' look (a named change, stills to Eric) | buildings about 1.6 → 0.5; **−1.1 ms** |
| **4. The plan's leftovers** | Items in reach as typed arrays with their anchors made once (`place` no longer branches per kind for what stands still); only items on screen sorted, by insertion from last frame's order (nearly sorted while walking; stable, as now); `nearCut` over that list. Checked: the same order as `sortFarFirst` every frame of the walk (old and new side by side, as the pass checked `planBox`). | `render.ts` (`drawThings`, `place`, `nearCut`, `sortFarFirst`) | Low to medium: an order change shows as a wrong overlap | plan 4.64 → about 2.5; **−2.1 ms** |
| **5. Props from the scene** | Trees, lamps, benches, bushes, beds, hedges' tops and sides, the statues' pedestals: parts with their fades (`edgeFade`, `nearFade`, the rows' sight) as per-part numbers; lamps' glows with them. The park's boards stay on the CPU (their lift is searched per frame, `tableLift`, and their pieces move). | `scene.ts`; `render.ts` (`drawProp`, `hedgeTop`, `sideHedge`) | Medium: fades and the rows' culling of props | props 2.69 → about 1.2; **−1.5 ms** |
| **6. The ground's leftovers** | The horizon's haze (ten bands, a function of the distance to the rim) and the rim's edge in `ground-gl.ts`'s shader: no stencil clip, no strips. | `ground-gl.ts`; `render.ts` (`drawGround`, `drawHorizonHaze`, `clipToGround`) | Medium: the haze's look (stills) | ground 2.16 → about 1.2; **−1.0 ms** |
| **7. Snow on the GPU, and the clean-up** | Flakes made once; position from time, sway and the camera's accumulated turn in the shader; a flake back at the top takes its new place from a hash of its number and its round (a named change). Then the old CPU paths, `?scene=cpu` and `?ground=cpu`, deleted; the area page. | `snow.ts`, `scene-gl.ts` or its own small shader; `render.ts`; `docs/areas/town-square.md` | Low to medium: tests that hold frames and read the flakes (Nov 30's pixel-ratio round trip) | lights 1.76 → about 0.15; **−1.6 ms** |

Total, estimated: **22 → about 10 ms at 4x; 9.3 → about 4.5 at 2x**. On Eric's battery that should put ours near 4 ms, under a quarter of
a 60 Hz frame. PRs 1 and 2 can run side by side (two Opus at high, the rule allows it); 0 beside either. After 1, the rest are
independent enough to run two at a time, merging in order (they share `render.ts`).

**Not planned, on purpose:** a depth buffer (above); the park's boards on the GPU (their per-frame lift search; about 1 ms at 4x, later
if the meter says so); a one-quad ellipse for shadows and marks (changes their edge); the bake and loading (done Nov 28 to 29).
**Not this plan's to fix:** "you can see through buildings when you run around" is a sort or cut bug in today's plan; the engine keeps
the same order, so it neither fixes nor adds it. It stays the pass's follow-up.

## 4. What we can't measure here, and how Eric checks it

- **The GPU.** Software WebGL here; its time is mostly the headless readback. No battery clocks either: CPU 2x and 4x stand in for them.
- **Eric's check, once PR 0 is merged (about two minutes, on battery):**
  1. Open `hunchess.com/town?report`, walk for 30 seconds, press **Done**, send a screenshot of the panel.
  2. Open `hunchess.com/town?report&msaa=0&dpr=1.5`, do the same.
  The panel's new line reads "GPU: N ms a frame, still busy at the next frame in P% of frames" (or "GPU time: not offered by this
  browser", with the count still shown). If P is high in (1) and low in (2), the GPU is a limit on his laptop and the director brings the
  pass's switches to computers by default (Eric's call, already invited). If P is low in both, the CPU PRs above are the whole answer.
  The same two runs after PR 4 and after PR 7 show the gain on his own machine.

## Calls made (each with its reason)

- **Painter's order kept, no depth buffer:** the same pixels and fades; the sort is cheap.
- **The CPU keeps the per-box plan; the GPU builds the strips:** one copy of the camera's math, exact inputs, the tests' hooks unchanged.
- **The old path behind `?scene=cpu` until the last PR:** the comparison and the rollback in one switch, as the ground's move did.
- **The minimap stays:** 0.13 ms at 4x, and Eric's Dec 6 rule keeps it. The park's boards stay on the CPU.
- **Measured at DPR 2** (the brief's window): the pass's script ran computers at DPR 1; PR 0 adds the `dpr=` argument.
- **Two visible changes, named:** continuous sign lettering (asked for by Eric) and the snowflakes' re-entry places.
