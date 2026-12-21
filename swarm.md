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

Read in full: draw() (1165), lens (1273), statue close-up and quote (1324-1475), tags and ground (1521-1745), drawThings (1747-1930), place, the grid and planBoxes (1935-2250), box fronts, parts and walls (2250-2490). Checked and fine: planInputsSame skips the plans while the camera is still (Dec 3); sortFarFirst is an insertion sort with no allocation; namesMode() is cached in a module variable; setTransform in paint-gl.ts only writes the matrix (no flush); a restore flushes the batch only when a clip is let go (paint-gl.ts:1906); tagList and gridState are test-only; FrameCache.at scans a handful of ends; the item list is only refiltered when the people count changes. Not a finding but known: planBoxes replans every frame the camera moves (its cost scales with the boxes in reach).

F5.1 (per frame, while a statue's quote shows, medium): `quoteFor` (render.ts:1454-1473) walks sizes from floor(fh / CAP) down. It caches a layout only when it fits (line 1465: `if (!lines || h > fh) continue;` skips the cache). Every too-tall size is therefore re-wrapped each frame: the text split, `lineWidth` per word, and `glyph()` calling `toUpperCase()` per character. Line 1459 also builds a new key string per size and lead on every frame, and `drawQuote` (1422-1423) makes a new closure for `svc.ask` each frame. The count depends on the panel size, which I have not measured (CAP is 5 font pixels, but fh is in device pixels, so the walk can start at a large size). How sure: high on the shape, medium on the cost. Fix idea: keep the chosen layout in one slot keyed on (statue, fw, fh) and return it while those hold still; or cache the failed sizes too.

F5.2 (per frame, on every person in the town, low): drawThings pushes every person into `items` (render.ts:1760). Persons are never `still`, so the grid's cull (1766, and the still check in the loop before `place`) never drops them. `place()` (2004: `riderOf`, `soonOf`, `rel`, `drawable`) and the drawing loop (1797) therefore run for every person in the town, not only those in reach. Each is a few operations, so the cost is probably under a millisecond unless the town holds hundreds of people. How sure: high on the shape, low on the cost. Fix idea: check the wrapped distance from the camera (the same test as `reach()`) before `pose()`, and skip the person if it's out of reach.

F5.3 (per frame, per person and boss, low): the walker's pose is worked out twice: in `place()` (1997 for bosses and persons, 2004 onward) and again in drawThings (1817 and 1844). `riderOf` and `soonOf` are called from both places, and each calls `seated()`. For a seated person `seated()` is `stoolAt` (world.ts:244), a linear `TABLES.find` over the stools, so that's about four or five scans per sitter per frame. How sure: high; cost: low. Fix idea: keep the pose and the rider on the item in `place()` and read them in drawThings.

F5.4 (per frame, fill rate on a phone, low to medium): two full-canvas fills. The tint at dusk and night (render.ts:1240, `ctx.fillRect(0, 0, W, H)`) is not clipped, so every pixel is written each frame. The sky-colored skirt in drawGround (1611) is clipped to the rim, but it still covers most of the ground before the squares paint over it again: about one extra full pass over the ground. The sky draws full screen before both (sky-draw.ts, not in my range). How sure: medium that it shows on a 3x phone at night; it's fill rate, not CPU. Fix idea: skip the skirt when the rim covers the canvas (the squares then cover it all), and measure the tint's cost on a slowed phone before anything else.

F5.5 (on each square the camera crosses while walking, low): the seen map's key changes with the look square (render.ts:1663, bumps `sqGen` at 1668). `ground-gl.ts:315-319` then re-uploads the whole town byte map with `texSubImage2D`, and `groundFrame` rebuilds that map square by square in a JS loop over every square of the town. It's roughly 10 KB per crossing, and it only happens while the camera moves. How sure: high; cost: low. Fix idea: update only the squares `seenEither` reports as changed.

@H6: `drawWall` (2464-2482) draws up to `boxStripsFine` (24, feel.ts:264) strips per wall, each calling `coverT`. `coverT` (render.ts ~2612-2614) loops over every lit box (`nLit`) for each strip, so at dusk and night the work is strips times lights, per frame. Please check whether that loop is the cost you see at night.

@H3 (and H4): ground-gl.ts uploads the full town map each time `sqGen` moves (see F5.5), so a texture upload per square crossed. Only if you see it in your numbers.

Votes: (in minute 22 to 28)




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
