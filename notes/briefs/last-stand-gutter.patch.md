# The Last Stand test and the knocked-over pawn (waits for Eric's OK: a guard test)

`e2e/formats.spec.ts:235` (named in docs/rules/eric.md for the end page's box widths) failed once on main 039d0caf, phone, line 383:
"pawnHop right gutter" 376.3, limit 374. It passed on its retry.

**Cause (measured, Dec 28):** the battle was lost, so the champion's finisher knocked your pawn over. The test reads your pawn's square art
box; tipped by 84 degrees its empty corners reach 378 to 427 px at 390 wide. The pawn as drawn reaches at most 360 (6 bosses, 390 and 360
wide). Local runs of the test were all wins or draws (8 of 8), where the box stays under 349. So it fails only when the 3-move battle is lost.

**Fix:** where the sampler does `put("pawnHop", …)`: only while your pawn isn't turned
(`getComputedStyle(document.querySelector(".results-duo .rd-pawn")).rotate` is `none` or `0deg`). While it is turned, sample its drawing
instead: its outline's points (shares of the box: head top .5/.183, head sides .39 and .61/.24, collar .33 and .67/.42, foot .228 and
.772/.80 and .894) turned by the same angle about the box's middle, and hold that inside the same 16 px gutters. Then force a lost battle
once locally (`?scene=boss-loss&boss=stranger&finisher` is the widest) to see the new check read a turned pawn.
