# Santa's match is refereed by the lobby itself, on the engine server (Dec 18, 2026)

Eric, Dec 18: Santa's prize is the Claus Crate, and his match runs on our server "just so we can verify no cheating ... we can
worry about the costs later". The director's review of #1497 set the shape: the server plays his moves, checks the player's, runs
fair play, then grants; a flagged win holds the crate.

What was chosen:

- **A party lobby of one seat, flagged `referee`**, in the `Lobby` object every match uses. No new Durable Object, binding or
  container image. One new D1 table, the hold's, made by the schema's own step.
- **The Hidden Boss's server-move path, made general**, plays Santa: Stockfish at the stand-in level for his Maia rating. Real
  Maia on the server is a new image, which is Eric's call.
- **The player's turn is searched as it starts** and applied at the lock, so a turn rarely waits.
- **Its own engine row, never refused and uncapped**, by Eric's word on costs. The health view counts it.
- **No engine server: unvouched, no crate. The engine silent: no result.** Never a device's word.
- **An account is needed.** Where sign-in isn't set up, a guest account can win, as in any boss battle.
- **A hold is one row per account**, decided by a person on the case page. A later clean win grants it.

Not done: the screen, the Sleigh Ride's server step, taking back a crate that a later re-check doubts.
