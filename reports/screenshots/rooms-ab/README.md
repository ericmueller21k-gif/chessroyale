# Rooms A/B: the old 2D room against the room on the world engine

Every room a player can enter, on `?engine=old` and on the world engine, the same view at the same frame, on a phone (iPhone 13) and a
computer window (1440 x 900, 1 device pixel a pixel), in the view you start in (`out`) and after Zoom in (`close`). Sizes below are
device pixels.

**The full run here is the final one, at `claude/rooms-engine` `5c319565`** (the third: the first was at `28ad70cc`, the second at `82707a91`). The
sheets and crops here are this head's; the earlier runs' are in this branch's history (`10555ed5`, `61e558fb`).

- `sheets/<room>.<size>.<view>.jpg`: old | new | where they differ (orange: a channel more than 8 of 255 apart; red: more than 48).
- `crops/fixed.*`: a place an earlier run reported, as it is now. `crops/left.*`: what still differs. `crops/same.*`: a figure.
- Made by `scripts/rooms-ab/`: `capture.mjs` (the stills), `diff.py` (the sheets and numbers), `crop.py`, `contact.py`, `table.py`.

Compared: the Battle Tower's lobby and floor room, the 15 bosses' shops and Rolling Dough's front room, Rolling Dough's back room, the
walk-up's hall, landing and top floor (88 pairs); the tower floor's walk-in on both sizes; and all 15 bosses' intros on the phone (65
pairs). No call the engine's layer couldn't draw (`__shopPen().missed` is empty in every still) and no console error.

## The last check: tags, at `3ac257d9`

A fourth, small run after the helper's half-pixel fix: the seven rooms where your own tag sat a pixel left (both engines, phone and
computer, start view and Close: 28 pairs), plus Babur's tent and Birdie's station on the phone for their shopkeepers' tags. The sheets
and crops below this section are still the final run's (`5c319565`); this section's crops are `crops/tags.*`.

**Your own tag ("Player"): fixed.** 0 px from the old one in all 28 stills. Before, it was 1 px left in 25 of them and 2 px left in
Hollow's Close on the phone. Offset of the new tag from the old one, in device pixels, final run → **this run**:

| Room | Phone, start view | Phone, Close | Computer, start view | Computer, Close |
| - | - | - | - | - |
| tower | 0 → **0** | 1 left → **0** | 0 → **0** | 1 left → **0** |
| gingerbread | 1 left → **0** | 1 left → **0** | 1 left → **0** | 1 left → **0** |
| hollow | 1 left → **0** | 2 left → **0** | 1 left → **0** | 1 left → **0** |
| zebra | 1 left → **0** | 1 left → **0** | 1 left → **0** | 1 left → **0** |
| pig | 1 left → **0** | 1 left → **0** | 1 left → **0** | 1 left → **0** |
| recluse | 1 left → **0** | 1 left → **0** | 1 left → **0** | 1 left → **0** |
| alfil | 1 left → **0** | 1 left → **0** | 1 left → **0** | 1 left → **0** |

**Three shopkeepers' tags are still up to a pixel off, unchanged by this fix** (the same pixels as on the final run):

| Tag | Where | Offset |
| - | - | - |
| Ginger's "Shopkeeper" | phone, Close | 1 px left |
| Ginger's "Shopkeeper" | computer, start view | about half a pixel up (no whole-pixel shift lines it up) |
| Birdie's "Shopkeeper" | phone, Close | 1 px up |
| Babur's "Shopkeeper" | phone, start view | 1 px left |

Their sharpness is the same as the old ones' (`crops/tags.shopkeepers-left.png`). Every other shopkeeper's tag measured is 0 px off:
Alfil's, Wrangler's, Rolling Dough's and the tower's pills here, and on the final run Puddles', Big Boy's, Timber's, Dash's, Folio's,
Smudgy's, Boingo's, Grex's and Chandy's. These three keepers stand at part-squares (Ginger at row 5.2, Babur at 12.6, 2.6, Birdie at
257/37), so their tags don't land on the exact half pixel the fix handles.

