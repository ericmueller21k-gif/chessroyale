# Chess Town by district (the rest of phase 4: not built yet)

Phase 4 of the town's structure (`DESIGN.md` on `claude/town-architecture`, "Only what's near") is split into jobs. The grid is in
([decision](../decisions/2026-11-28-town-only-whats-near.md)); these are its other jobs, each its own branch and PR, in this order.

## Job B: the bake writes districts and far copies (built Nov 29: [decision](../decisions/2026-11-29-town-districts-bake.md))

- **A district** is a named piece of the plan: `street-plan.json` `districts` (an id, a name and the squares it covers), 12 today. A
  picture is filed under the one district that draws it, a district's pictures on one full page (`full.<district>`; what only one
  town draws there, a page of its own), so adding a building changes its district's file and no other. One that several draw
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
- Home's idle fetch (`__TOWN_PAGES__`) still lists every page, as the app loads every page: it changes with the loader, to `aheadOf`.

## Job C: the app loads by district (full lane's e2e; about 5 hours)

- **One loader:** `need(district, "far" | "full")` fetches, decodes and uploads a district's files; a promise when it's on the GPU.
  The loading card waits for `need(start, "full")`, `need(common, "full")` and `need(d, "far")` for every other district of the place
  you're in; then it lifts. Between frames (the picture service's slice, a strip of rows at a time, never a whole page in one) it
  brings in `full` for the districts nearest you, and lets a far one's full pages go when the atlas is short of room.
- **Drawing:** an atlas entry gets a scale (1, or 0.5 for a far copy). The painter picks per draw: the far copy only where the picture
  is drawn at half size or less (it's then as sharp), or where the full one isn't in yet. That choice is in the painter alone.
- **Load first, then show (Eric):** the start district is everything that can be drawn at over half size from where you start, so
  the first frame is whole; nothing on screen swaps from soft to sharp after the card lifts.
- **A lost context:** `need` again for what was held, under the card, as today.
- **Boss dungeons (Eric's idea: a district you teleport into):** a dungeon is a district that no other district shows from afar.
  Going in is `need(dungeon, "full")` under the same loading card, then the camera moves; coming out is the town's districts, still
  held. No new loading code: a place is a list of districts, and the town is one such list.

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
