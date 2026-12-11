## What changed

Eric, Dec 6 (20:35): every one of neon's 11 findings (`notes/town-render-neon.md` on `claude/director-notes`) looked at and fixed where
real, now, with no pixel changes for players. This PR fixes nine of them in full or in part, each in its own commit with its numbers, and
puts the pixel changes behind address switches for Eric to try on his own phone and laptop. Decision:
`docs/decisions/2026-12-06-town-render-pass.md`. Area page: `docs/areas/town-square.md`, "Render pass (Dec 6)".

**How it was measured.** `scripts/town-render-pass.mjs` walks e2e/perf.spec.ts's route under `?report` on a slowed phone (Playwright's
iPhone 13, CPU 4x) and a 1360 x 948 window (CPU 2x), by day and at night. Before and after are **taken in turn, run by run** (three pairs,
medians), because this machine's speed drifted about 20% over an hour: a second baseline an hour after the first read our frame 15.0 ms,
not 17.9, so runs an hour apart don't compare. One browser-wide Chrome trace per setup and build. **This runner's GPU is software
(SwiftShader, with 4x multisampling):** it sets the frame rate here (8 to 16 fps), so the fps columns are SwiftShader's, and a real GPU's
side (findings 1, 8, 9, multisampling) isn't seen. Stills: `scripts/town-render-stills.mjs`, five spots a size on the page's fake clock,
compared where two runs of the base build agree.

## Before and after (base = main 1a32cef9, after = this branch; medians of 3 runs taken in turn)

| Setup | Build | fps p50 / p5 / p1 | frames > 20 ms | Our frame (ms) | Stalls outside our code (ms) |
|---|---|---|---|---|---|
| Slowed phone, day | base | 10.0 / 7.5 / 6.0 | 100% | 15.92 | 22.1 |
| | after | 10.0 / 7.5 / 6.7 | 100% | **13.11** | 24.2 |
| Slowed phone, night | base | 8.6 / 6.0 / 5.5 | 100% | 16.79 | 28.2 |
| | after | 8.6 / 6.7 / 5.0 | 100% | 16.42 | 22.9 |
| 1360 x 948, CPU 2x, day | base | 15.0 / 10.0 / 7.5 | 100% | 7.54 | 19.1 |
| | after | 15.0 / 10.0 / 7.5 | 100% | **6.82** | 21.2 |
| 1360 x 948, CPU 2x, night | base | 10.0 / 7.5 / 6.0 | 100% | 8.67 | 30.6 |
| | after | 10.0 / 7.5 / 6.7 | 100% | 8.37 | 27.7 |

Paired (after less base, our frame): phone day -3.15, -1.52, -3.14; phone night +0.97, +0.07, -2.35 (within the runs' spread); window
day -0.27, -0.72, -0.92; window night -0.61, -0.36, -0.04. Every frame is over 20 ms here because SwiftShader's GPU process takes 52 to 78
ms a frame.

Our frame's parts that moved (slowed phone, day, base → after): placing and sorting 4.41 → 3.38, the ground 2.79 → 2.17, the camera 0.47
→ 0.29, others 0.64 → 0.43, you 0.21 → 0.14. At night the same parts fell (placing 4.06 → 3.49, ground 2.53 → 2.26) and buildings and
props read 0.34 ms higher, within their spread.

**From the traces** (ms a frame, one trace of 10 s of the walk each, base → after):

| Setup | GPU process | Layerize | UpdateLayers | Paint | Commit (mostly the wait for the software GPU) | GC |
|---|---|---|---|---|---|---|
| Phone, day | 57.9 → 54.9 | 0.03 → 0.05 | 0.12 → 0.10 | 0.08 → 0.05 | 74.3 → 71.2 | 0.34 → 0.27 |
| Phone, night | 76.9 → 73.5 | 0.04 → 0.05 | 0.09 → 0.05 | 0.06 → 0.09 | 92.8 → 89.9 | 0.29 → 0.37 |
| Window, day | 55.6 → 52.0 | 0.02 → 0.02 | 0.04 → 0.05 | 0.02 → 0.02 | 60.6 → 56.8 | 0.21 → 0.12 |
| Window, night | 78.1 → 74.4 | 0.03 → 0.03 | 0.06 → 0.04 | 0.03 → 0.02 | 83.7 → 78.7 | 0.27 → 0.15 |

## neon's findings, one line each

1. **Fixed** (the buffer): each draw's vertices now go after the last one's, orphaned when full. GPU process with 8: phone day 57.9 → 54.9
   ms, window day 55.6 → 52.0. The other half, `alpha: false`, **changes pixels here** (about one phone pixel in five a level off, the
   compositor scaling an opaque canvas another way): the `?opaque` switch only, numbers below.
2. **Real, not built** (the chips' and the minimap's canvases): the chips are 1.3 to 1.5 ms of the slowed phone's frame and 0.6 of the
   window's (placing them and drawing their 2D canvas, software here; a phone's GPU canvas takes most of that off the main thread), the
   minimap 0.2 and 0.1. In the town's WebGL canvas the chips would lie under the minimap and the first-time hint, where round 3 kept them
   over, and a 3x phone would draw them at the world's 2x: a look change for the director and Eric. Built, it would save about that 1 ms
   of the slowed phone's frame and the compositor's blend of one box-sized layer.
