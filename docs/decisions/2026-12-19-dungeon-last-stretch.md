# The maze's last stretch to Santa's workshop (Dec 19, 2026)

Eric, Dec 19: Santa is "in a little workshop that sits at the end of the path", and once "the last minion before Santa was beat ... it
loads in a part of the map that otherwise doesn't normally load yet". The first of four steps for Santa's arrival. Page:
[dungeon-tokens.md](../areas/dungeon-tokens.md), "The last stretch".

The calls:
- The stretch is part of the one map (`maze.ts`): 17 rows on the north, the path straight up from Holly's column for 20 tiles, the
  goal at the workshop's door. Rows count from the south, so no existing tile moves.
- "Loads later" is the screen building the place without those rows until Holly is beaten. Nothing walks round her, so the rules,
  the tests and the balance sim keep using the whole maze.
- It opens as the maze mounts again after her fight, under the black cover, so no frame pays for it.
- A run is sized by the whole maze from the start, and an older run is padded as it loads.
- Holly gives 25 pawn tokens: the walk takes 20 pawn moves, since a pawn goes one tile the way it last went.
- The old goal's corner stays as a dead end with its present.
- The workshop is one picture on the maze's art page. Until Santa's own step, reaching its door ends the run as the old goal did.
