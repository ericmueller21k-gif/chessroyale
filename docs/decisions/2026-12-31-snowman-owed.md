# The Snowman's clock never beats you while our server owes an answer (Dec 31, 2026)

- **What was wrong:** his 3-minute clock never stops (Eric, Dec 21). If our engine server went silent with under about 60 s left, the
  clock reached 0:00 before the 60 s after which such a match ends with no result. You lost on time, and a life, though you had moved.
- **The rule (the director's go-ahead):** at 0:00, when the server has owed his move, or your move's scores, for over 5 s
  (`SNOWMAN_MATCH.owedMs`), the match ends with no result, the ending it already had. One check in `matchClockEnd` (`lobby.ts`).
- **Unchanged:** the clock on screen; a server that is only slow; a clock run out on your own turn.
- **Not done:** stopping the clock while the server thinks. That would change Eric's rule and what the clock shows.
