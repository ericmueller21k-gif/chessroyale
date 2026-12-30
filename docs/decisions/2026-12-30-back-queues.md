# Back in a queue, a lobby and a game (Dec 30, 2026)

After [Back, on every screen](2026-12-30-back-sweep.md): a queue, a lobby or a game took the step of the page it began from, so one
Back could leave the site.

- **A queue, a lobby or a game is a step of its own over that page** (`gameStep`): Back never leaves the site.
- **In a queue, Back does what the screen's own Back does:** home, the search still on, or out of it with "Keep me in the
  queue" off.
- **In a lobby, a party or a game, Back moves nothing** (Dec 24), however it was opened. A solo battle keeps its address.
- **Once a game is over, Back leaves its end page** for the page it began from, home if there was none, or the town, the tower or
  the maze (`gameOver`).
- **A window over a game closes first:** the gear, the moves, the leaderboard, a player's profile (over the town too), the
  1 v 1 chat, etchings, Chandy's rifle and more (`OnTop game`).
- **More windows close first:** chat settings, the "Ranked mode" menu, a trade's last check, the boost crate, the account
  cards, Boingo's claw machine, a party bot's menu and "Leave the queue?".
- **A window that opens as another closes** (Report, from its menu) waits for its step to land: the browser took back both.
- **Left as they are:** the crate opening, the Squads party window and notices.
