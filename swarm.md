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

Votes: (later)




## H9: packages/app/src/town/bake.ts, baked.ts, baked-files.ts, district-load.ts, keep-pictures.ts (loading, textures, memory)

(nothing yet)




## H10: packages/app/src/town/shops/ShopRoom.tsx, shops/intro.ts, shops/challenge.ts (shop interiors)

(nothing yet)




## Top 3 (H1 writes this at the end)

(nothing yet)
