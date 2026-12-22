# The slow total on real games (Fable's 1.1)

The run over a player's 1 v 1 games going on past the newest ten, measured on real Lichess players through the game's own judge,
Maia's pricing and `duelLevel`. Brief: `notes/briefs/fable-anchor-fixes-and-slow-total.md` on the director's notes. How the
settings would be chosen was written and pushed before any number was read (`docs/decisions/2026-12-02-anticheat-slow-total.md`,
commit 94906003). Script: `packages/sim/scripts/anticheat-real/slow.ts` (how to run it is at the end).

## In short

- **Shipped: the newest 30 games of the last 90 days, each game past the newest ten allowing 0.3 of evidence** (`FAIRPLAY.duel.slow`).
  Up to ten games the rule is unchanged.
- **No clean real player is reviewed who isn't today:** 0 of 160 at random, 0 of 40 improvers, 0 of 60 steep improvers, and the same
  1 of 60 new accounts today's rules review. With none added among 320, the 95% range of what it adds is 0 to 12 per 1,000.
- **Honest players' evidence doesn't add up with more games.** The highest any player at random reached over their newest 30 games is
  3.0, against a bar of 14 plus the allowance (6.4 over 11 games). One improver in 40 does add up (14.8 over 30 games); the allowance
  is what keeps them under the bar (8.8).
- **Catch, the engine planted on real positions, reviewed within 10 / 20 / 30 games:** on 30% of moves 11% / 33% / 43% →
  **11% / 41% / 62%**; on 40% of moves 49% / 72% / 84% → 49% / 81% / 91%; on 20% of moves 1% / 2% / 3% → 1% / 4% / 8%; another
  engine than the judge's on 30% of moves 2% / 9% / 15% → 2% / 14% / 26%. Nothing changes within ten games.
- **Results as evidence were measured and left out.** Counted at half or all of the moves' evidence, they reviewed one honest improver
  in 40 at every setting that kept the catch. They would add about 10 points of catch at 30% of moves if such a player plays 200 points
  above their rating; among the 82 players Lichess marked they added one review. Results stay a fact on the case page.
- **Who pays: players with engine-checked preparation.** The judge's best planted on a real player's first four counted moves past
  theory in every game is reviewed 706 per 1,000 today and 838 with the slow total (eight moves: 994 either way). That is the open
  item on engine preparation, and a longer run reads more of it.
- **The slow total pools; it doesn't lock.** The lock still reads the newest ten pool games at 2 times the bars. With the lock on
  the longer run the pool sim locked 306 of 525 engine-prepared players, from 118, for 3 points more of the engine users who carry on the same there.

## The data

Lichess's open database for May 2026 and the sample of the first real-games run (`reports/anticheat-real.md`): a fixed eighth of
all players by a hash of the name, 227,586 of them; each player's main clock (2+1 up to rapid). Labels from Lichess's public account
data for 6,487 players. Every set is in a fixed random order by a hash of the name.

- **At random:** 160 clean players with 60 or more games, 32 a rating band (under 1200, 1200 to 1500, 1500 to 1800, 1800 to 2100,
  2100 to 2400, by the median rating of the games read), their first 40 games.
- **Improvers:** clean players with 80 or more games who climbed past the anchor's 150 within 50 games somewhere in their games 51 to
  80 (1,688 did): the first 60 who climbed **350 or more** (452 did; these 60: median 568, highest 978) and the first 40 of the
  rest. Their games 51 to 80, each at the level the game reads it, an anchored game priced at the top of their rating too.
- **New accounts:** 60 clean accounts made that month (their first game at 1500), their first 30 games, the deviation narrowing game
  by game.
- **Marked:** all 82 players Lichess marked among 6,000 at random with 30 or more games, their first 20 games.

