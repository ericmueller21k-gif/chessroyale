# A solo boss token waits for the server's 5 minutes again (Dec 3, 2026)

The review of #1192, Should 1: the first solo check counted 10 of the record's moves toward a token, so a made-up 10-move record dropped
one in 10 seconds (about 2 minutes for a day's 3, against about 45 before). **Call:** a solo finish counts when the replay takes its
record and `BOSS_TOKENS.minutes` (5) passed by the server's clock, its moves never counted (`battleCounts({ moves: 0, ms })`), as before
Dec 3. Online battles keep "10 of your moves or 5 minutes": the room counts its own moves.
