# Chess Town draws only what's near: the grid (Nov 28, 2026)

Eric: "we're trying to make it could last years." Phase 4 of the town's structure, its first job: see the area page.

- **Now:** a frame plans, places and sorts only what a grid has within the camera's reach; the rows' sight lines are a window
  round each square. Today's town costs the same on a phone, about 0.2 ms more on a computer; a bigger one costs no more.
- **My calls:** two things at one depth are drawn in the order they were made. The ground stays on the CPU: a quarter of our
  frame, bounded by the rim, under a millisecond at full speed; moving it needs a second shader program.
- **Split into jobs:** districts, half-size far copies and the doubled test plan
  ([town-districts.md](../ideas/town-districts.md); a boss dungeon is a district loaded under the same card).
