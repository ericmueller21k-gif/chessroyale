# 1 v 1: a silent pool release waits for the drawn moves (Jan 1, 2027)

**Why:** our own program scores two of each player's moves after a game settles ([why](2027-01-01-duel-rescore.md)). A player let out of the
silent pool before that would have their newest game checked too late: a game older than the release is never read again.

**Now:** a release waits while our program hasn't scored the drawn moves of one of their pool games, for at most `release.settleHours` (48) after
that game ended, as for a game that hasn't settled.

**Calls made**
- They're read again as soon as the numbers are in, so nobody waits for their next game.
- A pooled player's games come before everyone else's drawn moves, and so does the whole of a game that differed.
- The wait is usually about 15 seconds: the program asks every 10 seconds when it has nothing to do, and the four moves take about 3. When it's
  busy, games that haven't settled come first. If it's away, 48 hours is the most a game can add.
