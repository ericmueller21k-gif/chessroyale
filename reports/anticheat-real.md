# Fair play in ranked 1 v 1 on real games

Real Lichess players run through the game's own 1 v 1 check: honest players, and players Lichess later marked for breaking its terms.
Brief: `notes/briefs/duel-detection-real-games.md` on the director's notes. The definition of done was written and pushed before any
numbers were read: `docs/decisions/2026-12-02-anticheat-real-games.md`. Scripts: `packages/sim/scripts/anticheat-real/` (how to run them
is at the end). Every number here is final: 236 clean players over 30 games, 236 marked-and-gone and 154 marked players, all judged (the last 3,122 clean
sides on GitHub Actions, batch run 46853727622).

## In short

- **No clean real player was reviewed or put at watch** by today's check or the new one (236 players over 30 games, 0 of 236; the 95%
  range is 0 to 16 per 1,000). Their highest one-game evidence was 5.8 against the old bar of 11, and their highest run 7.3 against 20:
  real honest players read far lower than the sim's held-out people did. A tail fitted past their 90th percentile puts the bars' false
  reviews at about 0.01 per 1,000 over 30 games.
- **So the bars came down** to one game 8 and two in a row 11 (were 11 and 15), the run's review 14 and watch 10 (were 20 and 12). The
  fitted tail there is 0.4 per 1,000, far inside the definition of done's 5. Past Maia's range they stay as set (the #1126 review's N3).
- **Catch:** the marked-and-gone players reviewed within 10 games went from 4% to 8%, and from 8% to 21% for those whose results were far
  above their rating; an engine user planted on real positions on every move is reviewed after one game 25% of the time (was 14%) and
  within 5 games 89% (84%); on 40% of moves, within 10 games 31% (11%).
- **The definition of done's 90% catch of marked players can't be read on Lichess's marks:** their games give the check about 8 counted
  moves each (half their moves come after the game is decided), and many marked accounts look like smurfs or sandbaggers, which Lichess
  marks too and which no move check should catch (none of the 35 who lost far below their rating is caught by anything). The planted engine
  users are the catch that tells, and every-move users reach 95% within 10 games.
- **New checks:** an engine's 2nd or 3rd choice (a watch at 6, a review at 10) reviews every planted chooser within Maia's range within 10
  games (68% of them all; the rest are past the range, where it doesn't read), where today's check reviewed 1%. Hard finds (a watch at z
  3.2, once enough hard positions were played) separate the marked players best of everything measured (AUC 0.73; 0.84 for those whose
  results stood out). Timing is shown to the reviewer and never flags: on Lichess's own evaluations over 40 games it adds to accuracy
  (31% of held-out marked-and-gone caught at a 1% bar, against 17% for accuracy alone), but over the check's 10 games on our numbers it
  separated too weakly (AUC 0.58). The level a player's mistakes read at doesn't separate on real players and stays out.

## The data

- **Games:** Lichess's open database for May 2026 (database.lichess.org, CC0), every rated game on a clock HunChess has (2+1 up to rapid):
  62,855,540 games (41.8 million blitz, 15.2 million rapid, 5.8 million bullet at 2+1; HunChess's 1+1 is faster than anything read here).
  May 2026 is after Maia-3's training data and six months old, so most of Lichess's marks for it have landed.
- **Players kept:** a fixed eighth of all players, picked by a hash of the name (random with respect to how they play), and every titled
  player: 231,019 players and 14.3 million games. Of them, 90,446 played 30 or more games in the month on these clocks.
- **Labels:** Lichess's public account data for 40,000 of them (titled players first, then a random order), asked 300 at a time, one
  request at a time, about one a minute. The API's terms allow 10,000 users per 10 minutes when signed in and fewer when not, and ask that
  the endpoint never be used to export users wholesale; 40,000 of Lichess's millions is a sample. 722 were marked (`tosViolation`), 249 of
  them **marked and gone** (not seen after Aug 1, 2026, so most likely caught for this month's play); 939 were closed (a closed account says
  nothing more, so they're left out); the rest are **clean**.
- **Halves:** every player is in the fit half or the held-out half by a hash of the name. A new bar is set on the fit half and read on
  the held-out half.
- No name appears here or in anything committed. The cache (`packages/sim/data/anticheat-real/`) is never committed.

## How the game's check was run on them

- **The sample judged:** 250 clean players with 30 or more games in their main speed (35 a rating band from under 1200 to over 2400, and
  40 titled), their month's first 30 games (236 of them clean once labeled); every marked-and-gone player with 10 or more games (236),
  their first 12; and 154 marked players still seen, their first 12. The last 3,122 clean sides ran on GitHub Actions (`judge.ts batch`,
  160 shards, a shard file with an index, the side, the level and the moves only).
- **The judge's own job** on every ply of theirs from the book and theory on (chess `duel/judge.ts`: the top 8 at 250,000 nodes and any
  move played outside them, on the WebAssembly build the app runs), worked out by `duelMoveFromReport`. A ply a 12,000-node search reads as
  already decided (0.995 either way, past the judge's 0.97) is passed over, as the check would skip it; the full judge agreed on all 80 such
  plies checked.
- **Maia-3's pricing** at the level the check reads the game against (core `duelAnchor`), by the residents' program's own code
  (`human-price.ts`). A settled player's deviation is the settled 60, so they're read at their rating plus 120; an account made in the month
  starts at 350 and narrows game by game as HunChess's Glicko does (a new account at 1500 is read as 2200 in its first game).
- **Today's `duelLevel`**, unchanged, replayed after every game. Think times and clocks come from Lichess's clocks (whole seconds; HunChess
  has milliseconds). Lichess players have no HunChess history, so no game is read against a rating from 50 games before.

## Timing on Lichess's own evaluations (complete)

Each labeled player's first 40 games of the month in each speed, moves from move 9 on with 20 seconds or more on the clock (10 in bullet,
40 in rapid). A move's loss comes from Lichess's evaluations before and after it, where the game was analyzed (about 14% of games), on the
same expected-score scale the judge uses. Every part is read within one player's own moves, so a strong or improving honest player isn't
penalized: their long thinks still end worse than their quick ones.

| Blitz: 27,617 clean, 153 marked and gone | AUC | Same accuracy and rating (AUC) | Clean median | Gone median |
| --- | --- | --- | --- | --- |
| Accuracy (average loss, lower for the engine) | 0.69 | – | 3.9 | 3.0 |
| Rank correlation of think time with loss | 0.70 | 0.71 | 0.22 | 0.13 |
| Loss on the slowest quarter minus the quicker half | 0.65 | 0.66 | 2.3 | 1.1 |
| Good moves on the slowest quarter minus the quicker half | 0.69 | 0.70 | −0.20 | −0.09 |
| Good moves among slow ones (8 s or more) | 0.70 | 0.68 | 50% | 60% |
| Moves within a second (fewer for the engine) | 0.56 | 0.59 | 19% | 16% |
| A recapture's time over the usual time | 0.55 | 0.57 | 0.50 | 0.50 |
| Spread of think time (less for the engine) | 0.56 | 0.60 | 1.09 | 1.06 |

| A score fitted on the fit half, read on the held-out half | Blitz AUC | Caught at 1% of clean | At 0.5% | Rapid AUC | Caught at 1% | At 0.5% |
| --- | --- | --- | --- | --- | --- | --- |
| Accuracy alone | 0.69 | 17% | 14% | 0.75 | 17% | 13% |
| Timing alone (all seven parts) | 0.68 | 23% | 22% | 0.63 | 11% | 8% |
| Timing and accuracy | 0.73 | 31% | 22% | 0.75 | 20% | 15% |
| Time against quality alone (the first four) | 0.71 | 20% | 15% | 0.66 | 9% | 6% |
| Time against quality and accuracy | 0.73 | 24% | 20% | 0.77 | 21% | 11% |

Held out: 9,624 clean blitz players with evaluations (13,849 for timing alone) and 59 to 65 marked and gone; rapid 6,989 and 86. Against
the marked players still seen, everything is weaker (blitz timing and accuracy 0.63, 7% caught at 1%), as it should be if many of them were
marked for something other than engine use.

How it could mislead: Lichess analyzes a game only when someone asks, and an opponent who suspects a cheat asks more often, so the marked
players' analyzed games may be their most engine-like ones. In HunChess the judge scores every counted move of every game, so time against
quality can be read on all of a player's games.

## Moves a game gives the check

| A player's own moves a game | Clean | Marked and gone | Marked, still seen |
| --- | --- | --- | --- |
| Past the book and theory | 31.0 | 25.1 | 25.9 |
| Of them decided (the judge's 0.97 either way) | 16.1 | 15.1 | 16.1 |
| Counted and priced | 11.5 | 7.7 | 7.5 |

Besides decided positions, the check skips about 2 only moves (a gap of 20 or more to the second-best move) and 1 recapture a game. The
judge turns Stockfish's win, draw and loss estimate into an expected score, so a two-pawn edge already reads as about 0.97 (Lichess's own
centipawn scale reads the same position at about 0.63); but almost all of the decided moves read 0.995 or more, so counting positions up
to 0.99 instead adds 0.4 moves a game.

## Today's level on real players, and the bars

**Clean players** (236 over 30 games: 35 or so a rating band, 40 titled, 61 read past Maia's range, 8 new accounts, 4 who climbed 150 or
more): none reviewed and none at watch, at the old bars or the new. Their highest evidence over 30 games:

| Clean players' highest | Median | 90th | 99th | Highest | Old bar | New bar |
| --- | --- | --- | --- | --- | --- | --- |
| One game (the fast path) | 0.9 | 3.0 | 4.9 | 5.8 | 11 | 8 |
| The run over the games | 0.9 | 3.5 | 6.2 | 7.3 | 20 | 14 |
| Past Maia's range: the run less its bar (61 players) | −14.9 | −11.9 | −10.0 | −8.7 | 0 | 0 |

Of 1,834 clean games with the 12 counted moves the fast path needs, the highest one-game evidence was 5.8 (99.9th percentile 5.2), and 8
reached 4. The sim's held-out people (Stockfish's limited strength) read far higher, which is why the old bars were where they were. A tail
fitted past the 90th percentile (an exponential with the mean excess):

| Bars (one game / the run) | A clean game over the one-game bar | A clean player's run over the run bar | A clean player reviewed over 30 games |
| --- | --- | --- | --- |
| 11 / 20 (old) | 1.4 per million | under 0.01 per 1,000 | 0.01 per 1,000 |
| 9 / 16 | 14 per million | 0.01 per 1,000 | 0.12 per 1,000 |
| **8 / 14 (new)** | 44 per million | 0.04 per 1,000 | **0.38 per 1,000** |
| 7 / 12 | 136 per million | 0.18 per 1,000 | 1.2 per 1,000 |

8 and 14 keep the measured highest well under the bars (5.8 against 8, 7.3 against 14) and the fitted rate an order of magnitude inside
the definition of done; 7 and 12 would add little catch for three times the risk. Past Maia's range the run's bars could come down by
about 4 on these 61 players, but that gained only a few points of earlier catch and breaks the #1126 review's guard for a strong player's
near-best surplus, so they stay. The real sample has few of the sim's riskiest honest kinds (4 fast improvers, no returning players, no
measured prepared players), so those rest on the sim (below) and on the anchor, which holds them to a watch.

**Marked players** (catch, today's check at the new bars; the old bars' in brackets):

| Marked players with 10+ games | Players | Reviewed within 1 game | 3 | 5 | 10 | All 12 | At watch or review within 10 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Marked and gone | 236 | 0% | 1% | 3% | 8% (4%) | 11% (6%) | 10% (8%) |
| Of them, results far above their rating (z of 2 or more) or a climb of 200+ | 73 | 0% | 1% | 7% | 21% (8%) | 26% (11%) | 25% (18%) |
| Of them, results far below (z of −2 or less) or a fall of 200+ | 35 | 0% | 0% | 0% | 0% | 0% | 0% |
| Marked, still seen | 154 | 0% | 1% | 1% | 2% (1%) | 3% (1%) | 3% (3%) |

Results are never evidence in the check, so they can sort the marked players without favoring any check. 76 of the 236 marked-and-gone
accounts were made in May 2026; half are rapid players and half blitz.

**Engine users planted on real positions** (the 114 held-out clean players' own positions, the engine's move in place of theirs on the
share given, over their first 10 games; the judge's own best stands in for their engine, so these are upper bounds, and "another engine"
matches the judge's best 76% of the time, as the sim's engine users do). At the new bars, the old in brackets:

| Kind | Reviewed within 1 game | 3 | 5 | 10 |
| --- | --- | --- | --- | --- |
| The engine on every move | 25% (14%) | 67% (55%) | 89% (84%) | 95% (93%) |
| Another engine on every move | 12% (4%) | 44% (25%) | 72% (62%) | 94% (91%) |
| The engine on 40% of moves | 0% | 3% (1%) | 11% (3%) | 31% (11%) |
| The engine on 30% of moves | 0% | 1% | 3% | 11% (3%) |
| Another engine on 30% of moves | 0% | 0% | 2% | 5% (0%) |
| The engine on 20% of moves | 0% | 0% | 0% | 1% |
| The engine's 2nd or 3rd choice on every move | 0% | 17% (0%) | 43% (0%) | 68% (1%) |
| Its 2nd or 3rd choice on half the moves | 0% | 3% | 11% | 39% (0%) |
| Its top 3 at random | 2% | 7% | 27% | 60% (24%) |

The 2nd/3rd-choice rows' 68% is every planted player within Maia's range; past the range (the titled players) the check doesn't read,
because the person it compares with there is weaker than they are.

## The new checks on the game's own numbers

Each read as the game reads it, by core's own code over the check's window of 10 games (`duelSecondRatio`, `duelFinds`, `duelTiming`).
AUC within each speed, averaged (the marked players are half rapid and the clean players mostly blitz, and pacing differs by speed):

| Check | Marked and gone vs clean | Of them, results far above | Marked, still seen | Clean median | Gone median |
| --- | --- | --- | --- | --- | --- |
| Accuracy (average loss, lower for the engine) | 0.54 | 0.78 | 0.46 | 8.4 | 9.1 |
| Hard finds (z against a person at the level) | 0.73 | 0.84 | 0.70 | −0.9 | −0.4 |
| Timing: rank correlation of think time with loss | 0.59 | 0.70 | 0.51 | 0.21 | 0.18 |
| Timing: loss, slowest quarter minus quicker half | 0.57 | 0.75 | 0.54 | 4.8 | 4.0 |
| Timing: good moves, slowest quarter minus quicker half | 0.56 | 0.74 | 0.47 | −0.17 | −0.15 |
| Timing: moves within a second | 0.61 | 0.71 | 0.59 | 22% | 12% |
| Timing: a recapture's time over the usual | 0.63 | 0.80 | 0.63 | 0.40 | 0.50 |
| Timing: spread of think time | 0.63 | 0.75 | 0.65 | 1.18 | 1.08 |
| An engine's 2nd or 3rd choice (mixture evidence) | 0.58 | 0.58 | 0.57 | 0.0 | 0.0 |
| Good-but-not-best moves against clean players with the same mistakes | 0.48 | 0.34 | 0.51 | 0.20 | 0.19 |
| The level their mistakes read at, below their rating | 0.58 | 0.56 | 0.40 | 189 | 309 |
| Today's evidence (strongest single game) | 0.52 | 0.70 | 0.46 | 0.9 | 0.8 |

- **An engine's 2nd or 3rd choice** (Fable's idea 3, built as a model rather than a share): each counted move is read against a player
  who picks the judge's 2nd or 3rd best move, whose outcome the check's own counts give (`near`, `sound`), as a mixture. Clean players'
  highest over 30 games: 2.5 in the fit half, and none near 6. The planted chooser reads 55 over 10 games (half the moves 12, the top 3 at
  random 13). The marked players don't separate (0.58), so they don't use that trick. Bars: a watch at 6, a review at 10 (`second`).
