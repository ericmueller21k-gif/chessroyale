# The world engine: neon's second audit, fixed (Dec 8)

**Eric (Dec 7):** fix everything before it goes live, and make it efficient by default so a new building or dungeon "doesn't have
sloppy, slow code." **Dec 8:** yes to the shadows fading with the fog; the bigger engine changes split (built now: the shared pages
and picking in `world/`; written down for the first room or dungeon: depth-tested ground, inside faces, moving lights, `setWorld`).

**What changed:** the town page, "Neon's second audit, fixed".

**Calls made:**
- The old renderer's decoded files (about 150 MB) are let go once the engine has its pages.
- New labels and pictures go on the GPU between frames and are drawn from the next frame; the first view's go up under the card.
- The six town `@perf` specs read the engine's own state.
- Three.js's shader check is off; each program's link is checked once at the warm-up instead, so a broken shader still says so.

**Measured** (night, 3 runs): our frame 6.52 to 5.98 ms (phone 4x), 3.15 to 2.69 (computer 2x); the load's longest task 1.39 s to
0.25 s (phone). The full run's two failures (run 48022843196) came from about 200 GPU read-backs during the load on CI's software GPU;
now answered from the engine's own record (a fourth town beside three: 27-30 s to 10.4 s).
