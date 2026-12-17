# Every room drawn by the world engine (Dec 9)

**Eric:** "It's the same engine." "Why would we run them both in tandem ever? Every single thing should be built on the new engine
in the entire open world." His iPhone ran the tower lobby at about 40 fps: Safari rasterizes a 2D canvas on the CPU.

**What changed:** a room is drawn by the engine's ordered layer (`world/pen.ts`, `Engine.pen()`): textured rectangles and triangles in
the room's own order, on the town's canvas and the engine's one WebGL context. It takes the 2D canvas's calls, so every room and
intro goes through it unported (the town page, "Rooms on the engine").

**Calls made:**
- An ordered layer, not rooms rebuilt on a depth buffer: a room's look hangs on its draw order.
- Opened straight into a building, the engine starts with no world and takes the street's as you walk out (`setWorld`).
- One loop at a time: the street's is paused inside, the room's draws through the engine.
- `?engine=old` keeps the 2D room.
- No smoothing of the GPU's own, as on the street; a shape's edge is feathered instead.

**Not done:** rooms as world data with depth; the battle's transition overlays (still 2D canvases over the page).
