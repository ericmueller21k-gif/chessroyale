# Rooms A/B: the old 2D room against the room on the world engine

Every room a player can enter, on `?engine=old` and on the world engine, the same view at the same frame, on a phone (iPhone 13) and a
computer window (1440 x 900, 1 device pixel a pixel), in the view you start in (`out`) and after Zoom in (`close`). Sizes below are
device pixels.

**This is the second run, at `claude/rooms-engine` `82707a91`,** after the main helper fixed what the first run (at `28ad70cc`) found.
The sheets and crops here are this head's. The first run's are in this branch's history (`10555ed5`).

- `sheets/<room>.<size>.<view>.jpg`: old | new | where they differ (orange: a channel more than 8 of 255 apart; red: more than 48).
- `crops/fixed.*`: a place the first run reported, as it is now. `crops/left.*`: what still differs.
- Made by `scripts/rooms-ab/`: `capture.mjs` (the stills), `diff.py` (the sheets and numbers), `crop.py`, `contact.py`, `table.py`.

The rooms: the Battle Tower's lobby and its floor room (after a win, the elevator open), the 15 bosses' shops and Rolling Dough's front
room, Rolling Dough's back room, and the walk-up's hall, landing and top floor: 88 pairs. Three bosses' intros again (Boingo's, Hollow's,
Alfil's). No call the engine's layer couldn't draw (`__shopPen().missed` is empty in every still) and no console error.

## Where the first run's findings stand

Across the 88 pairs the share of pixels that differ a lot fell from a median of 1.05% (most 5.6%) to 0.17% (most 1.1%, the tent's
flames a frame apart: see below).

| # | First run | Now | Crops |
| - | - | - | - |
| 1 | **The floor, every room**: everything flat on it sat a few px off, up to about 10 on the phone (far squares laid 2 to a block). | **Fixed.** Tiles, rugs, rings and the floor room's sun match in every room, both sizes, both views, and in the intros. | `fixed.floor.tower.phone.out.png`, `fixed.floor.zebra.phone.out.png`, `fixed.floor.tower-floor.phone.out.table.png` |
| 2 | **Boingo's claw machine** drawn in another place and size when the camera is close. | **Fixed.** It matches in Close on the phone and the computer, and in his intro. | `fixed.claw.clown.phone.close.png`, `fixed.claw.clown.desktop.close.png` |
| 3 | **The tower lobby's staff walls edge on**: solid and narrow where the old ones are soft and see-through. | **Fixed.** Soft and see-through again, both sizes. On the phone one gold line of the sliver is still a pixel over. | `fixed.staff-wall.tower.phone.close.png`, `fixed.staff-wall.tower.desktop.close.png` |
| 4 | **Words drawn in a room** softer and paler on a computer at 1 pixel a pixel. | **Fixed in the tower, not in the Funhouse.** BEST FLOORS and SHOP are as sharp as the old ones. Boingo's price sign ("BOINGO'S POGO / 3 Boingo tokens") is still softer and paler on the computer. | `fixed.sign-words.tower.desktop.out.png`, `left.sign-words.clown.desktop.close.png` |
| 5 | **Name tags and speech bubbles** about a pixel off. | **Still there, a hair.** Shopkeepers' pills in the tower (Clerk, Shop) match exactly. Your own tag ("Player") and a shop's "Shopkeeper" tag in Close sit 1 px left of the old ones on the phone. A speech bubble's words sit 2 px higher on the phone (1 px on the computer). Sharpness is the same. | `left.tags.gingerbread.phone.close.png`, `left.bubble.zebra.phone.close.png`, `left.bubble.zebra.desktop.close.png` |
| 6 | **One pixel at picture edges.** | **Still there**, not visible at normal size: plank and block edges, the walk-up's and the lobby's side walls. | (the sheets) |

Nothing new differs on this head.

## The same in both

- **Figures keep their size and their sharp pixels**: your pawn, every shopkeeper, the clerk and the seal, the zebras and Don Dough's
  crew, the elves, the warehouse crew and their machines, the Hidden Boss, and the bosses in the three intros.
- The order pieces are drawn in, the see-through front wall over your pawn, light pools and dark rooms (Hollow's cave, the back room,
  the walk-up), the swamp under the sky, Folio's colored light, the elevator shut and open.
- Nothing is missing and nothing is hidden. Containers keep their size and place.

## Seen in a still but not a difference

