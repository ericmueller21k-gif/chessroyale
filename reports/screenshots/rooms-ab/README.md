# Rooms A/B: the old 2D room against the room on the world engine

Each room on `?engine=old` and on the world engine, the same view at the same moment of the page's clock, on a phone (iPhone 13) and a
computer window (1440 x 900, 2 device pixels a pixel). Branch `claude/rooms-engine` at `28ad70cc`.

- `sheets/<room>.<size>.<view>.jpg`: old | new | where they differ (orange: a channel more than 8 of 255 apart; red: more than 48).
  `view` is `out` (the view you start in) or `close` (after Zoom in).
- `crops/`: one place, old | new | differ, pixels enlarged.
- Made by `scripts/rooms-ab/capture.mjs` (the stills), `diff.py` (the sheets) and `crop.py` (a crop). Sizes below are device pixels.

Headless Chromium draws WebGL in software here, so colors and edges are what a phone's GPU would give only to within a hair. A real
phone decides blur and speed.

## The Battle Tower: lobby and floor

No call the engine's layer couldn't draw (`__shopPen().missed` is empty) and no console error in any tower still.

| # | Room, view | Where | What | Crop |
| - | - | - | - | - |
| 1 | Lobby and floor room, `out`, phone and computer (the far rows in `close` too) | The floor's far rows: the lobby's floor behind the counters and the gate, the floor room's rows by the elevator | **Shift.** Tile edges lean and step from row to row, up to about 10 px on the phone, and the gold line inlaid in the floor moves a pixel or two. The old room lays every square by itself on the GPU (`back-gl.ts`); the new one lays far squares in blocks of 2 (`flat`, `floorBlock: 2`), each block stretched straight across. | `tower.phone.out.floor-far-rows.png`, `tower.desktop.out.floor-far-rows.png`, `tower-floor.phone.out.floor-far-rows.png` |
| 2 | Floor room, `out` and `close`, phone and computer | The round table's top: its gold rim on the far side and the sun under the board | **Shift.** The rim sits about 4 px off and the sun about 6 px up and left of the old one, while the board and its stand (upright pieces) stay put, so the sun no longer sits centered under the stand. The same cause as 1: a flat picture laid in blocks of 2 squares. | `tower-floor.phone.out.table.png` |
| 3 | Lobby, `close` (phone and computer); a hair in `out` | The staff wall's edge beside each gate post, seen almost edge on | **Blur and width.** Old: a soft sliver about 30 px wide that the floor and wall show through. New: a narrower, solid dark sliver with a sharp gold line, and the floor no longer shows through. | `tower.phone.close.staff-wall.png`, `tower.desktop.close.staff-wall.png` |
| 4 | Every tower still | Name tags ("Player") | **Blur, a hair.** The tag's words land about half a pixel off and read a touch softer. The pills ("Clerk", "Shop") match. | `tower.phone.close.name-tag.png` |
| 5 | Every tower still | Thin lines: the side walls' trim, the way out's frame, the signs' words ("SHOP", "BEST FLOORS") | One device pixel at edges. Not visible at normal size. | (the sheets) |

The same in both:

- The clerk, the seal, your pawn and the floor's boss (Hopper walking out of the elevator) keep their size and their sharp pixels:
  `tower-floor-walk.phone.out.boss-same.png`.
- The order of pieces, the counters, the elevator (shut and open), the floor numbers, the keys, the shop's shelves, the light pool on the
  floor, the see-through front wall over your pawn, the arrow at its brightest.
- Nothing is missing and nothing is hidden.