- **Hard finds** (Eric's idea): past move 15, moves near the engine's best in positions where a person at their level finds that at most
  15% of the time, against the number such a person would find (a z-score). The best separation of anything measured. One clean player
  reached z 3.27 on 3 lucky finds in 3 games, where 0.61 were expected; so it needs a person at the level to expect 1.5 finds or more
  (`finds.minExpected`) before it can flag. Bar: a watch at z 3.2 (`finds.watch`); no clean player is watched with it.
- **Timing** (Fable's idea 1): over ten games on our numbers the score (seven parts against clean players' means and spreads, by speed)
  separated the marked players at AUC 0.58, and its clean tail is long (the held-out clean players' highest window 16, the marked-and-gone
  median 1.2), so no bar flags anyone without flagging clean players as often. It's computed and shown to the reviewer (`signals.timing`)
  and never flags (`timing.watch` off). On Lichess's evaluations over 40 games it does add to accuracy (above), so a longer window or a
  fitted score could earn it a bar later.
- **The level a player's mistakes read at** (Fable's idea 2; each judged mistake priced by Maia at 1100, 1400, 1700, 2000 and 2300, the
  likeliest level by a parabola, for 28 clean, 46 marked-and-gone and 58 marked players): clean players' mistakes read a median 189 below
  their rating with a spread of 144, marked-and-gone players' 309 with a spread of 418. The clean spread is right at the 150 Fable named as
  the limit and the marked players overlap it on both sides, so it doesn't catch part-timers on real data, and it would need Maia at five
  more levels on our host. Out.
