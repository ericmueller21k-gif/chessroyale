# When no device answers the boss's turn in time (Dec 23, 2026)

The online crash hunt found raids stuck on the boss's turn. When no device answered inside its 15 seconds, the turn went from the first device to
the second and back forever. Each answer came in after the turn had moved on, so it was dropped, and a third device was never asked.

- Each device is asked once for a turn. This replaces the Dec 17 host-faults note's "the boss's moves are hosted as before".
- When no device answers in time, our server plays the boss's move at the boss's own strength: one search, counted in the matches' daily budget.
- If the server can't, the first late answer plays, or the battle goes on as it does with no engine. The match is then unvouched.
- A late answer that is already in plays without asking the server, and the match is unvouched, since no second device checked it.
- A power's step that needs no move of his keeps its own fallback. The Hidden Boss and refereed matches work as before.

The hunt also found that a page reloaded after the God King's strike, or after your own Crystal Ball, got that message and no board for the rest of
the turn. The server kept each one as the last thing shown, in place of the turn. Now the turn is sent first, then the strike or the ball.
