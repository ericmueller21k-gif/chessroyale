# Layout fixes: names stay whole, bosses' words clear their counts, Babur's board fits its row

Seven findings of the layout audit (73 to 78, 94) and Squads' first-time tips.

**What a player sees**
- **1 v 1 on a phone (74):** a long name is whole beside a rank and a flag. The rank gives up its points first, then the name shrinks, to 11 px at the least. If that isn't enough, only the rank's emblem stays, and a tap on it still opens Ranks. At 360 px that happens beside a long rank. The strip's height and the clock are the same.
- **A boss's words on a phone (75):** they no longer cover the count or the meter in his bar (Puddles, Hollow, Chub & Chirp, Don Dough), with one, two or three bosses. The box is a few px shorter. In a split bar, Puddles' seed bar is now beside "Seeds 5" instead of under it.
- **Babur in a tower party, windows under 1100 px (73):** his board is every other boss's size. At 1098 x 800 it goes from 536 to 496 px, and the list under it from 1 of 4 players to all 4, with the chat whole.
- **The players' list (76, 77):** the check's room is always kept, so nothing moves when someone picks. A long name is smaller from the start, 11 px at the least. The columns' gaps are a few px tighter, most of all beside the champion on a phone. The 50 v 50's points column is one width at any score, so names no longer change size as scores change.
- **50 v 50, after you're out (78):** "Everyone at the cut line was tied, and ties go through." is centered.
- **Squads' first-time tips:** they stay on the tip you were at, with "Don't show these again" still ticked, when the big board jumps to your next one. They went back to the first tip.
- **Hollow on a small phone under a banner (94):** after a wrong try into the dark, "Bulb out · 9 left" is whole; "Your move." steps aside when the row is too narrow.
- **Babur in a raid, windows 940 to 1099 wide and 710 to 731 tall:** the move count goes under the status, as every boss's does over a small board. 73's smaller board made his name touch it.

No new text.

**What's left**
- The players' list at 360 px: a raid still cuts the longest names ("Maximilian Wolfe"), and a tower party cuts names of about 13 letters or more. A party at 390 px cuts "Maximilian Wolfe" by 1 px.
- Sixteen wide letters (all M's) are still cut in the 50 v 50 list at 360, 390, 900, 1024, 1366, 1536 and 1920 px, in a raid's at 360, 390, 1024, 1366, 1536 and 1920, and in a 1 v 1 at 360 (all W's).
- Timber's strip is two rows tall, so his words still cover part of it. A long line can cover Babur's pump, which has no number.
- In a raid Babur's board can be up to 32 px smaller than other bosses' (his bar is taller). That is worked out from the CSS; a raid with him wasn't played.

**Checks:** all added, none changed that guards a rule in `docs/rules/eric.md` (`ranked-1v1.spec.ts` guards one; it only gains a test). Each new check fails on main: `ranked-1v1` (1), `boss-bubble-header` (4), `tower-party` (1), `crowd` (2 tests, and a block in the cut's test), and a block in `battle-tower-shared`. Changed: the 900 x 700 test in `crowd` measured every bot name at one size → now at the size the list draws it. `shop.spec.ts:822`: one tap on Grex's dealer → a second tap if the first one set you off and the forklift stopped you on the way (that is its Nov 4 design; one tap in 40). New: a check for the tips (fails on main) and one for 94 in `hollow`.

**Tested here:** typecheck, the unit tests of the changed modules, the new checks and the specs around them. The 50 v 50 list at 4x CPU slowdown: 1,097 frames in 20 s against main's 1,042, measured before 77's CSS. It merges cleanly with `claude/wide-columns` (#1679); 73 was also built and tested with it in, before 77 and 78. The list is shared, so CI runs every spec. Targeted lane.

**Stills:** `stills/layout-fixes-9`, light and dark, all key sizes and 1536 x 730. The checks in 76's sheets and 78's screen ("0th of 100") are staged; 74's players are in placements, so their emblem's box is empty.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsUcrfs5jhoZMGuP83
