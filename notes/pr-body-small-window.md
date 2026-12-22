# The small computer window: the clerk, the raid's chat, and the party's hearts on phones

**What changes for players**
- In a mouse window 900 to 1023 px wide, the Battle Tower's clerk can be clicked again, so a climb can start. The town chat's box covered him; it now takes the height it has in the framed town (150 to 190 px).
- In a mouse window 900 to 1099 px wide, an online raid's and a tower party's scoreboard and chat are a row of their own under the board. The chat and its Send button are whole, and the words of the God King or a champion are clear. A solo raid's scoreboard does the same up to 1023 px; from 1024 px it stays where it was.
- Over the smaller boards that row brings (under 432 px), the boss's bar shows "Move N" under the status at 11 px, so it no longer runs into "Boingo the Clown". Up to 649 px tall the name is 14 px (was 15) and the status 11 (was 12). The bar is no taller.
- On 360 and 390 px phones, a tower party's hearts no longer lie over "Floor 1": the title moves left. The type stays 17 px.

**Causes**
- The scoreboard and the chat were placed beside the board's corner, to the right of the God King, in a window with no left column.
- The tower's title was centered with no regard for the "P1/2" beside the hearts. The strip is now a grid whose empty left column gives way first.

**Other sizes:** boxes compared before and after at the 8 key sizes, 1536 x 730, 1280 x 720 and 800 x 700. The one other move is a solo floor's title at 360 px, 8 px left (it touched the hearts).

**The cost (the director's call: keep):** the board keeps its size at 900 x 700, 1024 x 768 and 1060 x 800, and gives way to the row in shorter windows. A raid's, before → after: 1099 x 700, 536 → 424 px; 1024 x 700, 464 → 424; 1023 x 700, 520 → 424; 900 x 600, 400 → 336.

**Changed checks (old → new):** none changed or removed. Three added, each seen failing on the old CSS:
- `battle-tower.spec.ts`: none → at 900 x 700 the chat box ends above the clerk and a click opens his card (this file also holds the sharp-pawn guard, untouched).
- `board-layout.spec.ts`: none → an online raid at 900 x 700 and 1024 x 768: scoreboard and chat under the dock and the God King, in line with the board and the Moves box, Send whole, the board as big as in a tall window. At seven sizes from 900 x 600 to 1099 x 700, the longest name, "Move 100" and "Strikes after this move" are apart and whole, at least 11 px, with the bar no taller.
- `tower-party.spec.ts`: none → at 360 and 390 px the title ends at least 4 px before the hearts, on their row.

**Tests:** typecheck; all of `board-layout.spec.ts`, its new check 9 more times (the boss is random); the other two new checks; `desktop-board.spec.ts`'s "Move 1" check; the bar of all 14 bosses by eye at 900 x 600 and 900 x 700; before the 1024 to 1099 px part, the tower's five item tests and six unit files (51 tests). This branch also carries `claude/refunds-test-race` (the fix of main's broken test).

**Stills:** branch `stills/small-window`, folder `stills/`.

**Lane:** targeted. CSS only, but it moves panels on a game screen.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrzgqDBr4kAkNALc3j
