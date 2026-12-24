# Two engine fixes from the audit (Dec 23, 2026)

From the engine audit of Dec 23 and the director's brief. The bosses, the scoring and what players see stay as they are.

- **Outside a boss battle, each position is searched once.** The eval bar has been off since Nov 1 but still searched every position, and the cache dropped a
  search it had to start itself, so most positions were searched twice. The cache now keeps what it starts, and the bar searches
  nothing, except in a boss battle, where the God King's lines read the value (`EvalBar`'s `read`).
- **A device that takes over the scoring gets its full time** (`LobbyRecord.scoreAsked`). When a host leaves, the next gets a window unless it has had one
  as it took over, or `JUDGES.hostAsks` (3) devices have: then the time left, so a round's length doesn't grow with its people. `scoreTimeout`'s
  hand-ons (two at most) always give one, so one device can have two. One that hosts only for a moment has had its window.
- **A device told the engine server re-checks its close calls stays told for the round,** as its first answer may be the one that comes in.
- **Left out:** audits made after everyone is out stay as they are (the director: fairness before cost). Solo's re-checks
  still ask the engine server first: at the fair depth a computer takes 2 to 4 times as long (the table on the engine's area page).
