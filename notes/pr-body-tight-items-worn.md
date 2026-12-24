# Tall hats are drawn whole on the snowman and the gingerbread man

**What a player sees.** On the Snowman and the Gingerbread Man, Bunny Ears, the Easter Bunny Hood and Rabbit in a Hat were cut off flat at the top. They're now drawn a little smaller on those two skins, so all of each shows. The Party Hat's pom-pom and the Fire & Ice Crown's middle flame lost a sliver the same way and are whole too. On the pawn and the other seven skins nothing changes. This is one shared drawing, so it holds everywhere a pawn is dressed: home, the locker, a battle, the town, profiles and the end page.

**How.** Those two heads sit higher than the pawn's, and a clip stops every item 9 points above the square. `fitOn` (Items.tsx) shrinks a listed tall item about the line where it meets the head. This replaces the Dec 17 review's "the cap trims the tips"; the director agreed on Dec 24.

**Words.** None changed.

**Checks.** New: `packages/app/test/worn-fit.test.ts` (no head item passes the cap on any skin; only those two skins draw one smaller). It fails without the fix, and it fails for a new tall hat until it's listed. No existing check changed or removed.

**Tested.** App typecheck; 61 unit tests in the 8 files about items, pieces, banners and town rides. Looked at on 27 pages, the town and a boss battle, on a phone and a computer, and at every key size on home and the boss end page.

**Stills.** Branch `stills/items-worn`: before and after, and both key-size sheets.

**Lane.** Targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvrrf52wieQG6zF3vz
