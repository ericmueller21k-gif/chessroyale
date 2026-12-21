# The Abominable Snowman's clock: 3 minutes that never stop (Dec 21, 2026)

Eric, Dec 21: "You have to beat the snowman in 3 minutes, it's a timer that never stops running, there are no turn timers ... after 3 min
he freezes all your pieces left at once in a blizzard and says an epic line about frozen forever or something, then they all crack and
shatter and you lose".

**One clock** (`Settings.bossMatchClockSeconds`; `SNOWMAN_MATCH.clockSeconds`, 180). It starts with the first turn after his entrance
and runs through both sides' turns, the God King's strike included. His old 3 + 2 bank is gone: no increment, no move clock. The bank only
mirrors what the clock has left, so its own rules lose the battle on time. Its end is kept in the battle's state, so a reload keeps it.

**The server's clock decides.** At 0:00 during his turn the lobby ends the battle then, and his late move is never played. A move of
yours already in is played first (a mate still wins).

**The scene** (`SNOWMAN_BEATS.timeUp`, 5.5 s, then the results): Ginger's blizzard sweeps the board, every piece of yours ices over at
once, he says one of four lines, the ice cracks and shatters (the Stranger's ice shatter) and the pieces go. Nothing new is drawn.

**The device fight** keeps both and still wins nothing.

**Testing:** `?snowclock=N` (5 to 180 s) on the maze's address, where the test switches are on.
