# Ranked 1 v 1's test ladder (Dec 12, 2026)

Eric, Dec 11: "I just want to be able to queue 1v1, bots sit and join ... a button that just says like win."

- **Who:** an admin who turned it on for their own account in Settings → Testing (`users.test_ladder`; one gate, `testLadderOn`).
- **Opponent:** the server's own bot, which the game's room plays, at the tester's rating ±60. No resident's record is touched.
- **Ends:** Win (the bot resigns) or Lose (no leave fee), after both first moves.
- **Counts:** only the tester's rank, XP and coins. The game is marked `test_ladder` and fair play never reads it; the account is off the ladder. Turning it off resets the 1 v 1 rank, so a test climb never meets players.
