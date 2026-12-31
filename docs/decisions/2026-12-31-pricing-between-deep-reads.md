# New games are priced between a deep read's positions (Dec 31, 2026)

A deep read takes our program about 2.5 minutes a side, and a ranked 1 v 1 game that ended meanwhile waited for all of it. Now the program
asks for games to price between two of the read's positions, 10 seconds after it last asked (`duel.deep.priceEvery`).

- The read's numbers are the same to the last digit: one search runs at a time, each engine is its own process, and Stockfish's hash is
  cleared before every search. `residents-human.test.ts` proves it on the real engines.
- An engine whose process ends says so at once (`UciTransport.onEnd`); one that is stuck counts as gone after two minutes a search. Either
  way a fresh one is asked the same position once more, and the side is charged only if that one fails too. An engine that won't start is
  charged to no side.
- `duel.settleMinutes`, how long the devices are waited for, stays 30 until real players show how many answer later.
