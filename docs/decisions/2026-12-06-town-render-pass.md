# The town's render pass: neon's 11 findings, measured (Dec 6, 2026)

Eric, Dec 6 (20:35): every one of neon's 11 findings (`notes/town-render-neon.md` on `claude/director-notes`, a review read from the code
at d80a2b7b, never measured) looked at and fixed where real, now, with no pixel changes for players; the pixel changes only as switches
for him to try. Brief: `notes/briefs/town-render-pass.md`. Area page: [world-engine.md](../areas/world-engine.md), "Render pass (Dec 6)".

## How it was measured

- `scripts/town-render-pass.mjs`: one walk of e2e/perf.spec.ts's route under `?report` on a slowed phone (Playwright's iPhone 13, CPU
  4x) and a 1360 x 948 window (CPU 2x), by day and at night, plus one browser-wide Chrome trace per setup (the GPU process's busy time,
  Layerize, UpdateLayers, Paint, Commit, GC). **Before and after taken in turn, run by run** (three pairs, medians): this machine's speed
  drifted by about 20% over an hour (a second baseline an hour after the first read our frame 15.0 ms, not 17.9), so runs an hour apart
  don't compare. The town is opened at `/town?sky=…`: from home's button the address
  becomes `/town` and `?sky` is lost, so the town takes the clock's sky (perf.spec's "Chess Town doubled" opens it that way, so its
  `sky=day` has never held; noted, not changed here).
- **This runner's GPU is software (SwiftShader), with 4x multisampling** (the context asks for it and gets it here). The GPU process's
  time, 63 to 86 ms a frame, is what sets the frame rate here (8 to 12 fps), so the frame-rate columns move with the GPU-side fixes,
  and "our frame" (`__townReport`'s parts but the time outside our code) moves with the CPU-side ones. A real GPU's costs aren't seen here.
- `scripts/town-render-stills.mjs`: stills of five spots (day, night, the park with a crowd, snow, east at night) on each size, on the
  page's fake clock, compared where two runs of the base build agree (93.7 to 99.5% of each still; the walkers, the bosses, the fountain
  and the clouds move on their own from run to run).

## What was real and what changed

The table of numbers is in the PR body (`notes/pr-body-town-render-pass.md` on the branch). Each fix changes no pixel of the still scene.

1. **The vertex buffer written at 0 by every draw: real, fixed.** Each draw's vertices now go after the last one's; when the next won't
   fit, the buffer is orphaned (`bufferData`) and writing starts at 0 (`paint-gl.ts` `vboRoom`). **`alpha: true` on an opaque canvas:
   real, but a pixel change here**: without alpha, Chromium composites the canvas another way (on the phone, where the 2x canvas is
   scaled to the 3x screen, about one pixel in five came out a level off). It's the `?opaque` switch.
2. **The chips' and the minimap's canvases over the WebGL one: real, not built.** Their cost is in the table (the chips' part of our
   frame, the compositor's time). Drawn in the town's canvas the chips would lie under the minimap and the first-time hint, where round 3
   kept them over (`2026-12-06-town-stutter-round3.md`), and on a 3x phone they'd be drawn at the world's 2x: a look change, for the
   director and Eric. The small map's own canvas is about 0.2 ms of the slowed phone's frame.
3. **The ground's bytes worked out and compared every frame: real, fixed (a).** Worked out only when the sight lines change (`seenKey`),
   uploaded by a counter (`sqGen`). (b), half the grid behind the camera, and (c), an analytic ground: not done. The vertex shader
   already throws those squares out, and a GPU runs 34,000 such vertices in a fraction of a millisecond; on this runner the ground is
   not where the GPU time goes.
4. **The ellipses' cosines and sines: real, fixed exactly.** A whole turn from 0 (the foot shadows, the marks) reads them from a table
   made once per number of steps, the same numbers. A one-quad ellipse would change the shadows' edges: not done.
5. **`setView` worked out every frame: real, fixed.** It's keyed on the zoom step the street town's camera sets were made at.
6. **Each box's world points and normals worked out every frame: real, fixed** (`boxes.ts` `preOf`: the roof faces' corners, middles and
   normals and the walls' feet, once a box). The affine solved twice and the strip ends: real, about 0.06 ms of the slowed phone's frame,
   left.
7. **Garbage: partly fixed.** The frame's picture asks no longer make a closure each when the picture is there (`PictureService.touch`;
   the pieces, tags, names, signs, pawns, looks and the clock). Left, each small or a pixel change: the table ring's color strings (two a
   waiting table a frame; the exact fix rounds differently), the stools (about 0.15 ms), one snowflake picture and the boards' grid from
   four corners (both change pixels), a direct `drawImage` (structural item 2).
8. **Every draw of a frame in the soft build of the shader: real, fixed.** A flush draws the soft build only from its first soft draw to
   its last; what's before and after takes the least build that draws it (the same code for each mode, so the same pixels). With 1, the
   GPU process 4 to 6% less a frame here. A build without snow: not done (a branch on a uniform, cheap on a GPU).
9. **The night's light layers: real, fixed in part.** Each frame clears its layer whole (`gl.clear`, `PaintLayer.clear`), so a tiled GPU
   needn't load it from memory, and a picture drawn after the lights is checked against their union before their list. Not measurable
   here (the lights' part didn't move: software WebGL clears in memory either way, and at night the union covers most of the screen);
   kept as it changes no pixel and isn't slower. The second layer stays: it lets one frame's lights be drawn while the last frame's are
   still read. Half resolution changes pixels: `?lighthalf`.
10. **The haze clipped to the ground a second time: real, fixed** (drawn inside the ground's clip). Its ten lines are already strips of
    quads.
11. **A home's tap read its pixel back: real, fixed** (its mask is made on the loading screen, as the park things' are). The walk's
    search queue is one array made once (the result still a new array a walk). `keepApart` is 0.03 ms of the slowed phone's frame and
    sorting only what's drawn would save less than 0.3: left. `data-you` is written only when your square changes, nothing styles by it
    and the tests read it: not real.

## Pixel changes: switches only

`?opaque`, `?msaa=0`, `?dpr=1.5`, `?lighthalf` and `?snowcap=N` (test-switches.ts `drawAsked`), each read once as the page opens with the
town's other switches, anyone's (as `?report`), with no effect without it. Their numbers and stills are in the PR body for Eric to decide.

## Calls made

- The second light layer is kept (above), and the ground's grid isn't trimmed (above).
- Section 2's items 2 to 5 (indexed quads, perspective walls, an analytic ground, `fileUp`): none is the biggest remaining cost; the PR
  body says what number would justify each.
