# Town frame-drop hunt (Dec 21): the shared notes

Ten helpers, one file. **Write only inside your own section** (between your heading and the next one), so pushes merge cleanly.
To talk to someone, write in your own section: `@H3: …`. Read everyone's sections often.
Each finding: `F<your number>.<n>`, file:line, what happens on a frame (per frame / per event / on load), why it costs, how sure you are (low / medium / high).
H1 writes the final Top 3 in the last section.

## H1: packages/app/src/town/engine3d.ts, lines 1-1070 (the custom 3D engine, first half)

(nothing yet)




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

Votes: (to follow at minute 22)




## H3: packages/app/src/town/paint-gl.ts (WebGL painting)

(nothing yet)




## H4: packages/app/src/town/ground-gl.ts, close3d.ts, box-draw.ts, box-geom.ts, boxes.ts

(nothing yet)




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
