# When no device answers the boss's turn in time (Dec 23, 2026)

The online crash hunt found raids stuck on the boss's turn. When no device answered inside its 15 seconds, the turn went from the first device to
the second and back forever, and each late answer was dropped.

- Each device is asked once for a turn, and at most 3 of them (`JUDGES.hostAsks`). This replaces the Dec 17 host-faults note's "the boss's moves
  are hosted as before".
- A late answer plays as soon as the window running then is over.
- When no device answers in time, our server plays the boss's move: one search, counted in the matches' daily budget, at the strength the devices
  were asked for. A weak boss draws as loosely as on a device with no Maia (`easyDraw`).
- If the server can't, a late answer plays, or the battle goes on as with no engine.
- The match is unvouched when a late answer or no engine made a move. A power's step keeps its own fallback.

A page reloaded after the God King's strike, or after your own Crystal Ball, also got no board. Now the turn is sent first.

Left alone: a deploy during the one search gives a random or late move for that turn; a server rolled back during it tries again for up
to 60 seconds; the Crystal Ball can show as unused after a reload with your pick in, until the next view.
