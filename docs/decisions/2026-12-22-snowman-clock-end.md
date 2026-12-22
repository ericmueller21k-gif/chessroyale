# The Abominable Snowman ends it at 0:00 (Dec 22, 2026)

Eric, Dec 22: "after the abominable snowman counted down to 0, it took 20 seconds for him to do the thing that kills me ... when it hit 0,
maybe a second or two later it should fire off, but not 20."

**Cause:** the clock running out on your turn still sent the turn off to be scored, though there was no move in it, and his scene waited for
the scores. An answer the engine server loses is asked for again only after 20 seconds (`SERVER_LOST_MS`).

**Now:** no move in at 0:00 ends the battle right then (the late pick's grace is 0.3 s), online and on the device, with nothing scored.

**A move that went in before 0:00** may wait `SNOWMAN_MATCH.lateScoreMs` (1 s) more for its scores, then the battle ends and that move isn't
played. Only a move that may be mate is waited for longer, because it wins.

This changes one line of [the clock's note](2026-12-21-snowman-clock.md): "a move of yours already in is played first" now has that limit.
