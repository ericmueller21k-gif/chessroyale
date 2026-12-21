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

Votes: (to come, minute 22 to 28)




## H2: packages/app/src/town/engine3d.ts, lines 1070-end (the custom 3D engine, second half)

(nothing yet)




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
