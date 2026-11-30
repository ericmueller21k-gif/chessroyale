# The way out of the engine pool: the simulation

`FAIRPLAY_RELEASE=1 npx tsx packages/sim/scripts/fairplay-sim.ts 2000 20` (fairplay-sim.ts's players and bank). Each player's 20 matches, every one deep-checked in full (as a pooled player's are). "Release?": the review page and the digest would suggest it (`FAIRPLAY.release`: the newest 10 with 8+ counted moves at strength 2200 or under and evidence 4 or under, none at the one-match bar). "At the bar": one match or more at the one-match ban bar, which pools a released player again at once.

| Who | Players | Release? (per 1,000) | At the bar within the matches (per 1,000) | Released, then pooled again within 1 / 2 / 5 matches | Matches with 8+ counted moves (median) |
| --- | --- | --- | --- | --- | --- |
| Full engine (top move, 3-12 s) | 500 | 0 | 88.0 | 0.4% / 46% / 98% | 16 |
| Engine on 20-40% of moves (a 1500 player) | 500 | 938.0 | 0 | 0% / 0% / 0% | 13 |
| Engine on 20-40% of moves (a 1900 player) | 500 | 834.0 | 0 | 0% / 0% / 0% | 15 |
| Engine in hard positions only (a 1500 player) | 500 | 52.0 | 0 | 0% / 16% / 41% | 16 |
| Engine when its own move is a mistake (a 1500 player) | 500 | 0 | 0 | 0% / 1.8% / 6.2% | 16 |
| Blended: the engine's 1st, 2nd or 3rd choice (50/30/20%) | 500 | 524.0 | 0 | 0% / 1.2% / 3.0% | 16 |
| Another engine's top move every move (Eddie-like) | 500 | 0 | 0 | 0% / 1.2% / 60% | 16 |
| The engine's 2nd or 3rd choice every move | 500 | 924.0 | 0 | 0% / 0% / 0% | 13 |
| Honest 1800 | 500 | 892.0 | 0 | 0% / 0% / 0% | 13 |
| Honest 2000 | 500 | 914.0 | 0 | 0% / 0% / 0% | 13 |
| Honest 2200 | 500 | 958.0 | 0 | 0% / 0% / 0% | 14 |
| Honest 2400 | 500 | 822.0 | 0 | 0% / 0% / 0% | 15 |
| Honest 2500 | 500 | 862.0 | 0 | 0% / 0% / 0% | 15 |
| Honest 2600 | 500 | 554.0 | 0 | 0% / 0% / 0% | 16 |
| Honest 2700 | 500 | 380.0 | 0 | 0% / 0% / 0% | 16 |
| Maia 2200 (likeliest move) | 500 | 804.0 | 0 | 0% / 0% / 0% | 16 |
| Maia 2200 (drawn) | 500 | 964.0 | 0 | 0% / 0% / 0% | 15 |
| Maia 2400 (likeliest move) | 500 | 552.0 | 0 | 0% / 0% / 0% | 16 |
| Maia 2400 (drawn) | 500 | 920.0 | 0 | 0% / 0% / 0% | 16 |
| Maia 2500 (likeliest move) | 500 | 632.0 | 0 | 0% / 0% / 0% | 17 |
| Maia 2500 (drawn) | 500 | 962.0 | 0 | 0% / 0% / 0% | 15 |
| Maia 2600 (likeliest move) | 500 | 528.0 | 0 | 0% / 0% / 0% | 15 |
| Maia 2600 (drawn) | 500 | 930.0 | 0 | 0% / 0% / 0% | 16 |
