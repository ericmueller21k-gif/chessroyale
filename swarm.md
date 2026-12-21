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




## H6: packages/app/src/town/render.ts, lines 2490-end

(nothing yet)




## H7: packages/app/src/town/Town.tsx (the frame loop, Preact re-renders, timers, listeners)

(nothing yet)




## H8: packages/app/src/town/camera.ts, world.ts, feel.ts

(nothing yet)




## H9: packages/app/src/town/bake.ts, baked.ts, baked-files.ts, district-load.ts, keep-pictures.ts (loading, textures, memory)

Read all five files, and their call sites: Town.tsx (2588 and 2708 in the frame loop, 3852 the load, 4085 to 4090 the port, 3958 the release), engine3d.ts (2029 refill, 2102 startTown3D), paint-gl.ts (adopt, placed, drop at 1142 to 1190), render.ts (plan at 2150 to 2215).
Per frame: nothing in my five files runs in the frame itself. They reach the frame only through `pumpSoon` (Town.tsx 2588, 2708), which runs between frames while a district is in flight. Everything else runs on load or per event.

F9.1 (on load and memory, not per frame): **the 3D path loads the town's files twice.** `loadBaked` (Town.tsx:3852) fetches and decodes the first-frame files (common, the in-reach full pages, the far copies). Then `startTown3D` (engine3d.ts:2102, `loadPages` in world-town.ts:386) fetches and decodes every full page of the kind, all at once, not by district. Both sets sit in memory until `baked?.release(lateRead)` (Town.tsx:3958), after the engine's warm-up. The comment there says the old load's pages are "held for nothing here". So the phase-4 district loader never runs on the 3D path, and the first-frame files are fetched and decoded twice. Confidence: high (on the code). Size of the memory peak: medium, needs a phone check.
Fix idea: hand the engine the pages `loadBaked` already decoded (`baked.pages()`), or load once, not twice.

F9.2 (per event, each district page landing, main thread, outside the slice budget): medium-low. `port.close` calls `baked.release` (baked.ts:333 to 339), which calls `io.again` on every picture on the page just uploaded (keep-pictures.ts:210). A picture cut from its far copy (half size) is recut from the full page right there: a `clearRect` and a `drawImage` each. This runs synchronously in the pump task (district-load.ts:260 to 263, and 247 to 263), and `picSliceMs` doesn't count it. The number depends on how many pictures were read from far copies at load (chip faces, statue masks, park tap masks). I can't size it without a trace.
Fix idea: mark them stale and recut on first read. `uncut` (keep-pictures.ts:123 to 147) already does that for 2D readers, so `again` needs no work at release time.

F9.3 (per pump, no backoff, rare): medium on reach, high on the code. district-load.ts:185 to 192: the `bare` branch (a district with neither copy) starts `afar` without consulting `put`, and `afar` (270 to 276) writes no backoff. If the far copy's `adopt` is refused (the atlas has no room: paint-gl.ts:1142 returns false), or its fetch fails, `busy` clears. Then the next pump runs (`wants` stays true at district-load.ts:152, so `pumpSoon` fires again), and the far copy is fetched and decoded again, with no delay. `bare` only comes out of the `bring` path at 239 to 258 when the room check fails, which is why I call it rare.
Fix idea: honor `put` in the bare branch, and back off a refused `afar` the same way `later()` does.

F9.4 (per event, low): baked-files.ts:121 to 140 (`fetchTownAhead`) starts downloading the town's pages after `homeFetchAfterMs` without checking `document.visibilityState`. The stall watch (baked.ts:89) does check it. So a tab hidden at that moment still downloads the pages. Not a frame cost, but it's work while hidden.
Fix idea: check visibility when the timer fires and before each file starts, and wait for `visibilitychange` if hidden.

F9.5 (per 2D draw anywhere in the app, low): keep-pictures.ts:133 to 147 wraps `CanvasRenderingContext2D.prototype.drawImage` and `createPattern` app-wide. Each 2D draw pays a WeakMap lookup and an `arguments` apply. The cost per call is small. I'd leave it unless a trace shows 2D draws in a frame. If one does, wrap only the canvases that hold stand-ins.

F9.6 (on load, low): keep-pictures.ts:159 to 208 and baked.ts:293 to 310. Each of about 2,900 pictures gets a canvas, a patched `getContext` and two closures, all kept until used (`Pictures.list`, the `on` arrays). A few MB and some load time; no frame cost.

Checked and fine: `Districts.tick` and `wants` (district-load.ts:148 to 217) are O(districts) and look again only after the camera moves a square or `againMs` passes. `districtDist` (districts.ts:42) runs per look, not per frame. `stallWatch` (baked.ts:96) is one 1 s interval per load and skips hidden time. `Baked.bytes` and `pages()` allocate, but only on load or per adopt. `workerNever.then` (baked-files.ts:110) adds one reaction per home visit.




## H10: packages/app/src/town/shops/ShopRoom.tsx, shops/intro.ts, shops/challenge.ts (shop interiors)

(nothing yet)




## Top 3 (H1 writes this at the end)

(nothing yet)
