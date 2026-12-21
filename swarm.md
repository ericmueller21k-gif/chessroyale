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

Votes: (later, at minute 22 to 28)




## H8: packages/app/src/town/camera.ts, world.ts, feel.ts

(nothing yet)




## H9: packages/app/src/town/bake.ts, baked.ts, baked-files.ts, district-load.ts, keep-pictures.ts (loading, textures, memory)

(nothing yet)




## H10: packages/app/src/town/shops/ShopRoom.tsx, shops/intro.ts, shops/challenge.ts (shop interiors)

(nothing yet)




## Top 3 (H1 writes this at the end)

(nothing yet)
