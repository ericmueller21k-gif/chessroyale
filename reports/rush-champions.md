# Rush: the champions' balance (Dec 31, 2026)

A rough balance, measured by the game's computer against itself with `packages/sim/scripts/rush-champions.ts`. The pieces' last numbers are still to
come, so these tables need another run then. How a person plays him may differ.

**The battles:** the table is 400 battles a champion for "wins" (give or take 2.5 points) and 500 battles for the rest, on normal. They are other
battles than the ones the numbers were set with, except that the last two changes (less life for The Stranger and Big Boy) were chosen after looking at them.

| All champions | Easy | Normal | Hard | Aim |
| --- | --- | --- | --- | --- |
| Champions a side in a battle | 2.0 | 5.4 | 4.8 | 4 to 6 |
| Battles that last until the whistle | 0% | 15% | 7% | 15% at most |
| Champions' share of what's beaten or turned | 17% | 27% | 28% | a third at most |
| Median length | 2.0 min | 3.4 min | 2.9 min | |

"Wins" is a deck with three of him in place of its nearest in cost, against the same deck without him. "Played" is how many of the battles with him in a
deck he came out in. "Beaten" leaves out those who were still standing when the battle ended. "Spent" is what the pieces that pressed on a beaten one cost,
in times his cost.

| Champion | Cost | Wins | Played | Lives | Beaten | Ults | Spent |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dash | 1 | 50% | 77% | 21 s | 94% | 1.6 | 2.0 |
| Chub & Chirp | 1 | 52% | 78% | 28 s | 91% | 2.1 | 2.0 |
| Ginger | 2 | 45% | 68% | 31 s | 90% | 2.0 | 1.3 |
| Smudgy | 2 | 52% | 55% | 29 s | 87% | 1.3 | 1.3 |
| Grex | 3 | 54% | 55% | 32 s | 79% | 2.0 | 1.1 |
| Boingo | 3 | 48% | 59% | 33 s | 80% | 1.5 | 1.0 |
| Timber | 3 | 51% | 44% | 56 s | 61% | 3.5 | 1.3 |
| Puddles | 3 | 54% | 57% | 30 s | 80% | 1.4 | 1.1 |
| Bramble | 4 | 46% | 52% | 45 s | 82% | 2.9 | 0.8 |
| Sawyer | 4 | 41% | 56% | 35 s | 81% | 2.6 | 0.9 |
| Wrangler | 4 | 54% | 44% | 52 s | 69% | 2.5 | 0.9 |
| Moo & Moon | 4 | 51% | 47% | 49 s | 73% | 2.8 | 0.9 |
| Babur | 5 | 54% | 48% | 40 s | 57% | 2.2 | 0.8 |
| Don Dough | 5 | 50% | 45% | 33 s | 63% | 2.0 | 1.0 |
| Hollow | 5 | 47% | 58% | 48 s | 77% | 3.0 | 0.9 |
| Folio | 5 | 46% | 45% | 51 s | 69% | 3.9 | 1.0 |
| Big Boy | 6 | 52% | 51% | 73 s | 49% | 4.8 | 0.7 |
| Chandy | 6 | 54% | 51% | 43 s | 75% | 2.2 | 0.7 |
| Birdie | 6 | 53% | 43% | 54 s | 57% | 2.4 | 0.7 |
| Alfil | 7 | 43% | 60% | 70 s | 63% | 4.6 | 0.7 |
| Santa | 7 | 57% | 46% | 37 s | 45% | 1.5 | 0.8 |
| The Stranger | 8 | 55% | 46% | 65 s | 28% | 2.4 | 0.7 |

**What misses its aim**

- **Life (25 to 40 s):** those of cost 4 and up live 45 to 65 s on average. Big Boy (73 s) and Alfil (70 s) stay longest, with nearly 5 ults each.
- **What beating him costs (1.5 times his cost):** about twice his cost for the cheapest, about 0.7 times for 6 and up. More life or harder hits raise it,
  but then he lives longer and more battles last until the whistle, so both aims can't be met for the big ones with these rules.
- **A 7 or 8 in most battles with one in a deck:** Alfil 60%, Santa and The Stranger 46%. They come out after about 2.5 to 3 minutes, late in a battle.
- **Wins (45 to 55%):** Sawyer 41%, Alfil 43% and Santa 57% are outside it. None is over 57%.
