# Two tests that sometimes needed a second try (Dec 30, 2026)

Nothing in the game changes.

- **boss-smoke, Chandy:** the test gives him a bishop on a6 so his first capture, and with it his lock-on, comes at once. After 1.e4 b5 the
  bishop can't get there, and the knights' moves that followed gave him nothing to take. The test now plays 2.a4 in that case, and he takes the
  pawn. Checked over all 20 of his first moves: he has a capture after each.
- **back-into-match, a phone asleep in Squads:** the test slept the phone for 7 seconds and expected a message to have waited for it. A quiet
  match can go longer than that without one. The phone now sleeps until a message is waiting, up to 45 seconds more. What it checks on waking
  is the same.
