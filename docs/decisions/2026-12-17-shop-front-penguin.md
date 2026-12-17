# The shop out front: on the minimap, a BIG SALE sign and a sign pawn (Dec 17, 2026)

Eric, Dec 17: "The shop does not appear on the mini map." "We need to put a sign out front ... like if you were to fold a paper and then
set it down, it kind of looks like a triangle, and then on it, it says like big sale." "A pawn dressed in a penguin costume standing out
front. And he's holding a sign as well ... He just walks back and forth between the width of the shop, and then occasionally does tricks
with the sign, like throws it up and catches it."

What changed:
- **Minimap:** the shop's lot is a block like a home's; on the large map, the bar's shop bag in a ring (no words, like the park and the
  Colosseum), and a tap on it walks you to the shop's door with no card (like a home's portrait). Its lot runs across the town's east-west
  seam, so its block is drawn at both edges and its bag is held inside the map's edge.
- **The sign:** a standing A-frame prop (`houses/sale-sign.ts`), "BIG" over "SALE" in red on cream in the shop's emerald and gold, on the
  sidewalk west of the door. It's walked round like a lamp. Dec 12's small "NEW" sign painted on the facade is gone, so there aren't two signs.
- **The sign pawn:** a baked sidekick sheet (`characters/sidekicks/shoppenguin.ts`). Idle, a waddle, and his trick as the once-through row:
  a dip, the throw, a quarter turn a frame, the catch, a flourish. `town/shop-penguin.ts` paces him from one end of the shop's front to the
  other, rests 0.9 to 2.4 s, and tosses the sign at the first stop after his next trick is due (10 to 20 s apart). The world engine draws
  him from the atlas at a pawn's size (`engine3d.ts drawPenguin`).

Calls made:
- **He's scenery, not a `Person`.** No tag, card, taps, chat, server presence or square of his own. The town's people pass through each
  other anyway, so making him a person would only add ways to break. A tap on him lands on the shop's sidewalk and opens the shop's card.
- **Facing left is its own sheet** (`shoppenguinleft`). Mirroring his picture wrote "SALE" backward, so the left sheet mirrors his body
  and only moves the sign across.
- **The old renderer (`?engine=old`) doesn't draw him.** It's kept only to compare against.
- **Lane:** targeted (drawing and a new figure). Checks: the town's unit tests, one focused check in `e2e/town-street.spec.ts` and the
  town `@perf` specs.
