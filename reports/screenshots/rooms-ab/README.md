# Rooms A/B: the old 2D room against the room on the world engine

Every room a player can enter, on `?engine=old` and on the world engine, the same view at the same frame, on a phone (iPhone 13) and a
computer window (1440 x 900, 1 device pixel a pixel), in the view you start in (`out`) and after Zoom in (`close`). Branch
`claude/rooms-engine` at `28ad70cc`. Sizes below are device pixels.

- `sheets/<room>.<size>.<view>.jpg`: old | new | where they differ (orange: a channel more than 8 of 255 apart; red: more than 48).
- `crops/`: one place, old | new | differ, pixels enlarged.
- Made by `scripts/rooms-ab/`: `capture.mjs` (the stills), `diff.py` (the sheets and numbers), `crop.py`, `contact.py`, `table.py`.

The rooms: the Battle Tower's lobby, its floor room (bosses walking in; after a win, the elevator open), the 15 bosses' shops and
Rolling Dough's front room, Rolling Dough's back room, and the walk-up's hall, landing and top floor. No call the engine's layer couldn't
draw (`__shopPen().missed` is empty in every still) and no console error.

## How the stills are made the same

Both pages count time in frames: the clock reads one fixed number plus 1/60 s a frame drawn, it stops as a room opens, and each still is
taken a set number of frames later (600, then 240 more after Zoom in). The date is one fixed moment and `Math.random` is seeded the same.
So the elves, the warehouse crew, the Hidden Boss, the station's board and every keeper are at the same frame in both. The chat's lines
are left out of the stills.

Headless Chromium draws WebGL in software here. Speed and a real phone's blur are for Eric's phone to judge.

## What differs

| # | Where | What | How big | Crops |
| - | - | - | - | - |
| 1 | **The floor, every room** (both sizes, `out`; the far rows in `close`) | **Shift.** Everything flat on the floor sits a few pixels off: tile edges lean and step from row to row, rugs and rings move, and the floor room's sun is no longer centered under the board's stand. The old room lays every square by itself on the GPU (`back-gl.ts`). The new one lays far squares 2 to a block (`flat`, `floorBlock: 2`) and stretches each block straight across. Proof: the old room with `?back=2d` (the same blocks) matches the new floor, and the numbers fall from the first column to the `floor aside` column below. | Up to about 10 px on the phone. Worst: Boingo's Funhouse, Rolling Dough's checkered floor, Wrangler's barn, Timber's lodge, Alfil's pyramid. | `floor.tower.phone.out.png`, `floor.zebra.phone.out.png`, `floor.tiger.phone.out.png`, `floor.tower-floor.phone.out.table.png` |
| 2 | **Boingo's Funhouse, `close`**, phone and computer | **Place and size.** The claw machine is drawn in a different place. Old: big, up against the back wall at the right, its top cut off by the room's top edge. New: smaller, whole, standing lower and further left on the floor. In `out` it matches. | The whole machine, about 250 px apart on the phone. | `claw.clown.phone.close.png`, `claw.clown.desktop.close.png` |
| 3 | **Tower lobby, `close`**, phone and computer (a hair in `out`) | **Blur and width.** The staff walls seen edge on, beside each gate post. Old: a soft sliver that the floor and wall show through. New: a narrower, solid dark sliver with a sharp gold line. | About 30 px wide on the phone, 10 on the computer. | `staff-wall.tower.phone.close.png`, `staff-wall.tower.desktop.close.png` |
| 4 | **Words drawn in a room, on the computer** (1 pixel a pixel): the tower's BEST FLOORS and SHOP signs, Boingo's price sign | **Blur.** The words are softer and paler than the old ones, and sit about a pixel higher. On the phone (2 pixels a pixel) they match to the eye. | Small words most (BEST FLOORS). | `sign-words.tower.desktop.out.png` |
| 5 | **Name tags and speech bubbles, every room** | **Shift, a hair.** A tag's or a bubble's words sit about one device pixel off. Their sharpness is the same to the eye. | 1 px. | `tags.gingerbread.phone.close.png`, `bubble.zebra.phone.close.png` |
| 6 | **Edges of pictures, every room** | A picture whose pixels are enlarged by a part-pixel puts its doubled row or column one pixel over in places (the little board on the tower's table, plank and block edges, the walk-up's side walls). Not visible at normal size on either screen. | 1 px. | `one-pixel.tower-floor.desktop.out.png` |

