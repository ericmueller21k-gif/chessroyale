# The small computer window: the clerk, the raid's chat, and the party's hearts on phones

**What changes for players**
- In a mouse window 900 to 1023 px wide, the Battle Tower's clerk can be clicked again, so a climb can start. The town chat's box covered him; it now takes the height it has in the framed town (150 to 190 px).
- In the same window, a raid's and a tower party's scoreboard and chat are a row of their own under the board. The chat and its Send button are whole, and the God King's words and the champion's have the space beside the board to themselves.
- On 360 and 390 px phones, a tower party's hearts no longer lie over "Floor 1": the title moves left. The type stays 17 px.

**Causes**
- The scoreboard and the chat were placed beside the board's corner, to the right of the God King, in a window with no side menu and no left column. One rule in `board-size.css` fixes both faults.
- The tower's title was centered with no regard for the "P1/2" beside the hearts. The strip is now a grid whose empty left column gives way first.

**Other sizes:** boxes compared before and after at the 8 key sizes, 1536 x 730, 1280 x 720 and 800 x 700, guest and signed in for the lobby. The one other move is a solo floor's title at 360 px, 8 px left (it touched the hearts).

**The cost:** between the listed sizes the board gives way to the new row (a raid's, before → after): 1023 x 700, 520 → 424 px; 1023 x 768, 520 → 496; 960 x 700, 456 → 424; 900 x 600, 400 → 336. A tower party's at 1023 x 700: 488 → 400. At 960 x 950 it keeps its 456.

**Left alone:** mouse windows from 1024 to 1099 px; `board-layout.spec.ts` fixes a solo raid's scoreboard place there.

**Changed checks (old → new):** none changed or removed. Three added, each seen failing on the old CSS:
- `battle-tower.spec.ts`: none → at 900 x 700 the chat box ends above the clerk and a click opens his card (this file also holds the sharp-pawn guard, untouched).
- `board-layout.spec.ts`: none → an online raid at 900 x 700: scoreboard and chat under the dock and the God King, in line with the board and the Moves box, Send whole, the board still 400 px.
- `tower-party.spec.ts`: none → at 360 and 390 px the title ends at least 4 px before the hearts, on their row.

**Tests:** typecheck; six unit files that read these styles or the impact map (51 tests); the three new checks (the raid's six times over, for different bosses); the tower's five item tests. CI hasn't run.

**Stills:** branch `stills/small-window`, folder `stills/`.

**Lane:** targeted. CSS only, but it moves panels on a game screen.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrzgqDBr4kAkNALc3j
