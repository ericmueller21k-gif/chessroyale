# Fair play in ranked 1 v 1 on real games

Real Lichess players run through the game's own 1 v 1 check: honest players, and players Lichess later marked for breaking its terms.
Brief: `notes/briefs/duel-detection-real-games.md` on the director's notes. The definition of done was written and pushed before any
numbers were read: `docs/decisions/2026-12-02-anticheat-real-games.md`. Scripts: `packages/sim/scripts/anticheat-real/` (how to run them
is at the end). Tables marked **(partial)** come from the clean players' judging, still running; the marked players' are final.

## In short

- **Timing works on real games and isn't accuracy counted twice.** On Lichess's own evaluations of 27,617 clean blitz players and 153 who
  were marked and gone, how a player's think time relates to their move quality separates the two groups about as well as accuracy does
  (AUC 0.70 against 0.69), and just as well among players of the same accuracy and rating (0.71). On the held-out half, accuracy alone
  catches 17% of marked-and-gone players at a bar 1% of clean players cross, timing alone 23%, and the two together 31%. Pure pacing (how
  often someone moves at once, how fast they recapture) barely separates on Lichess's analyzed games in 2026 (AUC 0.55 to 0.56).
- **Today's check reviews 4% of the marked-and-gone players within 10 games** (232 players with 10 or more games), 8% of those whose
  results were far above their rating, and none of those who lost far below it. Planted on real positions, an engine user on every move is
  reviewed within 5 games 80% to 93% of the time (the sim said 99% to 100%), and a part-timer on 30% of moves almost never.
- **Why so few:** the marked players' games give the check about 8 counted moves each, against 12 or 13 for clean players. About 15 of
  each player's 25 to 31 moves past the opening come after the game is already decided (0.995 or more, so no threshold change brings them
  back), and their games are shorter. Many marked accounts also look like smurfs (a strong player on a fresh account) or sandbaggers
  (losing on purpose); Lichess marks those too, and no move check should catch a sandbagger. Marked accounts aren't a clean set of engine
  users, so the definition of done's 90% within 10 games can't be read on them: the planted engine users are the catch that tells.
- **Of the new checks,** hard finds separate best on the game's own numbers (AUC 0.72 for the marked-and-gone, 0.83 for those whose results
  were far above their rating), then the timing parts (0.58 to 0.67, and 0.74 to 0.82 for those whose results stood out). The 2nd/3rd-choice
  mixture doesn't separate the marked players (0.56), which says they don't use that trick, but it reads the planted chooser at 58 over 10
  games against 0 for clean players, where today's check never reviews them. The level a player's mistakes read at barely separates (0.56)
  and real clean players' mistakes already spread about 145 around their rating, so it isn't worth the extra Maia pricing it needs.
- **(partial: 26 of 250 clean players so far)** No clean player has been reviewed or put at watch; their highest one-game evidence is 5.8
  against the bar of 11, and their highest run 5.5 against 20.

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
  40 titled), their month's first 30 games; every marked-and-gone player with 10 or more games (235), their first 12; and 150 marked
  players still seen, their first 12.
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
| Past the book and theory | 31.4 | 25.1 | 25.9 |
| Of them decided (the judge's 0.97 either way) | 15.5 | 15.1 | 16.2 |
| Counted and priced | 12.5 | 7.7 | 7.5 |

Besides decided positions, the check skips about 2 only moves (a gap of 20 or more to the second-best move) and 1 recapture a game. The
judge turns Stockfish's win, draw and loss estimate into an expected score, so a two-pawn edge already reads as about 0.97 (Lichess's own
centipawn scale reads the same position at about 0.63); but almost all of the decided moves read 0.995 or more, so counting positions up
to 0.99 instead adds 0.4 moves a game.

## Today's level on real players

**Marked players (final):**

| Marked players with 10+ games | Players | Reviewed within 1 game | 3 | 5 | 10 | All 12 | At watch or review within 10 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Marked and gone | 232 | 0% | 0% | 1% | 4% | 5% | 8% |
| Of them, results far above their rating (z of 2 or more) or a climb of 200+ | 73 | 0% | 0% | 1% | 8% | 11% | 18% |
| Of them, results far below (z of −2 or less) or a fall of 200+ | 34 | 0% | 0% | 0% | 0% | 0% | 0% |
| Marked, still seen | 148 | 0% | 1% | 1% | 1% | 1% | 3% |
| Of them, results far above | 29 | 0% | 0% | 0% | 0% | 0% | 3% |
| Of them, results far below | 22 | 0% | 0% | 0% | 0% | 0% | 0% |