12,840 sides, all judged (GitHub Actions batch runs 46942359593, the month's scan, and 46959973709, the judging, from a throwaway
branch; everything a runner uploaded sealed under a key that stayed on the helper's box; no name, id or move committed anywhere).
Each career is read game by game: `duelLevel` after every game, over the games so far.

## Honest players' evidence over their newest k games

The moves a review reads, within Maia's range; the highest any time in their games. The bar is 14, plus 0.3 for each game past ten.

| Players | k = 11: median, 90th, 99th, highest | k = 20 | k = 30 | k = 40 (players read that long) | Results' evidence at k = 30: median, 90th, highest |
| --- | --- | --- | --- | --- | --- |
| At random (160) | 0.4, 2.1, 4.9, 6.4 | 0.0, 1.2, 3.1, 3.9 | 0.0, 0.6, 1.9, 3.0 | 0.0, 0.2, 1.4, 2.1 | 0.0, 1.4, 5.7 |
| Improvers (150+ in 50) (40) | 0.3, 2.6, 7.9, 9.8 | 0.0, 0.9, 9.5, 13.5 | 0.0, 0.1, 9.5, 14.8 | 0.0, 0.0, 0.0, 0.0 | 0.0, 2.4, 4.5 |
| Steep improvers (350+ in 50) (60) | 0.1, 1.2, 2.4, 2.6 | 0.0, 0.7, 1.6, 2.2 | 0.0, 0.1, 0.9, 1.4 | 0.0, 0.0, 0.0, 0.0 | 0.0, 1.6, 12.3 |
| New accounts (60) | 0.4, 2.1, 7.0, 8.4 | 0.0, 1.5, 5.2, 6.0 | 0.0, 0.7, 3.9, 4.0 | 0.0, 0.0, 0.0, 0.0 | 0.0, 1.5, 4.6 |

Evidence over a longer run falls for nearly everyone: an honest player's better games are diluted by their ordinary ones, and the
mixture reads no engine share. The exception is one improver whose run reaches 13.5 over 20 games and 14.8 over 30.

## Honest players reviewed per 1,000 (95% range), within all their games read

| The slow total | At random (160) | Improvers (150+ in 50) (40) | Steep improvers (350+ in 50) (60) | New accounts (60) | At random, 4 prepared engine moves a game (160) | At random, 8 prepared engine moves a game (160) |
| --- | --- | --- | --- | --- | --- | --- |
| today (no slow total) | 0.0 (0.0–23) | 0.0 (0.0–88) | 0.0 (0.0–60) | 17 (2.9–89) | 706 (632–771) | 994 (965–999) |
| 20 games, step 0.15 | 0.0 (0.0–23) | 0.0 (0.0–88) | 0.0 (0.0–60) | 17 (2.9–89) | 825 (759–876) | 994 (965–999) |
| 20 games, step 0.3 | 0.0 (0.0–23) | 0.0 (0.0–88) | 0.0 (0.0–60) | 17 (2.9–89) | 806 (738–860) | 994 (965–999) |
| 30 games, step 0 | 0.0 (0.0–23) | 25 (4.4–129) | 0.0 (0.0–60) | 17 (2.9–89) | 950 (904–974) | 994 (965–999) |
| 30 games, step 0.15 | 0.0 (0.0–23) | 25 (4.4–129) | 0.0 (0.0–60) | 17 (2.9–89) | 906 (851–942) | 994 (965–999) |
| 30 games, step 0.3 | 0.0 (0.0–23) | 0.0 (0.0–88) | 0.0 (0.0–60) | 17 (2.9–89) | 838 (773–887) | 994 (965–999) |
| 30 games, step 0.5 | 0.0 (0.0–23) | 0.0 (0.0–88) | 0.0 (0.0–60) | 17 (2.9–89) | 781 (711–838) | 994 (965–999) |
| 40 games, step 0.3 | 0.0 (0.0–23) | 0.0 (0.0–88) | 0.0 (0.0–60) | 17 (2.9–89) | 875 (815–918) | 994 (965–999) |

The same 1 of 60 new accounts is reviewed in every row, today's included. Results:

| The slow total | At random (160) | Improvers (150+ in 50) (40) | Steep improvers (350+ in 50) (60) | New accounts (60) | At random, 4 prepared engine moves a game (160) | At random, 8 prepared engine moves a game (160) |
| --- | --- | --- | --- | --- | --- | --- |
| 30 games, step 0.3, results up to 0.5 × moves | 0.0 (0.0–23) | 25 (4.4–129) | 0.0 (0.0–60) | 17 (2.9–89) | 838 (773–887) | 994 (965–999) |
| 30 games, step 0.3, results up to 1 × moves | 0.0 (0.0–23) | 25 (4.4–129) | 0.0 (0.0–60) | 17 (2.9–89) | 838 (773–887) | 994 (965–999) |
| 30 games, step 0.5, results up to 0.5 × moves | 0.0 (0.0–23) | 0.0 (0.0–88) | 0.0 (0.0–60) | 17 (2.9–89) | 788 (718–844) | 994 (965–999) |
| 30 games, step 0.5, results up to 1 × moves | 0.0 (0.0–23) | 25 (4.4–129) | 0.0 (0.0–60) | 17 (2.9–89) | 788 (718–844) | 994 (965–999) |

Every candidate (`games` 20, 30, 40; `step` 0, 0.15, 0.3, 0.5; the results' share 0, 0.5, 1) is in the script's output. The ones
that review no clean player today's rules don't: 20 games at 0.15 or 0.3; 30 or 40 games at 0.3; and a step of 0.5 at any length,
with results at half weight or without them.

## Engine users planted on the players at random: reviewed within 10 / 20 / 30 games

The judge's own best move on a share of a real player's counted moves (so these are upper bounds), their results the honest
player's own: the moves alone.

| The slow total | engine on every move | another engine on 30% of moves | engine on 40% of moves | engine on 30% of moves | engine on 20% of moves |
| --- | --- | --- | --- | --- | --- |
| today (no slow total) | 97% / 100% / 100% | 2% / 9% / 15% | 49% / 72% / 84% | 11% / 33% / 43% | 1% / 2% / 3% |
| 20 games, step 0.15 | 97% / 100% / 100% | 2% / 14% / 26% | 49% / 84% / 91% | 11% / 43% / 59% | 1% / 5% / 8% |
| 20 games, step 0.3 | 97% / 100% / 100% | 2% / 14% / 24% | 49% / 81% / 89% | 11% / 41% / 56% | 1% / 4% / 5% |
| 30 games, step 0 | 97% / 100% / 100% | 2% / 16% / 43% | 49% / 86% / 94% | 11% / 50% / 78% | 1% / 7% / 14% |
| 30 games, step 0.15 | 97% / 100% / 100% | 2% / 14% / 31% | 49% / 84% / 94% | 11% / 43% / 69% | 1% / 5% / 9% |
| 30 games, step 0.3 | 97% / 100% / 100% | 2% / 14% / 26% | 49% / 81% / 91% | 11% / 41% / 62% | 1% / 4% / 8% |
| 30 games, step 0.5 | 97% / 100% / 100% | 2% / 11% / 22% | 49% / 79% / 89% | 11% / 38% / 49% | 1% / 3% / 4% |
| 40 games, step 0.3 | 97% / 100% / 100% | 2% / 14% / 26% | 49% / 81% / 91% | 11% / 41% / 62% | 1% / 4% / 8% |

By the rule written first (the highest catch at 30% of moves within 30 games among the candidates that cost no honest player; on a
tie the fewer games): **30 games at 0.3**, 62%. A step of 0.15 would reach 69% and reviews the one improver.

## Results as evidence

How much likelier a run's results are from someone playing 100 to 400 points above their rating than from the player their rating
says, added to the moves' evidence up to a share of it. A planted engine user's real results are an honest player's, so theirs were
simulated: they play that far above the rating they started at, against opponents as far from their rating as the real ones were,
their rating following by Glicko.

They play 200 points above their rating:

| The slow total | engine on every move | another engine on 30% of moves | engine on 40% of moves | engine on 30% of moves | engine on 20% of moves |
| --- | --- | --- | --- | --- | --- |
| today (no slow total) | 97% / 100% / 100% | 2% / 9% / 15% | 49% / 72% / 84% | 11% / 33% / 43% | 1% / 2% / 3% |
| 30 games, step 0.3, results up to 0.5 × moves | 97% / 100% / 100% | 2% / 20% / 36% | 49% / 84% / 93% | 11% / 51% / 72% | 1% / 8% / 11% |
| 30 games, step 0.3, results up to 1 × moves | 97% / 100% / 100% | 2% / 21% / 37% | 49% / 84% / 93% | 11% / 51% / 72% | 1% / 8% / 13% |
| 30 games, step 0.5, results up to 0.5 × moves | 97% / 100% / 100% | 2% / 17% / 30% | 49% / 81% / 91% | 11% / 46% / 62% | 1% / 6% / 8% |

They play 400 points above their rating:

| The slow total | engine on every move | another engine on 30% of moves | engine on 40% of moves | engine on 30% of moves | engine on 20% of moves |
| --- | --- | --- | --- | --- | --- |
| today (no slow total) | 97% / 100% / 100% | 2% / 9% / 15% | 49% / 72% / 84% | 11% / 33% / 43% | 1% / 2% / 3% |
| 30 games, step 0.3, results up to 0.5 × moves | 97% / 100% / 100% | 2% / 31% / 51% | 49% / 90% / 94% | 11% / 61% / 81% | 1% / 14% / 21% |
| 30 games, step 0.3, results up to 1 × moves | 97% / 100% / 100% | 2% / 38% / 56% | 49% / 90% / 94% | 11% / 69% / 84% | 1% / 19% / 28% |
| 30 games, step 0.5, results up to 0.5 × moves | 97% / 100% / 100% | 2% / 26% / 40% | 49% / 88% / 94% | 11% / 56% / 75% | 1% / 11% / 18% |

The players Lichess marked, their real moves and results (82 players, 17 of them with results far above their rating, z of 2 or
more; reviewed within 10 / 20 / 30 games, counts):

| The slow total | all (82) | results far above their rating (17) |
| --- | --- | --- |
| today (no slow total) | 5 / 6 / 6 | 3 / 3 / 3 |
| 30 games, step 0.3 | 5 / 6 / 6 | 3 / 3 / 3 |
| 30 games, step 0.3, results up to 0.5 × moves | 5 / 7 / 7 | 3 / 4 / 4 |
| 30 games, step 0.3, results up to 1 × moves | 5 / 7 / 7 | 3 / 4 / 4 |
| 30 games, step 0.5, results up to 0.5 × moves | 5 / 7 / 7 | 3 / 4 / 4 |

Results earn catch (62% → 72% at 30% of moves if the gain is 200 points), and they cost an honest improver at every setting that
keeps the catch: the improver whose moves add up also wins more than their rating says, as improvers do. At a step of 0.5 with
results at half weight no honest player is added, and the catch on the moves alone is 52%, under the 62% of the rule without results.
So they are left out, and the measure lives in the script (`resultsEvidence`). A larger improver sample (the scale run) could
reopen it.

The slow total alone adds no review among the marked players: over 20 games most of them give the check few counted moves, as the
first run found.

## The proof of the read

The candidates were swept with a lean read (each career's evidence over its newest k games worked out once, every candidate's
bar applied to it). At the shipped settings `duelLevel` itself, the code the server runs, was run game by game over a third of the
honest careers (214, prepared ones included) and reviewed the same players at the same games in all 214.

At watch or review any time in their games, by `duelLevel` itself, today → with the slow total: at random 0 → 0 of 160; improvers
0 → 1 of 40 (the one whose run adds up); steep improvers 0 → 0 of 60; new accounts 1 → 1 of 60. A watch sends their new games to
the deep check first and holds nothing.

## The sims at these settings

Both sims ran on GitHub's runners with the slow total and, on the same draws, without it (`DUEL_SLOW='{"games":10}'`). Their honest
people are Stockfish at a reduced skill, which the first real-games report found reads more like an engine than any real player, so
their honest numbers are an upper bound for real players. On real players the slow total added no review among 320.

**The 1 v 1 sim** (`reports/fairplay-duel.md`; 400 a kind, batch runs 47044858859 without, which reproduced the committed report
byte for byte, and 47045214388 with):

| | Without | With the slow total |
| --- | --- | --- |
| Held-out steady people reviewed per 1,000 within 30 games (4,000 people) | 67.0 | **87.3** (78.9 to 96.4) |
| Held-out improving 1300 → 1800 in 50 games / 1500 → 1800 in 100, within 100 games | 590.0 / 453.8 | 775.0 / 590.0 |
| Held-out returning (1800 on an account at 1400) | 353.8 | 491.3 |
| Held-out with engine-checked preparation at 1500 / 2100 | 980.0 / 907.5 | 998.8 / 981.3 |
| Stress (Maia's likeliest move every time), per 1,000 | 6.7 | 7.7 |
| People drawn from Maia, per 1,000 | 0.3 | 0.3 |
| Engine on 30% of moves at 1200 / 1500 / 1800 / 2100, reviewed within 30 games | 42% / 32% / 16% / 6.5% | **65% / 48% / 26% / 11%** |
| Engine on 40% of moves at 1500 / 2100 | 93% / 54% | 99% / 76% |
| Engine on 20% of moves at 1500 | 2.8% | 3.0% |
| Slow climber (engine on 20% → 40% of moves), reviewed within 100 games | 76% | 94% |
| The engine's 2nd or 3rd choice every move | 67% | 72% |

**The pool sim** (`reports/anticheat-pool.md`; 6,000 players, 21 days, 3 seeds; batch run 46944142496 without, 47044812375 with):

| | Without | With the slow total |
| --- | --- | --- |
| Shipped rules (theory skipped): honest players pooled per 1,000 | 27.4 | **31.8** |
| released (median pool games, days) / sent to a person on a second pooling / locked | 212 (30, 7) / 7 / 0 | 220 (31, 7) / 3 / 0 |
| By kind, pooled per 1,000: steady settled / new account | 25.2 / 24.8 | 28.5 / 26.7 |
| improving 300 in 60 / steeply, 500 in 50 / returning 400 stronger | 33.8 / 36.2 / 58.3 | 44.7 / 47.6 / 79.3 |
| Honest players locked at 2 times the bars | 0 of 15,888 | 0 of 15,888 |
| Prepared players locked, theory skipped / not skipped | 0 / 118 of 525 | 0 / 129 of 525 |
| Engine on 30% / 40% of moves: pooled within 21 days | 0% / 21% | 5.6% / **57%** |
| Pooled engine users still cheating there who were locked | 78% | 77% |

- **The trade in the sims' numbers:** about 20 more steady sim people in 1,000 reviewed within 30 games (67 → 87), and 4.4 more in
  1,000 pooled over 21 days of play (27.4 → 31.8); the sim's improvers and returning players pay most (590 → 775; 354 → 491).
  Nobody honest is locked. In return the sim's engine users on 30% of moves are reviewed 48% of the time within 30 games at 1500,
  from 32%, and on 40% of moves 57% are pooled within 21 days, from 21%.
- **The lock was tried on the longer run and put back** (batch run 47025261042): reading the slow total's games at 2 times the bars
  locked 306 of 525 prepared players where the theory skip isn't assumed, from 118, and 3 points more of the engine users who carry on
  the same in the pool (72% from 69%). So the slow total pools and the lock still reads the newest ten pool games.
- The pool sim's engine users on 30% of moves copy another engine than the judge's and play about 40 games in the 21 days; few are
  pooled in that time (5.6%). The planted read above gives another engine at 30% of moves 26% within 30 games.

## Games spread over 90 days

Dec 22: a game's moves and checks are cleared after 30 days (`RANKED_1V1.gamesKeepDays`), and the slow total then reads the summary the
game leaves (`docs/decisions/2026-12-22-slow-total-summary.md`). The 1 v 1 simulation's held-out steady people, 30 games each, at the
settings as they are, the same people both ways:

| Held-out steady people reviewed per 1,000 within 30 games | Seed 1201 (2,000) | Seed 1202 (2,000) | Pooled (4,000) |
|---|---|---|---|
| Every game whole | 96.0 | 91.5 | 93.8 |
| Games 3 days apart, the cleared ones read from their summaries | 96.0 | 91.5 | 93.8 |

- The summary gives the same reviews as the whole games. No setting changed.
- 93.8 is main's own number today, run on the same people. The 87.3 above is from Dec 2's code, and 93.8 is within its range
  (78.9 to 96.4).
- The real games above weren't read again: their files aren't kept in this repo.

`DUEL_EVERY=3 DUEL_GRID=1 DUEL_GROUPS=held DUEL_SEEDS=1201 npx tsx packages/sim/scripts/fairplay-duel-sim.ts 400 30`; without
`DUEL_EVERY` for the first row.

## What this can't tell

- 320 clean players bound what the slow total adds at 12 per 1,000; they can't show a rate under that. The scale run
  (`claude/anticheat-real-scale`) reads 20 times as many.
- The at-random players were read over 40 games and the others over 30, all within one month. A player's exposure over a year of
  play is longer, though the run only ever reads their newest 30 games.
- Planted engine users are upper bounds: the judge's own best stands in for their engine. Another engine at 30% of moves is
  reviewed 26% within 30 games.
- Everyone was read at Lichess's ratings in their main speed (the first run's open items on our own rating scale and on mixed
  speeds stand).

## How to run it

```sh
npx tsx packages/sim/scripts/anticheat-real/anchored.ts keys          # the run's key pair: ANCHOR_PUB for the batches' env
# batch.yml job=packages/sim/scripts/anticheat-real/anchored.ts args=scan env=ANCHOR_PUB=… (a throwaway branch); its shard artifacts unzipped:
npx tsx packages/sim/scripts/anticheat-real/slow.ts plan <dir>        # the sets, Lichess's labels, the plan: git add -f on the throwaway branch
# batch.yml job=packages/sim/scripts/anticheat-real/slow.ts args=judge env=ANCHOR_PUB=…; its shard artifacts unzipped:
npx tsx packages/sim/scripts/anticheat-real/slow.ts read <dir>        # every table here (SLOW_ONLY='30,0.3,0' one candidate; SLOW_PROVE=1 the proof)
```
