# The Abominable Snowman's clock: 3 minutes that never stop (Dec 21, 2026)

Eric, Dec 21: "You have to beat the snowman in 3 minutes, it's a timer that never stops running, there are no turn timers ... after 3 min
he freezes all your pieces left at once in a blizzard and says an epic line about frozen forever or something, then they all crack and
shatter and you lose".

**One clock** (`SNOWMAN_MATCH.clockSeconds`, 180) from the first turn after his entrance, through both sides' turns. No increment, no
move clock.

**The server's clock decides.** At 0:00 the battle ends wherever it is, then his blizzard's scene. His move landing after 0:00 is never
played, even before the alarm comes. A move of yours already in is played first.

**His time is yours (my call, the review of #1587):** the review measured 16 moves at 4 s each, most of the clock spent on reveals. His
one-seat match now flows as solo's Boss alone: no reveal hold, his move shown for 0.45 s. Measured with an instant engine: 30 moves
(118 s of thinking) at 4 s a move, 43 at 2 s; with 1 s searches, 26 and 35.

**Fair play:** a frozen turn counts unless his freeze held the engine's best move or left one move. That is fairer than a lower
`minCounted`, which would clear a win with no strength evidence.

**The device fight** keeps all this and wins nothing. Test switch: `?snowclock=N`.
