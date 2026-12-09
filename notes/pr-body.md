## Every room drawn by the world engine's GPU layer

Eric, Dec 9: "Every single thing should be built on the new engine in the entire open world." His iPhone ran the tower lobby at about
40 fps with our code at 0.4 ms a frame: the room redrew a 2D canvas every frame, and Safari rasterizes that on the CPU.

**What changed**
- `world/pen.ts` (new): the engine's ordered layer. Every picture a room draws is a textured rectangle or triangle on WebGL 2, far to
  near in the room's own order. It takes the 2D canvas's calls, so every room, scene, fx and intro goes through it with no port.
- `ShopRoom.tsx`: the room's canvas is that WebGL canvas; nothing is kept between frames. `?engine=old` draws the 2D room as before.
- Bubbles made once as pictures; the plain pawn's path keeps its SVG words; Folio's crumple asks the room to redraw before copying it.

**What a player sees:** the same rooms. A wall's sloping top shows pixel steps, as the street's buildings do (the GPU's own edge
smoothing is off, as on the street; one flag turns it on). Shapes (the plain pawn, shadows, rings, ropes) are feathered as before.

**Numbers** (tower lobby, phone page, canvas 780 × 1224, headless Chromium, no GPU)
- One draw on our thread: 7.2 ms standing / 26.2 ms walking → 0.8 / 0.8 ms. A frame: 265 pictures in 6 draw calls.
- Real frames here: 30 fps on the layer against 60 on the 2D canvas. A software GPU fills WebGL's pixels on the CPU (the street is 8 to
  9 fps on CI the same way), so this can't show the iPhone's win, and CI's room tests see about half their old frame rate.
- Not measured: Safari or any real GPU. Eric's iPhone is the test.

**Checks changed (old → new)**
- `shop.spec.ts` "?fps in a room": kept back made once and drawn over 30 times → the room's canvas is WebGL, gives no 2D context,
  draws over 20 pictures in at most 40 draw calls, leaves nothing undrawn. (The check that fails if a room draws on a 2D canvas.)
- `shop.spec.ts` "a room's report records while walking": `__shopBackDiff().over48 < 0.1` → `__shopPen().missed` empty.
- `battle-tower.spec.ts` "your pawn and its ride drawn sharp" (**Eric's guard**): same check; it reads the room's pixels through
  `__shopPixels()` instead of `getContext("2d")`. Needs Eric's OK as a guard-test edit.
- `helpers.ts` (new, every test): fails if the layer names a call it couldn't draw, in any room or intro.

**Not in this PR:** one renderer for street and rooms; rooms as world data; `boss-storm` and `boss-wipe` (2D overlays); the battle
loading from the Challenge tap.

**Run locally (phone):** shop 33/33, boss-challenge 13/13, battle-tower 5 picked (and the sharp guard on desktop), hidden-boss-room
3/3, zebra-home 2/2 (one "frames sampled" miss under load, passed alone), claw 1/1, birdie-home, chandy-home, tower-party 9/9.
Stills: `reports/screenshots/rooms-engine/`. Not run: the full suite.
