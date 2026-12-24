# Tall hats are drawn whole on every skin, and clear "View profile" on home

**What a player sees.**
- On the Snowman and the Gingerbread Man, Bunny Ears, the Easter Bunny Hood and Rabbit in a Hat were cut off flat at the top. All of each shows now. Four hats are drawn a little smaller on those two skins (the Party Hat and the Fire & Ice Crown lost a sliver the same way). The bunny hood keeps its size, so the face shows whole, and only its ears are smaller, with its sparkle kept on it.
- On a phone's home, the tips of the tallest hats ran up to 5 px into "View profile". Under a hat that reaches the top of its box, the pawn is now 7 px smaller about its feet. The line stays where Eric put it.
- The pawn and the other seven skins keep every hat's size. Home with any other hat, or none, is unchanged.

**How.** Those two heads sit higher than the pawn's, and a clip stops every item 9 points above the square. In Items.tsx, `fitOn` shrinks a listed tall item about the line where it meets the head, and `hoodEars` shrinks only the hood's ears. `hatAtCap` marks home's pawn for the CSS rule. This replaces the Dec 17 review's "the cap trims the tips"; the director agreed on Dec 24.

**Words.** None changed.

**Checks.** No existing check changed or removed. New:
- `packages/app/test/worn-fit.test.ts`: no head item passes the cap on any skin; only those two skins draw one smaller; the hood keeps its size; home makes room only for a hat at the top of its box. A new tall hat fails it until it's listed.
- `e2e/home-card.spec.ts`: on three phone sizes the tip stays clear of "View profile", the line doesn't move, and a pawn with no hat keeps its size. It fails without the CSS (3.5 px into the words).

**Tested.** App and e2e typecheck; 63 unit tests in the 8 files about items, pieces, banners and town rides; home-card's spec and home-layout's View profile checks, phone and computer. Home compared pixel by pixel at 12 sizes with no hat, the plain snowman, a Santa Hat and the crown: identical. The five hats looked at 4x on both skins.

**Also checked, no change needed.** Boss Battle's "Add a bot" circles take a tap at every point, under a wide held item too.

**Stills.** Branch `stills/items-worn`: `tall-hats-before-after`, `view-profile-before-after`, `key-sizes-home`, `key-sizes-boss-win`.

**Lane.** Targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvrrf52wieQG6zF3vz
