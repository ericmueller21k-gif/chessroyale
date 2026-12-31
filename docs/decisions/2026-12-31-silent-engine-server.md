# A silent engine server no longer holds up every close call (Dec 31, 2026)

Found while making 50 v 50 "razor sharp" (Eric). In a solo match a close call is searched again by the engine server; the device searches it itself only after the
server has failed, 9 seconds later. A server that had gone silent was asked again at every close call, so each of those turns took about 11 seconds.

- After two answers that don't come in time the device does its own searches for the rest of that game, as it does after a refusal. Two, not one: the first can be the
  container still starting. A dropped connection fails at once and doesn't count. A new game asks again.
- The cost: such a game's close calls are searched at 700,000 nodes instead of 2 million (`docs/areas/engine.md`: 0.69% against 0.63% of top-quarter players cut).
- 50 v 50's status box said "Waiting for other players" though all 50 had picked. When everyone's pick has been in for a second it now says "Counting the votes…",
  the line the other team's turn already uses. Not sooner, so the words don't flash on a turn that plays at once.
