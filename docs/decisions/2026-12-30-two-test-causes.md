# Two tests that sometimes needed a second try (Dec 30, 2026)

Nothing in the game changes.

- **boss-smoke, Chandy:** the test gives him a bishop on a6 so his first capture, and with it his lock-on, comes at once. After 1.e4 b5 the
  bishop can't get there, and the knights' moves that followed gave him nothing to take. The test now plays 2.a4 in that case, and he takes the
  pawn. Checked over all 20 of his first moves: he has a capture after each.
- **back-into-match, a phone asleep in Squads:** the test slept the phone for 7 seconds and expected a message to have waited for it. A quiet
  match can go longer than that without one. The phone now sleeps until a message is waiting, up to 45 seconds more. What it checks on waking
  is the same.

**A third, the same day:** dungeon-save, "a move before the server answers". The pieces and Start over stay greyed for 4 seconds, and the test looked
at them one after the other from outside; on a slow machine the 4 seconds ran out in between. The page now notes both itself, on the first
frame the maze is ready. With Start over left ungreyed on purpose, the test fails as it should.

**A fourth:** dungeon-tokens, the lit tile's color. The test waited 0.6 seconds after a tap and read one pixel; on a slow machine the camera was
still on its way, and the pixel was snow. It now finds the tile and reads it again until it's gold, then until it isn't, 20 seconds at most.
