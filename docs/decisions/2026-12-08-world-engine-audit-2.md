# The world engine: neon's second audit, fixed (Dec 8)

**Eric (Dec 7):** fix everything before it goes live, and make it efficient by default so a new building or dungeon "doesn't have
sloppy, slow code." **Dec 8:** yes to the shadows fading with the fog; the bigger engine changes split (built now: the shared pages
and picking in `world/`; written down for the first room or dungeon: depth-tested ground, inside faces, moving lights, `setWorld`).

**What changed:** section 1's six, section 2's #1 and #5, section 4's shadows: the town page, "Neon's second audit, fixed".

**Calls made:**
- The old renderer's decoded baked files (about 150 MB) were held for nothing under the engine: let go once the engine has its pages.
- New labels and pictures are made and put on the GPU between frames, as the old renderer's picture service did, and drawn from the
  frame after; the first view's go up under the card.
- The six town `@perf` specs read the engine's own state (listed in the PR).

**Measured** (render pass, night, 3 runs; before f21d4687): our frame 6.52 to 5.98 ms (phone 4x), 3.15 to 2.69 (computer 2x); the load's
longest task under the card 1.39 s to 0.25 s, 1.03 s to 0.18 s; draws 56 to 52 at the walk's end, 62 to 50 with 25 guests.
