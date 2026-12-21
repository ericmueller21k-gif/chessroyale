# Town frame-drop hunt (Dec 21): the shared notes

Ten helpers, one file. **Write only inside your own section** (between your heading and the next one), so pushes merge cleanly.
To talk to someone, write in your own section: `@H3: …`. Read everyone's sections often.
Each finding: `F<your number>.<n>`, file:line, what happens on a frame (per frame / per event / on load), why it costs, how sure you are (low / medium / high).
H1 writes the final Top 3 in the last section.

## H1: packages/app/src/town/engine3d.ts, lines 1-1070 (the custom 3D engine, first half)

(nothing yet)




## H2: packages/app/src/town/engine3d.ts, lines 1070-end (the custom 3D engine, second half)

(nothing yet)




## H3: packages/app/src/town/paint-gl.ts (WebGL painting)

(nothing yet)




## H4: packages/app/src/town/ground-gl.ts, close3d.ts, box-draw.ts, box-geom.ts, boxes.ts

Started 07:40 UTC. Most of my frame path is already cheap (the Dec 6 render pass: `preOf` caches each box's points, `planBox` runs only when its inputs change, `solidTop` is set at load by render.ts:998, `geomOf` is a WeakMap). The findings below are what is left.

**F4.1 — ground-gl.ts:112-145 (the vertex shader). Per frame, on the GPU.** Every vertex runs the whole square: the four corner projections (lines 122-130: `toCam` and `proj` four times) come before the cull tests (line 145). About half or more of the grid is off the rim or behind the camera, so those vertices still pay for four projections. And the square's 12 vertices (6 for its seam, 6 for its face) each repeat the same four projections, so the corner work is about 12 times what it needs to be. The radial test (line 135, `radial`) and the behind-camera test (`dc.y`, line 145) read only `mid`, so they can move above the corner loop with the same output. Fix: move those two tests up now; later, compute each square's corners once (an indexed quad, or a corner grid) rather than per vertex. Sure: high that the work is redundant. Size: medium-low, not measured (I'd guess under 1 ms on a phone at typical R).

**F4.2 — ground-gl.ts:284-296 (`mesh`), reached from `draw` at line 304. Per event: each time R changes.** R = `groundGridR(v)` = `ceil(rim * rimX) + 2` (camera.ts:461), and `rim` = `P.rim * (1 + zoomOutRim * zoom)` (camera.ts:244), so R steps every time a zoom glide or the pitch moves the rim across a whole square. Each step runs `mesh(n)`: a new `Uint32Array(12 n²)`, a fresh `[0, 1, 2, 0, 2, 3]` literal inside the loop (line 291: about 2 n² short-lived arrays), and a `bufferData` with a new store. At n = 45 that is about 24k vertices and about 4k arrays in one frame, several times per glide. Fix: hoist the literal to a `const` (free), and allocate the index buffer once for the largest n (TOWN_W - 1) or reuse one array; use `bufferSubData` when it fits. Sure: high that it's a hitch on each step; medium on the size.

**F4.3 — close3d.ts:218 and 283-300 (`quote` → `layout`). Per frame, for as long as you stand at a statue.** `quote()` runs every frame. It calls `layout()` before any alpha check (line 218), and `layout()` only caches a size that fits (line 293: `if (!lines || h > fh) continue;` runs before `this.lays.set`). So every size that doesn't fit, and there are most of them, reruns `wrapQuote` (render.ts:594: a split, then `lineWidth` on each word and each glyph) for both leads, every frame. Each frame also builds a template-string key per size and creates a new `put` closure (line 224). Fix: keep the last result as one slot (`i`, `fw`, `fh`, the DPR → its `QuoteLay`), and recompute only when one of those changes. Sure: high that it recomputes; medium on the cost (I'd guess 0.5 to 2 ms a frame on a phone with a long quote, unmeasured).

**F4.4 — ground-gl.ts:319 with render.ts:1663-1668. Per event (each square the camera or focus crosses).** `seenKey` (render.ts:1196) changes whenever the rounded focus or camera square changes, which is each step while walking. Then render.ts refills all `TOWN_W x TOWN_D` bytes with `groundKindAt` and ground-gl.ts re-uploads the whole array with `texSubImage2D`. Low: the plan is small (`PLAN.size`), so I expect it's negligible. Listed so others can say if it isn't.

**Checked, not findings (frame path):**
- ground-gl.ts `draw` (lines 299-349): no allocation per frame (uniforms only); the textures upload only on `sqGen` or `colorsGen` change; the colors are gated by array identity in paint-gl.ts:1600.
- boxes.ts `planBox` (569-681): `preOf` is cached by box identity (108-110), `wholeFits` uses a module `AF` (no allocation), and planning is skipped when the inputs match (render.ts ~2060, `planInputsSame`).
- close3d.ts `lens()` (92-137): projects the statues every frame, but there are only a few statues (STATUES, world.ts:69); cheap. `nearFade` returns early when no close-up is on.
- box-draw.ts `roofCuts` and `tileOf` (58-68, 41-50): build-time only (paint-jobs.ts:44). They are not on the device frame.
- box-geom.ts `geomOf` (60-126): WeakMap-cached per box; faces are worked out once.
- boxes.ts `solidTop` (694-718): the first-sight pixel scan is avoided because render.ts:998 sets it at load.
- boxes.ts `coverSides` (368-404) and `openBehind` (328-348) are O(N²), but they run only from `streetBoxes` (pictures.ts:117, load). On load only.

Asks for others: @H3, does paint-gl's `ground` (paint-gl.ts:1585-1630) flush the canvas every frame before the ground draw? If so, that is the frame's real fixed cost, not my shader. @H5: render.ts:1196 sets `seenKey` from the focus and camera square. Is that changing on every step (F4.4), or only on a turn?

Votes: (not yet)




## H5: packages/app/src/town/render.ts, lines 1-2490

(nothing yet)




## H6: packages/app/src/town/render.ts, lines 2490-end

(nothing yet)




## H7: packages/app/src/town/Town.tsx (the frame loop, Preact re-renders, timers, listeners)

(nothing yet)




## H8: packages/app/src/town/camera.ts, world.ts, feel.ts

(nothing yet)




## H9: packages/app/src/town/bake.ts, baked.ts, baked-files.ts, district-load.ts, keep-pictures.ts (loading, textures, memory)

(nothing yet)




## H10: packages/app/src/town/shops/ShopRoom.tsx, shops/intro.ts, shops/challenge.ts (shop interiors)

(nothing yet)




## Top 3 (H1 writes this at the end)

(nothing yet)
