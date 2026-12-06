# Chess Town render pass: neon's report (Dec 6, from Eric's chat), at commit d80a2b7b

Read statically from `notes/` brief + code zip (33 of 34 files; **Town.tsx was not readable**, so anything about it is inferred and must be
checked). **No live measuring:** every cost below is from reading the code. Measure each fix before keeping it.

## 1. Ranked findings (no pixel change claimed)

1. **paint-gl.ts: mid-frame VBO overwrites at offset 0, and `alpha: true`.** One shared VBO (`this.vbo`, ≥1 MB); every `flush()` and
   `stencil()` does `bufferSubData(ARRAY_BUFFER, 0, …)`, 4 to 6+ times a walking frame, overwriting a range an in-flight draw still reads
   (driver stall or buffer ghosting). `painterGL()` asks `{ alpha: true, premultipliedAlpha: true }` though the canvas is fully opaque, so
   the compositor blends it every frame. Fix: a 3-VBO ring or one orphan per frame (`bufferData(…, STREAM_DRAW)`), append linearly
   (`drawArrays(TRIANGLES, baseVertex, n)`); `alpha: false` (clearColor matching `.town-box` `#bfe3f3`). Prime suspect for the ~17 ms
   "stall outside our code". Risk low (check `pixels()` readback and clearColor in town specs).
2. **Two 2D canvases composited over the WebGL canvas every walking frame.** `.town-chips` is a full-screen transparent 2D canvas (~18 MB
   at DPR 2, 1280×900) redrawn and re-uploaded whenever a chip moves; `minimap.ts` `MapDot.paint` clears and redraws `.tm-small` on
   every 0.25 px of movement. Fix: draw the 4 edge chips in the WebGL pass at the end of `render.ts` `draw()` (faces are already on the
   atlas: `bossFrames[b].get(0)`, `houseFrames[i].get(0)`), keep the hidden `.town-chip-list` buttons and `chipAt()` taps; optionally the
   small minimap too (base texture once, dot and arrow as shapes): one opaque canvas. Must match `CHIP_LOOK` exactly.
3. **ground-gl.ts: 33,708 vertices a frame (57,132 doubled), each running 4 corner projections; half behind the camera.** Plus `render.ts`
   `groundFrame()` loops all 2,916 squares calling `groundKindAt(k)` every frame, and `GroundGL.draw()` diffs all 2,916 bytes and calls
   `pixelStorei` every frame. Fix: (a) precompute `baseSq` once, a `sqGen` counter bumped only when `seenKey` changes, skip the diff,
   `pixelStorei` only when uploading; (b) center the grid forward along the heading and bound depth to `ceil(rim + back) + 4` (~half the
   vertices); (c) structural: an analytic ground shader (section 2).
4. **Foot shadows and trails tessellated as 45 to 65-vertex polygons per ellipse** (`GLCtx.ellipse`, step from `acos(1 - 0.2/r)` in device
   px), 2 per figure plus trail drops: thousands of cos/sin and 0.4 to 1 MB of vertices a frame in a busy town. Fix: a 1-quad ellipse
   (shader mode or a baked oval on the atlas); or, for exact parity, a precomputed unit-circle table.
5. **camera.ts `setView()`'s early return never fires in the street town** (`sets` is always `STREET_CAMS`), so every frame reruns a
   108-step and a 65-step `proj()` loop with 130 sin/cos. Fix: key on (W, H, zoom, mag, ox, oy) and skip `stepCams` + `setView` when
   unchanged; precompute the 65 rim angles.
6. **Static building geometry recomputed every walking frame** (`boxes.ts` `planBox`, `planWall`, `boxPoint` ~4,000×, `worldNormal`
   ~1,000×, `geomOf` WeakMap twice, `wholeFits()` solves `affine()` and `drawRoof()` solves it again; `drawWall()` calls `wallAt()` twice
   a strip and `P.entry(img)` per strip). Fix: precompute per `BoxInst` (world wall ends and normals, roof corners, centers, normals in
   typed arrays), keep the solved matrix on `FacePlan`, carry strip ends forward, hoist `P.entry`.
