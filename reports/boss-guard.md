# The boss results guard: the simulation

`npx tsx packages/sim/scripts/boss-guard-sim.ts 1000` (1,000 players a row). The guard as in settings.ts (`FAIRPLAY.bosses`): edge 700, chances 0.05 to 0.97, a flag at 5+ wins (or 3+ quick ones against bosses an honest player that strong would probably lose: a chance under 0.5) at 1 in 10^8 or less, no online strength counted as 1800 (one from fewer than 5 matches as 400 more than it reads, up to that). Each player: 30 days, weighed after each day. How the battles are drawn: the header of the script (an assumption: real players' results replace it once there are enough).

## Honest players (boss edge 0 to 600, the guard allows 700)

False flags per 1,000 honest players in 30 days (median highest floor won), by true strength.

| Plays | Online strength | 800 | 1200 | 1600 | 2000 | 2400 | 2800 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| tower and Boss alone | known (5+ matches) | 0 (16) | 0 (26) | 0 (39) | 0 (60) | 0 (72) | 0 (81) |
| tower and Boss alone | none | 0 (16) | 0 (26) | 0 (40) | 0 (60) | 61.0 (72) | 353.0 (80) |
| the tower only | known (5+ matches) | 0 (16) | 0 (26) | 0 (39) | 0 (60) | 0 (72) | 0 (81) |
| the tower only | none | 0 (17) | 0 (26) | 0 (39) | 0 (60) | 10.0 (72) | 225.0 (81) |
| Boss alone only | known (5+ matches) | 0 (–) | 0 (–) | 0 (–) | 0 (–) | 0 (–) | 0 (–) |
| Boss alone only | none | 0 (–) | 0 (–) | 0 (–) | 0 (–) | 31.0 (–) | 176.0 (–) |

Without an online strength a player is weighed as 1,800 (Eric's "a new account with no online games clearing high floors"): the strong ones who never play online are the guard's false flags, a person's to clear on the review page.

## Honest players much better against bosses than the guard allows (edge 800)

False flags per 1,000 honest players in 30 days (median highest floor won), by true strength.

| Plays | Online strength | 800 | 1200 | 1600 | 2000 | 2400 | 2800 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| tower and Boss alone | known (5+ matches) | 90.0 (28) | 95.0 (48) | 41.0 (65) | 28.0 (75) | 4.0 (84) | 0 (90) |
| tower and Boss alone | none | 0 (28) | 0 (48) | 0 (65) | 61.0 (76) | 459.0 (84) | 542.0 (88) |

## Quick wins more common as the gap grows (a probe)

False flags per 1,000 honest players by true strength (boss edge 0 to 600, online strength known from 5+ matches), if an honest win is quick 19% of the time at even odds rising to 60% at a 95% chance (the review of #1088, S2: no human climbs yet to say). Quick wins count only against bosses an honest player that strong would probably lose; counted against any boss, this probe flagged 50 to 980 per 1,000.

| Who | 800 | 1200 | 1600 | 2000 | 2400 | 2800 |
| --- | --- | --- | --- | --- | --- | --- |
| tower and Boss alone | 0 | 0 | 0 | 0 | 0 | 0 |
| a keen player (60 Boss alone games, 10 climbs) | 1.0 | 3.0 | 2.0 | 1.0 | 0 | 0 |

## A thin or low online strength (probes)

False flags per 1,000 honest players by true strength (boss edge 0 to 600, tower and Boss alone), the same players weighed both ways: "counted as 1,800 → now". A strength from fewer than 5 judged matches (and no 1 v 1 rating with 5 games) is counted 400 more than it reads, up to 1,800 (the delta review of #1088, SF1; before #1088's review, S3, it was weighed as read: from 1 or 2 matches flagged 7 to 62 per 1,000). A solid strength is weighed as read either way.

| Who | 800 | 1200 | 1600 | 2000 | 2400 | 2800 |
| --- | --- | --- | --- | --- | --- | --- |
| from 1 or 2 matches (a 400-point error) | 0 → 3.0 | 0 → 5.0 | 0 → 10.0 | 0 → 1.0 | 4.0 → 4.0 | 6.0 → 6.0 |
| reading 300 low, from 5+ matches | 64.0 → 64.0 | 43.0 → 43.0 | 36.0 → 36.0 | 14.0 → 14.0 | 4.0 → 4.0 | 0 → 0 |
| reading 300 low, from fewer | 0 → 1.0 | 0 → 0 | 0 → 0 | 0 → 0 | 5.0 → 5.0 | 0 → 0 |

## Engine users (a second monitor)

Flagged within 30 days, and how far up the tower and after how many battles when first flagged (medians).

| Who | Online strength | Flagged | Highest floor won when flagged | Battles when flagged |
| --- | --- | --- | --- | --- |
| Engine on every battle | 1200 | 100% | 51 | 63 |
| Engine on every battle | 1600 | 94% | 76 | 109 |
| Engine on every battle | 2000 | 65% | 95 | 186 |
| Engine on every battle | none | 89% | 89 | 144 |
| Engine only past floor 50 (Stockfish's floors) and Very hard | 1200 | 97% | 23 | 39 |
| Engine only past floor 50 (Stockfish's floors) and Very hard | 1600 | 17% | 74 | 99 |
| Engine only past floor 50 (Stockfish's floors) and Very hard | 2000 | 36% | 96 | 185 |
| Engine only past floor 50 (Stockfish's floors) and Very hard | none | 0% | – | – |
| Engine on, the tower only | 1200 | 96% | 74 | 98 |
| Engine on, the tower only | 1600 | 91% | 89 | 133 |
| Engine on, the tower only | 2000 | 61% | 96 | 181 |
| Engine on, the tower only | none | 82% | 89 | 141 |
| Engine on, Boss alone only (Very hard, 20 battles) | 1200 | 100% | 0 | 7 |
| Engine on, Boss alone only (Very hard, 20 battles) | 1600 | 99% | 0 | 13 |
| Engine on, Boss alone only (Very hard, 20 battles) | 2000 | 0% | – | – |
| Engine on, Boss alone only (Very hard, 20 battles) | none | 0% | – | – |
| Engine on every battle | 1200 from 1 or 2 matches (counted as 1,600) | 95% | 76 | 113 |

### The tower's gap: honest online, the engine only in the tower

Three climbs in 30 days with the engine on, an honest online strength from 5+ matches: how many are flagged, how far the unflagged get (their median highest floor), and how many of them reach the top floor.

| Online strength | Flagged | Unflagged: median highest floor | Unflagged who won floor 99 (per 1,000 of them all) |
| --- | --- | --- | --- |
| 2000 | 59% | 91 | 11.0 |
| 2200 | 20% | 94 | 93.0 |
| 2400 | 0% | 96 | 234.0 |

The same edge (700) is allowed on Stockfish's floors (51 to 99), where Maia's human slips don't help an honest climber: it gives an honest 2,400 a fair chance against the top floors, and so a cheater who is 2,400 online too. A smaller edge there waits for real climbs to measure it from.

An engine user with a strong online strength (from engine play online too) is the online detection's (the judged matches, the engine pool), not this guard's: the guard weighs results against the strength they show.

## A thin online strength: before → now (the same players)

Flagged per 1,000 in 30 days, each player weighed both ways: counted as 1,800 (before) → 400 more than the reading, up to 1,800 (now; the delta review of #1088, SF1). Engine users with an online strength from 1 or 2 matches (as read, 900 / 1200 / 1500), and a keen honest player with one (quick wins rising with the gap: the hardest honest case).

| Who | Thin 900 | Thin 1200 | Thin 1500 |
| --- | --- | --- | --- |
| Engine on every battle | 904.0 → 1000.0 | 893.0 → 962.0 | 908.0 → 908.0 |
| Engine only past floor 50 (Stockfish's floors) and Very hard | 0 → 940.0 | 0 → 64.0 | 9.0 → 9.0 |
| Engine on, the tower only | 849.0 → 961.0 | 811.0 → 882.0 | 829.0 → 829.0 |
| Engine on, Boss alone only (Very hard, 20 battles) | 0 → 1000.0 | 0 → 980.0 | 0 → 0 |

| Honest, from 1 or 2 matches (a 400-point error) | 800 | 1200 | 1600 | 2000 | 2400 | 2800 |
| --- | --- | --- | --- | --- | --- | --- |
| a keen player (60 Boss alone games, 10 climbs), quick wins rising | 0 → 5.0 | 0 → 12.0 | 0 → 7.0 | 0 → 7.0 | 17.0 → 20.0 | 11.0 → 11.0 |
