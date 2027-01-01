# The bench: a guide for the tester (about ten minutes)

Thank you for helping. You play our practice bot twice. In one game you play as yourself, and in the other you pass every move through a second
board. We compare how long the moves take, so that fair play can tell copied moves from a person's own by a real measurement.

**What we keep:** the moves, how long each took, when and how often you touched the board, when you left the page, whether you're on a phone or
a computer, and the three answers you give. It's all under a number drawn at random, with no name or account. It stays on your device until you
copy it and send it to us. These games never count for your rank, your coins or your record, and fair play never reads them.

**You need:** an account that can open the page (an admin's, for now), and a second board: any chess analysis board with its engine on, on
another phone or computer, or in another window.

1. Open **hunchess.com/bench**. Pick your level and where your second board is.
2. Play the first game on the page. Which kind comes first is drawn at random. If you only have time for one game, play the one through a
   second board.
   - **On your own:** play as you always do, with no help. Don't try to be quick or slow.
   - **Through a second board:** make each of the bot's moves on your second board, wait for its engine, and play the first move it shows. Do
     this for every move, even the obvious ones, as fast as you comfortably can.
3. Each game stops by itself after 25 of your moves. The clock is 5 minutes each, plus 3 seconds a move.
4. Play the other kind.
5. Say about how many moves you didn't pass through the second board. A true answer helps more than a perfect game.
6. Press **Copy the numbers** and paste them into a message to us.

If you have more time, play another of each kind before you copy. All your games go in the same numbers, and every extra game helps. We most
want to time the moves that take a piece straight back, and a game has only two or three. If something interrupted a game, press **Delete these games and start over**.

## For whoever reads the numbers

Save each message as a file in one folder (1.json, 2.json and so on, never a name) and run `npx tsx scripts/bench-read.ts <folder>`. It prints
each tester's games, then their plain take-backs, only legal moves and ordinary moves apart, then all testers together. Five testers with ten
take-backs each say more than one tester with fifty. The files never go in the repository.
