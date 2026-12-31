# Rush: the champions' balance (Dec 31, 2026)

A rough balance, measured by the game's computer against itself with `packages/sim/scripts/rush-champions.ts`, on the pieces and the computer of
`claude/rush-feel` 42937dee8 (stopped pieces stay). How people play may differ.

**The battles** are other ones than those the numbers were set with: 500 a champion for "wins" (give or take about 2 points), and 500 on normal, 300 on
hard and 200 on easy for the rest. Wrangler won 61% of his, so his lasso went from every 5 to every 6 seconds. His 53% is from 2,000 battles after that;
everything else is from just before it.

| All champions | Easy | Normal | Hard | Aim |
| --- | --- | --- | --- | --- |
| Champions a side in a battle | 1.7 | 4.8 | 6.1 | 4 to 6 |
| Battles that last until the whistle | 0% | 1% | 6% | 15% at most |
| Champions' share of what's beaten or turned | 13% | 24% | 26% | a third at most |
| Median length | 2.0 min | 2.4 min | 3.2 min | |

"Wins" is a deck with three of him in place of its nearest in cost, against the same deck without him. "Played" is how many of the battles with him in a
deck he came out in. "Beaten" leaves out those who were still standing when the battle ended. "Spent" is what the pieces that pressed on a beaten one cost,
in times his cost. This table is on normal.

| Champion | Cost | Wins | Played | Lives | Beaten | Ults | Spent |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dash | 1 | 48% | 57% | 15 s | 92% | 1.2 | 2.3 |
| Chub & Chirp | 1 | 53% | 59% | 18 s | 88% | 1.5 | 2.2 |
| Ginger | 2 | 47% | 52% | 23 s | 83% | 1.4 | 1.3 |
| Smudgy | 2 | 54% | 39% | 21 s | 81% | 0.9 | 1.2 |
| Grex | 3 | 47% | 54% | 26 s | 84% | 1.7 | 1.1 |
| Boingo | 3 | 49% | 53% | 28 s | 87% | 1.2 | 1.0 |
| Timber | 3 | 52% | 37% | 41 s | 66% | 2.6 | 1.1 |
| Puddles | 3 | 53% | 50% | 16 s | 86% | 0.8 | 1.0 |
| Bramble | 4 | 50% | 49% | 31 s | 81% | 2.0 | 0.8 |
| Sawyer | 4 | 46% | 49% | 23 s | 84% | 1.8 | 0.9 |
| Wrangler | 4 | 53% | 45% | 31 s | 76% | 1.5 | 0.9 |
| Moo & Moon | 4 | 53% | 43% | 32 s | 77% | 1.9 | 0.9 |
| Babur | 5 | 54% | 44% | 27 s | 76% | 1.4 | 0.8 |
| Don Dough | 5 | 51% | 47% | 18 s | 85% | 1.2 | 0.7 |
| Hollow | 5 | 49% | 57% | 29 s | 79% | 1.9 | 0.8 |
| Folio | 5 | 44% | 48% | 37 s | 65% | 3.8 | 0.7 |
| Big Boy | 6 | 50% | 55% | 42 s | 61% | 2.8 | 0.6 |
| Chandy | 6 | 51% | 55% | 32 s | 75% | 1.8 | 0.6 |
| Birdie | 6 | 51% | 58% | 29 s | 76% | 1.3 | 0.6 |
| Alfil | 7 | 52% | 61% | 39 s | 69% | 2.4 | 0.6 |
| Santa | 7 | 54% | 52% | 26 s | 61% | 1.2 | 0.6 |
| The Stranger | 8 | 52% | 51% | 43 s | 50% | 1.8 | 0.6 |

**What misses its aim**

- **What beating him costs (1.5 times his cost):** over twice for the cheapest, about 1 to 1.3 times for 2 and 3, and only 0.6 to 0.9 times for 4 and up.
  The big ones are too cheap to beat. More life or harder hits raise it, but then they live longer and more battles last until the whistle.
- **Wins (45 to 55%):** Folio is a point under. None is over.
- **Life (25 to 40 s):** Dash, Puddles, Chub & Chirp and Don Dough live 15 to 18 s, Smudgy, Ginger and Sawyer 21 to 23 s. The Stranger (43 s), Big Boy
  (42 s) and Timber (41 s) are just over. On hard they live about 4 to 13 s longer.
- **A 7 or 8 in most battles with one in a deck:** Alfil 61%, Santa 52%, The Stranger 51%.
- **Champions a side:** 1.7 on easy, as the easy computer seldom goes for one.