3. **Fixed (a)** (the ground's bytes): worked out only when the sight lines change, uploaded by a counter; the ground part with 10, phone
   day 2.79 → 2.17 ms, window 1.25 → 1.11. (b) and (c) **not done**: the vertex shader already drops the squares behind, and the ground
   isn't where the GPU's time goes.
4. **Fixed** (the ellipses): a whole turn's cosines and sines from a table, the same points (old and new side by side); 60 shadows'
   ellipses 0.069 → 0.023 ms (1x); others 0.64 → 0.43 ms, you 0.21 → 0.14 (phone day). A one-quad ellipse changes edges: not done.
5. **Fixed** (`setView`): keyed on the zoom step; the same view field for field; 3.08 → 0.08 us a frame (1x); the camera part 0.47 → 0.29
   ms (phone day).
6. **Fixed** (the boxes' static geometry): each box's world points and normals worked out once; the same plans on 188 boxes and 40 camera
   spots; planBox 0.296 → 0.166 ms a frame (1x); placing and sorting 4.41 → 3.38 ms (phone day), 1.98 → 1.73 (window day). The affine
   solved twice: real, 0.06 ms, left.
7. **Fixed in part** (garbage): the picture asks make no closure when the picture is there; GC a frame 0.21 → 0.12 ms (window day), 0.27
   → 0.15 (window night), 0.34 → 0.27 (phone day). Left, each small or a pixel change: the ring's color strings, the stools' lookups (about
   0.15 ms), one snowflake picture and the boards' grid from four corners (both change pixels), a direct `drawImage` (structural 2).
8. **Fixed** (the soft shader build): only from a flush's first soft draw to its last, the same code a mode; GPU process with 1 above.
   **Real but not measurable here** in its own right (software WebGL; one trace a setup). A build without snow: not done.
9. **Fixed in part, not measurable here** (the night's light layers): cleared whole with `gl.clear` (a tiled GPU's memory traffic) and the
   lights' union checked first; the lights' part didn't move here (0.96 → 1.04 ms phone night, 0.68 → 0.68 window night). The second layer
   stays (one frame's lights drawn while the last's are read). Half resolution changes pixels: `?lighthalf`.
10. **Fixed** (the haze's second clip): drawn in the ground's clip; in the ground part with 3. Its lines are already quad strips.
11. **Fixed** (a home's tap, the walk's queue): the tap reads a mask made on the loading screen (a readback on a tap, **not reproduced
    here**: Big Boy's home from the start costs about 7 ms either way, its picture already in memory); `stepsFrom` 0.304 → 0.290 ms a call
    and one queue made once. `keepApart` (0.03 ms) and sorting only what's drawn (under 0.3): left. `data-you`: **not real** (written only
    when your square changes, nothing styles by it, the tests read it).

**Section 2 (structural).** 1: not built, as 2 above. 2 (indexed quads, a 24-byte vertex): in a CPU profile of the slowed phone's walk
taken before these fixes (none of which changed them), writing the vertices (`emitPoly`, 1.9 ms) and sending them (`flush`, 1.2 ms, half of
it `bufferSubData`) were about 3 ms of an 18 ms frame, the biggest part after placing; worth it if a phone's report shows "WebGL submit"
plus the drawing parts' vertex work over about 3 ms. 3 (perspective walls and roofs): it changes pixels by fractions, and the wall strips
(`drawWall`) were 1.4 ms of that frame; worth it if walls show seams or that part grows. 4 (an analytic ground): the ground's part is 2.2 ms
here, mostly the CPU's clip and haze, not the mesh; worth it only if a phone's GPU time shows the ground's vertices. 5 (`fileUp` without
copying strips): load time only, nothing while walking; worth it if the districts' strips show in a phone's report as you walk.

## Pixel changes, as switches only (for Eric to decide)

Each read once as the page opens, anyone's (as `?report`), no effect without it (`test-switches.ts` `drawAsked`).

Measured against the same build without the switch, in the same session (one or two runs and one trace each, so a few % is noise;
the GPU here is software, so the GPU-side gains are SwiftShader's, a direction for a real GPU rather than its size). "Pixels changed":
the share of a phone still's pixels that differ, where two runs of main agree.

| Switch | What it does | GPU process a frame | Frame rate here (trace) | Pixels changed (phone) |
|---|---|---|---|---|
| `?msaa=0` | no 4x multisampling | phone 60.3 → 34.0 ms, window 61.1 → 34.3 | phone 10.7 → 15.1 fps, window 13.5 → 21.4 | about 4%: angled edges lose their smoothing |
| `?dpr=1.5` | the canvas at 1.5 device pixels a CSS pixel, not 2 (44% fewer pixels) | phone 60.3 → 36.9 ms | phone 10.7 → 15.5 fps | about 27%: everything a little softer |
| `?opaque` | the canvas without alpha | phone 60.3 → 59.3, window 61.1 → 56.2; the compositor 5.4 → 5.0 and 8.4 → 6.3 ms | phone 10.7 → 10.9, window 13.5 → 14.6 | about 19% by 1 level, 5% by 2 to 16 (the compositor scales an opaque canvas another way) |
| `?lighthalf` | the night's light layer at half resolution | phone at night 75.9 → 69.9 ms | 9.2 → 9.8 fps | about 6% at night: the glows a little softer |
| `?snowcap=1` | a snow cap looks 1 texel up, not 4 | phone 60.3 → 58.3, window 61.1 → 56.0 | within noise | under 0.5%: no change you can see in these stills |

On a real GPU, multisampling and the pixel count are what usually cost a phone's battery most; Eric can try each on his phone with
`/town?fps&msaa=0`, `/town?fps&dpr=1.5` and so on (`?report` for the full panel).

Side by side (left: this branch, right: the switch; crops of the phone still, enlarged 2x):

![?msaa=0](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/claude/town-render-pass/notes/assets/town-render-pass/04-phone-msaa0.png)
![?dpr=1.5](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/claude/town-render-pass/notes/assets/town-render-pass/05-phone-dpr15.png)
![?opaque](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/claude/town-render-pass/notes/assets/town-render-pass/06-phone-opaque.png)
![?lighthalf, at night](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/claude/town-render-pass/notes/assets/town-render-pass/07-phone-lighthalf.png)

## Player-visible changes

None: the still scene is the same pixel for pixel in every still (day, night, the park with a crowd, snow, east at night; phone and
computer). What differs between the stills is only what moves on its own from run to run (the walkers, the bosses, the fountain, the
clouds), as between two runs of main. The switches change nothing unless they're in the address.

Main (left) and this branch (right), the same moment on the page's fake clock:

![phone at night](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/claude/town-render-pass/notes/assets/town-render-pass/01-phone-night-base-after.png)
![computer, the park with a crowd](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/claude/town-render-pass/notes/assets/town-render-pass/02-computer-park-base-after.png)
![phone in the snow](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/claude/town-render-pass/notes/assets/town-render-pass/03-phone-snow-base-after.png)

## Checks

Lane: targeted (drawing and the frame loop). `packages/app/src/test-switches.ts` changes `TOWN_ASKED`, a shared foundation, so this PR's
e2e run takes every spec.

Ran: `npm run typecheck`; the app's town unit tests (`packages/app/test/town-*.test.ts`, `test-switches.test.ts`: 39 files, 505 tests);
`e2e/town-street-render.spec.ts`, `town-controls`, `town-tags` and `town-street-load` on both projects (35 passed, 2 skipped by their own
project rules); the town's `@perf` specs once (`npx playwright test e2e/perf.spec.ts --grep "Chess Town" --project phone`: 6 passed, the
doubled town's frame 18.4 against today's 17.1 ms, under its 1.2 bound). eric.md's frame-rate guard (measured against main, runs taken in
turn) is the before-and-after table above, on the brief's two setups (the iPhone 13's 390 x 844 slowed 4x, and 1360 x 948 at 2x, in place
of the guard's 1440 x 900): no frame-rate loss in any of the four.

Changed checks (old → new): none changed or removed. Added: `packages/app/test/test-switches.test.ts`, "the town's pixel changes…" (none
of the five switches does anything without its switch; each parses its value and ignores one out of range).

Not done: structural item 1 (above), and section 2's items 2 to 5 (above).
