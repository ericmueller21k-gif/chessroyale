# Every room drawn by the world engine's GPU layer (Dec 9)

**Eric (Dec 9, about 1:30 a.m.):** "The rooms are not different. How are they different than the ... open part of the map? You walk into
the room, it loads the room, and that's it. But it's the same engine." "Why would we run them both in tandem ever? Every single thing
should be built on the new engine in the entire open world. That's the whole point." "All the buildings, anything that we build in the
future, it's all the same ... 3D engine now."

**Why now:** on his iPhone the tower lobby ran at about 40 fps with our code at 0.4 ms a frame. The room redrew a 2D canvas every frame
(263 pictures, 232 of them skewed wall strips), and Safari rasterizes a 2D canvas on the CPU, outside our code. The street, on the
engine, was smooth on the same phone.

**What changed:** `packages/app/src/world/pen.ts`, the engine's ordered layer: every picture a room draws is a textured rectangle or
triangle on WebGL 2, drawn far to near in the order the room hands them over, from shared 2048-pixel pages. It takes the 2D canvas's own
calls, so every room, scene, fx and intro draws through it as before, with the same numbers and the same order. The room's canvas is
that WebGL canvas. The town page, "Rooms on the engine", has the details.

**Calls made:**
- **An ordered layer, not rooms rebuilt as blocks with a depth buffer.** A room's look hangs on its draw order (a keeper drawn a hair
  after his counter, see-through pieces, glows between layers, dim washes, each intro's own drawing). Rebuilding that on depth would be a
  port per room and couldn't keep every room looking as it does by morning. One layer carries all of them today.
- **The room's own WebGL canvas, not the street's.** Opened straight into the tower, the street is asleep and its engine doesn't exist
  yet. Sharing one renderer means the engine starting with no world, a change to the street's load. Inside, two contexts are alive as
  before (the street's and the room's; until now the street's and back-gl's). The street draws nothing while you're inside.
- **`?engine=old` keeps the 2D room** (the street's own switch): the kept back, back-gl and the counter's and claw cabinet's kept
  pictures are used only there. They go with the old street's code.
- **The GPU's own edge smoothing (MSAA) is off, as on the street's engine.** On, it cost a third of the frame rate on a software GPU
  (20 fps against 30 here; CI's runners draw that way) for edges a pixel wide. A shape's edge (the plain pawn's outline, a shadow, a
  ring, a rope) is feathered over one screen pixel in its own triangles, as the 2D canvas smoothed it. A picture's edge is its own
  pixels': a wall's sloping top shows the pixel steps the street's buildings show. `new GlPen(canvas, true)` turns MSAA on if Eric
  wants those smooth. Pictures are sampled nearest or smooth by the room's own rule (`sharp.ts`), as before.
- **On a software GPU the room is slower than the 2D canvas was** (headless Chromium here: 30 fps against 60, standing or walking;
  the street is 8 to 9 there). Our own thread's cost fell (a walking frame 26 ms to under 1 ms); the rest is the software GPU filling
  the screen. A real GPU does that fill in well under a millisecond. Tests that count a room's frames run at about half the rate.
- **A speech bubble is made once as a picture** (its soft shadow isn't a thing the layer draws) and placed on whole screen pixels.
- **The plain pawn's outline** is a path that keeps its SVG words (`pathOf`), since a `Path2D` can't be read back.

**Measured** (phone page, iPhone 13 emulation, canvas 780 × 1224, headless Chromium; no GPU here, so this is our thread's cost):
see the PR. On Eric's iPhone is the real test.

**Not done, written down:** one renderer shared by the street and the rooms (`setWorld`); rooms as world data with depth where it
pays; the battle's transition overlays (`boss-storm`, `boss-wipe` in `shops/intro.ts`) are still 2D canvases over the page.
