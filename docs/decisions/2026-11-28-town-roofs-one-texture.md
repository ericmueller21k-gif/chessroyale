# One roof painting a building; the darker step in the shader (Nov 28, 2026)

Eric: "we're trying to make it could last years." Phase 3 of the town's structure: see the area page.

- **Now:** each roof face is painted once, not once a camera quarter, and no wall a second time a step darker: the shader takes
  a picture a ramp step darker or lighter as it's drawn.
- **My calls:** a flat face is painted at its one step (its ink and rim as they were). A slope's ink edge takes its face's step
  (9 of 255 at most): exact would need a marker in the texture. A face needing two affines is cut along its diagonal.
- **Measured (a player's town):** baked pixels 29.9 M → 14.3 M, files 2.50 → 1.22 MB, atlas pages 14 → 10, the slowed phone's
  load 5.3 → 4.1 s, our frame 10.8 → 10.5 ms.
