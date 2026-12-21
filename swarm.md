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

(nothing yet)




## H5: packages/app/src/town/render.ts, lines 1-2490

(nothing yet)




## H6: packages/app/src/town/render.ts, lines 2490-end (the old Canvas renderer, second half)

Scope first: this code draws only when the 3D engine is off. Town.tsx:2584 calls `r.draw` only when `eng` is null (`?engine=old`, or the engine failed to start), and Town.tsx:1985 does the same for the pixel reader. So these costs count on that path only. Default-path costs are in engine3d.ts (H1, H2). Started 07:40 UTC.

Ruled out (checked, not findings): `fontIn` and `labelStamp` are cached per font (render.ts:276-287); `namePic`, `tagPic`, `bubblePic` per frame are map reads of pictures the picture service made between frames; `halves()` is cached per face (box-draw.ts:97); `stepsOf` runs once per box; `farFirst` is cached by array (render.ts:195); `pick` runs per tap only (Town.tsx:3152).

F6.1 (render.ts:3051-3085, `drawRing`): per frame, for each table with one player waiting. `ctx.shadowBlur` is set (3075) and the ring is filled and stroked every frame. A canvas shadow blurs the whole path, one of the costlier 2D operations on a phone. It also runs 33 `proj` calls and builds two rgba strings each frame. Per frame, while a table waits. Sure: high that it's per frame, medium on how much it costs. Fix: bake the glowing ring into a small picture once per table size and pulse its alpha, or drop `shadowBlur` and use a wider, fainter stroke.

F6.2 (render.ts:4415-4430, `drawMarks`, the pressed square): while a finger holds a square (`ps.upAt < 0`), every frame runs a full-canvas `clip("evenodd")` (4419, `rect(0, 0, W, H)`) and a shadow-blurred `stroke` (4422). It repeats through the pulse after release. Per frame for the whole hold. Sure: high on per frame, medium on cost. Fix: bake the glow once per press, or swap the blur for a second, wider, lower-alpha stroke and no clip.

F6.3 (render.ts:3088-3260, `drawBoard` / `paintBoard`): per frame, for each near table: three slab quads, 64 squares as one path (or 64 quads on WebGL), up to 32 piece draws, and 81 `proj` calls for the grid, even when nothing moves. docs/areas/town-square.md (tables paragraph) says a still board is one cached picture (`boardCache`). That cache isn't in the code any more (grep finds nothing), and the Nov 28 phase 2 comment in `drawBoard` says the redraw is on purpose. So the area page is stale, and this is a known trade-off, not a fresh bug. Per frame, still tables. Cost on a phone: low to medium. Fix idea: skip the grid projection when the camera and the games haven't moved; or re-cache the still board, but measure the upload cost first (the Nov 25 note warns about it).

F6.4 (render.ts:3380-3425 `cover`, 2608-2650 `coverT`): each call loops every lit box (`nLit`) even when only one is near. Every drawn item calls it (homes, props, sprites, roof and wall faces). At night `nLit` climbs into the hundreds (windows, lamps, pools). So per frame the cost is items times lights. Per frame, at night only. Sure: medium. Fix: look up the lit tiles that `markLit` already keeps (`L.tiles`, 3700-ish) instead of scanning every box.

F6.5 (render.ts:4842-4925 `placeChips`): per frame it makes a new comparator closure and sorts the places (4862). The comparator recalculates `dist2` twice per compare. Each candidate slot scans `clearBoxes` and the chips. About nine places, so low. Fix: compute the distances once into a numeric array, then sort indices.

F6.6 (world.ts:950 `tableStates`, called from render.ts `tableAt` ~2920): builds fresh arrays each frame (`TABLES.map(...)`). It is cached per frame number, so once a frame, not per table. Low. Fix: reuse the arrays.

F6.7 (render.ts:3488-3540 `drawNames`, `overBehind` at 3771, `overNearer`): per home, per frame. Both loop every visible box (`nBoxNow`), and `ctx.font` (3503) is set per name per frame. Street town only, and only on the old path. Low.

F6.8 (render.ts:3939-3973 `blitSoft`, canvas painter only): for each far-band item per frame, two `drawImage` calls, a `clearRect`, and a `source-atop` fill on the scratch canvas. The WebGL painter (`paint.soft`) skips this. Low.

Not doing: propMask (4801) re-reads the picture only once the full page arrives, so it isn't a per-tap readback.

Votes: (wait for others)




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
