# Every room drawn by the world engine's GPU layer (Dec 9)

**Eric:** "The rooms are not different ... it's the same engine." "Every single thing should be built on the new engine in the entire
open world." His iPhone ran the tower lobby at about 40 fps with our code at 0.4 ms: Safari rasterizes a 2D canvas on the CPU.

**What changed:** `world/pen.ts`, the engine's ordered layer: every picture a room draws is a textured rectangle or triangle on
WebGL 2, in the room's own order. It takes the 2D canvas's calls, so every room, scene and intro goes through it unported. Details:
the town page, "Rooms on the engine".

**Calls made:**
- An ordered layer, not rooms rebuilt on a depth buffer: a room's look hangs on its draw order, and that would be a port per room.
- The room's own WebGL canvas, not the street's: opened straight into the tower, the street's engine doesn't exist yet.
- `?engine=old` keeps the 2D room, with the street's old renderer.
- The GPU's edge smoothing off, as on the street (a third of the frame rate on a software GPU); a shape's edge is feathered instead.
- A bubble is made once as a picture; the plain pawn's path keeps its SVG words.

**Not done:** one renderer for street and rooms (`setWorld`); rooms as world data; the battle's transition overlays (still 2D).
