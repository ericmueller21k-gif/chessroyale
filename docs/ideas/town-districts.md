# Chess Town by district (phase 4: built; what's left is at the end)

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

## For job D, from job C (answered in "Phase 4: done, and left")

- `TOWN_PICTURES.atlasPages` (6) must hold `common`, every far copy and the full pages of a reach's districts, or a district in
  reach stays from afar (soft) until one out of reach goes: the doubled plan should check `__townPaint().atlas.town.farDraws` stays 0
  on its walk, and say what the room must be.
- Home's fetch ahead (`__TOWN_PAGES__`, `filesOf`) should become the start's reach and the far copies once a visit no longer loads
  every district.
- The switches `?townat=c,r`, `?townreach=N` and `?townpages=N` stand in for a bigger town until then (e2e "by district").

## Job D: the test plan with the town doubled (built Nov 29: [decision](../decisions/2026-11-29-town-doubled.md))

Built (the area page, "The town doubled"): the plan through `town/plan.ts`, the world's width and depth apart, `?towndouble` (the town
twice, side by side; the second half's art under its own names, its own files), baked only by builds that ask (`TOWN_DOUBLED=1`).
Differences from the plan above, and why:

- **A switch in the build, not a plan a test hands in:** the town's modules read the plan as they load (as `admin-town.ts` is read),
  so the test plan is chosen then, by a test switch. One build serves both towns, so runs are taken in turn.
- **No second set of homes:** a home is its boss's (ids, rooms, challenges), so the second half has their buildings only. Its
  district pages are 0.8 of the first's pixels, not 1.0; the bosses' figures, the homes' names and chips aren't doubled.

## Phase 4: done, and left

**Done:** the grid (a frame plans, places and sorts what's in reach); districts and far copies in the bake; the load by district;
the doubled test plan with its checks (`town-doubled.test.ts`, e2e "the town doubled", `@perf` "Chess Town doubled"). Against
DESIGN.md's bar (within 10% of today's), four passes: our frame +2 to +7% on the slowed phone, +5 to +12% on a computer (about at
the bar: its wider reach holds a sixth more than today's town has once round); the load holds on a computer.

**Left** (none built; the director's call, Nov 29: leave the first two as they are, and look again when the town really grows):

- **The load on a slowed phone: +16 to +26% at twice the size** (4.15 → 5.07 s on the last pass). The card waits for every district within the camera's
  reach, any heading and zoom, and that is 20 of 24. To hold 10%: the card waits in full only for what the view you arrive with
  shows, and the rest of the reach comes in between frames (about half a second, job C's numbers). A turn or a zoom in that half
  second could show a far copy, softer: against "load first, then show", so not done. Or leave it: the slowed phone is a measuring
  stick, not a target (Eric, Nov 28), and a computer is inside the bar.
- **The atlas: 9 pages for a player's town twice the size, 10 for an admin's** (`atlasPages` is 6; 16 MB of GPU memory a page).
  It grows by itself when the card needs it, so nothing breaks or goes soft; memory grows with it. Fewer districts in full (the
  point above) is what would hold it at 6.
- **Home's fetch ahead** (`__TOWN_PAGES__`) is still every full page: the start's reach and the far copies once the town outgrows
  the reach.
- **Per home, every frame:** the edge chips and the homes' names (16) walk every place; the bosses and people are always on the
  list. Twice the homes would pay for these per home (not measured: the test plan has one set of homes).
- **A town deeper than it's wide:** rows still go through `wrapI` (by the width) in `world.ts` (lamps, stools, statues;
  `camera.ts`'s note). Right while the depth is at most the width, as both plans are; a deeper town wants `rowI` there.
- **The second half's park tables** are numbered 12 to 23, and the server's `readSeat` takes 0 to 11 (`town-here-api.ts`), so a
  seat there isn't shared. Test-only; widen it if the doubled town is ever used to test tables.
- **On Eric's phone:** the test plan isn't in a deploy's build. To read it with `/town?report&towndouble` there, one deploy would
  have to bake it (`TOWN_DOUBLED=1`): about 1.7 MB of files more on the server, reached only with the test switches on.

## Not planned: the ground on the GPU

Measured Nov 28 (the decision note): the ground is about a quarter of our frame, bounded by the camera's rim whatever the town's size.
If Eric's `/town?report` shows it mattering on his phone: a mesh of the plan's squares the GPU keeps, the camera's formula
(`camera.ts` `toCam`, `proj`), the seam's inset and the haze step all in the vertex shader, one flat color a square, so the pixels
stay as they are; the rows' sight lines as a small texture. It needs a second program and a draw of its own between the sky and the
things, which the painter's one stream doesn't have today.
