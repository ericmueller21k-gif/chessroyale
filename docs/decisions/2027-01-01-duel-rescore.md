# 1 v 1: our own program scores a few moves of every ranked game (Jan 1, 2027)

**Why:** our own program should have a say in every ranked 1 v 1 game.

**Now:** a game both devices agree on settles at once, as before. As it settles, the server draws two of each player's moves at random
(`FAIRPLAY.duel.spotPlies`), and our residents' program scores them afterwards.

- Our numbers then stand for those moves in the stored check.
- A device's number that differs from ours on the same build: our program scores the rest of the game, and the game is read on our numbers.
- The difference is noted on the side's check as before (`x`), for a person. It raises no watch or review by itself (`disputeWatch`).

**Calls made**
- Nothing waits for it: not the game, rank points, or the two-game rule (the director's call). An earlier draft held the game for the drawn
  moves, which would have been too late for that rule.
- A corrected game counts from the player's next reading. A decision already taken stands until the normal release.
- The drawn moves come last in our program's list. If it's away, they wait for it until the game's moves are cleared.
- The devices' numbers stay on the game's row until then. The app is never told what was drawn.
- Nothing is drawn in a game with a move nobody scored, or with a player nobody checks.

**Cost:** 4 moves a game, about 3 s of the host's time.
