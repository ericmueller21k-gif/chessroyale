# Rooms on the engine: a picture's edges on whole pixels (the keepers' name tags)

Follows #1342, which listed this as a known difference. Targeted lane (the director decides): one function of the room's drawing
layer and its page; it touches every room's pictures, so the touched area is the rooms' specs. No rule, stored data or test changed.

## What changed

- `packages/app/src/world/pen.ts`, `drawImage`: a picture square to the screen has its edges put on whole pixels by the pen before the
  GPU sees them, as a 2D canvas rounds them (a half goes on to the next pixel). Each corner's place in the picture is moved by as much
  as the corner was, so every pixel shows the part of the picture it did before. A picture at its own size, drawn sharp, is put down
  pixel for pixel from its rounded corner.
- Why: a GPU first rounds a corner to a fraction of a pixel (a sixteenth on the software GPU here and on CI). An edge just past a
  pixel's middle became exactly the middle, the GPU keeps that pixel where the 2D canvas rounds on, and the picture was drawn one pixel
  early. #1342's fix moved only edges exactly on a middle.
- `docs/areas/town-square.md`, "Rooms on the engine": the rule, in "Nothing shifts against the 2D room".

## What a player sees

Ginger's, Birdie's and Babur's "Shopkeeper" tags sat a pixel left or up of the old room's in some views; they are where the old room
drew them. Many other pictures' edges were a pixel off the old room's in the same way and now match it (the table).

## Measured

**The tags.** Ginger's, Babur's and Birdie's rooms, phone and computer, the start view and Close, the keeper's tag and your own, on
both engines: all 24 are 0 px from the old room's. Before, 4 were off: Ginger's on the phone in Close (its left edge at 262.53) and
on the computer in the start view (its top at 127.52), Babur's on the phone in the start view (414.51), Birdie's on the phone in Close
(109.53).

**Every shop and the tower's lobby against `?engine=old`**, with the A/B helper's own scripts (`claude/rooms-ab`,
`scripts/rooms-ab/capture.mjs` and `diff.py`): the share of pixels that differ a lot (a channel more than 48 of 255 apart), in percent,
#1342's final run → **with this change**. 66 of 68 views fell; the median went from 0.18 to 0.06.

| Room | Phone, start view | Phone, Close | Computer, start view | Computer, Close |
| - | - | - | - | - |
| alfil | 0.14 → **0.02** | 0.15 → **0.06** | 0.24 → **0.07** | 0.20 → **0.11** |
| bigboy | 0.24 → **0.02** | 0.23 → **0.06** | 0.34 → **0.03** | 0.20 → **0.06** |
| birdie | 0.15 → **0.30** (up) | 0.26 → **0.29** (up) | 0.38 → **0.13** | 0.41 → **0.08** |
| chandy | 0.10 → **0.01** | 0.12 → **0.05** | 0.14 → **0.03** | 0.10 → **0.05** |
| clown | 0.19 → **0.12** | 0.26 → **0.17** | 0.19 → **0.10** | 0.20 → **0.14** |
| dash | 0.20 → **0.03** | 0.18 → **0.07** | 0.18 → **0.09** | 0.17 → **0.09** |
| folio | 0.12 → **0.01** | 0.10 → **0.04** | 0.08 → **0.01** | 0.11 → **0.06** |
| gardener | 0.15 → **0.06** | 0.14 → **0.05** | 0.23 → **0.09** | 0.16 → **0.08** |
| gingerbread | 0.21 → **0.02** | 0.29 → **0.03** | 0.30 → **0.04** | 0.17 → **0.04** |
| grex | 0.18 → **0.01** | 0.13 → **0.04** | 0.12 → **0.02** | 0.17 → **0.07** |
| hollow | 0.31 → **0.04** | 0.13 → **0.04** | 0.17 → **0.04** | 0.14 → **0.08** |
| pig | 0.26 → **0.02** | 0.22 → **0.10** | 0.39 → **0.08** | 0.33 → **0.21** |
| smudgy | 0.18 → **0.01** | 0.18 → **0.04** | 0.20 → **0.01** | 0.17 → **0.05** |
| tiger | 0.71 → **0.04** | 0.12 → **0.03** | 1.06 → **0.04** | 0.13 → **0.06** |
| timber | 0.18 → **0.03** | 0.14 → **0.05** | 0.27 → **0.06** | 0.15 → **0.11** |
| tower | 0.12 → **0.08** | 0.19 → **0.14** | 0.25 → **0.18** | 0.22 → **0.17** |
| zebra | 0.19 → **0.09** | 0.17 → **0.07** | 0.26 → **0.11** | 0.34 → **0.20** |

The two that rose are Birdie's station on the phone. Its stills differ in things that move by the clock and were at different places
in the two pages: the birds, the departures board's rows and the train. Outside the board, Close differs in 0.11%.

Not compared: the tower's floor room, the back rooms, the walk-up and the bosses' intros (the A/B helper's full pass covers them).

## Checks

- Typecheck passes.
- Phone: the sharp-pawn guard (`battle-tower.spec.ts`), the two engine checks in `shop.spec.ts`, and the room and lost-context tests
  in `town-street-render.spec.ts`: 7 passed. Computer: the ones that run there: 3 passed.
- The full suite has not run on this change: the PR's own run is its first.
- Measured only on a software GPU (headless Chromium). A real GPU keeps a corner's place more finely, so the same edges were less often
  wrong there; with whole-pixel corners every GPU fills the same pixels.

## Changed checks

None.
