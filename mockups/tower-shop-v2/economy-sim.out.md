# Tower shop v2: the economy sim's output

Seed 20261206. 2,000 accounts a climber, 10 climbs each, tickets kept between climbs. node mockups/tower-shop-v2/economy-sim.mjs

## 1. Tickets a won floor

| Floors | Win | Best moves, typical (finds 30%) | Best moves, strong (finds 45%) | A floor's most |
| --- | --- | --- | --- | --- |
| 1 to 20 | 5 | +0.91 | +1.34 | 8 |
| 21 to 40 | 6 | +0.91 | +1.34 | 9 |
| 41 to 60 | 7 | +0.91 | +1.34 | 10 |
| 61 to 80 | 8 | +0.91 | +1.34 | 11 |
| 81 to 99 | 9 | +0.91 | +1.34 | 12 |

## 2. What a climber has earned on reaching a floor, spending nothing (all floors before it won)

| Reaching floor | Typical (finds 30%) | Strong (finds 45%) | Every best move found (3 a floor) | Crystal Balls that buys (30 each) |
| --- | --- | --- | --- | --- |
| 10 | 53 | 57 | 72 | 2 over 9 floors (0.27 a floor at most) |
| 30 | 181 | 193 | 241 | 8 over 29 floors (0.28 a floor at most) |
| 60 | 407 | 432 | 530 | 17 over 59 floors (0.30 a floor at most) |
| 99 | 772 | 813 | 976 | 32 over 98 floors (0.33 a floor at most) |

## 3. Climbs with and without the shop

A spender buys the most help per ticket at every visit; a saver buys only the strong items and keeps its tickets otherwise.

| Climber | Buys like | Floors won a climb, no shop: median (mean) | With the shop: median (mean) | 90th percentile | Tickets earned a climb | Spent a climb | Floors with an item used | Floors with a Crystal Ball |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| casual (about 1000) | spender | 10 (9.8) | 10 (10.1) | 14 | 50 | 50 | 58% | 0.0% |
| typical (about 1500) | spender | 12 (12.3) | 13 (12.7) | 17 | 66 | 66 | 61% | 0.0% |
| strong (about 2000) | spender | 27 (26.5) | 27 (26.9) | 31 | 164 | 163 | 68% | 0.0% |
| expert (about 2400) | spender | 52 (51.5) | 52 (52.1) | 57 | 368 | 368 | 74% | 0.0% |
| top (beats the Stockfish floors) | spender | 82 (81.5) | 82 (82.2) | 87 | 666 | 666 | 78% | 0.0% |
| casual (about 1000) | saver | 10 (9.8) | 10 (10.3) | 14 | 51 | 50 | 23% | 0.4% |
| typical (about 1500) | saver | 12 (12.3) | 13 (12.9) | 17 | 67 | 66 | 25% | 0.5% |
| strong (about 2000) | saver | 27 (26.5) | 28 (27.4) | 32 | 166 | 165 | 29% | 0.7% |
| expert (about 2400) | saver | 52 (51.5) | 53 (52.5) | 57 | 372 | 371 | 34% | 1.2% |
| top (beats the Stockfish floors) | saver | 82 (81.5) | 83 (82.9) | 88 | 673 | 672 | 37% | 1.7% |

## 4. What each climber buys (items a climb)

| Item | casual spender | typical spender | strong spender | expert spender | top spender | casual saver | typical saver | strong saver | expert saver | top saver |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Spyglass | 1.93 | 2.31 | 4.31 | 7.45 | 10.89 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Cleanse | 2.89 | 3.68 | 7.81 | 14.23 | 21.16 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Hush | 1.20 | 1.53 | 3.28 | 5.96 | 8.76 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Extra Pawn | 1.16 | 1.62 | 4.58 | 10.72 | 18.07 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Slow Start | 0.36 | 0.51 | 1.53 | 3.69 | 6.31 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Extra Strike | 0.14 | 0.21 | 0.67 | 1.59 | 2.54 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Roadblock | 0.12 | 0.19 | 0.62 | 1.63 | 2.81 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Freeze | 0.06 | 0.08 | 0.30 | 1.06 | 2.51 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Lullaby | 0.05 | 0.08 | 0.30 | 1.05 | 2.50 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Sleepy Bosses | 0.18 | 0.26 | 0.90 | 2.99 | 7.13 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Shield | 0.04 | 0.06 | 0.23 | 0.94 | 2.74 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Pawn Pair | 0.01 | 0.02 | 0.16 | 0.83 | 2.95 | 1.80 | 2.27 | 5.07 | 10.24 | 16.54 |
| Second Stand | 0.00 | 0.00 | 0.00 | 0.02 | 0.08 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| Reinforcement Bishop | 0.00 | 0.00 | 0.00 | 0.04 | 0.18 | 0.51 | 0.67 | 1.66 | 3.67 | 6.43 |
| Comeback Knight | 0.00 | 0.00 | 0.00 | 0.04 | 0.17 | 0.41 | 0.59 | 1.59 | 3.57 | 6.39 |
| Dice Block | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.12 | 0.16 | 0.47 | 1.28 | 2.72 |
| Crystal Ball | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.04 | 0.07 | 0.22 | 0.63 | 1.43 |
| Reserve Rook | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.09 | 0.36 | 1.01 |
| Extra Life | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.01 | 0.03 |
| Queen's Return | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.04 |

