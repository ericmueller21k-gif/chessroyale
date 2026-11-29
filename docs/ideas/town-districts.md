# Chess Town by district (the rest of phase 4: job D not built yet)

Phase 4 of the town's structure (`DESIGN.md` on `claude/town-architecture`, "Only what's near") is split into jobs. The grid is in
([decision](../decisions/2026-11-28-town-only-whats-near.md)); these are its other jobs, each its own branch and PR, in this order.

## Job B: the bake writes districts and far copies (built Nov 29: [decision](../decisions/2026-11-29-town-districts-bake.md))

- **A district** is a named piece of the plan: `street-plan.json` `districts` (an id, a name and the squares it covers), 12 today. A
  picture is filed under the one district that draws it, a district's pictures on one full page (`full.<district>`; what only one
  town draws there, a page of its own), so adding a building usually changes its district's file and no other. One that several draw
  (one page, `shared`), and the sidekicks' frames, under `common`. A district's files and `common`'s are everything it draws.
- **The far copy:** each district's pictures again at half size (each halved by a 2 x 2 box of its premultiplied pixels, packed as
  the full pages are): one file a district and its towns, not one a group. None for `common`.
- **Manifest v4:** each file's `district` and whether it's a far copy; each picture's far copy and place there; `start`.
- **For job C, from its numbers:** a file costs a slowed phone about 10 ms to fetch and decode (with a page a home, a row, the
  park… in each district a player's town was 66 files, the same bytes and pixels: 0.74 → 0.91 s), so a full page and a far copy
  are each one file a district: 36 files, against main's 48. The start square's own district (`park-c`) holds 6 pictures: what's
  drawn at over half size from the start is several districts, so the loader asks for the districts within that distance (the
  plan's boxes give it), not for one. A far copy is a quarter of its pixels but about 80% of its bytes (halving blends the flat
  colors PNG packs so well): the win is decoding, uploading and GPU memory (36 files and 6.2 of 14.3 M pixels for a player's first
  frame), not the download (1.03 against 1.22 MB), unless the far copies get a PNG filter or fewer colors.

## Job C: the app loads by district (built Nov 29: [decision](../decisions/2026-11-29-town-loads-by-district.md))

Built as planned (`town/district-load.ts`; the area page, "By district: the load"), with these differences from the plan, and why:

- **What the card waits for is the camera's reach, not one start district:** every district within `reachAll` (any heading, any
  zoom) and `fullAhead` squares, in full. Today that is all twelve from the start (the reach is 24 to 46 squares, the town 54), so
  a visit loads what it did, and home still fetches every full page and no far copy.
- **The painter doesn't pick by size:** nothing in reach is drawn at half size or less on a phone or a computer, so a far copy is
  drawn only where the full page isn't in, stretched. An ordinary frame's pixels are what they were.
- **What a 2D context reads** (job B's review, 1): each place's face is `common`'s, each place's top row is the manifest's (`rows`,
  v5), hit masks come from whichever copy is in. A district's pictures can stand a few squares past its squares (the review, 2: a
  lot across a line, Pig's walk): `fullAhead` covers it. The lines in `street-plan.json` are as they were.
- **A lost context:** nothing is brought in while it's lost; once it's back the card loads `first` for where the camera is (the
  reach in full) with whatever else was held (`Districts.held`).
- **Where the camera is going** (the review's should-fix 3): a chip's or the large map's glide brings in what's nearest its end
  first, and only a district out of reach of both the camera and that end may go; a box grown (`resize` raising `reach`) looks again
  at once.
- **A boss dungeon** (Eric's idea: a district you teleport into; none built): a district no other shows from afar. Going in is
  `first` for it (its full page) under the same loading card, then the camera moves; coming out, the town's districts are still
  held. No loading code of its own: a place is a list of districts, and the town is one such list.

## For job D, from job C

- `TOWN_PICTURES.atlasPages` (6) must hold `common`, every far copy and the full pages of a reach's districts, or a district in
  reach stays from afar (soft) until one out of reach goes: the doubled plan should check `__townPaint().atlas.town.farDraws` stays 0
  on its walk, and say what the room must be.
- Home's fetch ahead (`__TOWN_PAGES__`, `filesOf`) should become the start's reach and the far copies once a visit no longer loads
  every district.
- The switches `?townat=c,r`, `?townreach=N` and `?townpages=N` stand in for a bigger town until then (e2e "by district").

## Job D: the test plan with the town doubled (about 3 hours)

- The plan and the picture list become things a test can hand in (today `street-plan.json` is imported by `camera.ts`, `street.ts`,
  `rows.ts`, `minimap.ts` and `coliseum-shape.ts`, and one `N` is the world's width and its depth). A test plan: the town twice, side by
  side, the second half's art under its own names, so its files, decoding and uploads are really twice the town's.
- `@perf`, the slowed phone and a computer, runs taken in turn: our frame's parts on the same walk, and the tap to the first frame,
  within 10% of today's town's.
- Until then the grid's own proof is `test/town-grid.test.ts` (a town two and four times as wide: the same cells read, the same
  things listed) and `e2e/town-street.spec.ts`, "only what's near".

## Not planned: the ground on the GPU

Measured Nov 28 (the decision note): the ground is about a quarter of our frame, bounded by the camera's rim whatever the town's size.
If Eric's `/town?report` shows it mattering on his phone: a mesh of the plan's squares the GPU keeps, the camera's formula
(`camera.ts` `toCam`, `proj`), the seam's inset and the haze step all in the vertex shader, one flat color a square, so the pixels
stay as they are; the rows' sight lines as a small texture. It needs a second program and a draw of its own between the sky and the
things, which the painter's one stream doesn't have today.
