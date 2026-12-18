# Mode ranks: measured (2026-11-30)

`npx tsx packages/sim/scripts/mode-ranks-sim.ts`. Synthetic players with a known true strength play 50 v 50s and
Squads through PR 1's own functions (core `mode-ranks.ts`). The match models and their two 50 v 50 readings (`bots`: strength shows
as little as the rework's bots; `wider`: 4 times as much) are in the script's header. Rules: crowd {"placeWeight":0.7,"scoreBand":0.1,"scoreMinMoves":6,"fullField":2,"perMatch":20,"lossCatchUp":2,"placements":3,"spread":9} (`wider` at spread 2.5); squads {"placeWeight":1,"scoreBand":0.1,"scoreMinMoves":6,"fullField":2,"perMatch":20,"lossCatchUp":2,"placements":3,"shareSoften":100,"spread":1.05}.

## PR 1b: each mode's spread, Squads' equal places (written by hand from the run below)

PR 2's run found 50 v 50's tiers bunched, seeds off the mode's scale and bot-filled squads settling low. Two changes
([the note](../docs/decisions/2026-11-30-mode-ranks-pr1b.md)):

- **Each mode's expected score reads a rating gap `spread` times smaller** (`modeExpected`; 50 v 50 9, Squads 1.05). At spread 1 true
  strength settled at slope 0.11 in 50 v 50 (`bots`), 0.40 (`wider`, run at its own 2.5 here) and 0.70 for full squads. Now each
  settles on 1 v 1's scale, so the tiers, seeds and bot curve read it unchanged.
- **Squads' equal place counts as the expected result** (`squadPairScore`), not ½. ½ gave a squad that loses every round a floor of
  0.21, and a solo's bots (at its rating) carried it 3-4 times over. With ½ kept, a spread of 1.4 sent a solo 1800 to 2368.

Before: PR 2's code through this same script (`crowd.spread=1 squads.spread=1 wider.spread=1`, the same random draws).

| | Before | After |
| --- | --- | --- |
| 50 v 50's tiers, `bots` (section 2: Wood / Silver / Gold / Paragon / Illustrious / Sublime / Radiant) | 0 / 0 / 24 / 76 / 0 / 0 / 0%, bunched | 6 / 13 / 26 / 30 / 18 / 6 / 1% |
| The same, `wider` | 0 / 3 / 42 / 46 / 8 / 1 / 0%, bunched | 5 / 17 / 27 / 26 / 16 / 7 / 2% |
| Where true 900 / 1500 / 2100 settle, `bots` (section 3) | 1425 / 1492 / 1563 | 943 / 1505 / 2058 |
| Rank correlation, hidden vs true, after 100 from 1500 (`bots` / `wider` / Squads) | 0.71 / 0.96 / 0.90 | 0.86 / 0.98 / 0.89 |
| The seed (section 8, `bots`, 1100 / 1900): placed in | Gold / Paragon | Silver / Illustrious |
| The same: RP a match, first 10 ranked; hidden moved over 13 | +1 / 0; +356 / −361 | +1 / 0; +20 / −8 |
| Eric's cases as seeded (section 3, `bots`): 1200 among 1900s, RP mean and worst | +16, −1 | +1, −16 |
| The same: 1900 among 1200s | −15, −41 | 0, −25 |
| Squads, true 1800 (section 6, 7 real squads): solo / duo / full | 1626 / 1709 / 1746 | 1780 / 1807 / 1796 |
| Squads, true 1200: solo / duo / full | 1394 / 1360 / 1327 | 1212 / 1224 / 1211 |
| Full squads' settle slope | 0.70 | 0.98 |
| Throwing (section 4): the friend's RP a match; each thrower's | 0 to +1; −14 to −15 | 0 to +1; −14 to −15 |
| A settled hidden rating's step, last among 99 equals | −19 | −2 |