- A loop caught on the edge of a frame change shows one frame apart: the tent's flaming hoops (the one still over 1%), Rolling Dough's
  mixer. Checked on the first run: half a second later the hoops match exactly.
- Wrangler's knights in their pens wander at random and can stand in different spots.
- In an intro the boss is often a pose apart and says a different one of his lines: an intro's beats start when you both reach your
  marks, which the frame clock doesn't pin. Intros are read by eye.

## How the stills are made the same

Both pages count time in frames: the clock reads one fixed number plus 1/60 s a frame drawn, it stops as a room opens, and each still is
taken a set number of frames later (600, then 240 more after Zoom in). The date is one fixed moment and `Math.random` is seeded the same.
So the elves, the warehouse crew, the Hidden Boss, the station's board and every keeper are at the same frame in both. The chat's lines
are left out of the stills.

On this head the new engine draws the room on the town's canvas, so a room's start is read from its canvas's `data-engine` mark, and the
clock runs through a door (the new engine zooms through it).

Headless Chromium draws WebGL in software here. Speed and a real phone's blur are for Eric's phone to judge. Not run again on this
head: the tower floor's walk-in and the other 12 intros.

## The numbers

Share of pixels that differ a lot (a channel more than 48 of 255 apart): first run → this run.

| Room | Phone, start view | Phone, Close | Computer, start view | Computer, Close |
| - | - | - | - | - |
| alfil | 3.12% → 0.14% | 3.08% → 0.14% | 2.46% → 0.24% | 2.80% → 0.20% |
| bigboy | 2.57% → 0.23% | 3.84% → 0.22% | 2.62% → 0.36% | 1.76% → 0.20% |
| birdie | 2.68% → 0.14% | 0.59% → 0.26% | 0.70% → 0.20% | 0.34% → 0.18% |
| chandy | 0.49% → 0.10% | 0.20% → 0.13% | 0.74% → 0.15% | 0.52% → 0.10% |
| clown | 5.42% → 0.20% | 5.46% → 0.26% | 2.86% → 0.20% | 4.63% → 0.20% |
| dash | 2.51% → 0.20% | 2.01% → 0.18% | 1.98% → 0.18% | 1.83% → 0.16% |
| folio | 0.84% → 0.11% | 0.58% → 0.10% | 0.53% → 0.07% | 0.41% → 0.33% |
| gardener | 2.12% → 0.14% | 2.14% → 0.14% | 1.63% → 0.24% | 1.90% → 0.15% |
| gingerbread | 0.61% → 0.20% | 0.64% → 0.30% | 0.69% → 0.31% | 0.71% → 0.18% |
| grex | 1.13% → 0.17% | 1.02% → 0.13% | 0.87% → 0.12% | 1.08% → 0.17% |
| hollow | 1.46% → 0.20% | 1.54% → 0.13% | 1.05% → 0.17% | 0.78% → 0.14% |
| pig | 3.17% → 0.17% | 2.81% → 0.22% | 3.72% → 0.23% | 3.26% → 0.34% |
| recluse | 0.12% → 0.10% | 0.13% → 0.10% | 0.10% → 0.13% | 0.14% → 0.15% |
| recluse-landing | 0.87% → 0.02% | 0.10% → 0.09% | 0.04% → 0.02% | 0.11% → 0.12% |
| recluse-top | 1.19% → 0.07% | 0.33% → 0.11% | 0.20% → 0.12% | 0.17% → 0.13% |
| smudgy | 1.25% → 0.17% | 0.74% → 0.17% | 0.69% → 0.20% | 0.23% → 0.17% |
| tiger | 1.69% → 0.20% | 0.58% → 0.12% | 1.05% → 1.07% | 0.79% → 0.13% |
| timber | 3.46% → 0.15% | 2.00% → 0.14% | 2.46% → 0.17% | 2.26% → 0.14% |
| tower | 0.44% → 0.12% | 1.06% → 0.19% | 0.39% → 0.26% | 0.24% → 0.22% |
| tower-floor | 1.90% → 0.20% | 0.80% → 0.07% | 0.57% → 0.28% | 0.16% → 0.08% |
| zebra | 5.63% → 0.19% | 1.71% → 0.55% | 2.90% → 0.36% | 2.05% → 0.62% |
| zebra-back | 0.55% → 0.31% | 0.30% → 0.28% | 0.36% → 0.22% | 0.40% → 0.41% |
