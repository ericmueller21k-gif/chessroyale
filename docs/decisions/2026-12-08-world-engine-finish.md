# The world engine: the last red specs and the rest of the old town in 3D (Dec 8, 2026)

**What:** everything the old renderer drew is now drawn by the engine: the sun, moon, clouds and stars; the "zzz"; an item's loop
frames; your trail (droplets on foot, a ride's marks); a ride on its way keeping your box and tag; snow caps on walls. The specs' hooks
read them from the engine. Each goes through `world/engine.ts` (sky pictures, stars, a droplet mark, crisp labels, `Block.caps`), and
the town's 3D frame allocates nothing (its closures became methods, its labels' record is reused, the chips' order and the lens's
settings are kept).

**Our calls:**
- A boss's home keeps all its own lights (its doorway's lamplight, its lantern). Eric asked for "a couple windows in a couple of the
  buildings"; a boss's doorway is part of its home, as the Battle Tower's few lights are. The 3% stays for the rows' windows.
- The sky's pictures are the old renderer's own (`SkyPainter.place` for both), so the two can't drift apart.
- A sky picture is written each frame (a dozen at most: the clouds drift); the stars are static, twinkled in the shader.
- `__townAt("lamp" | "light")` reads the engine's own lamp and doorway: old `render.ts lampAt/lightAt` → new `Town3D.lampAt/lightAt`.

**Found on the way:** `tapPoint` and `boxDraws` boxed a building round the camera's column, not its own.
