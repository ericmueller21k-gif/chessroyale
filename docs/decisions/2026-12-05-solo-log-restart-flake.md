# The 50 v 50 restart test: nobody mates before the first cut (Dec 5, 2026)

PR #1274's unit run failed solo-log-honest.test.ts ("expected [pick, start, speed] to include 'restart'"). The cause was the test, not load
or the game: its stand-in bots play the first legal moves, near-random chess, and with Math.random seeded 3 of 800 games (seeds 93, 176, 265,
both starts) ended in mate at moves 7 to 14, before the first cut, so the restart vote never came. The game was right: no cut, no vote.
Now the stand-in engine and your pick play only moves that don't end the game (no mate or stalemate), so every game reaches the first cut.
