## Every room drawn by the world engine's GPU layer

Eric, Dec 9: "Every single thing should be built on the new engine in the entire open world." On his iPhone the tower lobby ran at
about 40 fps with our code at 0.4 ms a frame: the room redrew a 2D canvas every frame and Safari rasterizes that on the CPU.

**What changed**
- `packages/app/src/world/pen.ts` (new): the engine's ordered layer. Every picture a room draws is a textured rectangle or triangle
  on WebGL 2, far to near in the room's own order, from shared pages. It takes the 2D canvas's calls, so every room, scene, fx and
  intro goes through it with no port per room.
- `ShopRoom.tsx`: the room's canvas is that WebGL canvas; the floor is laid as GPU triangles; nothing is kept between frames.
  `?engine=old` (the street's switch) draws the 2D room as before; the kept back, `back-gl.ts` and the counter's and claw cabinet's
  kept pictures are used only there.
- Bubbles are made once as pictures (`shops/bubble.ts`); the plain pawn's outline is a path that keeps its SVG words (`pathOf`);
  a picture of the screen (Folio's crumple, `snap.ts`) asks the room to draw again before it copies its canvas (`freshen`).

**What a player sees:** the same rooms. A shape's edge (the plain pawn, shadows, rings, ropes) is feathered over a pixel, as the 2D
canvas smoothed it. A picture's edge is its own pixels': a wall's sloping top shows pixel steps, as the street's buildings do (the
GPU's own smoothing is off, as on the street: one flag, `new GlPen(canvas, true)`, if Eric wants it). Pictures keep the room's own
nearest-or-smooth rule (`sharp.ts`).

**Not in this PR (written in the decision note):** one renderer shared by the street and the rooms (the room has its own WebGL canvas;
the street's loop is paused while you're inside, as before); rooms as world data with a depth buffer; the battle's transition overlays
(`boss-storm`, `boss-wipe`) are still 2D canvases over the page; a boss's battle still starts loading when its intro's transition
covers the screen, not at the tap on Challenge.

**Numbers** (phone page, iPhone 13 emulation, canvas 780 × 1224, drawn 2, headless Chromium with no GPU: our thread's cost of one
draw, `__shopBench`, standing / with the view moving)

| Room | 2D canvas | Engine's layer | A frame on the layer |
| --- | --- | --- | --- |
| Tower lobby | 7.2 / 26.2 ms | 0.8 / 0.8 ms | 265 pictures, 6 draw calls |
| The Walk-up's hall | 12.7 / 27.4 ms | 0.7 / 0.9 ms | 172 pictures, 4 draw calls |
| Big Boy's Crib | 2.6 / 30.8 ms | 0.8 / 0.8 ms | 258 pictures, 6 draw calls |
| Boingo's Funhouse | 1.0 / 35.1 ms | 1.7 / 1.0 ms | 179 pictures, 16 draw calls |
| The other 14 front rooms | 0.2 to 1.0 / 30 to 45 ms | 0.5 to 1.3 / 0.5 to 1.1 ms | 40 to 165 pictures, 4 to 9 draw calls |

**Real frames here are slower than before, and that's the software GPU:** headless Chromium has no GPU, so WebGL fills every pixel
on the CPU. The tower lobby runs at 30 fps here on the layer (33 ms a frame, standing or walking) against 60 on the 2D canvas; the
street runs at 8 to 9 on CI's runners the same way. So this container can't show the win, only that our thread's cost fell and the
frame is a handful of draw calls. CI's room tests will see about half the frame rate they saw.

Standing still in a simple room the 2D canvas's one kept copy is cheaper on our thread in Chromium (0.2 ms against 0.6): Chromium's
2D canvas is on the GPU. Safari's isn't, which is what Eric's report showed (20 ms outside our code). Not measured here: Safari, and
any real GPU. Eric's iPhone is the test.

**Checks changed (old → new)**
- `e2e/shop.spec.ts` "?fps in a room …": "standing still, the room's back is drawn from its kept copy" (`__shopStill().made ≥ 1`,
  `drawn > 30`) → "the room is drawn by the engine's GPU layer, never on a 2D canvas" (`data-backend="webgl"`, no 2D context to be
  had from the room's canvas, more than 20 pictures in at most 40 draw calls, nothing left undrawn). This is the check that fails if a
  room draws on a 2D canvas.
- `e2e/shop.spec.ts` "a room's report records while walking …": `__shopBackDiff().over48 < 0.1` (WebGL's back against the 2D
  canvas's) → `__shopPen().missed` is empty. Its `gl && backTris === 0 && glTris > 0` check is unchanged.
- `e2e/battle-tower.spec.ts` "your pawn and its ride drawn sharp in the tower" (**Eric's guard, docs/rules/eric.md**): what it checks
  is unchanged; it reads the room's pixels through `__shopPixels()` instead of `getContext("2d").getImageData` (the canvas has no 2D
  context now). Needs Eric's OK as a guard-test edit.
- `e2e/helpers.ts` (new, every test): fails if the layer names a call it couldn't draw (`pen: …` in the console), in any room, scene
  or intro a test walks through.

**Lane:** `ShopRoom.tsx` and `e2e/helpers.ts` are shared foundations, so the PR runs every spec.

**Run locally** (phone project unless said): `shop.spec.ts` 33/33; `boss-challenge.spec.ts` 13/13 (every intro; Folio with WebGL off
falls back to the 2D room); `battle-tower.spec.ts` five picked (Start to floor 1 and back, the sharp guard, the seal's shop, the
elevator, the free leave) and the sharp guard on the desktop project; `hidden-boss-room.spec.ts` 3/3; `zebra-home.spec.ts` 2/2
(`:252` "frames sampled" got 30 where it needs more than 30 once, with two other runs on the machine; passed alone); `claw.spec.ts`
1/1; `birdie-home`, `chandy-home`, `tower-party` 9/9. By eye against `?engine=old`: the 18 homes with a room, Hollow's dark, Wrangler's
rope and Ginger's icicle mid-intro, the plain pawn; the tower lobby at the eight key sizes
(`reports/screenshots/rooms-engine/`). Not run: the rest of the desktop project and the full suite.

**A local tool that's slower now:** `CHALLENGE_SHOTS` (boss-challenge.spec.ts's stills mode, which screenshots in a loop) fails
Hollow's intro here: a screenshot of a WebGL page takes longer on a software GPU and the iris is over before its still. Without it
the test passes.
