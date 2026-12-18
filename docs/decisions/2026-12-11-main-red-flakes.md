# Main's red of Dec 11: two checks that passed only on their retry (Dec 11, 2026)

- **Moo's words (the game):** a line placed on his breath's low frame kept its place at the high one, 8.1 px over his head with its tail in
  it (`stillFits` kept only the box 8 px off). Now a kept line is placed again once his head comes nearer than its tail's tip (`TAIL_TIP`,
  10 px), so it rests at his highest frame. The check is unchanged (its file guards a rule).
- **The Stranger's fade (the test):** it asked the last frame seen for alpha under 0.2, which depends on how often frames come. His drawn
  state now carries the clock it was drawn at (`at`), and each frame's fade is checked against it, at any spacing.