**Nothing else changed for the worse.** In all 28 pairs the share of pixels that differ a lot is the same or lower than on the final
run (the tag's own pixels): for example Hollow's phone start view 0.31% → 0.14%, Wrangler's 0.26% → 0.11%. `__shopPen().missed` is
empty and there's no console error.

## Where each finding stands

Across the 88 room pairs the share of pixels that differ a lot went from a median of 1.05% (most 5.6%) on the first run to 0.17% (most
1.1%) on the second and 0.18% (most 1.1%) now. The few stills over 0.5% are loops a frame apart (below), not differences.

| # | First run | Now | Crops |
| - | - | - | - |
| 1 | **The floor, every room**: everything flat on it a few px off, up to about 10 on the phone. | **Fixed** (since the second run). Every room, both sizes, both views, the walk-in and every intro. | `fixed.floor.tower.phone.out.png`, `fixed.floor.zebra.phone.out.png` |
| 2 | **Boingo's claw machine** in another place and size when the camera is close. | **Fixed** (since the second run): Close on both sizes, and his intro. | `fixed.claw.clown.phone.close.png` |
| 3 | **The tower lobby's staff walls edge on**: solid and narrow, not soft. | **Fixed** (since the second run). One gold line of the sliver is still a pixel over on the phone. | `fixed.staff-wall.tower.phone.close.png` |
| 4 | **Words drawn in a room** soft and pale on a computer at 1 pixel a pixel. | **Fixed.** The tower's BEST FLOORS and SHOP since the second run; **Boingo's price sign on this run**: as sharp and dark as the old one. | `fixed.sign-words.clown.desktop.close.png`, `fixed.sign-words.tower.desktop.out.png` |
| 5a | **Speech bubbles' words** off: 2 px high on the phone on the second run. | **Fixed on this run.** Rolling Dough's guard's bubble is 0 px from the old one on the phone and on the computer. | `fixed.bubble.zebra.phone.close.png`, `fixed.bubble.zebra.desktop.close.png` |
| 5b | **Name tags** about a pixel off. | **Not fixed. Your own tag and a shop's "Shopkeeper" tag still sit 1 px left of the old ones** whenever your pawn stands in the middle of the view, which is every Close view and most start views, on the phone and on the computer. Measured in 13 stills (tower, Ginger's, Hollow's, Rolling Dough, Wrangler's, the walk-up, Alfil's): 1 px left in each, 2 in one. Where the pawn is off center (the tower lobby's start view, the intros) the tag is 0 px off, and the tower's Clerk and Shop pills are 0 px off. Sharpness is the same. | `left.tags.gingerbread.phone.close.png`, `left.tags.tower.desktop.close.png` |
| 6 | **One pixel at picture edges.** | Still there, not visible at normal size: plank and block edges, the side walls' strips. | (the sheets) |

Nothing new differs on this head.

## The tower floor's walk-in

