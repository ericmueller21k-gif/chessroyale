Eric, asked whether the Holiday Dungeon's two-board fight should pay the same as one normal minion: "same xp". It paid nothing before.

**What players see**
- The two-board fight pays XP and coins, and counts for the streak, quests and stats, exactly as one normal minion's fight does.
- Its result page shows them as a normal minion's does. "No XP for this game." is gone.
- After a reload the fight goes on as the same game. Starting another solo game first asks "Forfeit your game in progress?", as for any kept fight, and Forfeit there is one loss.

**How**
- The pair is one solo boss battle on the server: one start, one result, through the path a minion's fight takes. No server code and no number changed, so every check the server makes on a minion's result applies here.
- **The result reports one board, never both added up:** the one you made the most moves on (among the boards won, for a win). Its moves, accuracy, boss and game log all come from that board. Added up, two boards would reach the 10-move mark and the daily reward's 15 moves in half the moves. The ending board alone would pay nothing for a long fight lost early on the other board.
- Sent twice or after a reload, it pays once: the server closes the game with its first result.
- `?twoboards=1`, the test address, pays nothing ("No XP: test game.").

**Changed checks:** none changed or removed. Added:
- `e2e/two-boards.spec.ts`: the pair's XP, coins, stats and result page equal a normal minion's, with a reload mid-match (one start on the server); the same result sent again pays nothing.
- `two-boards-xp.test.ts`: 6 tests. `solo-resume.test.ts`: 1 test, a kept two-board match.

**Tested:** typecheck and the unit tests around the change; the new e2e test on phone and desktop. The fights in it are won by the test's trophy and counted as 12 minutes by the test server's switch, so it compares the pay, not a fight played out move by move.

**Sheet:** `notes/sheets/two-boards-xp.png`, the pair's result page beside a normal minion's at all eight key sizes: +120 XP and +22 coins on both.

**Lane:** full (coins, stored results): label `full-e2e`, fresh reviewer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuQrx9euAtCNocaBoE
