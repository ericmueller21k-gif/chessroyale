Title: The 50 v 50's numbers clear of the clock in medium windows, and three tower items clear of the hearts

Lane: light (CSS, and a few words marked in the markup).

**What a player sees**
- **50 v 50 on a computer, windows 1100 to about 1290 px wide:** the board's clock lay over your points and the cut line. Now every number and label is whole and clear of the clock, which stays where it was. The board keeps its size and place.
- The numbers' type goes by the board's width, from 11 to 20 px. They're smaller than before in most windows: 15.8 px at 1536 x 730 (was 20), 16.6 at 1440 x 900 (was 20), 12.6 at 1280 x 720 (was 17). At 1600 px wide and up they're 20 px as before.
- Each number keeps the room of its widest value ("T34/50", "+112.5", "1 v 1 at move 43"), so no number moves another.
- New shorter words, only over a board under 496 px (windows under about 1280 px): "Place", "Points", "Cut", "in 11", "1 v 1 at 43".
- In windows from 1100 to about 1180 px even the short words don't fit beside the clock. The row starts up to about 80 px left of the board there, over the empty strip above the scoreboard.
- **Battle Tower, from 1100 px:** with two or three items, their icons lay over the hearts. Their words are now under the icons.

**Already done:** the item over the floor number at 900 px was fixed on Dec 23.

**Checks**
- New, `e2e/desktop-board.spec.ts`: the widest numbers and the widest clock (with its Extra time dots) at 900, 1100, 1200, 1280 and 1366 px. It fails on the old code (202.7 px of overlap at 1100).
- Changed, `e2e/battle-tower.spec.ts`, the small window test: the item was measured as one box (5 parts) → its icon and words apart (6 parts). Added: one and three items on "Floor 100" at the same five widths. It fails on the old code at 1100 px.
- No check that guards a rule in `eric.md` changed. "A computer's 50 v 50 (Eric, Nov 26)" passes as it was.
- Run locally: those three tests, `crowd-scoring.spec.ts` on a computer, and the typecheck. CI hasn't run on it yet.

The key-sizes sheet (with 1100, 1200 and 1280) and the before/after: branch `stills/layout-fixes-12`, folder `stills/`.
