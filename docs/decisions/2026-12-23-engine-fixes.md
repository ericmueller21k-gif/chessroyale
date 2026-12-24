# Two engine fixes from the audit (Dec 23, 2026)

The bosses, the scores and what players see stay as they are.

- **Outside a boss battle, each position is searched once.** The eval bar, off since Nov 1, still searched every position, and the cache dropped a
  search it started itself. The cache now keeps it, and the bar searches only in a boss battle, where the God King's lines read the value
  (`EvalBar`'s `read`). Keeping the bar's early search saves about 0.6 s only on turns that lock at once (none with a pick
  after 4 s), and every device would search every position: not worth it.
- **A device that takes over the scoring gets its full time** (`LobbyRecord.scoreAsked`). When a host leaves, the next gets a window unless it has had one
  as it took over, or `JUDGES.hostAsks` (3) devices have: then the time left, so a round's length doesn't grow with its people. `scoreTimeout`'s
  hand-ons (two at most) always give one, so one device can have two. One that hosts only for a moment has had its window.
- **A device told the engine server re-checks its close calls stays told for the round,** as its first answer may be the one that comes in.
- **Left out:** audits after everyone is out stay (fairness before cost). Solo's re-checks
  still ask the engine server first: a computer takes 2 to 4 times as long (table: engine's area page).
