Title: Town shop: bigger, in its neighbor's spot, with bunting and a sidewalk sign

**What players see** (Eric, Dec 12: "make it the size of both of them combined ... something a little flashy ... something that sits outside the door")
- The shop on Colosseum Row takes the look-alike on its left and its own place: one front as wide as both (151 px in a player's town, 132 px in an admin's). The row closes the gap, and no other front moves.
- It stands 0.15 squares forward of the row (`TOWN_FEEL.shopStep`), and a pilaster at each end keeps its edges clear of its neighbors.
- Zest, drawn as pixels in its one picture (no new art loads, no animation): red, gold, white and blue pennants under the cornice, and a "NEW" sidewalk sign by the door. Five windows a floor, a bigger "SHOP" sign, and the awning runs between the pilasters.
- The door is centered on the front. The tap, the card, Go in, the map and the chat links all still walk you to the door. In a player's town the door square is still (0, 39), because the new middle (x 53.65) rounds to the same column.
- Later idea (Eric: "not important to do at the moment"): an inflatable tube-man rook wobbling by the door.

New player text: "NEW" on the sidewalk sign.

**Changed checks (old → new):** none. e2e `town-street.spec.ts` "the shop on Colosseum Row" still holds at (0, 39).

**Tests:** typecheck; unit `town-rows`, `town-world`, `town-player` (46 passed); e2e `town-street.spec.ts` "the shop on Colosseum Row" on phone and desktop (passed).
Stills on branch `stills/shop-front-2`: before and after on a phone and a computer, plus the key-sizes sheet (all 8 cells checked: the shop is whole, centered and readable).

**Fix (statue tap):** the wider shop stands across the east-west wrap line. When you looked at the bronze statue it was opposite the camera, and the tap picker (`world/index.ts` `pick`) projected its corners into two copies of the world. Every tap on the plaza then hit the shop. Now a block is projected whole in one copy. There's a new unit check in `world-engine.test.ts`. e2e `town.spec.ts -g statue` and `town-street.spec.ts` "Colosseum Row" pass on phone and desktop.

**Lane:** light/targeted (town art and layout in `rows.ts`, `street.ts`, `shop-front.ts`, `feel.ts`); a decision note and the area page are updated.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrvixuKNfXn9crdtG6
