# A position is searched once for the crowd's deep re-check (Dec 31, 2026)

The deep re-check searched every legal move in groups of at most 8: about five searches, again for each player who met it.

- **One search a position.** The engine container lists its own best 8 over every legal move (`top` in `engine/server.mjs`). A pick outside
  them gets a second search beside the best 7, and its loss is counted there. A move's score used to shift with
  the moves it was grouped with; in one search they are compared with each other. Measured both ways on real people's moves and the
  fair-play bank: `packages/sim/scripts/deep-one-search.ts`, `deep-real-games.ts`, `deep-one-search-real.ts`, `FAIRPLAY_DEEP_BOTH`.
- **Kept for the room.** A position's answers are kept `deep.keepDays` (3) days in D1 (`fairplay_positions`), so the rest of its room is
  read from them at no cost to the run's or the day's searches. Only our engine writes them. The key is the engine's build, the nodes
  and the position with its clocks. A boss's rules aren't in it: the search plays chess over `legalMoves`, and a boss power's move isn't
  counted. The table names no player or match.
- **While a deploy rolls out,** a container from before `top` answers neither the position nor the known one asked the same way, so the run
  ends and no match is blamed.

Queries on D1 for a run: about one a search, five a match and up to eight a player, with `levelQueries` (30) kept for each player's level.
