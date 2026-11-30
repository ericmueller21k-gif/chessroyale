# Mode ranks: measured (2026-11-30)

`npx tsx packages/sim/scripts/mode-ranks-sim.ts`. Synthetic players with a known true strength play 50 v 50s and
Squads through PR 1's own functions (core `mode-ranks.ts`). The match models and their two 50 v 50 readings (`bots`: strength shows
as little as the rework's bots; `wider`: 4 times as much) are in the script's header. Rules: crowd {"placeWeight":0.7,"scoreBand":0.1,"scoreMinMoves":6,"fullField":2,"perMatch":20,"lossCatchUp":2,"placements":3}; squads {"placeWeight":1,"scoreBand":0.1,"scoreMinMoves":6,"fullField":2,"perMatch":20,"lossCatchUp":2,"placements":3,"shareSoften":100}.

## What it says (written by hand from the run below)

- **50 v 50's hidden ratings compress to the mode's luck, and the tiers bunch.** True 900-2100 settles at 1448-1561 (`bots`) or
  1296-1737 (`wider`); seeded, 76% land in Paragon (`bots`), 88% in Gold or Paragon (`wider`). Not a weight: `placeWeight` 0.7, 0.4
  and 0 give the same numbers (the cuts are by score, so place and score part carry one signal). It's the match: one 50 v 50 says
  little about who is better. Two consequences for PR 1 / the director, not this PR: (a) no MODE_RANKS setting spreads the tiers
  (`modeRankSettings` takes only placements and points from it; Risks 3's "one settings edit per mode" needs a per-mode ladder scale
  or spread added first); (b) a seed on 1 v 1's scale (the account's Rating) sits off the settle point, so at the season's start a
  strong player loses 5-16 RP a match until it drifts (section 3, as seeded). Once settled, every lobby case averages −1 to +2.
- **Eric's cases hold:** among 100 super-strong players a 1200 never loses more than 1 as seeded (settled, the ratings sit close,
  so it plays as a lobby of equals); among equals about ±17 (10th-90th).
- **Throwing never pays:** the friend gains 0 to +1 RP a match, each thrower loses 14-15.
- **Few real players:** alone with bots, no match counts; with one other, half a match's RP; the ranking is as good with 5 real
  players as with 100 (rank correlation 0.62-0.72).
- **Squads converges slowly but right** (rank correlation 0.90 at 100; a true 2100 at 1826, still climbing): strangers share each
  result four ways. `fullField` 3 or 4 sped it a little (1853 / 1879) without better ranking (0.90 / 0.89): left at 2.
