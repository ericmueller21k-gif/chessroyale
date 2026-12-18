# The streak's prizes wait on a device's word (Dec 3)

Merging #1204 into the day streak: a solo-only player must not get a boss crate pick with no checked game.
**The call:** a device game (SOLO_PAY) still counts as the day's full game, since it pays the daily reward. Its day-3 key or day-7 pick
waits like its levels: games that earn coins pay the owed ones, oldest first, 2 a game (`SOLO_PAY.waitingPerGame`) beside their own, and
the device card says within how many games. **Why:** #1204's rule and cap (its review's S2). All at once, a months-long device streak
cashes in with one room game; dropped, honest players lose day 7 for playing solo. Days before `STREAK.prizesFrom` (Dec 3) owe nothing.
