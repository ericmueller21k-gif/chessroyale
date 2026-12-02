# The way out of the engine pool: the simulation

`FAIRPLAY_RELEASE=1 npx tsx packages/sim/scripts/fairplay-sim.ts 4000 65` (fairplay-sim.ts's players and bank; on GitHub's runners, one kind a runner: `SHARD`). Each player pooled before their first match and played through 65 matches, every one deep-checked in full (as a pooled player's are). After each match, as the server does (`crowdPoolAct`): **the lock** (the newest 20 pool matches at the crowd's ban level: pooled until a person decides), then **the release** ("Looks human now", `FAIRPLAY.release`: the newest 10 with 8+ counted moves, each deep-checked, at strength 2200 or under and evidence 4 or under, no more top-3 picks and no more engine-like ones than honest players that strong (`top3`, `like`), none since the pooling at the one-match bar). The first release counts: a second pooling goes to a person.

- **Every match** (the server's rule before the #1139 delta review's D2): a look after each of the first 60 matches, each a new window of the newest 10.
- **One look** (the rule since D2, `release.lookAt`): looksHuman over the first 20 pool matches only, a fixed set, so it reads them once (when they're all deep-checked); the lock still after every match.
- **Again within 5:** of those released by "every match", the share pooled again within 5 matches after it (the closer watch: their matches since the release at the ban level).

| Who | Players | Every match: out within 20 / 40 / 60 matches (per 1,000) | Every match: locked first (per 1,000) | Every match: out, then pooled again within 5 | One look: out (per 1,000) | One look: locked within 60 (per 1,000) | Matches with 8+ counted moves in the first 20 (median) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Full engine (top move, 3-12 s) | 1000 | 0 / 0 / 0 | 1000.0 | – | 0 | 1000.0 | 16 |
| Engine on 20-40% of moves (a 1500 player) | 1000 | 143.0 / 351.0 / 465.0 | 1.0 | 0% | 87.0 | 1.0 | 13 |
| Engine on 20-40% of moves (a 1900 player) | 1000 | 209.0 / 434.0 / 554.0 | 2.0 | 0% | 91.0 | 2.0 | 15 |
| Engine in hard positions only (a 1500 player) | 1000 | 0 / 0 / 0 | 996.0 | – | 0 | 996.0 | 15 |
| Engine when its own move is a mistake (a 1500 player) | 1000 | 0 / 0 / 0 | 230.0 | – | 0 | 230.0 | 16 |
| Blended: the engine's 1st, 2nd or 3rd choice (50/30/20%) | 1000 | 0 / 0 / 0 | 165.0 | – | 0 | 165.0 | 15 |
| Another engine's top move every move (Eddie-like) | 1000 | 0 / 0 / 0 | 1000.0 | – | 0 | 1000.0 | 16 |
| The engine's 2nd or 3rd choice every move | 1000 | 0 / 0 / 0 | 0 | – | 0 | 0 | 12 |
| Honest 1800 | 1000 | 905.0 / 999.0 / 1000.0 | 0 | 0% | 867.0 | 0 | 13 |
| Honest 2000 | 1000 | 941.0 / 1000.0 / 1000.0 | 0 | 0% | 886.0 | 0 | 14 |
| Honest 2200 | 1000 | 934.0 / 999.0 / 1000.0 | 0 | 0% | 840.0 | 0 | 14 |
| Honest 2400 | 1000 | 883.0 / 995.0 / 1000.0 | 0 | 0% | 752.0 | 0 | 14 |
| Honest 2500 | 1000 | 869.0 / 994.0 / 1000.0 | 0 | 0% | 659.0 | 0 | 15 |
| Honest 2600 | 1000 | 758.0 / 959.0 / 993.0 | 0 | 0% | 503.0 | 0 | 15 |
| Honest 2700 | 1000 | 565.0 / 841.0 / 932.0 | 0 | 0.1% | 330.0 | 1.0 | 15 |
| Maia 2200 (likeliest move) | 1000 | 884.0 / 994.0 / 1000.0 | 0 | 0% | 664.0 | 0 | 16 |
| Maia 2200 (drawn) | 1000 | 825.0 / 986.0 / 999.0 | 0 | 0% | 597.0 | 0 | 15 |
| Maia 2400 (likeliest move) | 1000 | 703.0 / 948.0 / 988.0 | 0 | 0% | 430.0 | 0 | 16 |
| Maia 2400 (drawn) | 1000 | 796.0 / 973.0 / 994.0 | 0 | 0% | 603.0 | 0 | 15 |
| Maia 2500 (likeliest move) | 1000 | 764.0 / 970.0 / 991.0 | 0 | 0.6% | 508.0 | 0 | 16 |
| Maia 2500 (drawn) | 1000 | 812.0 / 964.0 / 991.0 | 0 | 0% | 587.0 | 0 | 15 |
| Maia 2600 (likeliest move) | 1000 | 759.0 / 975.0 / 992.0 | 0 | 0% | 487.0 | 6.0 | 16 |
| Maia 2600 (drawn) | 1000 | 793.0 / 970.0 / 990.0 | 0 | 0% | 540.0 | 0 | 16 |
