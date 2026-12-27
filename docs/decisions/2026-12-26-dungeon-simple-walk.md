# The Holiday Dungeon: you run through it (Dec 26, 2026)

Eric: "You just click on a square to run to it. Or you can use the arrow keys on your keyboard ... do away entirely with picking a move ...
we may come back to that later ... it just feels clunky." And: "some of the tiles that get blocked ... need to actually look like
something is 3D drawn on the tile".

Running is the default (`HOLIDAY_DUNGEON.walk`). The token way stays whole behind it.

Calls made here:

- A lost fight costs nothing, so there are no lives and no starting over. You're back on the last tile before he saw you. He's still
  there, and every minion must still be beaten.
- After a loss the run gets a new number. The server counts a run's losses to Santa by that number, so he can always be fought
  again and the server's checks didn't change.
- Presents and pieces on the floor are gone in this way. They gave tokens, coal and traps. The golden
  present only said where the Snowman's crates are, so the message after beating him says it now.
- A tile takes 130 ms: faster than a token's move (170), slower than the town (90).
- The solid snowbanks, fences, ice and woods show in both ways. In the checks' software GPU they cost about 13% of the frame rate
  (16.4 to 14.3 fps at 2x pixels).
