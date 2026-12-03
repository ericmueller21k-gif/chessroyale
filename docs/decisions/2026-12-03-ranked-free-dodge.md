# No free dodge after seeing the opponent (Dec 3, 2026)

The ranked audit's issue 2 (probe 2): `?town=1` made any game a town game, a town game took its own players as watchers, and the
queue's Cancel by a player who never connected was nobody's dodge, so a player could read the opponent and cancel for free.
- A game is a town game only once the town's hub has seated the pair (`DuelGame.townSeated`); `town=1` is only the app's hint.
- A game's own players can't watch it (4003, "You're playing in this game.").
- Picked over "watchers learn nothing before both connect": the town itself shows the seated pair to everyone there, so hiding the
  watcher's view alone closes nothing. Instead the queue's Cancel follows the no-show's rule: excused only if the player never connected
  and wasn't told of the game (the code, or the town seating them, which marks told whoever searched from the town: #1195's review, S2). Cost: an honest Cancel pressed in the instant
  the code arrives is now a dodge (5 RP, none in placements). Left open: a modified app that stops asking (no code) while a second
  account in the town reads the table, within the ticket's 15 seconds; it needs a table, a friend and timing, and the town's own
  table display is Eric's design.