- **Risks 2 confirmed, larger than modeled:** a true 1800 settles at about 1655 solo, 1679 as a duo, 1745 as a full squad (the
  review's model: 1743 / 1766 / 1783); a 2600 solo at 2335. Settle points don't move with any weight (a solo's share is 1): PR 4's call.
- **Rounding at small shares is symmetric enough:** a lobby of equals makes or destroys −0.25 to +0.38 RP a member-match at every
  share from 0.10 to 1 (the sim's shares ran 0.73-1). No change.

**The one change: 50 v 50's `fullField` 3 → 2** (the hidden rating's step; RP of a full field unchanged).

| (`npx tsx packages/sim/scripts/mode-ranks-sim.ts crowd.fullField=3` → this run) | Before | After |
| --- | --- | --- |
| Rank correlation, hidden vs true, after 100 (`bots` / `wider`) | 0.63 / 0.95 | 0.71 / 0.96 |
| The same, 10 / 100 real players a lobby (section 5) | 0.65 / 0.60 | 0.72 / 0.68 |
| RP a match with one other real player (mean moved) | 6.5 | 9.8 |
| Hidden rating, last among 99 equals | −28 | −19 |
| Eric's cases (section 3), RP mean | each row | within 1 of before |

## 1. Convergence from 1500

2000 players (true strength 1500 ± 350), everyone from 1500 (RD 350), 100 counted matches each: whole lobbies of real players.
Hidden rating (median) and tier of the median ladder after 10, 30 and 100 matches; "within 100": the median match at which the hidden rating first comes within 100 of true, and the share within 100 at 100.

| Mode | True | Hidden @10 / 30 / 100 | Tier @10 / 30 / 100 | Within 100 (match) | Within 100 @100 |
| --- | --- | --- | --- | --- | --- |
| 50 v 50 (bots) | 900 | 1436 / 1444 / 1448 | Gold / Gold / Gold | never | 0% |
| 50 v 50 (bots) | 1200 | 1467 / 1469 / 1470 | Gold / Gold / Gold | never | 0% |
| 50 v 50 (bots) | 1500 | 1505 / 1504 / 1499 | Paragon / Paragon / Paragon | 2 | 89% |
| 50 v 50 (bots) | 1800 | 1542 / 1537 / 1534 | Paragon / Paragon / Paragon | never | 0% |
| 50 v 50 (bots) | 2100 | 1559 / 1567 / 1561 | Paragon / Paragon / Paragon | never | 0% |
| 50 v 50 (wider) | 900 | 1303 / 1297 / 1296 | Gold / Gold / Gold | never | 0% |
| 50 v 50 (wider) | 1200 | 1395 / 1385 / 1389 | Gold / Gold / Gold | 9 | 7% |
| 50 v 50 (wider) | 1500 | 1492 / 1496 / 1496 | Gold / Paragon / Paragon | 2 | 96% |
| 50 v 50 (wider) | 1800 | 1620 / 1617 / 1619 | Paragon / Paragon / Paragon | 92 | 3% |
| 50 v 50 (wider) | 2100 | 1726 / 1740 / 1737 | Illustrious / Illustrious / Illustrious | never | 0% |
| Squads | 900 | 1325 / 1272 / 1206 | Gold / Gold / Silver | never | 0% |
| Squads | 1200 | 1416 / 1389 / 1344 | Gold / Gold / Gold | 43 | 31% |
| Squads | 1500 | 1503 / 1497 / 1492 | Paragon / Paragon / Paragon | 2 | 73% |
| Squads | 1800 | 1602 / 1626 / 1653 | Paragon / Paragon / Paragon | 40 | 33% |
| Squads | 2100 | 1688 / 1736 / 1826 | Paragon / Paragon / Illustrious | never | 4% |

- 50 v 50 (bots): rank correlation of hidden and true 0.71 after 100.
- 50 v 50 (wider): rank correlation of hidden and true 0.96 after 100.
- Squads: rank correlation of hidden and true 0.90 after 100.

## 2. Tier spread over a seeded field

The same 2000 players, seeded as the design says (60% from a noisy other rating, ±250; the rest 1500), after 100 matches. Flag: one tier over 40%, or 90% in three tiers or fewer.

| Mode | Wood | Silver | Gold | Paragon | Illustrious | Sublime | Radiant | Pearlescent | Transcendent | Flag |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 50 v 50 (bots) | 0% | 0% | 24% | 76% | 0% | 0% | 0% | 0% | 0% | **bunched** |
| 50 v 50 (wider) | 0% | 3% | 42% | 46% | 8% | 1% | 0% | 0% | 0% | **bunched** |
| Squads | 2% | 13% | 34% | 31% | 15% | 3% | 1% | 0% | 0% | ok |

## 3. Eric's lobby cases

One player among 99 real players, all sure (RD 60, each rank at its rating), 1500 matches each: RP a match (mean, 10th-90th), the share
that lose RP, the worst. **As seeded:** every hidden rating at its true strength (the season's start, seeded from the account's
Rating). **As settled:** every hidden rating where that strength settles in section 1 (shown), which is what the field converges to.

| Reading | True strengths | Seeded: RP mean | 10th-90th | Lose RP | Worst | Settled at | Settled: RP mean | 10th-90th | Lose RP | Worst |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bots | 1500 among equals (1500) | 0 | -17 to +16 | 51% | -21 | 1499 v 1499 | +1 | -16 to +17 | 46% | -21 |
| bots | 1200 among "100 super strong players" (1900) | +17 | 0 to +36 | 5% | -1 | 1470 v 1543 | +1 | -16 to +20 | 52% | -17 |
| bots | 1400 in a strong lobby (1700) | +13 | -4 to +31 | 19% | -6 | 1489 v 1522 | +0 | -16 to +18 | 51% | -19 |
| bots | 1900 in a weak lobby (1200) | -16 | -32 to -2 | 96% | -41 | 1543 v 1470 | -1 | -17 to +14 | 49% | -25 |
| wider | 1500 among equals (1500) | 0 | -17 to +16 | 51% | -21 | 1496 v 1496 | +0 | -16 to +17 | 48% | -21 |
| wider | 1200 among "100 super strong players" (1900) | +8 | -1 to +29 | 34% | -1 | 1389 v 1658 | +2 | -7 to +22 | 62% | -7 |
| wider | 1400 in a strong lobby (1700) | +9 | -6 to +28 | 37% | -6 | 1461 v 1578 | +1 | -14 to +20 | 55% | -14 |
| wider | 1900 in a weak lobby (1200) | -5 | -13 to 0 | 81% | -36 | 1658 v 1389 | +1 | -6 to +7 | 30% | -29 |

## 4. A party throwing for a friend

100 settled real players (1500 ± 200); a party of a 1500 friend and teammates who give away 12 a move (as bad as they can without leaving), against the same party playing honestly. 1500 matches each.

| Reading | Party | Teammates | Friend's RP a match | Friend's median place | Each teammate's RP a match |
| --- | --- | --- | --- | --- | --- |
| bots | 4 | honest | +1 | 49 | +0 |
| bots | 4 | throw | +0 | 48 | -14 |
| bots | 8 | honest | +0 | 50 | +0 |
| bots | 8 | throw | +1 | 46 | -14 |
| wider | 4 | honest | 0 | 50 | 0 |
| wider | 4 | throw | +0 | 50 | -15 |
| wider | 8 | honest | 0 | 53 | 0 |
| wider | 8 | throw | +0 | 47 | -15 |

## 5. Few real players

300 players (1500 ± 350) from 1500, 100 matches each, in lobbies of R real players and 100 − R bots (BOT_LOBBY's 1150 ± 250); reading `bots`. One real player: nobody to compare with.

| Real players a lobby | Counted matches (of 30000) | Rank corr. hidden vs true | Median miss @100 | Mean RP moved | 90th pct |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | – | 250 | – | – |
| 2 | 30000 | 0.62 | 232 | 9.8 | 15 |
| 5 | 30000 | 0.62 | 227 | 12.6 | 23 |
| 10 | 30000 | 0.72 | 224 | 11.3 | 21 |
| 25 | 30000 | 0.69 | 207 | 10.6 | 20 |
| 100 | 30000 | 0.68 | 217 | 10.4 | 19 |

## 6. Bot-heavy Squads: where a player settles

A probe squad from 1500 (RD 350): one person and three fill bots (solo), two (duo) or four (full), all at the same true strength, against 7 squads of four settled real players (1500 ± 300; a fresh field each match) or, pre-launch, 1 such squad and 6 bot squads (1150 ± 250, unrated). 1000 matches; settled = the mean hidden rating over matches 501-1000 (each person's).

| True | Field | Solo (1 + 3 bots) | Duo (2 + 2 bots) | Full squad |
| --- | --- | --- | --- | --- |
| 1500 | 7 real squads | 1490 | 1467 | 1509 |
| 1500 | 1 real, 6 bot squads | 1466 | 1488 | 1528 |
| 1800 | 7 real squads | 1655 | 1679 | 1745 |
| 1800 | 1 real, 6 bot squads | 1802 | 1768 | 1758 |
| 2600 | 7 real squads | 2335 | 2486 | 2449 |
| 2600 | 1 real, 6 bot squads | 2329 | 2547 | 2580 |

## 7. Rounding at small shares (Squads)

The shares the seeded Squads run saw (198400 member-matches): min 0.73, 1st pct 0.96, 10th 0.99, median 1.00; under 1: 27%, under 0.5: 0%.
RP by place (modePoints) for a settled member among 8 equal settled squads (E 0.5, rank at the rating), and the RP a lobby makes or destroys on average (1 × 1st + 1 × 2nd + 2 × 3rd + 4 × 5th, over 8: 0 is symmetric).

| Share | 1st | 2nd | 3rd-4th | 5th-8th | Mean a member |
| --- | --- | --- | --- | --- | --- |
| 0.10 | +2 | +1 | +1 | -1 | 0.13 |
| 0.13 | +3 | +2 | +1 | -1 | 0.38 |
| 0.15 | +3 | +2 | +1 | -2 | -0.13 |
| 0.20 | +4 | +3 | +1 | -2 | 0.13 |
| 0.25 | +5 | +4 | +1 | -3 | -0.13 |
| 0.30 | +6 | +4 | +2 | -3 | 0.25 |
| 0.50 | +10 | +7 | +3 | -6 | -0.13 |
| 0.75 | +15 | +11 | +4 | -9 | -0.25 |
| 1.00 | +20 | +14 | +6 | -11 | 0.25 |

(81 s.)
