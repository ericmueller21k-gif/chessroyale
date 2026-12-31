# Rush: the champions' balance (Dec 31, 2026)

A rough balance, measured by the game's computer against itself with `packages/sim/scripts/rush-champions.ts`, on the pieces' numbers of `claude/rush-pieces`
879943c04. How people play may differ.

**With no fading.** Stopped pieces stay on the board (Eric's rule), but `RUSH.fadeSteps` was still in the code when these tables were made, so it was
switched off for the measuring only.

**The battles:** 500 a champion for "wins" (give or take about 2 points), and 500 on normal, 300 on hard and 200 on easy for the rest. Most numbers were
set on other battles, but the last change (a little more life for everyone) was judged on these.

| All champions | Easy | Normal | Hard | Aim |
| --- | --- | --- | --- | --- |
| Champions a side in a battle | 2.4 | 4.9 | 5.8 | 4 to 6 |
| Battles that last until the whistle | 1% | 4% | 6% | 15% at most |
| Champions' share of what's beaten or turned | 17% | 24% | 26% | a third at most |
| Median length | 2.3 min | 2.7 min | 3.1 min | |

"Wins" is a deck with three of him in place of its nearest in cost, against the same deck without him. "Played" is how many of the battles with him in a
deck he came out in. "Beaten" leaves out those who were still standing when the battle ended. "Spent" is what the pieces that pressed on a beaten one cost,
in times his cost. This table is on normal.

| Champion | Cost | Wins | Played | Lives | Beaten | Ults | Spent |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dash | 1 | 49% | 64% | 20 s | 89% | 1.5 | 2.5 |
| Chub & Chirp | 1 | 53% | 61% | 23 s | 84% | 1.7 | 2.7 |
| Ginger | 2 | 49% | 55% | 26 s | 83% | 1.6 | 1.3 |
| Smudgy | 2 | 45% | 39% | 23 s | 83% | 1.0 | 1.5 |
| Grex | 3 | 45% | 53% | 25 s | 80% | 1.6 | 1.2 |
| Boingo | 3 | 48% | 48% | 32 s | 78% | 1.2 | 1.1 |
| Timber | 3 | 51% | 40% | 49 s | 66% | 3.0 | 1.3 |
| Puddles | 3 | 54% | 50% | 21 s | 78% | 1.1 | 1.2 |
| Bramble | 4 | 50% | 48% | 35 s | 79% | 2.3 | 1.0 |
| Sawyer | 4 | 44% | 51% | 27 s | 84% | 2.1 | 1.1 |
| Wrangler | 4 | 54% | 47% | 37 s | 72% | 1.9 | 0.9 |
| Moo & Moon | 4 | 48% | 44% | 39 s | 77% | 2.2 | 1.0 |
| Babur | 5 | 53% | 47% | 32 s | 65% | 1.7 | 0.9 |
| Don Dough | 5 | 55% | 50% | 26 s | 74% | 1.6 | 0.8 |
| Hollow | 5 | 49% | 62% | 44 s | 73% | 2.7 | 0.8 |
| Folio | 5 | 46% | 47% | 39 s | 66% | 3.9 | 0.8 |
| Big Boy | 6 | 55% | 52% | 57 s | 63% | 3.7 | 0.7 |
| Chandy | 6 | 48% | 54% | 36 s | 77% | 2.0 | 0.8 |
| Birdie | 6 | 52% | 53% | 37 s | 66% | 1.7 | 0.7 |
| Alfil | 7 | 44% | 58% | 52 s | 65% | 3.0 | 0.7 |
| Santa | 7 | 54% | 49% | 26 s | 51% | 1.2 | 0.6 |
| The Stranger | 8 | 52% | 51% | 51 s | 56% | 2.0 | 0.7 |

**What misses its aim**

- **Wins (45 to 55%):** Sawyer and Alfil are a point under, at 44%. None is over 55%.
- **Life (25 to 40 s):** most are inside it. Big Boy (57 s), Alfil (52 s), The Stranger (51 s), Timber (49 s) and Hollow (44 s) live longer; Dash, Puddles,
  Smudgy and Chub & Chirp a little shorter (20 to 23 s). On hard they live about 5 to 13 s longer.
- **What beating him costs (1.5 times his cost):** 2.5 times for the cheapest, 1 to 1.5 times for 2 to 4, and 0.6 to 0.9 times for 5 and up. More life or
  harder hits raise it, but then the big ones live too long.
- **A 7 or 8 in most battles with one in a deck:** Alfil 58%, The Stranger 51%, Santa 49%. They come out late in a battle.
- **Ults (1 or 2 when answered, 3 or 4 when not):** these are averages over both, and only Folio (3.9) and Big Boy (3.7) are high.