Both engines met the same boss (the new engine's page starts climbs on fresh accounts until it does). The room and the boss match: he is
the same size, with sharp pixels, at most a walk frame apart (`crops/same.walk-in-boss.phone.png`,
`sheets/tower-floor-walk.*.out.jpg`). The still is taken 62 frames in on the phone and 80 on the computer: about 3 s after the room
shows, the match begins by its own timer and the room zooms toward the table.

## The bosses' intros (phone)

All 15, a still every 2.5 s, 65 pairs. One sheet an intro is here (`sheets/intro-<home>.phone.f<frame>.jpg`). Read by eye: an intro's
beats start when you and the boss reach your marks, which the frame clock doesn't pin, so a boss is often a pose apart and says a
different one of his lines. Where he stands still the stills match to 0.1 to 0.2%.

- Every boss, his props, table and board, the bubbles, the dark rooms and their lights are there in both, in the same order, the same
  size, sharp. Nothing is missing.
- The floor under every battle circle, ring and pond matches now. Boingo's claw machine is in its place.

| Intro | Stills | Most that differ a lot | Least |
| - | - | - | - |
| tiger | 2 | 1.70% → **1.01%** | 1.61% → **0.87%** |
| gardener | 2 | 3.16% → **0.83%** | 2.25% → **0.26%** |
| alfil | 4 | 4.38% → **1.06%** | 3.24% → **0.21%** |
| bigboy | 4 | 4.08% → **1.46%** | 2.75% → **0.21%** |
| timber | 5 | 4.69% → **2.26%** | 1.88% → **0.09%** |
| dash | 5 | 3.68% → **0.95%** | 2.32% → **0.15%** |
| hollow | 7 | 4.27% → **2.28%** | 0.07% → **0.01%** |
| pig | 6 | 4.23% → **1.30%** | 3.18% → **0.46%** |
| gingerbread | 6 | 0.85% → **0.47%** | 0.54% → **0.07%** |
| folio | 5 | 1.59% → **1.28%** | 0.81% → **0.34%** |
| smudgy | 3 | 3.20% → **1.94%** | 2.98% → **1.77%** |
| clown | 3 | 8.74% → **2.44%** | 7.72% → **1.67%** |
| grex | 6 | 3.59% → **2.41%** | 1.45% → **0.35%** |
| chandy | 5 | 0.82% → **0.60%** | 0.19% → **0.05%** |
| birdie | 2 | 3.35% → **0.58%** | 3.25% → **0.47%** |

## The same in both

- **Figures keep their size and their sharp pixels**: your pawn, every shopkeeper, the clerk and the seal, the zebras and Don Dough's
  crew, the elves, the warehouse crew and their machines, the Hidden Boss, the walk-in's boss and the bosses in their intros.
- The order pieces are drawn in, the see-through front wall over your pawn, light pools and dark rooms, the swamp under the sky,
  Folio's colored light, the elevator shut and open.
- Nothing is missing and nothing is hidden. Containers keep their size and place.

## Seen in a still but not a difference

- A loop caught on the edge of a frame change shows one frame apart: the tent's flaming hoops (the stills at 0.7% and 1.1%), Rolling
  Dough's mixer, Hollow's lanterns. Checked on the first run: half a second later the hoops match exactly.
- What goes by the time since a scene was made, when the room is reached through a door on the running clock: the Hidden Boss a step
  along his loop in one top-floor still (0.8%), Birdie's birds.
- Wrangler's knights in their pens wander at random.

## How the stills are made the same

Both pages count time in frames: the clock reads one fixed number plus 1/60 s a frame drawn, it stops as a room opens, and each still is
taken a set number of frames later (600, then 240 more after Zoom in). The date is one fixed moment and `Math.random` is seeded the same.
The chat's lines are left out of the stills. The new engine draws the room on the town's canvas, so a room's start is read from its
canvas's `data-engine` mark, and the clock runs through a door (the new engine zooms through it).

Headless Chromium draws WebGL in software here. Speed and a real phone's blur are for Eric's phone to judge. Not compared: intros on
the computer.

## The numbers

Share of pixels that differ a lot (a channel more than 48 of 255 apart), in percent: first run → second run → **this run**.

| Room | Phone, start view | Phone, Close | Computer, start view | Computer, Close |
| - | - | - | - | - |
| alfil | 3.12 → 0.14 → **0.14** | 3.08 → 0.14 → **0.15** | 2.46 → 0.24 → **0.24** | 2.80 → 0.20 → **0.20** |
| bigboy | 2.57 → 0.23 → **0.24** | 3.84 → 0.22 → **0.23** | 2.62 → 0.36 → **0.34** | 1.76 → 0.20 → **0.20** |
| birdie | 2.68 → 0.14 → **0.15** | 0.59 → 0.26 → **0.26** | 0.70 → 0.20 → **0.38** | 0.34 → 0.18 → **0.41** |
| chandy | 0.49 → 0.10 → **0.10** | 0.20 → 0.13 → **0.12** | 0.74 → 0.15 → **0.14** | 0.52 → 0.10 → **0.10** |
| clown | 5.42 → 0.20 → **0.19** | 5.46 → 0.26 → **0.26** | 2.86 → 0.20 → **0.19** | 4.63 → 0.20 → **0.20** |
| dash | 2.51 → 0.20 → **0.20** | 2.01 → 0.18 → **0.18** | 1.98 → 0.18 → **0.18** | 1.83 → 0.16 → **0.17** |
| folio | 0.84 → 0.11 → **0.12** | 0.58 → 0.10 → **0.10** | 0.53 → 0.07 → **0.08** | 0.41 → 0.33 → **0.11** |
| gardener | 2.12 → 0.14 → **0.15** | 2.14 → 0.14 → **0.14** | 1.63 → 0.24 → **0.23** | 1.90 → 0.15 → **0.16** |
| gingerbread | 0.61 → 0.20 → **0.21** | 0.64 → 0.30 → **0.29** | 0.69 → 0.31 → **0.30** | 0.71 → 0.18 → **0.17** |
| grex | 1.13 → 0.17 → **0.18** | 1.02 → 0.13 → **0.13** | 0.87 → 0.12 → **0.12** | 1.08 → 0.17 → **0.17** |
| hollow | 1.46 → 0.20 → **0.31** | 1.54 → 0.13 → **0.13** | 1.05 → 0.17 → **0.17** | 0.78 → 0.14 → **0.14** |
| pig | 3.17 → 0.17 → **0.26** | 2.81 → 0.22 → **0.22** | 3.72 → 0.23 → **0.39** | 3.26 → 0.34 → **0.33** |
| recluse | 0.12 → 0.10 → **0.12** | 0.13 → 0.10 → **0.10** | 0.10 → 0.13 → **0.10** | 0.14 → 0.15 → **0.15** |
| recluse-landing | 0.87 → 0.02 → **0.03** | 0.10 → 0.09 → **0.09** | 0.04 → 0.02 → **0.02** | 0.11 → 0.12 → **0.12** |
| recluse-top | 1.19 → 0.07 → **0.09** | 0.33 → 0.11 → **0.11** | 0.20 → 0.12 → **0.14** | 0.17 → 0.13 → **0.83** |
| smudgy | 1.25 → 0.17 → **0.18** | 0.74 → 0.17 → **0.18** | 0.69 → 0.20 → **0.20** | 0.23 → 0.17 → **0.17** |
| tiger | 1.69 → 0.20 → **0.71** | 0.58 → 0.12 → **0.12** | 1.05 → 1.07 → **1.06** | 0.79 → 0.13 → **0.13** |
| timber | 3.46 → 0.15 → **0.18** | 2.00 → 0.14 → **0.14** | 2.46 → 0.17 → **0.27** | 2.26 → 0.14 → **0.15** |
| tower | 0.44 → 0.12 → **0.12** | 1.06 → 0.19 → **0.19** | 0.39 → 0.26 → **0.25** | 0.24 → 0.22 → **0.22** |
| tower-floor | 1.90 → 0.20 → **0.20** | 0.80 → 0.07 → **0.07** | 0.57 → 0.28 → **0.28** | 0.16 → 0.08 → **0.10** |
| tower-floor-walk | 1.84 → – → **0.34** |  | – → – → **0.85** |  |
| zebra | 5.63 → 0.19 → **0.19** | 1.71 → 0.55 → **0.17** | 2.90 → 0.36 → **0.26** | 2.05 → 0.62 → **0.34** |
| zebra-back | 0.55 → 0.31 → **0.32** | 0.30 → 0.28 → **0.13** | 0.36 → 0.22 → **0.31** | 0.40 → 0.41 → **0.32** |