- **Good-but-not-best share** (Fable's rank-shape test as first described) separates nothing (0.48); the 2nd/3rd-choice model replaces it.

## How to run it

All of it runs offline in this repository; nothing is sent anywhere but the two Lichess hosts (`database.lichess.org` for the month,
`lichess.org/api/users` for the labels).

```sh
npx tsx packages/sim/scripts/anticheat-real/scan.ts 8                 # the month in byte ranges (~50 min, 30 GB read, 4.3 GB kept)
npx tsx packages/sim/scripts/anticheat-real/labels.ts merge           # each kept player's counts
npx tsx packages/sim/scripts/anticheat-real/judge.ts select pre       # clean candidates by band (PER_BAND, TITLED)
npx tsx packages/sim/scripts/anticheat-real/labels.ts fetch           # labels within the API's limits (~2.3 h for 40,000)
npx tsx packages/sim/scripts/anticheat-real/judge.ts select marked    # the marked players (MARKED_SEEN_MAX)
npx tsx packages/sim/scripts/anticheat-real/judge.ts extract pre      # their sides (then `extract marked`)
npx tsx packages/sim/scripts/anticheat-real/judge.ts run <k> 4        # one per core: the judge and Maia (~1,200 sides an hour on 4 cores)
npx tsx packages/sim/scripts/anticheat-real/judge.ts mistakes 0 1     # Maia at five levels on mistakes (MIST_PLAYERS a group)
npx tsx packages/sim/scripts/anticheat-real/timing.ts                 # timing on Lichess's evaluations (~4 min)
npx tsx packages/sim/scripts/anticheat-real/analyze.ts                # the tables (DECIDED, ONLY_GAP: experiments)
```
