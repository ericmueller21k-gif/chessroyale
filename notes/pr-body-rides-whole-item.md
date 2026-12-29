# What a pawn holds on a ride is drawn whole

On a ride, a held item was cut at the seat along with the pawn, so a briefcase on Boingo's Pogo or the Shopping Cart lost its bottom half. Now the item is drawn whole, and only the ride's own body in front hides any of it. Eric approved the picture of eight rides on Dec 29 ("1, 2, 3, and 4 are fine", picture 2).

**What players see**
- All 25 rides, with every held item. The pawn, the ride and the item keep their size and place.
- The Chimney had the same cut and has the same fix.
- No new text.

**Where a ridden pawn shows, all changed**
- Home's big pawn, the side menu's Profile icon, the locker's preview, the item preview, your profile and the public profile, and the opening and Squads tutorials.
- The town (you and everyone else), its rooms and shops, the tower's lobby, the tutorial's town and tower lobby, and the dungeon's token maze. Side, back and front views, standing and moving.
- **No ride is drawn** beside the board, on the boss stage, in queues or seats, or in the Colosseum. Ride tiles (crates, Wearing rows, trades, end pages) show a pawn holding nothing. These are unchanged.

**How:** the seat's cut now applies to the pawn and what it wears. The held item is its own layer, between the pawn and the ride's front. There are no numbers per ride. The town's frames grow downward to fit the item.

**For Eric to know:** the longest items (the Gift-Wrap Tube, the Magician's Staff) reach a little below the runners of the Candy Cane Sled and Santa's Sleigh and the wheels of Birdie's Train. The approved picture drew rides at full size, and the game draws them at 0.75.

**Checks changed or removed:** none. **New:** one in `worn-fit.test.ts` (the item is never cut on any ride, still or moving) and one in `town-rides.test.ts` (the town's frames have room for all of it, with the foot and size unchanged). Both fail on main's code.

**Tested here**
- Typecheck of all packages, and again for the app and e2e after the last test edit. Both unit test files pass (20 tests).
- Three checks from `pawn-size.spec.ts` on the computer project: the cart at every zoom, the pictures' memory and the tower's lobby. They hold the parrot, not a long item.
- By eye: 25 rides with four items, before and after, and three items in the town's views. Home, the locker, your profile and a battle at all eight key sizes: no item leaves the page or covers words.
- Not looked at: the public profile with a rider, the dungeon's maze and the shop rooms. They use the same drawing code.
- Not measured: in the town, a rider holding something keeps two more pictures the size of a pawn. The memory check doesn't count them.

Targeted lane (30 specs plus the smoke set). Stills: branch `stills/rides-whole-item`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw2DyDdkc6Z4xQkFco
