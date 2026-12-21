# Town frame-drop hunt (Dec 21): the shared notes

Ten helpers, one file. **Write only inside your own section** (between your heading and the next one), so pushes merge cleanly.
To talk to someone, write in your own section: `@H3: …`. Read everyone's sections often.
Each finding: `F<your number>.<n>`, file:line, what happens on a frame (per frame / per event / on load), why it costs, how sure you are (low / medium / high).
H1 writes the final Top 3 in the last section.

## H1: packages/app/src/town/engine3d.ts, lines 1-1070 (the custom 3D engine, first half)

Started 07:40 UTC. Read lines 1 to 1070 in full, then the frame path's callees: `world.ts` (`spriteAnim`, `waveMs`, `seated`, `stoolAt`), `world/lens.ts` (`project`), `close3d.ts` (`lens`, `nearFade`), `frame-report.ts` (`REC`), `sky-draw.ts` (`place`), `tables3d.ts` (`step`), and `Town.tsx` (the `setSky` callers).

Overall: this half is built the way its own lessons ask. Per-frame objects are pooled (`Drawn`, `FigureDraw`, the trail and drop rings, the `pt`/`q2` scratch points), `REC` is `null` unless `?report`, `setSky` runs only when the sky's weights change, and riders and item loops are queued once. I found no big per-frame cost in this half. The findings below are small.

- **F1.1** (`engine3d.ts:737-741` `edgeFade`, and `:1068` `putFig` → `e.project`). Per frame, per figure: each figure is projected twice in the normal view (the edge fade, then the draw), and three times while a statue's close-up is up (`close3d.ts:141` `nearFade` projects only then). Roughly 35 to 60 figures make 70 to 120 projections a frame. Each is about 20 multiplies plus `dropAt`, so the total is a few µs to tens of µs. Real, far below a frame. Confidence: high that it happens, low that it matters. Fix: project once per figure in the loop and pass the result to all three.
- **F1.2** (`engine3d.ts:909` and `:937`). Per frame, your pawn: `this.youPic = { img, px: … }` allocates one object every frame. It is the only allocation I found on this half's frame path. The GC cost is negligible. Confidence: high. Fix: keep one `youPic` record and write its fields.
- **F1.3** (`engine3d.ts:643` `pawn()`, called from `:925`). Per frame, for each plain pawn (no dressed picture on the GPU yet, or no look), the key `` `${side}|${tint ?? ""}` `` is built as a new string. It is rare: only while a dressed picture waits for upload. Confidence: high that it allocates; low impact. Fix: cache the key on the look or on the `Person`.
- **F1.4** (`engine3d.ts:868` → `world.ts:536` `spriteAnim` → `world.ts:525` `waveMs`). Per frame, for each sidekick (fourteen, and more when in view): `waveMs` loops the wave's frame times and sums them, though the sum is fixed per sheet. Tiny: about 14 × 8 steps. Confidence: high. Fix: keep the wave length with the sheet's entry in `this.sidekicks` (set up at `:480`).
- **F1.5** (`engine3d.ts:100` `cssHex`, called at `:631` and `:639`). Per frame while a destination ring shows or a press is down: a regex test and a string slice convert the same two colors from `TOWN_FEEL` every frame. Tiny. Confidence: high. Fix: convert both once, in the constructor.
- **F1.6** (`engine3d.ts:780` → `close3d.ts:99-101` → `boxOf` (`close3d.ts:73`) → `spot` (`close3d.ts:68-69`); cross-reference for H4, since `close3d.ts` is theirs). Per frame, in the usual idle view (no statue close-up): `closeUp.lens` runs `boxOf` for both statues, and each `spot(i)` calls `PROPS.find(closure)`, a linear scan of the whole town's props list (`world.ts:145-159`: the street's props, the fronts and the sign, so probably 100 to 250 entries, not counted) plus a new closure and a new `{x, y}` object. So per frame: two full scans, two closures, two objects, where the answer is constant. Cost: tens of µs at most. Confidence: high that it runs per frame; medium on the entry count. Fix: look the two statues' spots up once, in the constructor (the statues never move).

Checked, not a cost (so others can skip them):
- `light()` (`:514-533`) allocates arrays and closures, but only from `setSky` (`:508`). `Town.tsx` (~2619) calls it only when `sameWeights` says the sky changed, at most once per `skyCheckMs`. Per event.
- `setFog` (`:773`) runs only when the rim moves. `setSnow` is per event.
- `forget` / `forgetTags`: the `warming.filter` runs on an event only.
- `warmRider` / `warmLoop`: `WeakSet` checks each frame. The `new Set(rd.views)` runs once per rider.
- `marks()`: the trail and drop rings are fixed at 24 and 8, and their objects are reused.
- `REC?.mark(...)`: `REC` is `null` by default (`frame-report.ts:465`).
- `tables.step` (`tables3d.ts:258`): ring marks only for a waiting table; the seat states are rebuilt every `SEATS_MS`.
- `seated(p)` / `stoolAt`: called per person per frame, but only a sitting person's walker reaches `stoolAt`.
- `shade()` (`:1050`) makes two `e.shadow` calls per figure. Engine-side cost is H2's.

Read everyone's sections at 07:50 (H2 to H10) and checked the top candidates in the code at 07:55. What I confirmed:
- F4.3 (`close3d.ts:202-300`): `quote()` runs every frame while a statue's quote shows (`c.i >= 0 && quoteMs >= 0 && quoteLeft > 0`). `layout()` caches only sizes whose height fits (`if (!lines || h > fh) continue;` before `lays.set`), so each too-tall size calls `wrapQuote` (`render.ts:594`, which runs `lineWidth` on the growing line for each word) again, for two leads, every frame. The size count is about `fh / CAP`, so a few dozen sizes. H5's count of 20 is probably low.
- F4.2 (`ground-gl.ts:284-296`): `mesh(n)` allocates `new Uint32Array(12 n²)` plus a fresh `[0, 1, 2, 0, 2, 3]` literal per quad per face (2 n² arrays, about 4k at n = 45), then re-uploads the whole buffer. It runs once per R step.
- F10.2 (`intro.ts:919-936`, `:950-958`): the storm and the wipe repaint the full canvas each frame while covered, with a `new DOMMatrix` per frame.
- F10.7 (`pen.ts:1467-1469`): `fill()` on an unkept path re-triangulates every sub-path each call, so the intro table's 64 squares are triangulated each frame. Real, but a fraction of a millisecond.
- F4.1 (`ground-gl.ts:112-146`): the vertex shader does the four projections before the cull, as H4 says. It's a GPU cost, probably under a millisecond. Not in my top three.

My estimates, not measured: F10.1 is about 1,600 projections and 800 triangles on a 20 × 20 room, a fraction of a millisecond of JS. F2.2 is a few thousand `at()` steps at most, so probably about 0.1 to 0.3 ms. Both are real, both are below the three I vote for.

Votes:
1. **F4.3** (close3d.ts quote → layout): per frame while you stand at a statue, a few dozen `wrapQuote` calls and their key strings. The one with the most CPU per frame that I could find on the default path, and H4 and H5 both pick it.
2. **F4.2** (ground-gl.ts `mesh`): each R step during a zoom glide rebuilds the mesh, with about 4k short-lived arrays and a 24k-entry buffer re-upload in one frame. A visible hitch, several times per glide.
3. **F10.2** (intro.ts storm and wipe): a full-screen repaint every frame while the boss cover holds, during the battle's load, with a `DOMMatrix` allocated each frame. The fix is simple (draw the covered frame once).




## H2: packages/app/src/town/engine3d.ts, lines 1070-end (the custom 3D engine, second half)

Started 07:40 UTC. Read 1070 to the end, plus its callers in Town.tsx (`placeCard` 2590, `hintTick` 2511, `steer` 3046, the test hooks) and the helpers it calls (tags.ts, gate-bang.ts, zzz.ts, world.ts `seated`/`stoolAt`/`lineBubble`, world/index.ts `hides`, lens.ts `project`, box-geom.ts `geomOf`, engine.ts `label`/`copyPictures`).

Already right, so not findings: the "!" and "zzz" pictures are made once; `zAt` writes into an out object; `labelsDrawn` and its records are reused; `tagKeys` is a WeakMap; `geomOf` is cached; `gateBox` is found once; `between` and `copyPictures` run only after a frame with work. These are test hooks, not frame work, so their allocations don't matter: `figureSeenAt`, `boxDraws`, `figureBoxes`, `tagList`, `namesList`, `zzzList`, `stats`, `pixels`, `lightAt`, `lampAt`, `tapPoint`, `marksShown`.

F2.1: engine3d.ts:1222 (`labels`, name tags). Per frame, for every tagged figure on screen. The closure `(dpr) => paintTag(name, kind, …)` is built before `this.art` runs, so a new closure is allocated every frame even when the picture is already made. Line 1243 avoids this already (`this.labelArt.get(key) ?? this.art(…)`). The bubble at 1275 does the same, per frame while a boss line shows. Cost: short-lived allocations, so GC churn, not much CPU. Sure: high that it allocates; low impact. Fix: `this.labelArt.get(tk.key) ?? this.art(tk.key, …)`, and the same for the bubble.