## The bosses' intros (phone)

All 15 bosses challenged from the street (`?introPreview=1`), a still every 2.5 s of each intro on both engines: 65 pairs. One sheet an
intro is in `sheets/intro-<home>.phone.f<frame>.jpg`. These are judged by eye only: an intro's beats start when you and the boss reach
your marks, which the frame clock doesn't pin, so a boss is often a frame or a pose apart between the two stills, and a boss with
several lines says a different one.

- Every boss, his props, his table and board, the speech bubbles, the dark rooms and their lights (Hollow's cave) are there in both, in
  the same order, the same size, with sharp pixels. Nothing is missing.
- The floor's shift (1) shows in every intro: the battle circle, ring or pond under the table sits a few px off.
- The claw machine (2) is out of place in Boingo's intro too (`sheets/intro-clown.phone.f0270.jpg`, top right).
- No call the engine's layer couldn't draw, no console error.

## The same in both

- **Figures keep their size and their sharp pixels**: your pawn, every shopkeeper, the clerk and the seal, the zebras and Don Dough's
  crew, the elves, the warehouse crew and their machines, the Hidden Boss, and the tower floor's boss walking out of the elevator
  (`tower-floor-walk.phone.out.boss-same.png`).
- The order pieces are drawn in, the see-through front wall over your pawn, light pools and dark rooms (Hollow's cave, the back room,
  the walk-up), the swamp under the sky, Folio's colored light, the elevator shut and open.
- Nothing is missing and nothing is hidden. Containers keep their size and place.

## Seen in a still but not a difference

- A loop caught on the edge of a frame change shows one frame apart: the tent's flaming hoops, Rolling Dough's mixer. Half a second
  later the hoops match exactly (checked).
- Wrangler's knights in their pens stand in different spots in the computer still. They wander at random and match on the phone.
- Old stills with `?back=2d` show a thin dark line along each floor triangle. That is the old 2D back, which nobody sees today. The
  new floor has no such lines.

## The numbers

Share of pixels that differ (more than 8 of 255 / more than 48). `floor aside`: against the old room with `?back=2d`, so the floor's
blocks are out of the count. The tower floor's walk-in is from the first run (both engines on one account, so the same boss).

| Room | Phone, start view | floor aside | Phone, Close | floor aside | Computer, start view | floor aside | Computer, Close | floor aside |
| - | - | - | - | - | - | - | - | - |
| alfil | 8.9% / 3.12% | 2.0% / 0.15% | 7.7% / 3.08% | 1.8% / 0.19% | 5.2% / 2.46% | 1.6% / 0.32% | 4.8% / 2.80% | 1.4% / 0.20% |
| bigboy | 6.7% / 2.57% | 3.1% / 0.40% | 7.6% / 3.84% | 2.8% / 0.42% | 4.3% / 2.62% | 2.4% / 0.94% | 3.0% / 1.76% | 1.8% / 0.54% |
| birdie | 7.6% / 2.68% | 1.4% / 0.23% | 2.5% / 0.59% | 1.9% / 0.34% | 1.2% / 0.70% | 0.9% / 0.34% | 1.0% / 0.34% | 1.2% / 0.32% |
| chandy | 8.8% / 0.49% | 1.5% / 0.10% | 6.0% / 0.20% | 2.0% / 0.12% | 4.9% / 0.74% | 1.6% / 0.27% | 4.2% / 0.52% | 2.0% / 0.22% |
| clown | 23.0% / 5.42% | 2.1% / 0.25% | 14.9% / 5.46% | 4.4% / 1.91% | 10.8% / 2.86% | 1.3% / 0.30% | 9.7% / 4.63% | 3.5% / 2.14% |
| dash | 10.1% / 2.51% | 1.8% / 0.23% | 10.1% / 2.01% | 1.9% / 0.22% | 5.3% / 1.98% | 1.1% / 0.48% | 4.7% / 1.83% | 1.1% / 0.23% |
| folio | 6.2% / 0.84% | 0.7% / 0.12% | 2.8% / 0.58% | 0.7% / 0.11% | 3.1% / 0.53% | 0.5% / 0.15% | 2.4% / 0.41% | 0.6% / 0.13% |
| gardener | 8.7% / 2.12% | 2.3% / 0.15% | 6.6% / 2.14% | 1.9% / 0.16% | 4.7% / 1.63% | 2.3% / 0.28% | 4.1% / 1.90% | 1.7% / 0.17% |
| gingerbread | 5.2% / 0.61% | 2.0% / 0.30% | 6.4% / 0.64% | 1.8% / 0.37% | 3.3% / 0.69% | 1.6% / 0.46% | 3.5% / 0.71% | 0.9% / 0.29% |
| grex | 12.3% / 1.13% | 1.7% / 0.18% | 7.7% / 1.02% | 1.4% / 0.17% | 8.0% / 0.87% | 1.7% / 0.23% | 5.9% / 1.08% | 1.4% / 0.17% |
| hollow | 5.7% / 1.46% | 1.7% / 0.29% | 4.8% / 1.54% | 1.1% / 0.15% | 2.9% / 1.05% | 1.4% / 0.22% | 2.4% / 0.78% | 1.0% / 0.15% |
| pig | 16.5% / 3.17% | 1.6% / 0.18% | 12.0% / 2.81% | 1.8% / 0.23% | 8.6% / 3.72% | 1.8% / 0.48% | 6.8% / 3.26% | 1.4% / 0.29% |
| recluse | 8.8% / 0.12% | 2.6% / 0.08% | 5.4% / 0.13% | 1.0% / 0.13% | 1.7% / 0.10% | 2.2% / 0.10% | 0.5% / 0.14% | 1.0% / 0.14% |
| recluse-landing | 5.5% / 0.87% | 1.4% / 0.03% | 0.5% / 0.10% | 0.5% / 0.10% | 1.2% / 0.04% | 1.3% / 0.06% | 0.4% / 0.11% | 0.4% / 0.10% |
| recluse-top | 5.5% / 1.19% | 1.4% / 0.08% | 1.8% / 0.33% | 0.6% / 0.11% | 1.4% / 0.20% | 1.6% / 0.21% | 0.6% / 0.17% | 0.7% / 0.16% |
| smudgy | 10.1% / 1.25% | 1.1% / 0.18% | 5.5% / 0.74% | 1.1% / 0.18% | 6.5% / 0.69% | 1.0% / 0.23% | 4.0% / 0.23% | 0.8% / 0.16% |
| tiger | 11.3% / 1.69% | 3.1% / 0.73% | 8.5% / 0.58% | 2.1% / 0.18% | 6.3% / 1.05% | 2.2% / 0.29% | 4.9% / 0.79% | 1.7% / 0.17% |
| timber | 13.9% / 3.46% | 1.7% / 0.16% | 11.3% / 2.00% | 1.7% / 0.17% | 7.1% / 2.46% | 1.7% / 0.23% | 5.9% / 2.26% | 1.4% / 0.15% |
| tower | 2.5% / 0.44% | 1.8% / 0.12% | 2.8% / 1.06% | 1.3% / 0.15% | 1.9% / 0.39% | 2.0% / 0.23% | 1.3% / 0.24% | 1.6% / 0.25% |
| tower-floor | 5.1% / 1.90% | 2.1% / 0.18% | 2.2% / 0.80% | 1.3% / 0.09% | 2.5% / 0.57% | 2.4% / 0.26% | 0.6% / 0.16% | 1.2% / 0.21% |
| tower-floor-walk | 4.9% / 1.84% |  |  |  |  |  |  |  |
| zebra | 11.2% / 5.63% | 1.4% / 0.19% | 4.4% / 1.71% | 1.8% / 0.57% | 5.1% / 2.90% | 1.6% / 0.41% | 3.2% / 2.05% | 1.6% / 0.63% |
| zebra-back | 3.5% / 0.55% | 1.1% / 0.31% | 1.4% / 0.30% | 1.1% / 0.30% | 0.9% / 0.36% | 1.0% / 0.36% | 0.9% / 0.40% | 0.9% / 0.38% |
