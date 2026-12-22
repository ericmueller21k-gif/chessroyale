# Review: the two-board fight pays like one minion's fight (Dec 22)

Read-only, fresh eyes, about 40 minutes. Branch `claude/two-boards-xp` at e32e970107388af3fd9aa9ed39697860987aa6fe against `origin/main`. PR body: `notes/pr-body-two-boards-xp.md`. Eric: "same xp" as one normal minion. The app now starts and
finishes one solo boss battle on the server for the pair (`two-boards-xp.ts`, `notePair`), with no server change. Coins can be bought with money, so a way to earn more than one fight's pay is a finding.

1. **One fight, one reward, never more, never none:** won, lost on either board, drawn, out of time, left before and after the 10-move mark, Try again. Compare each with a normal minion's fight by the same ending; the helper ran only a win.
2. **Reloads and two tabs:** a reload at each stage (before the server answered the start, mid-match, with one board won, on the result), a tab closed for good, the same account in two tabs or on two devices, a result that couldn't be sent
   and goes out later. Never paid twice, never lost, never a loss for a fight that was won.
3. **The kept match and other games:** a kept pair and a new solo game, a tower floor, an online match, Santa's fight, the Snowman's; a kept solo game and then the pair. The question comes when it should, once; Forfeit costs exactly one loss
   and one life; Cancel changes nothing. `account.ts` changed for every solo game (`keptAny`, `dropKept`, `meRequest`'s `resume`): prove a normal kept boss battle and a kept tower floor behave as on main.
4. **The board it reports:** the one with the most of your moves, among the won ones for a win. Its moves, accuracy, boss and log agree with each other. No quest, streak, best rating or stat is easier with two boards than with one.
5. **Fair play and the game log:** what the server and the review page read of such a game is true and doesn't make an honest player look odd.
6. **Guests, a signed-out player, an offline start, the solo pause switch** (`startTwoBoards` doesn't look at `isPaused("solo")` as `startSolo` does: say what a player sees with it on).
7. **Memory and speed:** nothing new runs every frame; `account.ts` now imports `two-boards-kept.ts` (and `solo-kept.ts`, `tower.ts` through it): did the first download grow?
8. **The tests:** break the reward twice, the board choice and the kept id, one at a time, and see a test fail for each (push nothing).

Give each finding as: where, what a player would see, how sure you are, blocking or not. Report by message to the director; a weakness that works today goes there only, never in a public file. Write no code, open no PR, comment nowhere.