Queen's Return seen on the counter (or its refresh), a climb: casual 0.00, typical 0.00, strong 1.10, expert 3.73, top 6.78.

## 5. Each item's strength in floors: carried free into every floor (a new one as soon as it's used), against none

Typical and strong climbers, 2,000 climbs each from a first climb (best floor 0, so every item counts as unlocked here).

| Item | Strength (pawns, estimate) | Turns a loss (when used in one) | Typical: floors won a climb, mean | Typical: + floors | Strong: + floors |
| --- | --- | --- | --- | --- | --- |
| Spyglass | 0.3 | 3% | 12.5 | +0.3 | +0.1 |
| Cleanse | 0.7 | 6% | 12.7 | +0.4 | +0.4 |
| Hush | 0.5 | 5% | 12.6 | +0.3 | +0.3 |
| Extra Pawn | 1 | 9% | 12.7 | +0.5 | +0.7 |
| Slow Start | 0.6 | 5% | 12.6 | +0.4 | +0.4 |
| Extra Strike | 0.6 | 5% | 12.6 | +0.3 | +0.4 |
| Roadblock | 0.6 | 5% | 12.6 | +0.4 | +0.5 |
| Freeze | 0.8 | 7% | 12.6 | +0.4 | +0.4 |
| Lullaby | 0.8 | 7% | 12.7 | +0.5 | +0.4 |
| Sleepy Bosses | 0.8 | 7% | 12.9 | +0.6 | +0.5 |
| Shield | 1 | 9% | 12.8 | +0.5 | +0.5 |
| Pawn Pair | 1.8 | 16% | 13.3 | +1.1 | +1.0 |
| Second Stand | 1.5 | 14% | 12.8 | +0.6 | +0.6 |
| Reinforcement Bishop | 3 | 27% | 13.3 | +1.1 | +1.2 |
| Comeback Knight | 3 | 27% | 13.4 | +1.1 | +1.2 |
| Dice Block | 1.5 | 14% | 13.0 | +0.8 | +0.9 |
| Crystal Ball | 1.5 | 14% | 13.1 | +0.9 | +0.9 |
| Reserve Rook | 4.5 | 41% | 13.5 | +1.3 | +1.3 |
| Queen's Return | 7 | 60% | 14.3 | +2.1 | +2.1 |
| Extra Life | a life | | 14.0 | +1.8 | +2.0 |

No item: typical 12.2 floors won a climb, strong 26.5.

## 6. The counter's odds (a slot, from the items unlocked; at floor 1 with every item unlocked, and at floor 60)

| Item | Tier | Weight | A slot at floor 1 | A slot at floor 60 | Seen in a visit (6 looks) at floor 60 |
| --- | --- | --- | --- | --- | --- |
| Spyglass | common | 10 | 6.9% | 5.1% | 31% |
| Cleanse | common | 16 | 11.0% | 8.1% | 45% |
| Hush | common | 10 | 6.9% | 5.1% | 31% |
| Extra Pawn | common | 14 | 9.7% | 7.1% | 40% |
| Slow Start | common | 10 | 6.9% | 5.1% | 31% |
| Extra Strike | common | 10 | 6.9% | 5.1% | 31% |
| Roadblock | uncommon | 8 | 5.6% | 6.5% | 38% |
| Freeze | uncommon | 8 | 5.6% | 6.5% | 38% |
| Lullaby | uncommon | 8 | 5.6% | 6.5% | 38% |
| Sleepy Bosses | uncommon | 8 | 5.6% | 6.5% | 38% |
| Shield | uncommon | 8 | 5.6% | 6.5% | 38% |
| Pawn Pair | uncommon | 6 | 4.2% | 4.9% | 30% |
| Second Stand | uncommon | 5 | 3.5% | 4.1% | 26% |
| Reinforcement Bishop | uncommon | 5 | 3.5% | 4.1% | 26% |
| Comeback Knight | uncommon | 5 | 3.5% | 4.1% | 25% |
| Dice Block | rare | 4 | 2.8% | 4.5% | 28% |
| Crystal Ball | rare | 3 | 2.1% | 3.4% | 22% |
| Reserve Rook | rare | 3 | 2.1% | 3.4% | 21% |
| Extra Life | rare | 2 | 1.4% | 2.2% | 15% |
| Queen's Return | very rare | 1 | 0.7% | 1.4% | 10% |
