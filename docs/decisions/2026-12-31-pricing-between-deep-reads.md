# New games are priced between a deep read's positions (Dec 31, 2026)

A deep read takes our program about 2.5 minutes a side, and a ranked 1 v 1 game that ended meanwhile waited for all of it. Now the program
asks for games to price between two of the read's positions, 10 seconds after it last asked (`duel.deep.priceEvery`).

- The read's numbers are the same to the last digit: one search runs at a time, each engine is its own process, and Stockfish's hash is
  cleared before every search. `residents-human.test.ts` proves it on the real engines.
- An engine that doesn't answer a position within two minutes counts as gone and is started again; before, the loop waited for good. A
  read whose Maia died goes on with a fresh one, and an engine that won't start is charged to no side.
- `duel.settleMinutes`, how long the devices are waited for, stays 30 until real players show how many answer later.
