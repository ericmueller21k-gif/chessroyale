Eric, asked whether the Holiday Dungeon's two-board fight should pay the same as one normal minion: "same xp". It paid nothing before.

**What players see**
- The two-board fight pays XP and coins, and counts for the streak, quests and stats, exactly as one normal minion's fight does.
- Its result page shows them as a normal minion's does. "No XP for this game." is gone.
- After a reload the fight goes on as the same game. Starting another solo game first asks "Forfeit your game in progress?", as for any kept fight, and Forfeit there is one loss.
- **A bug fixed for every minion:** with solo games paused (a kill switch), meeting a minion cost a maze life for a fight that never started, and dropped you on home. Now you're back where you were in the maze, no life lost, with the usual "resting" line. The pair does the same, and a match begun before the pause stays kept. A normal minion's kept fight now says why Resume can't go on; before, its card just came back.
- The two-board fight left before its first move records nothing but is a loss in the maze, as a normal minion's is. The question says so ("You'll go back to the maze, and Cocoa and Nutmeg win this fight. It counts as a loss.") and turns to Resign's words once the first move comes, even while it's open.
- One kept 24 hours or more starts again as a new fight, as a normal minion's does.

**How**
- The pair is one solo boss battle on the server: one start, one result, through the path a minion's fight takes. No server code and no number changed, so every check the server makes on a minion's result applies here.
- **The result reports one board, never both added up:** the one you made the most moves on (among the boards won, for a win; else among those you haven't won, so your history doesn't name a minion you beat, unless that board has under 15 moves, the daily reward's mark). Its moves, accuracy, boss and game log all come from that board. Added up, two boards would reach the 10-move mark and the daily reward's 15 moves in half the moves. The ending board alone would pay nothing for a long fight lost early on the other board.
- Sent twice or after a reload, it pays once: the server closes the game with its first result.
- Not as a normal fight: with one kept match open in two tabs, both play on and the first result counts, even a loss. A normal fight stops the older tab. It still pays once.
- Known limit: a normal minion's fight kept through a solo pause, resumed after it, pays but doesn't beat its minion in the maze.
- `?twoboards=1`, the test address, pays nothing ("No XP: test game.").

**Changed checks:** none removed or loosened. The reload check with one board won now reloads twice and also counts that board's moves. Added:
- `e2e/two-boards.spec.ts`: the pay beside a normal minion's; leaving before the first move, beside a normal minion's; solo paused, for a normal minion (fails without the fix), one with a kept fight, and the pair; the question to leave, from the gear and a computer's side menu, asked once play has begun or already open.
- `two-boards-pay.test.ts`: a win by mate on both boards, through the server's own replay, pays one win bonus and one quest.
- `two-boards-xp.test.ts`: 11 tests; the 5 from the review each fail with their fix taken out. Since the first review round, the mark for a loss's board went from 10 moves to 15. `solo-resume.test.ts`: 1.

**Tested:** typecheck, the unit tests around the change, and the new e2e tests on phone and desktop.

**Compared by hand** (a local script, not in this PR), the pair beside a normal minion's fight: a real win by mate on every board, a loss, a time-out, a resign after 10 moves and after 1. Same XP and coins each time. All but the last count as 12 minutes by the test server's switch. Not compared: closing the tab for good, or a guest.

**Sheet:** `notes/sheets/two-boards-xp.png`, the pair's result page beside a normal minion's at all eight key sizes: +120 XP and +22 coins on both.

`notes/sheets/two-boards-ask.png`: the question to leave, at all eight.

**Lane:** full (coins, stored results): label `full-e2e`, fresh reviewer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuQrx9euAtCNocaBoE
