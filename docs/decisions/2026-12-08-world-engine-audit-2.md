# The world engine: neon's second audit, fixed (Dec 8)

**Eric (Dec 7):** fix everything before it goes live, and make it efficient by default so a new building or dungeon "doesn't have
sloppy, slow code." **Dec 8:** yes to the shadows fading with the fog; the bigger engine changes split (built now: the shared pages
and picking in `world/`; written down for the first room or dungeon: depth-tested ground, inside faces, moving lights, `setWorld`).

**What changed:** section 1's six (nothing piles up off the screen; shared pages for the game's pictures; the soft pass only where
needed; Close3D lets go; nothing past the fog; the load in steps and every shader warmed under the card; no search a frame), section 2's
#1 and #5, section 4's shadows. The town page, "Neon's second audit, fixed", has each.

**Calls made:**
- The old renderer's decoded baked files (about 150 MB) were held for nothing under the engine: let go once the engine has its pages.
- New labels and pictures are made and put on the GPU between frames, as the old renderer's picture service did, and drawn from the
  frame after; the first view's go up under the card.
- The six town `@perf` specs read the engine's own state (listed in the PR).

**Measured** (render pass, night, looks on; phone 4x / computer 2x): see the PR body.
