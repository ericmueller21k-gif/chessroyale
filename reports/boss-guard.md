# The boss results guard: the simulation

`npx tsx packages/sim/scripts/boss-guard-sim.ts 1000` (1,000 players a row). The guard as in settings.ts (`FAIRPLAY.bosses`): edge 700, chances 0.05 to 0.97, a flag at 5+ wins (or 3+ quick ones) at 1 in 10^8 or less, no online strength counted as 1800. Each player: 30 days, weighed after each day. How the battles are drawn: the header of the script (an assumption: real players' results replace it once there are enough).

## Honest players (boss edge 0 to 600, the guard assumes 700)

False flags per 1,000 honest players in 30 days (median highest floor won), by true strength.

| Plays | Online strength | 800 | 1200 | 1600 | 2000 | 2400 | 2800 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| tower and Boss alone | known | 0 (16) | 0 (26) | 0 (39) | 0 (60) | 0 (72) | 0 (81) |
| tower and Boss alone | none | 0 (16) | 0 (26) | 0 (40) | 0 (60) | 61.0 (72) | 353.0 (80) |
| the tower only | known | 0 (16) | 0 (26) | 0 (39) | 0 (60) | 0 (72) | 0 (81) |
| the tower only | none | 0 (17) | 0 (26) | 0 (39) | 0 (60) | 10.0 (72) | 225.0 (81) |
| Boss alone only | known | 0 (–) | 0 (–) | 0 (–) | 0 (–) | 0 (–) | 0 (–) |
| Boss alone only | none | 0 (–) | 0 (–) | 0 (–) | 0 (–) | 31.0 (–) | 176.0 (–) |

Without an online strength a player is weighed as 1,800 (Eric's "a new account with no online games clearing high floors"): the strong ones who never play online are the guard's false flags, a person's to clear on the review page.

## Honest players much better against bosses than the guard assumes (edge 800)

False flags per 1,000 honest players in 30 days (median highest floor won), by true strength.

| Plays | Online strength | 800 | 1200 | 1600 | 2000 | 2400 | 2800 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| tower and Boss alone | known | 90.0 (28) | 95.0 (48) | 41.0 (65) | 28.0 (75) | 4.0 (84) | 0 (90) |
| tower and Boss alone | none | 0 (28) | 0 (48) | 0 (65) | 61.0 (76) | 459.0 (84) | 542.0 (88) |

## Engine users (a second monitor)

Flagged within 30 days, and how far up the tower and after how many battles when first flagged (medians).

| Who | Online strength | Flagged | Highest floor won when flagged | Battles when flagged |
| --- | --- | --- | --- | --- |
| Engine on every battle | 1200 | 100% | 45 | 62 |
| Engine on every battle | 1600 | 95% | 78 | 112 |
| Engine on every battle | 2000 | 69% | 95 | 186 |
| Engine on every battle | none | 89% | 89 | 144 |
| Engine only past floor 50 (Stockfish's floors) and Very hard | 1200 | 96% | 23 | 40 |
| Engine only past floor 50 (Stockfish's floors) and Very hard | 1600 | 18% | 78 | 118 |
| Engine only past floor 50 (Stockfish's floors) and Very hard | 2000 | 37% | 96 | 184 |
| Engine only past floor 50 (Stockfish's floors) and Very hard | none | 0% | – | – |
| Engine on, the tower only | 1200 | 97% | 74 | 94 |
| Engine on, the tower only | 1600 | 90% | 89 | 133 |
| Engine on, the tower only | 2000 | 61% | 96 | 180 |
| Engine on, the tower only | none | 83% | 89 | 137 |
| Engine on, Boss alone only (Very hard, 20 battles) | 1200 | 100% | 0 | 7 |
| Engine on, Boss alone only (Very hard, 20 battles) | 1600 | 99% | 0 | 14 |
| Engine on, Boss alone only (Very hard, 20 battles) | 2000 | 0% | – | – |
| Engine on, Boss alone only (Very hard, 20 battles) | none | 0% | – | – |

An engine user with a strong online strength (from engine play online too) is the online detection's (the judged matches, the engine pool), not this guard's: the guard weighs results against the strength they show.
