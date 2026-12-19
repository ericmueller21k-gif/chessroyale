# Santa's match: two limits, a floor of judged moves, and a gap accepted for now (Dec 19, 2026)

The full-lane review of #1542 found the refereeing sound and asked for these. The numbers and the calls are the director's.

- **One match at a time and 20 a day for an account** (`SANTA_MATCH.atOnce`, `perDay`). Each turn costs the engine server two full
  searches, on the machine the Hidden Boss uses, and the play limit is per Worker instance. The count is a D1 table,
  `santa_matches`, written by the same statement that checks it. Whether a match is still on is asked of its lobby, so nothing has
  to tell the table that a match ended.
- **The maze can be skipped, and that is accepted before launch.** The run lives on the device, so any signed-in account can POST
  and fight Santa directly. Zero Trust keeps strangers out today and the two limits bound the cost. Before launch the POST needs a
  run token the server checks. That is in the director's launch queue.
- **A win needs 8 of the player's own counted moves** (`FAIRPLAY.score.minCounted`) or its crate is held. The hat rule lets a
  player skip their own judged turns, and a win with nothing weighed was granted before.
- **A win with more turns left out for his powers than counted is held too** (the delta review, Dec 19, the director's call).
  The player chooses those turns by keeping a piece aimed at his nice pawn. It's the simplest fix until fair play counts them.
- **A lobby nobody joins closes at its start time**, a minute after the POST, where the idle rule kept its account "in a
  match" for an hour. A refused connect no longer counts as activity for any lobby.
- **A watch that only a held crate opened doesn't hold a later clean win.** Otherwise the first hold would hold every win after
  it until a person cleared the case.
- **A refereed lobby ignores the resting bosses.** The POST checked Santa's switch. A match already made plays him, never a
  stand-in, and the crate's check reads the boss that was played.

Not done: the run token, and a cap on the engine row itself.