Results are never evidence in the check, so they can sort the marked players without favoring any check. 76 of the 232 marked-and-gone
accounts were made in May 2026; half are rapid players (114) and half blitz (111).

**Clean players (partial: 26 of 250 with all 30 games judged):** none reviewed and none at watch. Their highest evidence over 30 games: one
game (the fast path) median 1.1, highest 5.8 against the bar of 11; the run over the games median 0.9, highest 5.5 against 20; past Maia's
range (6 players) at least 13 under its bar.

**Engine users planted on real positions** (the held-out clean players' own positions, an engine's move in place of theirs on the share
given; the judge's own best stands in for their engine, so these are upper bounds, and "another engine" matches the judge's best 76% of
the time as the sim's engine users do):

| Kind (15 players, 10 games) | Reviewed within 1 game | 3 | 5 | 10 |
| --- | --- | --- | --- | --- |
| The engine on every move | 27% | 67% | 93% | 93% |
| Another engine on every move | 13% | 27% | 80% | 93% |
| The engine on 40% of moves | 0% | 0% | 0% | 7% |
| The engine on 30% of moves, or another engine on 30% | 0% | 0% | 0% | 0% |
| The engine's 2nd or 3rd choice on every move | 0% | 0% | 0% | 0% |
| The engine's top 3 at random | 0% | 0% | 7% | 27% |

## The new checks on the game's own numbers (partial on the clean side)

Each read the way the game would read it, by core's own code over the check's window of 10 games (`duelSecondRatio`, `duelFinds`,
`duelTiming`). AUC within each speed, averaged (the marked players are half rapid and the clean players mostly blitz, and pacing differs by
speed):

| Check | Marked and gone vs clean | Of them, results far above | Marked, still seen | Clean median | Gone median |
| --- | --- | --- | --- | --- | --- |
| Accuracy (average loss, lower for the engine) | 0.45 | 0.76 | 0.35 | 7.9 | 9.1 |
| Hard finds (z against a person at the level) | 0.72 | 0.83 | 0.69 | −1.0 | −0.4 |
| Timing: rank correlation of think time with loss | 0.64 | 0.75 | 0.57 | 0.23 | 0.18 |
| Timing: good moves, slowest quarter minus quicker half | 0.63 | 0.78 | 0.55 | −0.18 | −0.15 |
| Timing: moves within a second | 0.66 | 0.76 | 0.65 | 21% | 13% |
| Timing: a recapture's time over the usual | 0.67 | 0.82 | 0.64 | 0.33 | 0.50 |
| Timing: spread of think time | 0.60 | 0.74 | 0.62 | 1.20 | 1.08 |
| An engine's 2nd or 3rd choice (mixture evidence) | 0.56 | 0.57 | 0.56 | 0.0 | 0.0 |
| The level their mistakes read at, below their rating | 0.56 | 0.55 | 0.38 | 193 | 309 |
| Today's evidence (strongest single game) | 0.49 | 0.66 | 0.42 | 1.0 | 0.7 |

With 29 clean players these AUCs are rough; the bars wait for the rest. The 2nd/3rd-choice mixture reads the planted chooser at a median of
58 over 10 games (on 50% of moves 10, top 3 at random 13.5), and every clean player so far at 0.9 or less.

**The level a player's mistakes read at** (Fable's idea 2, the deciding test; each judged mistake priced by Maia at 1100, 1400, 1700,
2000 and 2300, the likeliest level by a parabola): clean players' mistakes read a median 193 below their rating with a spread of 145 (26
players; 5th to 95th percentile 65 to 454), marked-and-gone players' 309 below with a spread of 418. The spread for clean players is right
at the 150 Fable named as the limit, and the marked players' wide spread overlaps it on both sides, so it doesn't catch part-timers on
real data.

## What this means for the bars (Phase 2)

- **Timing** goes in as watch-level evidence (core `duelTiming`; its clean means and spreads by speed and its watch bar set on the clean
  fit half once the clean judging ends). It never reviews anyone alone.
- **Hard finds** go in as a watch (core `duelFinds`), its bar from the clean fit half.
- **An engine's 2nd or 3rd choice** goes in with a watch and a review bar (core `duelSecondRatio`), well above every clean player's
  reading and well under the planted chooser's 58.
- **The mistake level** stays out: it doesn't separate on real players and would need Maia pricing at five more levels on our host.
- **Today's bars** stay unless the clean players' tail says otherwise (none of them has come within half of a bar so far).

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
