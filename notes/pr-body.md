## Every room drawn by the world engine

Eric, Dec 9: "Why would we run them both in tandem ever? Every single thing should be built on the new engine in the entire open
world." His iPhone ran the tower lobby at about 40 fps with our code at 0.4 ms a frame: Safari rasterizes a room's 2D canvas on the CPU.

**What changed**
- `world/pen.ts` (new), `Engine.pen()`: the engine's ordered layer. Every picture a room draws is a textured rectangle or triangle,
  far to near in the room's own order, on the town's canvas and the engine's one WebGL context. It takes the 2D canvas's calls, so
  every room, scene, fx and intro goes through it with no port. The room's own canvas has no context; back-gl's context is gone.
- `Engine` starts with no world (`new Engine(canvas, null, …)`) and takes the street's later (`setWorld`). Opened straight into a
  building, the engine draws the room and the street's world goes into it as you walk out, under its card.
- One loop at a time: the street's is paused inside, the room's draws through the engine. `?engine=old` draws the 2D room as before.
- Against the 2D room (the A/B, `claude/rooms-ab`): every floor square laid by itself, slivers thinner than a pixel faint, words put
  down pixel for pixel, the claw cabinet drawn live. Bubbles sit on whole pixels (up to half a pixel from before).

**What a player sees:** the same rooms. A wall's sloping top shows pixel steps, as the street's buildings do (no GPU smoothing, as on
the street); shapes (the plain pawn, shadows, rings, ropes) are feathered as before.

**Numbers** (tower lobby, phone page, canvas 780 × 1224, headless Chromium, no GPU)
- One draw on our thread: 7.2 ms standing / 26.2 ms walking → 0.8 / 0.8 ms. A frame: 265 pictures in 6 draw calls.
- Real frames here: 30 fps on the engine against 60 on the 2D canvas, because a software GPU fills WebGL's pixels on the CPU (the
  street is 8 to 9 fps on CI the same way). CI's room tests see about half their old frame rate. Not measured: Safari, any real GPU.

**Guard tests (Eric's OK needed):** the checks are the same; only how they read moved.
- `battle-tower.spec.ts` "your pawn and its ride drawn sharp": `getContext("2d").getImageData` → `__shopPixels()` (the frame last drawn).
- `shop.spec.ts` "?fps in a room": kept back made once and drawn over 30 times → the page's only WebGL context is the town canvas's,
  none on the room's canvas, over 20 pictures in at most 40 draw calls, nothing undrawn.
- `shop.spec.ts` "a room's report records while walking": `__shopBackDiff().over48 < 0.1` → `__shopPen().missed` empty.

**New checks:** `town-street-render.spec.ts` "a room is drawn by the engine's own renderer on every way in" (by the door, out, back
in, straight in with none of the street's pictures fetched, out as the street loads, in again; one WebGL context throughout); the
lost-context test, a context lost while you stand in a room; `helpers.ts`, every test fails if the layer names a call it can't draw.

**The first full run's flaky** (`boss-challenge.spec.ts:1053`, Dash's intro, phone): the test's fault, not a stall. It waited for one
60 ms frame of his bolt; a room's frames on CI's software GPU are now about 100 ms apart, so no frame need fall in it. It waits from his
launch on now (380 ms); the intro's order is still read from every frame.

**Not in this PR:** rooms as world data with depth; `boss-storm` and `boss-wipe` (they cover the switch from the town to the battle
and outlive the town's canvas and engine, so they can't be on its renderer); the battle loading from the Challenge tap.
