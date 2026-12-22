Eric, asked whether the Holiday Dungeon's two-board fight should pay the same as one normal minion: "same xp". It paid nothing before.

**What players see**
- The two-board fight pays XP and coins, and counts for the streak, quests and stats, exactly as one normal minion's fight does.
- Its result page shows them as a normal minion's does. "No XP for this game." is gone.
- After a reload the fight goes on as the same game. Starting another solo game first asks "Forfeit your game in progress?", as for any kept fight, and Forfeit there is one loss.
- **A bug fixed for every minion:** with solo games paused (a kill switch), meeting a minion cost a maze life for a fight that never started, and dropped you on home. Now you're back where you were in the maze, no life lost, with the usual "resting" line. The pair does the same, and a match begun before the pause stays kept.

**How**
- The pair is one solo boss battle on the server: one start, one result, through the path a minion's fight takes. No server code and no number changed, so every check the server makes on a minion's result applies here.
- **The result reports one board, never both added up:** the one you made the most moves on (among the boards won, for a win). Its moves, accuracy, boss and game log all come from that board. Added up, two boards would reach the 10-move mark and the daily reward's 15 moves in half the moves. The ending board alone would pay nothing for a long fight lost early on the other board.
- Sent twice or after a reload, it pays once: the server closes the game with its first result.
- `?twoboards=1`, the test address, pays nothing ("No XP: test game.").

**Changed checks:** none changed or removed. Added:
- `e2e/two-boards.spec.ts`: the pair's XP, coins, stats and result page equal a normal minion's, with a reload mid-match (one start on the server); the same result sent again pays nothing.
- `e2e/two-boards.spec.ts`, solo paused: a normal minion's fight (fails without the fix) and the pair's, with a kept match.
- `two-boards-xp.test.ts`: 6 tests. `solo-resume.test.ts`: 1 test, a kept two-board match.

**Tested:** typecheck; the unit tests around the change; the new win test on phone and desktop, the two pause tests on phone.

**Compared by hand** (a local script, not in this PR), the pair beside a normal minion's fight: a loss, a time-out, a resign after 10 moves and a resign after 1. With the win in the e2e test, all five pay the same XP and coins. Every one but the 1-move resign is counted as 12 minutes and at least 10 moves by the test server's switch. Not compared: closing the tab for good, or a guest.

**Sheet:** `notes/sheets/two-boards-xp.png`, the pair's result page beside a normal minion's at all eight key sizes: +120 XP and +22 coins on both.

**Lane:** full (coins, stored results): label `full-e2e`, fresh reviewer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuQrx9euAtCNocaBoE