7. **Hot-path garbage and the color cache.** `drawRing()` formats unrounded `rgba(…, 0.22*pulse)` strings each frame, flooding
   `GLCtx.colorCache` (cap 4,000) so it flushes every 8 to 30 s; 250 to 550 closures a frame from `svc.ask()` hits (`pieceImg` 32 per
   table, `tagPic`, `lookReady`, `signArt`, `cloudArt`); `tableStates()`/`stoolAt()` allocate and scan O(people × tables), `seated()`
   again in `drawThings()`; park tables project 81 grid points, 64 lifts, 32 pieces and 64 quads each; `drawImage()` goes through
   `polyRoom` → 4× `this.v()` (13 args) → `emitPoly()` → copy even unclipped; snow draws 3 `fillRect`s a flake. Fixes: constant colors with
   `globalAlpha`; a no-allocation `svc.touch` path (closure only on a miss); a static stool lookup and a reused `TableState[]`; an
   unclipped direct-write `drawImage`; one snowflake sprite; interpolate the board grid from 4 corners.
8. **The whole scene runs the heavy shader (`progs[2]`)** because far-band `M_SOFTIMG` draws go into `main` first; snow adds 4 more
   texture fetches a pixel. Fix: flush `main` when leaving the far band so the rest runs `progs[1]`; a variant without `snowGlsl` when snow is off.
9. **Night lights:** two full-resolution FBOs (~36 MB), cleared by `clearRect` quads, not `gl.clear` (tile GPUs then load the old
   buffer from memory); `cover()`/`coverT()` scan every lit box for every thing drawn. Fix: one FBO cleared with `gl.clear`; a union
   bounding box (or the 64 px tile mask) to reject in O(1).
10. **`drawHorizonHaze()` clips to the ground again** right after `drawGround()` did (rim path and fan rebuilt, an extra flush), and strokes
    10 64-segment polylines (1,280 triangles, ~1,920 sqrt). Fix: one shared clip; the haze bands as plain quad strips.
11. **Spikes:** `houseHit()` reads pixels uncached (`getImageData`, and `gl.readPixels` once `baked.release()` freed the PNG) on a home
    tap (audit pass 3 item 40, still open); `world.ts` `keepApart()` O(N²) a frame, `stepsFrom()`/`findPath()` allocate full-map typed
    arrays and queues on every roam (item 42); `sortFarFirst` sorts off items too; `cv.dataset.you` written about 11 times a second while
    walking (check whether only tests read it). Fixes: house masks built in `plan()` like `propMask()`; scratch arrays with generation
    stamps; skip `keepApart` unless a goal changed; sort only the on items; gate the dataset writes.

## 2. Structural (rough size)
1. One canvas: chips and the minimap in WebGL, `alpha: false` (1 to 2 days).
2. Indexed quads (a static `Uint16Array` index buffer, 4 vertices a quad) and a 24-byte vertex for the common shaders (~1 day).
3. Walls and roofs as one perspective-correct quad each (projective UVs) instead of affine strips and `halves()` splits (1 to 2 days;
   sub-pixel differences, check stills).
4. An analytic ground shader: one screen quad, ray against the curved ground per pixel (~1 day).
5. `fileUp()`: `UNPACK_SKIP_ROWS` / `UNPACK_ROW_LENGTH` or `createImageBitmap` instead of copying strips through a 2D canvas (half a day).

## 3. Pixel changes (Eric decides)
1. No 4× MSAA on phones (`antialias: false`): the biggest GPU and battery cost; angled solid edges lose smoothing.
2. Phone DPR capped at 1.5 instead of 2: 44% fewer pixels; slightly softer text on 3× screens.
3. Night light layer at half resolution: 4× less fill; glows already soft.
4. Fewer snow-cap texture fetches (5 → 1 or 2): nearly identical caps.
