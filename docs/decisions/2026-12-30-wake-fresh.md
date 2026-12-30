# A phone that slept gets the match's clock afresh (Dec 30)

A phone's own clock can stop while it sleeps. The app then took a message that had waited for it as just sent, so the clock was wrong by
that wait. Measured in a simulation with assumed network delays: after 10 to 40 s asleep in a 50 v 50, 90% of wakings had a clock over
0.2 s off, typically 2.5 s at worst (Squads: 4%). Now about 0.3% on wifi. In a browser test of a 50 v 50: 2.1 s off before, under 0.25 s now.
Not verified on a real phone. Ordinary reconnects were already right (0.2% on wifi) and are left alone.

- Shown again after more than 5 s hidden in a live match, the 50 v 50 and raids ask for the turn on a second socket, and Squads sends its
  `sync`. One at a time, and never when waiting, finished, solo or in a tutorial.
- **Call made:** the second socket is made before the first is put down. The server counts a player as gone only when every socket has
  closed, so nobody sees them drop, and a pick on its way isn't lost.
- "Reconnecting…" waits 1.5 s after the page is shown, in these modes only. All numbers are `WAKE` in settings.ts.