- **The seed's first 10 RP were near even before too:** three placements at RD 350 dragged a seed about 360 to the compressed
  settle point (so the strong were placed Paragon). PR 2's −5 to −16 a match was section 3's "as seeded" lobby, everyone sure at
  their strength; that lobby now plays as the settled one.
- **Eric's cases:** throwing still never pays. A 1200 among 1900s is still expected to beat 39% of them, so last costs −16 (among
  equals −20). The as-seeded −1 came from the off-scale seed; settled lobbies cost −16 before too.
- **Slower from scratch:** one 50 v 50 says little, so an unseeded true 2100 is at 1887 after 100 matches (it stopped at 1561
  before). 60% start from a seed.
- **Squads' noise:** section 6's solo at 1500 (1465) is one probe's luck. The unit test's model over 6 seeds gives a solo
  1471-1537 (mean 1500) against a full squad's 1501. A 2600 solo settles near 2515: its bots stop at 2400, where the bot curve ends
  (PR 4 could count capped bots in the squad's strength).

## What it says (PR 2's reading, still true)

- **Throwing never pays.** The friend gains 0 to +1 RP a match; each thrower loses 14-15.
- **Few real players:** alone with bots, no match counts. With one other real player, half a match's RP. Rank correlation is
  0.60 with 2 real players and 0.80-0.85 with 5 to 100.
- **Rounding at small shares is symmetric enough** (section 7).
- **PR 2's one change:** 50 v 50's `fullField` 3 → 2, the hidden rating's step (rank correlation 0.63 → 0.71 then).

## 1. Convergence from 1500

2000 players (true strength 1500 ± 350), everyone from 1500 (RD 350), 100 counted matches each: whole lobbies of real players.
Hidden rating (median) and tier of the median ladder after 10, 30 and 100 matches; "within 100": the median match at which the hidden rating first comes within 100 of true, and the share within 100 at 100.

| Mode | True | Hidden @10 / 30 / 100 | Tier @10 / 30 / 100 | Within 100 (match) | Within 100 @100 |
| --- | --- | --- | --- | --- | --- |
| 50 v 50 (bots) | 900 | 1404 / 1289 / 1162 | Gold / Gold / Silver | never | 9% |
| 50 v 50 (bots) | 1200 | 1447 / 1372 / 1312 | Gold / Gold / Gold | 29 | 45% |
| 50 v 50 (bots) | 1500 | 1505 / 1506 / 1488 | Paragon / Paragon / Paragon | 1 | 54% |
| 50 v 50 (bots) | 1800 | 1567 / 1632 / 1707 | Paragon / Paragon / Paragon | 32 | 48% |
| 50 v 50 (bots) | 2100 | 1589 / 1730 / 1887 | Paragon / Paragon / Illustrious | never | 21% |
| 50 v 50 (wider) | 900 | 1172 / 1077 / 1031 | Gold / Silver / Silver | 35 | 53% |
| 50 v 50 (wider) | 1200 | 1321 / 1260 / 1243 | Gold / Gold / Gold | 6 | 87% |
| 50 v 50 (wider) | 1500 | 1484 / 1491 / 1490 | Gold / Paragon / Paragon | 1 | 94% |
| 50 v 50 (wider) | 1800 | 1707 / 1745 / 1773 | Paragon / Paragon / Illustrious | 6 | 91% |
| 50 v 50 (wider) | 2100 | 1866 / 1984 / 2041 | Illustrious / Illustrious / Sublime | 24 | 96% |
| Squads | 900 | 1304 / 1226 / 1150 | Gold / Gold / Silver | never | 9% |
| Squads | 1200 | 1409 / 1382 / 1332 | Gold / Gold / Gold | 23 | 45% |
| Squads | 1500 | 1502 / 1499 / 1498 | Paragon / Paragon / Paragon | 3 | 62% |
| Squads | 1800 | 1605 / 1635 / 1689 | Paragon / Paragon / Paragon | 30 | 49% |
| Squads | 2100 | 1705 / 1776 / 1887 | Paragon / Paragon / Illustrious | never | 19% |

- 50 v 50 (bots): rank correlation of hidden and true 0.86 after 100.
- 50 v 50 (wider): rank correlation of hidden and true 0.98 after 100.
- Squads: rank correlation of hidden and true 0.89 after 100.

## 2. Tier spread over a seeded field

The same 2000 players, seeded as the design says (60% from a noisy other rating, ±250; the rest 1500), after 100 matches. Flag: one tier over 40%, or 90% in three tiers or fewer.

| Mode | Wood | Silver | Gold | Paragon | Illustrious | Sublime | Radiant | Pearlescent | Transcendent | Flag |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 50 v 50 (bots) | 6% | 13% | 26% | 30% | 18% | 6% | 1% | 0% | 0% | ok |
| 50 v 50 (wider) | 5% | 17% | 27% | 26% | 16% | 7% | 2% | 0% | 0% | ok |
| Squads | 6% | 14% | 28% | 27% | 17% | 6% | 1% | 0% | 1% | ok |

## 3. Eric's lobby cases

One player among 99 real players, all sure (RD 60, each rank at its rating), 1500 matches each: RP a match (mean, 10th-90th), the share
that lose RP, the worst. **As seeded:** every hidden rating at its true strength (the season's start, seeded from the account's
Rating). **As settled:** every hidden rating where that strength settles (shown): a field of 600 seeded at its true strength, after
100 matches, which is what the field converges to. Where they settle (the median by band, true 900 / 1200 / 1500 / 1800 / 2100):

- `bots` (spread 9): true 900-2100 settle at 943 / 1224 / 1505 / 1776 / 2058; slope 0.94, so the spread that makes it 1 is 9.6.
- `wider` (spread 2.5): true 900-2100 settle at 999 / 1238 / 1482 / 1772 / 2096; slope 0.97, so the spread that makes it 1 is 2.6.

| Reading | True strengths | Seeded: RP mean | 10th-90th | Lose RP | Worst | Settled at | Settled: RP mean | 10th-90th | Lose RP | Worst |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| bots | 1500 among equals (1500) | +1 | -16 to +17 | 46% | -20 | 1505 v 1505 | 0 | -16 to +16 | 49% | -20 |
| bots | 1200 among "100 super strong players" (1900) | +1 | -15 to +19 | 51% | -16 | 1224 v 1870 | 0 | -15 to +19 | 54% | -16 |
| bots | 1400 in a strong lobby (1700) | +0 | -16 to +18 | 50% | -18 | 1411 v 1686 | +1 | -16 to +17 | 47% | -18 |
| bots | 1900 in a weak lobby (1200) | +0 | -16 to +13 | 44% | -25 | 1870 v 1224 | 0 | -16 to +13 | 45% | -24 |
| wider | 1500 among equals (1500) | +0 | -17 to +17 | 48% | -20 | 1482 v 1482 | +0 | -17 to +16 | 46% | -20 |
| wider | 1200 among "100 super strong players" (1900) | +2 | -7 to +22 | 61% | -7 | 1238 v 1880 | +1 | -7 to +20 | 65% | -7 |
| wider | 1400 in a strong lobby (1700) | +0 | -13 to +19 | 54% | -14 | 1400 v 1675 | 0 | -14 to +19 | 57% | -14 |
| wider | 1900 in a weak lobby (1200) | +1 | -6 to +6 | 33% | -29 | 1880 v 1238 | +2 | -6 to +7 | 27% | -24 |

## 4. A party throwing for a friend

100 settled real players (1500 ± 200); a party of a 1500 friend and teammates who give away 12 a move (as bad as they can without leaving), against the same party playing honestly. 1500 matches each.

| Reading | Party | Teammates | Friend's RP a match | Friend's median place | Each teammate's RP a match |
| --- | --- | --- | --- | --- | --- |
| bots | 4 | honest | +0 | 50 | 0 |
| bots | 4 | throw | +0 | 48 | -14 |
| bots | 8 | honest | +0 | 49 | 0 |
| bots | 8 | throw | +1 | 44 | -14 |
| wider | 4 | honest | 0 | 52 | +0 |
| wider | 4 | throw | +0 | 49 | -14 |
| wider | 8 | honest | +0 | 51 | 0 |
| wider | 8 | throw | +1 | 46 | -15 |

## 5. Few real players

300 players (1500 ± 350) from 1500, 100 matches each, in lobbies of R real players and 100 − R bots (BOT_LOBBY's 1150 ± 250); reading `bots`. One real player: nobody to compare with.

| Real players a lobby | Counted matches (of 30000) | Rank corr. hidden vs true | Median miss @100 | Mean RP moved | 90th pct |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | – | 256 | – | – |
| 2 | 30000 | 0.60 | 167 | 10.2 | 13 |
| 5 | 30000 | 0.81 | 150 | 12.8 | 24 |
| 10 | 30000 | 0.80 | 131 | 11.6 | 22 |
| 25 | 30000 | 0.82 | 140 | 10.9 | 21 |
| 100 | 30000 | 0.85 | 116 | 10.6 | 20 |

## 6. Bot-heavy Squads: where a player settles

A probe squad from 1500 (RD 350): one person and three fill bots (solo), two (duo) or four (full), all at the same true strength, against 7 squads of four settled real players (1500 ± 300; a fresh field each match) or, pre-launch, 1 such squad and 6 bot squads (1150 ± 250, unrated). 4000 matches; settled = the mean hidden rating over matches 1001-4000 (each person's: a solo's wanders most, since three quarters of its squad play at its own rating, so 1000 matches left it about ±35).

| True | Field | Solo (1 + 3 bots) | Duo (2 + 2 bots) | Full squad |
| --- | --- | --- | --- | --- |
| 1200 | 7 real squads | 1212 | 1224 | 1211 |
| 1200 | 1 real, 6 bot squads | 1250 | 1261 | 1220 |
| 1500 | 7 real squads | 1465 | 1503 | 1504 |
| 1500 | 1 real, 6 bot squads | 1514 | 1478 | 1504 |
| 1800 | 7 real squads | 1780 | 1807 | 1796 |
| 1800 | 1 real, 6 bot squads | 1752 | 1803 | 1799 |
| 2600 | 7 real squads | 2515 | 2583 | 2636 |
| 2600 | 1 real, 6 bot squads | 2542 | 2564 | 2636 |

- Full squads' settle slope (1200 to 1800, 7 real squads): 0.98 at spread 1.05, so the spread that makes it 1 is 1.08.

## 7. Rounding at small shares (Squads)

The shares the seeded Squads run saw (198400 member-matches): min 0.73, 1st pct 0.96, 10th 0.99, median 1.00; under 1: 41%, under 0.5: 0%.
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

## 8. The seed: a settled player's first 10 ranked matches

A player settled elsewhere (an account Rating that reads their true strength) starts 50 v 50 at the season's start, seeded from it,
among 99 real players drawn from section 3's settled field (each where it settled). 100 tries: where the 3 placements put them (the
median try's tier), the RP a match over their first 10 ranked matches (the mean over tries, and the 10th-90th of a try's mean), and how far the hidden
rating moved over the 13 matches.

| Reading | True (and Rating) | Seeded at | Settles at | Placed | RP a match, first 10 | 10th-90th | Hidden moved over 13 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| bots | 1100 | 1100 | 1130 | Silver | +1 | -4 to +8 | +20 |
| bots | 1900 | 1900 | 1870 | Illustrious | +0 | -5 to +7 | -8 |
| wider | 1100 | 1100 | 1158 | Silver | +1 | -4 to +9 | +30 |
| wider | 1900 | 1900 | 1880 | Illustrious | +1 | -5 to +7 | -5 |

(54 s.)
