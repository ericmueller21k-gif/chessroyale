# The cut test's planted scores, set within each team (Dec 2, 2026)

`e2e/crowd.spec.ts:7` failed both tries on #1168's CI (iPhone SE (3rd gen), `:64`, "you went through"). CI's trace shows the cause. Before
any move the top bar read 35th at −112.5 with the line at −111.2. The test had set each score by the player's place in the whole lobby
(`-100 - (i % 37) * 0.7`), but the cut is a team's line and the sides are drawn at random, so where you stood on your own team was a
draw. That draw had put 34 of the 53 higher scores on your team, so you started below the line, and playing the engine's best move
(e2e4, the top of the judge's search) couldn't save you. That draw happens about once in 600 games (0.16%; a probe of 16 games gave 20 to
31 teammates above you). The retry's trace shows all of this. The first try left no trace of its iPhone game. Neither the engine under load nor the browsers' nice +10 played a part. The game is right: a player below the
line before the move goes out.

The fix is in the test. Scores are now set within each team: 24 bots above you, the rest below −119. That makes you 25th of 50 and 8.5
points above a line near −121, more than one move at the first cut can change (a ±2 cap, a miss at −4).