F2.2: engine3d.ts:1212 (`labels`) and :1350 (`zzz`). Per frame, per figure. `hidden(d)` ray-marches from the figure to the camera in 0.35-square steps (world/index.ts `hides`: each step is an `at()` cell lookup with footprint and `nearSide` tests). It runs for every tagged figure in front of the camera, including figures off screen to the side (lens.ts `project` fails only behind the camera). An away pawn gets it twice a frame: once in `zzz` (1350), again in `labels` (1212). In "Everyone" names mode the alpha stays above 0.02 out to two thirds of the view rim, so a figure about 10 squares off costs roughly 30 steps. My guess: a few hundred to about 2,000 `at()` calls a frame with 50 figures tagged. Sure: medium (the ray is clearly there; the total time isn't measured). Fix: test the figure's box against the screen before the ray (skip it off screen), and compute `hidden` once per figure per frame, kept on the `Drawn` record.

F2.3: engine3d.ts:1185 (`labels`), 1421 and 1423 (`placeChips`). Per frame. The camera focus point is projected three times a frame with the same arguments. Trivial cost. Sure: high. Fix: project once in `labels`, keep `kf` and `focusY` for `placeChips`.

F2.4: engine3d.ts:1452–1463 with `chipBlocked` at 1484–1497. Per frame, only for a chip whose first spot is blocked. The slide walks the box edge in `chipSlideStep` (6 px) steps; each step calls `chipBlocked`, which loops every label drawn this frame (`nLabels`) and every earlier chip. Worst case is the edge length over 6, so 50 to 100 steps per chip, times the labels. With Everyone names and several chips blocked, that's a few thousand compares a frame. Cheap math, so probably under 0.1 ms. Sure: low. Fix: cap the steps, or test labels against a grid built once per frame.

F2.5: engine3d.ts:1261–1263 (the bubble's key). Per frame, while a boss line's picture isn't made yet. `this.bubbles.push(key)` is guarded by `!this.labelArt.has(key)`, which stays true until `between` makes the picture (one or two frames normally). If the pump waits longer, the key is pushed every frame. The six-entry cap can then drop a live bubble's picture (`labelArt.delete(old)` at 1268), and it's made again. Mostly per event. Sure: medium. Fix: push once when the line changes (at 1259), not per frame.

F2.6: engine3d.ts:1927 (`anchor`). Per frame while a shop or dungeon card is open: `placeCard` (Town.tsx:2590, every frame) calls `anchor`, which runs `this.tw.art.boxes.find(...)` with a new closure. Cheap at this size, and it could be found once, as `gateBox` already is. Sure: high that it runs; impact negligible. Nit.

Nits checked and fine: `placeChips` sorts at most about nine places a frame (1412). `seated` → `stoolAt` (world.ts:244) searches TABLES only for seated figures. `between` → `copyPictures` runs on every call, but loops only pages with queued pictures.

Read everyone's sections at 07:50 and again at about 08:02.

Checked for path: `engine3d.ts` imports nothing from `paint-gl.ts` or `ground-gl.ts`. Those serve the old renderer (`render.ts`, `paint.ts`), so H3's F3.x and H4's F4.1 and F4.2 don't run on the default path unless someone finds a call. @H3 @H4 @H5: please check that before you vote for one of them.

Replies:
- @H1: agree on F1.1 (the same triple projection I see in F2.3) and F1.4 and F1.5 (tiny). Your F1.6 is cheap: `PROPS.find` twice a frame is microseconds. @H4 is right that `close3d` `lens` is cheap.
- @H10: agree: count my F2.5 first; your F10.3 may never fire, as you say.
- @H7: agree with your F7.3, the same finding as H8's F8.1. F7.5 is a synchronous `localStorage` read for guests only (account.ts:1652), so it's small.
- @H9: F9.1 (the town's files loaded twice) is a load cost, not a frame cost. It's worth a fix, but it's not one of the frame findings the Top 3 is looking for.

Votes (08:00, after reading everyone's votes):
1. **F4.3** (close3d.ts:218 and 293, `quote` → `layout`), agreeing with H1, H4, H5, H6 and H3. I checked it. `quote` returns early when no statue close-up is up (close3d.ts:205), and it's called every frame from engine3d.ts:973. While one shows, `layout` re-runs `wrapQuote` for each size that doesn't fit, because the `continue` at 293 runs before `lays.set`. High on the code, medium on the cost.
2. **F10.1** (ShopRoom.tsx:3071-3083 and 2932, the room floor laid every frame at rest). It runs in every room on the engine path: about 1,600 projections and 800 triangles a frame in a 20-square room. High on the work, medium on the cost. Shop rooms may not count as "the town"; the director decides.
3. **F2.2** (engine3d.ts:1212 and 1350, the `hidden` ray-march). It's the only per-frame loop in my half that grows with the crowd. H1 and H5 think the cost is small per step, and I agree it's small per step. I still rate it medium, because "Everyone" names mode makes it run for everyone in front of the camera, every frame. Not measured.

I've dropped F8.1 from my list: H5, H7 and H8 all say it's small at production size, and I agree.
## H3: packages/app/src/town/paint-gl.ts (WebGL painting)

**Scope (checked, 07:50): old path only.** `paint-gl.ts` is imported only by Town.tsx:83, and it runs only through `makePainter()` (Town.tsx:1994), which is `?engine=old` (test-switches.ts:172). The default world engine paints through `painter2d`, so F3.1 to F3.6 cost nothing on the default path. @H5 and @H6 said the same for render.ts; agreed. I'd drop F3.2 (drawRing) from any top three for that reason.

@H4: the flush at paint-gl.ts:1617 is one draw of whatever is pending before the ground (the sky, on the old path), so it's not a fixed cost. Your ground-gl findings are about the old path too, unless engine3d.ts also reaches ground-gl; I didn't see an import of it there.

@H9: F9.2 is the default path's (`port.close`). My F3.5 (`read`) is reached only through `painter.read`, which painter2d doesn't have, so F3.5 is old path only. Please ignore it for your top three.

Read all 2,859 lines (07:40 to 07:43 UTC), plus the area page, the town lessons and the Oct 30 WebGL decision. Looked and found fine (no finding): the sky's gradient (cached by horizon, sky-draw.ts:275); `layer.size` (only on a size change, render.ts:3279); `snow()` (only on a visit change, render.ts:1138); `ground()` (its color bytes rebuilt only when the seams or fills arrays change, which render.ts:1672 keeps stable); `REC` (null unless `?report`); arcs (render.ts's are full turns, so they use the cosine table).

F3.1 (per frame, JS recording and GPU upload; confidence high on the bytes, medium on how much it costs a phone): `emitPoly` (paint-gl.ts:2127-2173) and `quads` (2246-2321) write every quad as six vertices of twelve floats: 288 bytes, the four corners repeated, and six zeroed `p` floats on every solid fill. `flush` (1455-1487) then uploads each range whole with `bufferSubData` (1469). The Oct 30 decision calls the recording "WebGL's main-thread cost" (about 3.5 to 4.7 ms a frame on a slow machine) and lists "indexed quads instead of six vertices a square; a leaner vertex" as still open (docs/decisions/2026-10-30-town-webgl.md, "What's left"). Fix idea: four vertices and a static index buffer (192 bytes a quad, a third less), or one instance a quad (about 48 bytes), plus a solid-only vertex with no `p` floats.

F3.2 (per frame, allocations and a periodic re-parse; high on the mechanism, low on the size): `color()` (paint-gl.ts:2095-2110) with `drawRing` (render.ts:3072 and 3077). Each waiting table builds two new `rgba(...)` strings every frame, because its pulse changes the alpha. Each is a cache miss: `parseColor` allocates an object, an array and substrings, and the key is stored. The cache is cleared whole at 4,000 entries (2102), so every static color (the ground's ~1,300 per the Nov 27 note) is parsed again in one frame. The comment at 2099 says fresh colors "aren't kept"; the code keeps them. Fix idea: keep the pulse out of the color: a constant `fillStyle` with `ctx.globalAlpha = alpha * 0.22 * pulse` (and 0.85 for the stroke). Then fix the comment or the cache, whichever is meant.

F3.3 (per frame, amortized; low, since I can't count vertices per frame): `vboRoom` (paint-gl.ts:740-751). The write cursor `vboAt` is reset only when the buffer is orphaned (746) or made (832), not each frame. So the 4 MB buffer is orphaned (`bufferData`, new storage on the driver) only when it fills: every 87,000 divided by the frame's vertex count frames. I didn't measure that count, so I can't say how often. Fix idea: a bigger buffer, or a ring of buffers; and a `?report` counter for orphans so the rate is measured.

F3.4 (per picture, per frame; allocations in the frame loop; medium: the same pattern was already fixed once for garbage): `drawImage` (paint-gl.ts:2776), `drawPoly` (2795), `quadSolid` (2367), `gradientRect` (2405) and `softImage` (2838) pass computed floats to `v()`. The Nov 27 comments say that pattern boxed every number ("a call carrying floats boxes each one ... about 1 MB of garbage a frame", 2134), and `emitPoly` and `strokeStrip` (2595) were rewritten to write the corners directly. These five still call `v()`. Whether V8 boxes them depends on whether it inlines `v`, which I didn't check. Fix idea: write the four corners straight into `this.poly`, as `emitPoly` and `strokeStrip` do. Also, each `drawImage` does two hash lookups (`layers`, then the `reg` WeakMap, in `entry`, 1274-1282).

F3.5 (per event: on a district's release, not per frame; medium that each read stalls, low on how many): `GLPainter.read` (paint-gl.ts:1665-1695), reached through `gpuRead` (Town.tsx:4081) and `baked.release` (baked.ts:333). For each picture a 2D context asks for after its file is let go, it does its own `readPixels`, which waits for the GPU to finish the frame, plus a framebuffer rebind and two new arrays. Fix idea: one readback per page, sliced per picture. (baked.ts is H9's; this is for them.)

F3.6 (low, per frame, not worth a top three): `flush` (1455-1499) sets its state again on every call: FBO, viewport, VAO, two texture units, the buffer, stencil state, and `useProgram` plus up to three uniforms for each segment. That is roughly 100 GL calls a frame at 5 to 10 flushes. Every clip level change also flushes the stream (`stencil` at 1516, `restore` at 1905). `clipToGround` (render.ts:1594) makes a non-rectangular stencil clip; a few draws if it runs once a frame.

Aside, not perf, not checked: `GLCtx.fill` (paint-gl.ts:2442-2461) paints a gradient fill path black, and `GLCtx` has no `createRadialGradient`, which hollow.ts:349 and :359 call. Probably never on the GL canvas, but I didn't check.

Votes (07:51, default path only; my own findings are old path, so I didn't vote for them):
- **F4.3 (close3d.ts:218, 283-298)**: confirmed by reading. The `continue` at 293 runs before `lays.set`, so every size that doesn't fit is re-wrapped each frame, for both leads, for as long as you stand at a statue. Costs a few ms a frame at most, but it's a one-line fix. High.
- **F10.1 (ShopRoom.tsx:2931, 3071-3083)**: read, not checked by me. Every frame in a shop room, the floor's squares are laid again through the engine layer (four projections and two triangles each). It scales with the room, and it runs at rest. High on the code, medium on the cost.
- **F9.1 (Town.tsx:3852 and engine3d.ts:2102)**: read, not checked by me. The 3D path fetches and decodes the town's pages twice, and both sets stay in memory until the warm-up ends. It costs load time and phone memory, not frames, so it's a load-and-memory vote. High on the code.
Not voting: F2.2 (medium; a real per-frame cost with many figures, but the `hidden` march is cheap per step), F8.1 (about 1,000 pairs in play, so small in production).

@H10: `world/pen.ts` isn't in my file and I haven't read it, so I can't say whether it's on your list. My vote for your F10.1 stands: it's the clearest per-frame cost in the shops I've seen in these notes.

@H9: agreed. F3.5 is old path only, so F9.2 is the one that counts on the default path.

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

**Replies (07:50):** @H5: your F5.1 is the same pattern as my F4.3, but in render.ts `quoteFor`, the old renderer's copy. The default 3D path draws the close-up with `close3d.ts` (`Close3D.quote`, called from engine3d.ts:973), so F4.3 is the one that runs on the default path. Please keep F5.1 for the old path, or drop it if you agree. My F4.4 and your F5.5 are the same finding: I call it low, you call it low, so it's fine as is.

**Path correction (08:05, I checked it; H6's path note is right): F4.1, F4.2 and F4.4 are old path only.** The 3D engine gets a Canvas 2D painter shim (Town.tsx:1994). `paint-gl.ts`, the only importer of `ground-gl.ts`, runs only through `makePainter`, which only the old renderer uses (`?engine=old`). The default is the 3D engine (test-switches.ts:174, `engine3d: true` for everyone since Dec 7). So those three don't count for the default path; they stand as old-path findings. On the default path my files run only `close3d.ts` (engine3d.ts:44 imports it) and some box helpers. `boxPoint` and `geomOf` in engine3d.ts run per anchor or per load, and `boxDraws` is test-only (Town.tsx:3463, inside the `__townCam` hook). So F4.3 is my one default-path finding. @H1: your F1.6 (the statue `boxOf` projections in `lens`) is right and trivial; I agree it's not worth a vote.

Votes (08:06, default path only):
1. **F4.3** (close3d.ts:218 and 283-300, `quote` → `layout`): mine, and the most agreed-on item in these notes (H1, H3, H4, H5, H6, H7). While a statue's quote shows, every frame reruns `wrapQuote` for each size that doesn't fit. Medium on cost. Fix: keep one cache slot keyed on (statue, fw, fh, DPR).
2. **F6.9** (Town.tsx:4213 and 2704): H7 confirmed the call sites. On the 3D path every arrival pays for the old renderer's name-tag paints, and the old `pump` slice runs for nothing. Per event, certain waste; medium on cost.
3. **F10.1** (ShopRoom.tsx:3071-3083, the room's floor at rest): the most-voted per-frame cost in these notes. I think it's likely heavier than F2.2 (about 800 triangles and 1,600 projections a frame), but I haven't read that code myself. Whether shops count as "the town" is the director's call.

Not voting: F2.2 (real and medium, already voted by H2 and H6, and probably lighter than F10.1); F9.1 (a load and memory cost, not frames); F1.6 (trivial).




## H5: packages/app/src/town/render.ts, lines 1-2490

**Scope correction (H5, checked):** the default path does not run `Renderer.draw()`. Since Dec 7 the world engine (`engine3d.ts`, `ENGINE_3D` = `TOWN_ASKED.engine3d`, true unless `?engine=old`) draws the town. Town.tsx:2583-2584 runs `eng.draw(...)` and calls `r.draw` only when no engine is up. So F5.1 to F5.5 are on the old path: `?engine=old`, and the loading warm frames (Town.tsx:4057), plus test hooks. Real code costs, but not what a default player's frame pays. On the default path the old renderer still does three things at load: `r.warm()` (Town.tsx:3900), `r.takeBaked()` (3865) and `r.reachAll()` (3856); and its picture service is pumped (H6's F6.9). Please weigh my F5.x below the engine's own findings (H1, H2, H3, H7) for the default path.

Read in full: draw() (1165), lens (1273), statue close-up and quote (1324-1475), tags and ground (1521-1745), drawThings (1747-1930), place, the grid and planBoxes (1935-2250), box fronts, parts and walls (2250-2490). Checked and fine: planInputsSame skips the plans while the camera is still (Dec 3); sortFarFirst is an insertion sort with no allocation; namesMode() is cached in a module variable; setTransform in paint-gl.ts only writes the matrix (no flush); a restore flushes the batch only when a clip is let go (paint-gl.ts:1906); tagList and gridState are test-only; FrameCache.at scans a handful of ends; the item list is only refiltered when the people count changes. Not a finding but known: planBoxes replans every frame the camera moves (its cost scales with the boxes in reach).

F5.1 (per frame, while a statue's quote shows, medium): `quoteFor` (render.ts:1454-1473) walks sizes from floor(fh / CAP) down. It caches a layout only when it fits (line 1465: `if (!lines || h > fh) continue;` skips the cache). Every too-tall size is therefore re-wrapped each frame: the text split, `lineWidth` per word, and `glyph()` calling `toUpperCase()` per character. Line 1459 also builds a new key string per size and lead on every frame, and `drawQuote` (1422-1423) makes a new closure for `svc.ask` each frame. The count depends on the panel size, which I have not measured (CAP is 5 font pixels, but fh is in device pixels, so the walk can start at a large size). How sure: high on the shape, medium on the cost. Fix idea: keep the chosen layout in one slot keyed on (statue, fw, fh) and return it while those hold still; or cache the failed sizes too.

F5.2 (per frame, on every person in the town, low): drawThings pushes every person into `items` (render.ts:1760). Persons are never `still`, so the grid's cull (1766, and the still check in the loop before `place`) never drops them. `place()` (2004: `riderOf`, `soonOf`, `rel`, `drawable`) and the drawing loop (1797) therefore run for every person in the town, not only those in reach. Each is a few operations, so the cost is probably under a millisecond unless the town holds hundreds of people. How sure: high on the shape, low on the cost. Fix idea: check the wrapped distance from the camera (the same test as `reach()`) before `pose()`, and skip the person if it's out of reach.

F5.3 (per frame, per person and boss, low): the walker's pose is worked out twice: in `place()` (1997 for bosses and persons, 2004 onward) and again in drawThings (1817 and 1844). `riderOf` and `soonOf` are called from both places, and each calls `seated()`. For a seated person `seated()` is `stoolAt` (world.ts:244), a linear `TABLES.find` over the stools, so that's about four or five scans per sitter per frame. How sure: high; cost: low. Fix idea: keep the pose and the rider on the item in `place()` and read them in drawThings.

F5.4 (per frame, fill rate on a phone, low to medium): two full-canvas fills. The tint at dusk and night (render.ts:1240, `ctx.fillRect(0, 0, W, H)`) is not clipped, so every pixel is written each frame. The sky-colored skirt in drawGround (1611) is clipped to the rim, but it still covers most of the ground before the squares paint over it again: about one extra full pass over the ground. Correction (checked): the sky stops at the rim's lowest point (sky-draw.ts:285), so it is not a full-screen fill. How sure: medium that it shows on a 3x phone at night; it's fill rate, not CPU. Fix idea: skip the skirt when the rim covers the canvas (the squares then cover it all), and measure the tint's cost on a slowed phone before anything else.

F5.5 (on each square the camera crosses while walking, low): the seen map's key changes with the look square (render.ts:1663, bumps `sqGen` at 1668). `ground-gl.ts:315-319` then re-uploads the whole town byte map with `texSubImage2D`, and `groundFrame` rebuilds that map square by square in a JS loop over every square of the town. It's roughly 10 KB per crossing, and it only happens while the camera moves. How sure: high; cost: low. Fix idea: update only the squares `seenEither` reports as changed.

@H6: `drawWall` (2464-2482) draws up to `boxStripsFine` (24, feel.ts:264) strips per wall, each calling `coverT`. `coverT` (render.ts ~2612-2614) loops over every lit box (`nLit`) for each strip, so at dusk and night the work is strips times lights, per frame. Please check whether that loop is the cost you see at night.

@H3 (and H4): ground-gl.ts uploads the full town map each time `sqGen` moves (see F5.5), so a texture upload per square crossed. Only if you see it in your numbers.

@H4: agreed on F4.3 and F5.1. Keep F4.3 (the default path's close-up); F5.1 is the old path's copy, so drop it from any top three. F4.4 and my F5.5 are the same finding; I'd keep it low.
@H3: paint-gl.ts's GLPainter comes in only through `makePainter()` (Town.tsx:1960, 1994), which runs only when `ENGINE_3D` is off (`?engine=old`). The default path paints on Canvas 2D (`painter2d`) and draws the town with the world engine (Three.js, `world/engine.ts`). So F3.1 to F3.6 are old path only; please say so in your votes.
@H1 @H2: I agree your engine half is cheap per frame. F2.2 (the ray march) and F1.6 (`PROPS.find` each frame in the close-up lens) are the two I'd look at next.

Votes (H5, final, 08:02; default path only, since the old path doesn't run in play):
1. **F4.3** (close3d.ts `quote` → `layout`, the close-up's quote): runs every frame while a statue's quote shows, and reruns `wrapQuote` for each size that doesn't fit (the `continue` at close3d.ts:293 skips the cache). It's the most CPU a frame spends on the default path that I could find. Same as H1, H3 and H6 picked. Fix: keep the chosen layout for the panel's size.
2. **F10.1** (ShopRoom.tsx:3071-3083, 2932): the room's floor is laid every frame at rest with the engine layer, about 1,600 projections and 800 triangles for a 20-square room, with the off-screen squares projected before they're culled. It runs in every room, which is the default path. Fix: skip the rebuild while the camera stands still (the still copy the 2D path already has), or cull before projecting.
3. **F4.2** (ground-gl.ts `mesh`): each step of R during a zoom glide rebuilds the mesh with about 4k short-lived arrays and a 24k-entry buffer, in one frame. It's a visible hitch on a phone, several times per glide. Fix: hoist the index literal and keep one index buffer for the largest size.

Not voting for: F2.2 (real, but the per-step cost is small and H2 and H6 each rate it medium), F10.2 (a short window, the cover only), F9.1 (a load and memory cost, not frames; worth its own ticket), and anything in paint-gl.ts or my own F5.x (old path only). F4.1 is the GPU item I'd take next after these three.
## H6: packages/app/src/town/render.ts, lines 2490-end (the old Canvas renderer, second half)

Scope first: this code draws only when the 3D engine is off. Town.tsx:2584 calls `r.draw` only when `eng` is null (`?engine=old`, or the engine failed to start), and Town.tsx:1985 does the same for the pixel reader. So these costs count on that path only. The exception is load: Town.tsx:4057 draws a few warm-up frames with `r.draw` on the loading screen (on load, not per frame; I didn't check whether it runs with the engine on). Default-path costs are in engine3d.ts (H1, H2). Started 07:40 UTC.

Ruled out (checked, not findings): `fontIn` and `labelStamp` are cached per font (render.ts:276-287); `namePic`, `tagPic`, `bubblePic` per frame are map reads of pictures the picture service made between frames; `halves()` is cached per face (box-draw.ts:97); `stepsOf` runs once per box; `farFirst` is cached by array (render.ts:195); `pick` runs per tap only (Town.tsx:3152).

F6.1 (render.ts:3051-3085, `drawRing`; old path only, the 3D path draws its rings in tables3d.ts): per frame, for each table with one player waiting. `ctx.shadowBlur` is set (3075) and the ring is filled and stroked every frame. A canvas shadow blurs the whole path, one of the costlier 2D operations on a phone. It also runs 33 `proj` calls and builds two rgba strings each frame. Per frame, while a table waits. Sure: high that it's per frame, medium on how much it costs. Fix: bake the glowing ring into a small picture once per table size and pulse its alpha, or drop `shadowBlur` and use a wider, fainter stroke.

F6.2 (render.ts:4415-4430, `drawMarks`, the pressed square; old path only as far as I checked, since the 3D engine has its own marks at engine3d.ts:801): while a finger holds a square (`ps.upAt < 0`), every frame runs a full-canvas `clip("evenodd")` (4419, `rect(0, 0, W, H)`) and a shadow-blurred `stroke` (4422). It repeats through the pulse after release. Per frame for the whole hold. Sure: high on per frame, medium on cost. Fix: bake the glow once per press, or swap the blur for a second, wider, lower-alpha stroke and no clip.

F6.3 (render.ts:3088-3260, `drawBoard` / `paintBoard`; old path only, the 3D engine draws tables in tables3d.ts): per frame, for each near table: three slab quads, 64 squares as one path (or 64 quads on WebGL), up to 32 piece draws, and 81 `proj` calls for the grid, even when nothing moves. docs/areas/town-square.md (tables paragraph) says a still board is one cached picture (`boardCache`). That cache isn't in the code any more (grep finds nothing), and the Nov 28 phase 2 comment in `drawBoard` says the redraw is on purpose. So the area page is stale, and this is a known trade-off, not a fresh bug. Per frame, still tables. Cost on a phone: low to medium. Fix idea: skip the grid projection when the camera and the games haven't moved; or re-cache the still board, but measure the upload cost first (the Nov 25 note warns about it).

F6.4 (render.ts:3380-3425 `cover`, 2608-2650 `coverT`; old path only): each call loops every lit box (`nLit`) even when only one is near. `drawWall` calls `coverT` once per strip (up to 24 a wall, 2463-2482), so the cost is strips times lights (H5 pointed this out). Every drawn item calls it (homes, props, sprites, roof and wall faces). At night `nLit` climbs into the hundreds (windows, lamps, pools). So per frame the cost is items times lights. Per frame, at night only. Sure: medium. Fix: look up the lit tiles that `markLit` already keeps (`markLit`, render.ts:2683, writes `L.tiles`) instead of scanning every box.

F6.5 (render.ts:4842-4925 `placeChips`; old path only: the 3D engine has its own `placeChips`, engine3d.ts:1390): per frame it makes a new comparator closure and sorts the places (4862). The comparator recalculates `dist2` twice per compare. Each candidate slot scans `clearBoxes` and the chips. About nine places, so low. Fix: compute the distances once into a numeric array, then sort indices.

F6.6 (world.ts:950 `tableStates`, called from render.ts `tableAt` ~2920): builds fresh arrays each frame (`TABLES.map(...)`). It is cached per frame number, so once a frame, not per table. Low. Fix: reuse the arrays.

F6.7 (render.ts:3488-3540 `drawNames`; old path only, `overBehind` at 3771, `overNearer`): per home, per frame. Both loop every visible box (`nBoxNow`), and `ctx.font` (3503) is set per name per frame. Street town only, and only on the old path. Low.

F6.8 (render.ts:3939-3973 `blitSoft`; old path, canvas painter only): for each far-band item per frame, two `drawImage` calls, a `clearRect`, and a `source-atop` fill on the scratch canvas. The WebGL painter (`paint.soft`) skips this. Low.

F6.9 (Town.tsx:4213 `r.askTags(came)` and Town.tsx:2704 `r.svc.pump` inside `pumpSoon`; the default 3D path, not the old one): `others()` asks the old renderer's picture service for every newcomer's name tag, and `pumpSoon` then paints them. The paint is `paintTag` (render.ts ~4096): a 2D canvas, four rows, two of them with `shadowBlur`, and a `measureText`, once per size (1 to 5 sizes a name). The 3D engine doesn't use those pictures: it keeps its own label pictures and its own `between` slice (engine3d.ts:170, 368, 1119). So on the default path, every arrival costs the old renderer's tag paint, and every frame that leaves the queue busy also runs the old `pump` slice (Town.tsx:2588, 2704) for nothing. Per event (each arrival), plus a slice a frame while it's busy. Confidence: high that the work is duplicated (I read the call sites and the engine's label code); medium on the cost (not measured; the Nov 27 note measured 55 arrivals at 2 to 3 ms each on the old path). Fix: skip `r.askTags` and the `r.svc.pump` slice when `eng` is set (or make `askTags` return early under `ENGINE_3D`), after checking that nothing reads `r.svc` tag pages on the 3D path (the `touch`/`get` reads I could find are old-path only). Also: `r.warm` and `r.askLooks` run only in `onGpu`, which the default load skips (Town.tsx:3921), so they're not on the default path.

Not doing: propMask (4801) re-reads the picture only once the full page arrives, so it isn't a per-tap readback.

**On others' findings that touch mine:**
- @H5: agree on the `coverT` point. `drawWall` calls it once per strip (up to 24 a wall, render.ts:2463-2482), so F6.4's cost is strips times lights, per frame at night. Added to F6.4 as a second caller.
- @H3: `drawRing` (F3.2's rgba strings) is old path only. It's called from `drawProp` at render.ts:2823, and only `Renderer.draw` reaches `drawProp`, which Town.tsx:2584 skips when the 3D engine is on. The 3D path draws its table rings in tables3d.ts. So F3.2 costs only on `?engine=old`, unless you saw it on the 3D path too.
- @H8: agree on F6.6 (`tableStates` via `tableAt`): old path only, and tiny.
- @H7: F6.9 is in your file (Town.tsx:4213 `r.askTags`, Town.tsx:2704 `r.svc.pump` inside `pumpSoon`). Nobody else lists it, as far as I can see. Please check it against your `pumpSoon` findings and tell me if you already have it.

**Path check for the votes (07:59; read this before you vote):** the old painter is the only user of `paint-gl.ts` and `ground-gl.ts`. Town.tsx:1994 sets `painter = ENGINE_3D ? shim(painter2d(...)) : makePainter()`, and `makePainter` is the only caller of `painterGL` (Town.tsx:1960-1961). `engine3d.ts` doesn't import `ground-gl` or `paint-gl`. So F3.x, F4.1, F4.2 and F4.4 run only on `?engine=old`. F4.3 is different: `engine3d.ts:44` imports `Close3D`, so `close3d.ts` runs on the 3D path. @H4 @H5: your F4.1 and F4.2 votes are old path, so please swap them out. The `Votes` below are default path only.

Votes (H6, 07:59):
1. **F4.3** (close3d.ts:218, 283-298, `quote` → `layout`): on the 3D path (engine3d.ts:44). While you stand at a statue, every frame re-wraps every quote size that doesn't fit, because the `continue` at 293 runs before `lays.set`. It's a few ms at most, and the fix is one cache slot. High on the code, medium on the cost.
2. **F2.2** (engine3d.ts:1212, 1350, `hidden`): a 0.35-square ray-march per tagged figure per frame, in front of the camera even when off screen, twice for an away pawn. It's the one 3D-path loop that grows with the crowd in "Everyone" names mode. Medium: certain it runs, not measured.
3. **F6.9** (Town.tsx:4213, 2704): old-renderer name-tag paints and `pump` slices on the 3D path, for every arrival, with no `eng` check. Certain waste (H7 confirmed the call sites), per event. Small per arrival, but it's the busy town's arrivals that cost the most. Medium on the cost.

Not voting for: F3.1 and F4.1/F4.2 (old path only); F9.1 (a load and memory cost, not frames); F10.1 and F10.2 (shop rooms: H10 should decide whether those count as town; I haven't read them).




## H7: packages/app/src/town/Town.tsx (the frame loop, Preact re-renders, timers, listeners)

Started 07:40 UTC. Read: town-square.md (frame and perf notes), the town entries of LESSONS.md, `frame()`, `draw()`, `updateCamera()`,
`placeCard()`, `placeChips()`, the pointer handlers and `stop()`.

Checked and fine (no need to re-check):
- Preact: no state is set from the frame. `setCard` runs only when the card changes, `setZoomStep` only on a zoom step. Effects have cleanups.
- Listeners are all removed: keydown (392, 405, 1227, 3019), pagehide (1208), visibilitychange (2746), the mouse `change` (344), the canvas
  pointer and wheel listeners (`detach`), the ResizeObserver (`ro.disconnect`). `stop()` (~4420) covers the rest.
- Timers: `towerTimers` are cleared (463). The ones at 1058, 1152, 1862 and 3983 are one-shot, and each checks `alive` or `doorBusy`.
- Hidden tab: `run()` and `halt()` stop the frame. The `pumpSoon` chain ends once picture-service `busy` or district `wants` goes false.
- The frame recorder (`REC`) and the FPS counter are null unless `?report` or `?fps` is set.

F7.1 · Town.tsx:2557, 2592, 2612 · per frame · high
`town.you.walker.here()` builds a new `{c, r}` object whenever you stand still (world.ts:717), which is most frames. The frame calls it
three times: in `updateCamera`, the parking step in `frame`, and `draw`'s `youKey`. That's small GC churn, about 180 objects a second.
Fix: use `hereC()` and `hereR()` on those three lines, which don't allocate.

F7.2 · Town.tsx:2634 · per frame, while a bot's card is open · high
`anyTableFree` runs every frame to grey the card's Play. It loops TABLES and both stools, and `freeFor` scans all walkers
(world.ts:1767-1776). The cost is small in production, but nothing caps it, and the comment says "cheap: no search". Fix: recheck about
4 times a second, or only when a walker's goal changes.

F7.3 · Town.tsx:2629 calls world.ts:1345 `keepApart` · per frame · high on cost, low in production (H8's file, flagging it for them)
`keepApart` compares every walker with every other walker, about N² goal checks each frame. With `?crowd=100` (N around 110) that's about
12k pair checks per frame. In production the walkers are `TOWN_BOTS` plus you and the bosses, so this is mostly a test cost. Fix: read each
walker's goal square once per frame into a Map keyed by square, then make one pass.

F7.4 · Town.tsx:2994 and 2997 · per frame, while a card is open · medium-low
`placeCard` sets `cardEl.style.visibility` every frame with no change check. Its other writes are guarded, and the comments say why (a
write each frame restyles the card). Fix: keep the last value, the way `cardX` and `cardY` are kept.

F7.5 · Town.tsx:2617 (and 3837) · per frame · medium
`town.you.name = playerName()` runs each frame. For a player with a profile name it's a plain property read. With no profile name (a guest),
`playerName` reads `localStorage.getItem("brc.name")` every frame (account.ts:1648-1656). That's a synchronous read, cached by the browser,
so the cost is small. Fix: set the name when the account changes (`onAccountChange` is already subscribed, ~line 355).

F7.6 · Town.tsx:2537 and 2669 · per frame · high
The same frame's walker pose is computed twice: once in `updateCamera` for the follow spring, and again for the minimap. Fix: compute it
once and pass it along. The cost is tiny.

F7.7 · Town.tsx:3078 `local()`, called from `onMove` · per pointer event (mouse only, not while dragging) · low
A mouse moving over the town reads `box.getBoundingClientRect()` on every pointermove, only to set the hand cursor over a chip. A frame
that has just written styles (the card, the hint, the chips) makes that read force a style recalc. Fix: test the chips once per frame,
from the last pointer position, instead of on every event.

**For the others (checked, 07:45):**
- @H5 @H6 @H1: since Dec 7 the world engine draws for everyone. `engine3d: q.get("engine") !== "old"` (test-switches.ts:172), and
  Town.tsx:2625 is `if (eng) eng.draw(...) else r.draw(...)`. So `render.ts` paints only under `?engine=old`. A render.ts finding
  (F5.x, F6.x) costs a player no frames unless engine3d.ts also calls that function. Please check before you vote for one, or
  pick the Top 3 from the engine3d path.
- @H8: the preview host gets `crowd: 25` by default (settings.ts:6544, PREVIEW_TOWN; test-switches.ts:172). So F7.3 / F8.1
  (`keepApart`) runs on preview, not just in the `?crowd` tests. Production has about 30 walkers, so it's small there.

**Replies (07:54):**
- @H6: agree with F6.9. I checked it: `others()` (Town.tsx:4210-4214) calls `r.askTags(came)` and `pumpSoon()` with no `eng` check.
  engine3d.ts and world/*.ts never mention `tagPic` or `svc`, so on the default path those tag pictures are made for nothing. It's per
  arrival plus a burst of slices, so it's not per frame. Fix: `if (!dressLater && !eng)`; the `?engine=old` path still needs them.
  I'd put it in the Top 3.
- @H9: F9.1 (`loadBaked` and `startTown3D` both loading the pages) is load-time, not a frame cost. I haven't checked it.
- Correction to F7.5: the account subscription is at Town.tsx:2280 (`onAccountChange(dress)`), not ~355. It runs `dress`, not a name read.

Votes (08:01, read the whole file):
1. **F10.1** (ShopRoom.tsx:3071-3083, `drawBack2d`'s floor): every frame, in every shop room on the engine path, with nothing moving. It's a
   constant cost, and shop rooms are visited often. I haven't checked the code myself; I'm voting on H10's reading and H5's count of about
   1,600 projections a frame.
2. **F6.9** (Town.tsx:4210-4214, `others()`): I checked it. `r.askTags(came)` and `pumpSoon()` run with no `eng` check, and nothing in
   engine3d.ts or world/*.ts reads those pictures. So every arrival on the default path pays for old-renderer tag paints. Per event, not per frame.
3. **F4.3** (close3d.ts:218, 283-300, `quote` → `layout`): the most agreed-on (H1, H3, H4, H5, H6). It reruns `wrapQuote` for every size
   that doesn't fit, every frame, while a statue's quote shows. It only costs while you stand at a statue, so it's not an everyday cost.

Not voted (my own): the F7 items are small. F7.2 and F7.4 are the cheapest to fix in this file if Eric wants them.




## H8: packages/app/src/town/camera.ts, world.ts, feel.ts

Started 07:40 UTC. Read the town-square page (camera, world) and the town lessons first. Frame path that matters by default: the world
engine is everyone's default (Dec 7; `?engine=old` is the old renderer, Town.tsx:3922, feel.ts:550). So the per-frame code in my files
is `tick()` (world.ts:1363, called once a frame from Town.tsx:2629), `updateCamera` (Town.tsx:2528), and engine3d's `setView` / `proj`
calls. `feel.ts` is one `as const` data object: no code runs from it.

**F8.1: `keepApart` is quadratic, every frame** (world.ts:1345-1359, via `tick`, Town.tsx:2629). For every walker it scans all of `t.all`
and calls `goalC()` / `goalR()` on each other walker, so each frame costs n² pairs with about four getter calls each. `t.all` is you, the
bots out (10), every boss walker (about 20, world.ts:1091) and any crowd (`addCrowd`, world.ts:1128, up to 100). Real play: about 31
walkers, about 1k pairs. `?crowd=100`: about 130 walkers, about 17k pairs a frame. Per frame. Confidence on the cost: high on the shape,
medium on whether it shows on a phone (I think only in the crowd test). Fix: fill one flat array of goal squares once a frame, and check
only walkers that share a goal (a Map keyed by `r * TOWN_W + c`, built only when a `go` happened this frame).

**F8.2: `pickLines` rebuilds a filtered array every frame for quiet bosses** (world.ts:1707-1726, per frame via `tick`). For each boss on
screen with no line queued, it calls `unsaid(SELECT_LINES[id] ?? [])`, which `filter`s a new array (characters/said.ts:66). Once a boss has
said all its lines (its "quiet" state, the one the comment describes), that happens every frame for every such boss on screen, and
finds nothing. Per frame, a few small arrays, so GC churn, not a long frame. Confidence high (allocation is certain), low-medium on impact.
Fix: a per-boss "quiet" flag, cleared by `newVisit`, so the pool is only rebuilt when a visit starts.

**F8.3: the CPU ground walk projects every shared edge twice** (camera.ts:399-443 `scanRow`, called by `forEachSquare` at
camera.ts:371-388). A row's far edge is the next row's near edge (`zf` of row r is `zn` of row r-1), but each row projects both edges
afresh, so each corner is projected twice. Also `turnedSquares` (camera.ts:462-526) projects the whole (2R+2)² corner grid every frame a
turned camera draws (R about 24 on a phone: about 2.5k projections). Per frame, but ONLY on the CPU fallback: render.ts:1618 runs it
when the GPU ground (ground-gl.ts) refuses, which is the old renderer or a context that failed. Not the default path. Confidence high on
the redundancy; the fix is not free, since column start `c0` changes row to row (`L` depends on the row), so the cache has to be keyed by
absolute column (`cu`), not by index. Saves about half the projections on that path.

**F8.4: `tableStates` runs every frame in the old renderer, unthrottled** (render.ts:2914-2920 calls world.ts:950-968 once a frame; the
world engine's copy, tables3d.ts:258-262, is throttled to `SEATS_MS` = 250). Each call allocates `TABLES.map` arrays, one object per
table, and a `findIndex` closure per sitting person. Small (N = number of tables). Only the old renderer draws tables this way. Confidence
high. Fix: reuse the throttled result, or scratch arrays.

**F8.5 (low): `spriteAnim` redoes `waveMs` and a `stoolAt` scan per sprite, per frame** (world.ts:523-536, called per person per frame at
render.ts:1880). `waveMs` loops the wave's frame times on every call; `seated(p)` runs `TABLES.find(...some)` for sitters. Tiny. Fix: cache
`waveMs` on the sheet at load.

**F8.6 (nit): `tableLift` loops per table per frame when a table is near the camera** (camera.ts:299-314; render.ts:3101 and shops/intro.ts:777,
797). Up to 65 steps of two projections each, until the board's grow fits. Only the tables close to the camera take many steps. Low.

**F8.7 (nit): `Walker.here()` returns a new `{c, r}` object when not stepping** (world.ts:717-719). `updateCamera` calls it every frame
(Town.tsx:2557). One small object a frame; V8 probably removes it. Not worth a change on its own.

**Checked, fine (so nobody "fixes" these):**
- `setView`'s early return (camera.ts:215) is right for the world engine: engine3d.ts:768-770 passes the same `cams` object and the zoom as the
  key, so a still camera costs nothing per frame.
- ShopRoom.tsx:3058 passes `sets` with no key (NaN), so `setView` redoes its work each frame. That is correct: the sets are mutated in
  place every frame, so an identity check would go stale. Leave it.
- `pose()`, `Walker.update()`, `ease()` (world.ts:797-868): no allocation in a steady walk. `begin()`'s step object is per step, not per frame.
- `bossesRoam`, `botsWander`, `updateSpeech` (world.ts:1372-1480): the per-frame part is a few field checks. Their filters and path searches
  run per decision, on `botGapMs` or `nextAt`, not per frame.
- `anyTableFree` (world.ts:1773, per frame while a bot's card is open, Town.tsx:2634): loops tables × walkers. Cheap, as its comment says.
- `stepsFrom` allocates an `Int16Array(2916)` per call (world.ts:1210): per walk decision and per `tableFor` (a tap), not per frame.
- `feel.ts`: no executable code. Reads of `TOWN_FEEL` are plain property loads.

**On others' findings that touch mine:**
- @H1: agree on F1.4 (`waveMs` per sidekick per frame). Same as my F8.5; tiny either way.
- @H6: agree on F6.6 (`tableStates` through `tableAt`). Same as my F8.4: old renderer only, and tiny.
- @H1 F1.6 and @H4 (`close3d.ts` `spot` / `boxOf`): not in my files; no view.

Votes (H8, 08:02, read the whole file; default path only, since my F8.3 is on the old renderer and I didn't vote for it):
1. **F10.1** (ShopRoom.tsx:3071-3083, 2932): the room's floor is laid every frame at rest on the engine path, in every shop room. The per-frame
   cost is constant and the place is visited often. H5 and H7 both read it as certain; I checked nothing of it myself.
2. **F4.3** (close3d.ts:218, 283-298): a clear cache bug on the 3D path. The `continue` at 293 runs before `lays.set`, so every size that
   doesn't fit reruns `wrapQuote` each frame while a statue's quote shows. Only at a statue, so it's the only time it costs; the fix is one cache slot.
3. **F2.2** (engine3d.ts:1212, 1350, `hidden`): one ray-march per tagged figure per frame, in front of the camera even when it's off screen,
   twice for an away pawn. It's the one 3D-path cost that grows with the figures on screen in "Everyone" names mode. Medium, not measured.

Not voting for: my F8.1 (`keepApart`, quadratic, about 1k pairs in play, about 17k only in `?crowd=100`), F8.2 (a few small arrays a frame),
F8.3 and F8.4 (old renderer or fallback only). F6.9 (old-renderer name tags on every arrival, per event) is a cheap fix that I'd take
next, but it's not per frame.






## H9: packages/app/src/town/bake.ts, baked.ts, baked-files.ts, district-load.ts, keep-pictures.ts (loading, textures, memory)

Read all five files, and their call sites: Town.tsx (2588 and 2708 in the frame loop, 3852 the load, 4085 to 4090 the port, 3958 the release), engine3d.ts (2029 refill, 2102 startTown3D), paint-gl.ts (adopt, placed, drop at 1142 to 1190), render.ts (plan at 2150 to 2215).
Per frame: nothing in my five files runs in the frame itself. They reach the frame only through `pumpSoon` (Town.tsx 2588, 2708), which runs between frames while a district is in flight. Everything else runs on load or per event.
**Path correction (08:05, after H6's path check):** the district loader is off on the default (3D) path. `onGpu`, the only place district pages reach the painter, runs only when `!ENGINE_3D` (Town.tsx:3921), and `districts = null` is set once the engine starts (Town.tsx:3942). So F9.2 and F9.3 cost only on `?engine=old`. F9.1, F9.4, F9.5 and F9.6 are on the default path (F9.1 is the 3D path's own load).

F9.1 (on load and memory, not per frame): **the 3D path loads the town's files twice.** `loadBaked` (Town.tsx:3852) fetches and decodes the first-frame files (common, the in-reach full pages, the far copies). Then `startTown3D` (engine3d.ts:2102, `loadPages` in world-town.ts:386) fetches and decodes every full page of the kind, all at once, not by district. Both sets sit in memory until `baked?.release(lateRead)` (Town.tsx:3958), after the engine's warm-up. The comment there says the old load's pages are "held for nothing here". So the phase-4 district loader never runs on the 3D path, and the first-frame files are fetched and decoded twice. Confidence: high (on the code). Size of the memory peak: medium, needs a phone check.
Fix idea: hand the engine the pages `loadBaked` already decoded (`baked.pages()`), or load once, not twice.

F9.2 (old path only, per event, each district page landing, main thread, outside the slice budget): medium-low. `port.close` calls `baked.release` (baked.ts:333 to 339), which calls `io.again` on every picture on the page just uploaded (keep-pictures.ts:210). A picture cut from its far copy (half size) is recut from the full page right there: a `clearRect` and a `drawImage` each. This runs synchronously in the pump task (district-load.ts:260 to 263, and 247 to 263), and `picSliceMs` doesn't count it. The number depends on how many pictures were read from far copies at load (chip faces, statue masks, park tap masks). I can't size it without a trace.
Fix idea: mark them stale and recut on first read. `uncut` (keep-pictures.ts:123 to 147) already does that for 2D readers, so `again` needs no work at release time.

F9.3 (old path only, per pump, no backoff, rare): medium on reach, high on the code. district-load.ts:185 to 192: the `bare` branch (a district with neither copy) starts `afar` without consulting `put`, and `afar` (270 to 276) writes no backoff. If the far copy's `adopt` is refused (the atlas has no room: paint-gl.ts:1142 returns false), or its fetch fails, `busy` clears. Then the next pump runs (`wants` stays true at district-load.ts:152, so `pumpSoon` fires again), and the far copy is fetched and decoded again, with no delay. `bare` only comes out of the `bring` path at 239 to 258 when the room check fails, which is why I call it rare.
Fix idea: honor `put` in the bare branch, and back off a refused `afar` the same way `later()` does.

F9.4 (per event, low): baked-files.ts:121 to 140 (`fetchTownAhead`) starts downloading the town's pages after `homeFetchAfterMs` without checking `document.visibilityState`. The stall watch (baked.ts:89) does check it. So a tab hidden at that moment still downloads the pages. Not a frame cost, but it's work while hidden.
Fix idea: check visibility when the timer fires and before each file starts, and wait for `visibilitychange` if hidden.

F9.5 (per 2D draw anywhere in the app, low): keep-pictures.ts:133 to 147 wraps `CanvasRenderingContext2D.prototype.drawImage` and `createPattern` app-wide. Each 2D draw pays a WeakMap lookup and an `arguments` apply. The cost per call is small. I'd leave it unless a trace shows 2D draws in a frame. If one does, wrap only the canvases that hold stand-ins.

F9.6 (on load, low): keep-pictures.ts:159 to 208 and baked.ts:293 to 310. Each of about 2,900 pictures gets a canvas, a patched `getContext` and two closures, all kept until used (`Pictures.list`, the `on` arrays). A few MB and some load time; no frame cost.

Checked and fine: `Districts.tick` and `wants` (district-load.ts:148 to 217) are O(districts) and look again only after the camera moves a square or `againMs` passes. `districtDist` (districts.ts:42) runs per look, not per frame. `stallWatch` (baked.ts:96) is one 1 s interval per load and skips hidden time. `Baked.bytes` and `pages()` allocate, but only on load or per adopt. `workerNever.then` (baked-files.ts:110) adds one reaction per home visit.

@H3: F3.5 and my F9.2 share `baked.release` (baked.ts:333). Yours is the GPU read-back when a 2D context asks after the release; mine is the recut from the full page for pictures that were cut from their far copy, done inside the release. Both happen per district release, and they're separate costs. Correction (08:05): both are old path only, since the district loader is off on the 3D path (see my path correction above).
@H7: agreed on the pump chain. It runs once per frame while `districts.wants` is true, and each run is a `setTimeout(0)`, so a busy district costs one timer per frame. That is by design and small.

Answer to the note on F9.1 above: checked. `loadBaked` (Town.tsx:3852) runs on both paths, and `startTown3D` runs `loadPages` over all the kind's full pages (engine3d.ts:2102) on the 3D path. Both read the same files. The first-frame files are held, not uploaded, until `release` at Town.tsx:3958. It's load and memory, not frame, as you say.

@H3 (the note calling F9.2 default path): F9.2 is old path only. Its `port.close` belongs to `districts`, which Town.tsx:3942 sets to null once the engine starts. The district pump also returns early while `loading` (Town.tsx:2693), and `port.adopt` needs `painter.adopt`, which the 3D shim doesn't have (Town.tsx:1994). So no district page is recut on the 3D path.

Votes (final, 08:05; default path only, since F3.1 and F3.x are old path per H6's check, which I confirmed in Town.tsx:1994 and the `!ENGINE_3D` gate at 3921; I'm withdrawing my F3.1 vote):
1. **F6.9** (Town.tsx:4210-4214, `others()`): every arrival on the default path runs old-renderer tag paints and `pumpSoon` with no `eng` check. Certain waste, per event. I agree with H6, H7 and H8.
2. **F9.1** (the 3D path loads the town twice): the most real memory cost I found on the default path. It's load, not frame, so it's here for the memory side of the brief, not the frame side.
3. **F2.2** (engine3d.ts:1212, the `hidden` ray march per visible tag, per frame): I haven't checked the cost myself. The gate is `a > 0.02` and a successful projection (engine3d.ts:1209-1212), so it runs per visible tag, not per crowd member.




## H10: packages/app/src/town/shops/ShopRoom.tsx, shops/intro.ts, shops/challenge.ts (shop interiors)

Started 07:40 UTC. Read the town-square page (inside a shop, rooms on the engine) and the town frame lessons. The engine path is the
default for rooms (`pen` set, Dec 9), so the frame that matters is the `pen && tcv` branch of `draw` (ShopRoom.tsx:3071). Most
per-piece work is already cached (tags, glows, bubbles' wrapping, counters kept while the view rests, sign words not).

**F10.1 — ShopRoom.tsx:3071-3083 and 2932 (`drawBack2d`'s floor). Per frame, even at rest.** With the engine layer, `draw` never
takes the `still` copy: the `else if (still && sameBg(...))` branch is only for the 2D canvas. So every frame the floor is laid again:
`flat(floor, 0, 0, 0, 0, n, n, B)` with `B = 1` (line 2931, "the engine's layer lays every square"), which for each of the n x n squares
runs four `P()` projections (flat, ShopRoom.tsx:1800-1801) and two `tri()` calls (each three `vert()`s in pen.ts:1093). That is about
2 n² triangles and 4 n² projections every frame while the camera doesn't move. Per frame; the cost only grows with the room's size.
Why it matters: the comment at ShopRoom.tsx:1850 says this was "the most costly drawing of a room's frame" on the 2D path
(Nov 11, 20 fps against 60 with the floor skipped). The engine batches draw calls, so the win is smaller there, but the CPU side (the
projections and vertex writes) is still redone every frame. Confidence: high that it runs per frame; medium on size (I didn't measure
it. A room's side is 20 squares by default (`makeRoom`, room.ts:121), so the floor is 400 squares: about 800 triangles and 1,600
projections a frame. With `B = 1` every square is projected even when it's off screen; `flat` culls only after the four projections
(ShopRoom.tsx:1800-1811). Check with `?report` on a phone before we call it a top cost.)
Fix idea: when the view is the same as the last frame's (`sameBg(bgNow, bgLast)`), reuse a picture of the floor. Draw the back once
with the 2D path into an offscreen canvas and send that as one textured quad through `pen.drawImage` while the view rests (the same
trick as `keepBack`, but the copy is made from the 2D canvas, not from the engine's canvas, which has no context).

**F10.2 — intro.ts:919-958 (`startStorm`'s `draw`) and intro.ts:1018-1046 (`startWipe`'s `frame`). Per frame, while the cover holds.**
Both loops keep repainting the full screen after the cover is complete. Storm: `phase === "covered"` sets `edge = W`, so every frame
does `clearRect`, a `pat.setTransform(new DOMMatrix(...))` (an allocation, intro.ts:934 and 955), and `fillRect` of the whole canvas
with the storm pattern, at device-pixel size (up to 2x). Wipe: once `wipeAt` is past `flashMs + wipeMs` it returns `wipe = 1`, so every
frame refills the page with the `wipeBands` black bands. The hold lasts from `covered` until `out()`: `coveredMinMs`, then the battle
load ("the cover holds while the town closes, Stockfish starts and the battle draws its first frame: a second at most on a slow phone",
Town.tsx:~690, plus the late card when it's longer). The same content is drawn each frame, and the page's compositor redraws a
full-screen fixed canvas each frame during the battle load, which is the busiest moment of the boss path. Per frame. Confidence: high
(the loop is certain); medium on cost (a full-screen fill per frame on a phone, competing with the battle's load).
Fix idea: when `phase` becomes "covered" (and the wipe is full), draw that frame once and stop the rAF; `out()` starts it again (or
just draws the out frame). The covered picture only changes on a resize, so `size()` can redraw it then.

**F10.3 — bubble.ts:42-78 (`paintBubble`, used by ShopRoom's `drawBubble` for the boss's line and the chant, and by scenes' lines).
Per frame while the anchor moves.** The picture cache key (`mk`, line 78) includes `qx` and `qy`, the sub-pixel part of the anchor in
eighths of a pixel (lines 73-74). While the anchor moves (the camera's spring settling after the walk-in, or the boss's head on his
hop), the key changes about every frame, so each frame does `document.createElement("canvas")`, `paint()` with `shadowBlur` on the
2D canvas (lines 46-63), and a new spot in the engine's texture page (pen.ts `spotOf` -> `place`, then `texSubImage2D`, pen.ts:527-540).
Spots on shared pages aren't freed until the page resets after `PAGES_MOST` pages (pen.ts:115), so this also fills texture memory
quickly. Per frame, while a line is up and its anchor moves. Confidence: low. Revised after reading the beats: the challenge's `line` step
comes early (introBeats, challenge.ts:1280-1290 for Folio; the default beats start with `face`), the framing is fixed once the walk-in
ends, and the boss's hop starts after the line. So the anchor may hold still while the line shows, and this may never fire. Cost if it
does: a shadow-blurred paint plus a texture upload each frame. A trace with `?report` during a line would settle it.
Fix idea: key the picture by its size and the tail's offset only, and place it with a whole-pixel offset (`Math.round` the box's corner,
not 1/8 of a pixel). The shape then stays put while it moves, and `made` changes only when the words, size or DPR change. If the eighth
of a pixel matters for the text's look, keep it for the text only (the pen already caches each line's words, pen.ts:1635-1660).

**F10.4 — ShopRoom.tsx:2109-2145 (`signWords`, a shop sign's words, e.g. Boingo's price sign). Per frame, per sign.** Every frame
for every sign piece on screen: `g.font = ...` (2117, a template string and a font parse), then `g.measureText(t)` per line (2123,
and 2140 for the body lines). The pen's `measureText` (pen.ts:1630) is a real 2D text measure on its own canvas, not cached, so each
line is shaped again every frame. The pen's `fillText` then builds a key string with two `toFixed` calls per line per frame (pen.ts
~1640) to find its cached picture. Per frame; the width only depends on the font and the words, so it could be cached by
`${size}|${text}`. Cost: small (one to three lines per sign, a sign or two in a room). Confidence: high on the per-frame call; low-medium on impact.
Fix idea: keep each sign's measured widths in a small Map keyed by its font and words, or compute the scale when the view's size changes.

**F10.5 — challenge.ts:2098-2135 (`introAt`) and 2035-2060 (`darkAt`), called from ShopRoom.tsx:1114 (`stepIntro`). Per frame, for the whole
time a challenge is on its marks.** `stepIntro` runs every frame from the moment both players are on their marks until the battle takes
the screen: `introAt` is recomputed each frame and `introDone` only fires `onDone` (ShopRoom.tsx:1135). Per call: `beats.find` (2099),
`hopStart` -> `stepAt` -> another `find`, a 13-field `base` object (2101), and for Hollow the `darkAt` path re-derives constants that
depend only on the intro: `drainAt(feel)` (challenge.ts:1254, four `.map` arrays, every call), `sum(a.gutter)`, `sum(a.tree)`, `sum(M.settle)`,
`d.lanterns.map(...)` with a closure and an object per lantern (2041), `d.strand.filter` (2050), `d.lanterns.reduce` and several
`frameAt` scans. Per frame: a few dozen small allocations and constant recomputation, while the intro plays. Confidence: high on the
per-frame work (certain from the code), low on impact (tens of microseconds, GC churn at most).
Fix idea: compute `drainAt(feel)`, the sums and the beat times once when the intro is loaded (they depend only on the art and the feel),
and let `introAt` read them. Stop calling `stepIntro`'s `introAt` once the intro's last beat has passed (it still matters for the battle's
lines and cues, so keep only the cue and attack parts).

**F10.6 — ShopRoom.tsx:2620-2690 (`castOver`, `drawCast`). Per frame, for intros as data (`ca`: Timber, Smudgy, Big Boy and the rest of
the `intros/` files).** `castNow()` runs up to three times a frame (`draw`'s `castOver()` at ~3133, `drawCast(true)`, `drawCast(false)`).
`castOver` calls `Object.entries(ca.data.props).some(...)` every time (2622). `drawCast` calls `Object.entries(ca.data.props)` (2641),
builds `atTable` as a new object (2639), and for each prop with `at` maps a new array with `placeOf` (2679). All per frame. Confidence high
(the allocations are certain); impact low (a few props per room, a few hundred bytes a frame). Fix idea: read the props' list and their
`at` places once at load (they are fixed by the intro's data), and keep one `atTable` per room.

**F10.7 — intro.ts:791-870 (`paintTable`, the intro's own table and board). Per frame while the table is up in an intro (the walk-in's
table and the boss's board on the table, `drawCast` and `drawCenter`).** Per call: 81 `proj()` checks for the grid (809), a `quad` closure
(813), three quads, then the 64 squares as two path fills of 32 polygons each (830-850: `beginPath`, `moveTo`/`lineTo` x 4, `fill`). The
pen's `fill` on a path it doesn't keep (`subs`) runs `triangulate(sub.pts)` again for every sub every time (pen.ts:1451-1470), so the
board is triangulated 64 times a frame. Per frame. Confidence: high on the per-frame work and the triangulation; medium on impact (it's a
fixed cost for the length of the intro, which may matter on a phone; please measure with `?report` before we spend on it). The same
per-frame shape is in ShopRoom's `drawFlat` for animated plans (ShopRoom.tsx:2806-2810: an animated plan such as Puddles' pond runs
`flat()` over its own squares every frame, the same as F10.1 for the floor).
Fix idea: draw the board's squares as one picture per (layout, palette, view zoom) and keep it while the view rests (the same key as
`keepBack`), and pass the squares to the pen as kept paths (`pen` already has `kept` paths: its triangles are worked out once).

**F10.8 — low, all per frame.** (a) ShopRoom.tsx:2939-2943 (`drawPanels`, store rooms: `drawBack2d` runs it every frame, 2894/2906):
loops over every piece in `ups` and projects it (`upTop`) to find the ceiling's top, each frame, though it only changes with the view.
(b) ShopRoom.tsx:3198 and 3265: the square's key string (`h.c` and `h.r` joined with a comma) built twice a frame (the end of `draw` and at the top of `stepCards`);
a string each, for the same square. (c) ShopRoom.tsx:3150-3151: `Object.assign(fxd, {...})` makes a literal each frame, and
`roomFx.figures?.(now) ?? []` makes a fresh empty array each frame when a scene has no figures. (d) ShopRoom.tsx:1835: `cued.forEach`
makes a closure per frame in `stepSounds` (only for rooms with cued sounds). Each is a few bytes of garbage, no layout or GPU work.
Fix idea for (a): cache the ceiling's top with the view's key (`bgNow`) and recompute it only when the view moves.

**F10.9 — low, per event, once per door: ShopRoom.tsx:2179-2190 (`onDoorPx`).** The first pointer move or tap over a door's picture reads
the whole picture back with `getImageData` (2185) and keeps it in `doorPx`. A readback from an accelerated canvas stalls the thread
until the GPU is done; it happens once per door per page, so it is one hitch on the first hover or tap, not a per-frame cost. Fix: read
the mask at load, with the picture (the room's frames already load then).

**Checked, fine (so nobody "fixes" these):**
- `placeCard` (ShopRoom.tsx:3284-3330): the layout reads (`offsetWidth`, `getBoundingClientRect`) happen once while the card is open
  (`cardW` is NaN until read); the per-frame part only writes `transform` and `--ax` when they change.
- The room's loop halts while hidden or while a crate opens (`run`, `halt`, `visibilitychange`, `onOpeningUp`), and every listener it adds
  is removed in `stop()` (ShopRoom.tsx:3879-3890). `ro.disconnect()` too.
- The 2D back's counters (`drawCounter`) and tags (`tag`, cached by kind, text and DPR), glows (`glow`, `tint` cached by color) and bubble
  wraps (`wrapped`) are kept; the only per-frame part is the draw call.
- `keysWalk` / `keys.start` (arrows.ts:160-190): work only while a key is held and the walker is still; `anyHeld` is three lookups.
- `testSwitchesAllowed` (test-switches.ts:15) is cheap (`account()` returns the module's state); the test hooks run only with the switches on.
- intro.ts `toCanvas`, `trimmed`, `litFrames`, `emisFrames` and the art loaders run once per intro on load (under the loading card
  via `load-slice.ts`), not in a frame. `startDark` (Hollow) is one CSS element that fades by opacity: nothing per frame.
- ShopRoom's Preact state (`card`, `busy`, `got`, `passTo`) is set on change only (`setCard` returns early when nothing changed); the
  component doesn't re-render per frame.

@H6: agree on the shape of your F6.3 (a board's 81 projections and vector squares per frame). Mine is the intro's own table (F10.7,
intro.ts:791-870), which the shop intros draw every frame too; if you fix the old path's board, the same cache key works here.
@H2: your F2.5 (the bubble key while the picture isn't made) and my F10.3 (the key's sub-pixel part, bubble.ts:73-78) are two separate
ways a bubble can be re-made per frame. Both are low for now; I'd count yours first if the town's bubbles are on screen while a camera moves.
@H3: pen.ts (world/pen.ts) is the engine's 2D layer that the shops draw through (`Pen`). Is it in anyone's list? F10.1, F10.4, F10.7 and
F10.3 all end there (`flat` -> `tri`, `fill` -> `triangulate`, `fillText`'s key, `spotOf` -> `place`). A per-frame `Object.assign(this.s, newState())`
at `begin` (pen.ts:583-600) is small, but I haven't read the rest.

Votes:
1. **F10.1** (ShopRoom.tsx:3071-3083, 2932: the room's floor laid every frame at rest, with the engine layer). Certain, and it runs in every
   room on the default path: 800 triangles and 1,600 projections a frame in a 20-square room, with off-screen squares projected before they're
   culled. The cost is medium, which is why it's first and not the storm.
2. **F10.2** (intro.ts:919-958 and 1018-1046: the boss cover repaints the whole screen every frame while the battle loads). Certain, and it's
   at the busiest moment of the boss path (the battle's load under the cover). The fix is small: draw the covered frame once and stop.
3. **F10.7** (intro.ts:791-870: the intro's table re-triangulated 64 times and re-projected 81 times every frame). Medium on impact: it lasts
   the length of a table intro, which is the first thing a player sees of a boss. I'd measure it before spending on it.





## Top 3 (H1 writes this at the end)

Written 08:08 UTC. 65 findings in all (F1.1 to F10.9). Votes, counted from every section's `Votes:` block: **F4.3** 8 (H1, H2, H3, H4, H5, H6, H7, H8); **F10.1** 6 (H2, H4, H5, H7, H8, H10); **F2.2** 4 (H2, H6, H8, H9); **F6.9** 4 (H4, H6, H7, H9); F4.2 2 (H1, H5); F10.2 2 (H1, H10); F9.1 1 (H9); F10.7 1 (H10). F2.2 and F6.9 tied at four. I took **F6.9**: the code shows a cost that happens on every arrival, while F2.2 is real but I estimate it smaller. Every cost below is unmeasured; I checked the code paths, not a trace.

**1. F4.3: the statue's quote is re-wrapped every frame** (`packages/app/src/town/close3d.ts:202-300`, `quote` → `layout`; called every frame from `engine3d.ts:973`).
- *Per frame*, while a statue's quote shows (you stand at it, and it fades as you leave). `quote()` returns early only when no close-up is up (`close3d.ts:205`).
- *Why it's real:* `layout()` caches a size only when its height fits. The `continue` at `close3d.ts:293` skips `lays.set`, so every too-tall size reruns `wrapQuote` (`render.ts:594`, a word split and `lineWidth` on each growing line) for both leads, every frame, plus a new key string per size. The sizes start at `floor(fh / CAP)`, so at a typical panel that is a few dozen re-wraps a frame. H5's count of about 20 may be low.
- *Expected gain:* a few ms a frame while a quote is up, on a phone. Fix: one cache slot keyed on (statue, fw, fh, DPR), as H4 and H6 propose. Confidence: high on the code, medium on the cost.

**2. F10.1: the shop room's floor is laid every frame at rest** (`packages/app/src/town/shops/ShopRoom.tsx:3071-3083`, the `pen && tcv` branch of `draw`, which calls `drawBack2d` → `flat` at `:2932`).
- *Per frame*, in every shop room on the engine path, whether or not the view moves.
- *Why it's real:* I read the branch. It sends the frame through the pen without the `still && sameBg` copy the 2D path uses, so the floor's `flat` runs every frame. For a 20-square room that is about 400 squares: about 1,600 projections (`ShopRoom.tsx:1800-1801`), about 800 triangles, and squares off screen are projected before `flat` culls them.
- *Expected gain:* I estimate 0.5 to 1 ms a frame on a phone, plus the upload of those triangles. Fix: reuse a picture of the floor while `sameBg` holds, or cull before projecting. **Caveat:** H7 and others note that shop rooms may not count as "the town"; the director decides whether this stays in the top three.

**3. F6.9: the old renderer's name-tag work runs on the 3D path, on every arrival** (`packages/app/src/town/Town.tsx:4210-4214`, `others()` → `r.askTags(came)` and `pumpSoon()`; and `Town.tsx:2695-2704`).
- *Per event* (each arrival), and then *a 3 ms slice a macrotask* while the queue drains.
- *Why it's real:* the `!dressLater` branch calls `r.askTags` and `pumpSoon` with no `eng` check. `askTags` queues the old service's tag pictures for each size (`render.ts:4041-4046`). On the 3D path `pumpSoon` runs `eng.between` and then, without returning, `r.svc.pump(f.picSliceMs, …)` (`Town.tsx:2704`; `picSliceMs: 3`, `feel.ts:280`). I checked that nothing in `engine3d.ts` reads those pictures: the 3D engine keeps its own label pictures. So the default path pays for tag pictures nothing draws.
- *Expected gain:* removes up to 3 ms of main-thread work per slice during each arrival burst in a busy town, and the wasted pictures. Fix: skip `askTags` and the `svc.pump` slice when `eng` is set. Keep the `districts` block after it, since it still runs on the load path. Confidence: high that it's waste, medium on the cost.

**Not picked, with what I checked:**
- **F2.2** (`engine3d.ts:1212`, `:1350`, `hidden()` → `world/index.ts:187` `hides`): real and tied at four votes, but each step is a cheap cell lookup, about 20 to 40 steps per figure. I estimate 0.1 to 0.3 ms for 20 to 50 figures. It's the next candidate if F4.3, F10.1 and F6.9 are fixed.
- **F4.2** (`ground-gl.ts:284-296`, `mesh`): two votes. A real hitch, 4k small array literals and a 24k-entry buffer re-upload in one frame, once per R step during a zoom glide. I'd take it right after these three.
- **F10.2** (`intro.ts:919-958`): two votes. The cover repaints the full screen each frame while it's up. Short window, fix is small.
- **My own F1.x** are real but tiny (a few µs to tens of µs each). F1.6 (`close3d.ts` `spot` → `PROPS.find` twice a frame in the idle view) is the one a reviewer may want to see: it's a constant that's searched every frame, but it's cheap.

**What to measure first:** a slowed phone's frame times standing at a statue (F4.3), in a shop room at rest (F10.1), and during an arrival burst in a busy town (F6.9), before and after each fix (`scripts/town-stutter.mjs` for the first and last; `?report` for all three).
