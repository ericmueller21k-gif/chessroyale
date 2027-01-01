# Rush: the champions' balance (Dec 31, 2026)

Two good small players (`packages/sim/src/rush/`) against each other, measured with `packages/sim/scripts/rush-champions.ts` on battles to 100 points at 80% speed.
They are measuring tools: people may play differently.

- **Wins:** a deck with two of him in place of its own two nearest in cost, against the same deck without him. The goal is 42 to 58%. Before: 200 battles each, good to
  about 7 points. After: 600 each on battles the numbers weren't set with, good to about 4 (Boingo 1,000, about 3).
- **Stays:** seconds on the clock he's out against a good player who goes for him, half of the time / on average. 300 battles before, 400 after.
- **One in ten:** one stay in ten is longer than this.

| Champion | Cost | Wins before | Wins now | Stays before | Stays now | One in ten | Ults a stay | What changed |
|---|---|---|---|---|---|---|---|---|
| Dash | 1 | 45% | 49% | 14 / 22 | 14 / 21 | 43 | 1.4 | slap takes 12% wind (was 8) |
| Chub & Chirp | 1 | 53% | 52% | 17 / 24 | 14 / 23 | 55 | 1.4 | - |
| Ginger | 2 | 54% | 51% | 16 / 30 | 17 / 36 | 89 | 1.7 | - |
| Smudgy | 2 | 51% | 50% | 15 / 24 | 17 / 23 | 43 | 0.9 | - |
| Grex | 3 | 60% | 51% | 17 / 36 | 19 / 39 | 118 | 1.6 | sparkler every 7 s (5), rockets 38 damage (42), every 22 s (17) |
| Boingo | 3 | 43% | 49% | 24 / 40 | 33 / 53 | 122 | 2.1 | Funhouse over the whole board (your half), every 20 s (18), life 78 (88) |
| Timber | 3 | 56% | 50% | 28 / 58 | 33 / 63 | 164 | 3.1 | life 80 (88) |
| Puddles | 3 | 52% | 48% | 20 / 31 | 23 / 43 | 119 | 1.6 | a seed every 7 s (8) |
| Bramble | 4 | 54% | 47% | 32 / 53 | 27 / 52 | 124 | 2.7 | - |
| Sawyer | 4 | 47% | 48% | 22 / 50 | 17 / 42 | 118 | 2.6 | hand saw 44 damage (36) |
| Wrangler | 4 | 51% | 51% | 23 / 50 | 26 / 47 | 131 | 1.9 | - |
| Moo & Moon | 4 | 54% | 53% | 25 / 53 | 25 / 55 | 164 | 2.6 | - |
| Babur | 5 | 57% | 54% | 25 / 52 | 26 / 52 | 148 | 2.2 | - |
| Don Dough | 5 | 54% | 48% | 23 / 46 | 18 / 37 | 108 | 1.9 | dough every 9 s (7), life 105 (118) |
| Hollow | 5 | 48% | 54% | 21 / 37 | 20 / 39 | 93 | 2.1 | drain takes 20% wind (16) |
| Folio | 5 | 48% | 50% | 28 / 58 | 26 / 59 | 143 | 4.9 | - |
| Big Boy | 6 | 38% | 53% | 24 / 53 | 31 / 66 | 197 | 4.2 | block every 3 s (4), wall every 12 s (15), life 100 (105) |
| Chandy | 6 | 61% | 54% | 27 / 63 | 19 / 59 | 183 | 2.6 | Rapid Fire 18 damage a shot (23), life 105 (132) |
| Birdie | 6 | 61% | 55% | 33 / 65 | 28 / 56 | 157 | 2.1 | life 90 (132) |
| Alfil | 7 | 37% | 51% | 41 / 63 | 32 / 67 | 193 | 3.2 | tusks reach 1.6 squares (0.8) for 40 damage (20), life 108 (148) |
| Santa | 7 | 52% | 56% | 24 / 48 | 17 / 37 | 106 | 1.4 | life 125 (148) |
| The Stranger | 8 | 79% | 53% | 29 / 71 | 15 / 41 | 127 | 1.2 | frostfire every 8 s (6), storm every 30 s (26), life 92 (140) |

In the last round of numbers, 1,000 battles each on other seeds gave Dash 50, Grex 55, Timber 54, Sawyer 49, Don Dough 48, Hollow 49, Big Boy 55, Birdie 55, Chandy 54, Alfil 50, Santa 54 and the
Stranger 52%. Nobody was outside 42 to 58%.

## The ready-made decks

Each against the other three, 300 battles a pair. The goal is 43 to 57%. Before the pass, the retune's 180 battles a deck.

| Deck | Before | Now | What changed |
|---|---|---|---|
| First | 62% | 50% | - |
| Second | 31% | 47% | a Dash, Boingo, Bramble and Chandy out; Timber, Grex, Moo & Moon and Babur in |
| Third | 57% | 56% | Puddles out, Boingo in |
| Fourth | 49% | 47% | Folio out, Hollow in |

The third beats the fourth 60 to 40 when they meet.

## Someone who only taps

Wins against the computer, six kinds of tapper together. Easy and normal: 240 battles before, 180 now. Hard: 720 each.

| A tap every | Easy | Normal | Hard |
|---|---|---|---|
| 1.2 s | 42% to 36% | 13% to 10% | 8% to 7% |
| 3 s | 33% to 34% | 18% to 16% | **8% to 11%** |
| 4.5 s | 60% to 59% | 30% to 32% | 8% to 9% |

The 4.5-second beginner wins 71% on easy (66 before) and 36% on normal (34), and is 2 and 3 points behind at 1:00.

## What misses its aim

- **Some stays are long.** Half of every champion's stays are over within 33 seconds, but one in ten of the big ones lasts two to three minutes. Hardly anything reaches them
  in those: the pieces sent at him meet others on the way. Less life for everyone didn't shorten them much. Big Boy stays longer than before (31 seconds, was 24).
- **Stretches without a point** are as long as they were: 90 to 99 seconds in the middle for a good player on normal (93 before). The goal was under 60.
- **On hard, the 3-second tapper wins 11%,** a point over the limit of 10.

## A jammed queue behind a champion

- **What a player sees:** a piece of yours stands stopped at your own edge, sometimes because it was shoved back there. Pieces sent on that file line up in the strip under it, five at
  most, paid for. One more tap there is refused and costs nothing. Every clear file still works, and a hand walks through and winds up what stopped.
- **How often:** in 320 battles, partway through this pass, both sides were never full together for more than a fifth of a second. One side was full about 1% of the time, mostly for a second or two.
- **It needs no new rule.** The longest, 4 minutes, was a simulated player, who sends no hand to a stopped pawn. The hard computer was full for 80 seconds once: it could use a hand.
- The battle in the lead (seed 10, step 3301) didn't jam when it was played again on 3b3c705ba with four sets of dice for the computers, so that very jam wasn't seen.
