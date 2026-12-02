# Fair play in ranked 1 v 1 on real games

Real Lichess players run through the game's own 1 v 1 check: honest players, and players Lichess later marked for breaking its terms.
Brief: `notes/briefs/duel-detection-real-games.md` on the director's notes. The definition of done was written and pushed before any
numbers were read: `docs/decisions/2026-12-02-anticheat-real-games.md`. Scripts: `packages/sim/scripts/anticheat-real/` (how to run them
is at the end). Tables marked **(partial)** come from the judging still running and are filled in as it finishes.

## In short

- **Timing works on real games and isn't accuracy counted twice.** On Lichess's own evaluations of 27,617 clean blitz players and 153 who
  were marked and gone, the link between a player's think time and their move quality separates the two groups about as well as accuracy
  does (AUC 0.70 against 0.69), and just as well among players of the same accuracy and rating (0.71). On the held-out half, accuracy alone
  catches 17% of marked-and-gone players at a bar 1% of clean players cross, timing alone 23%, and the two together 31%. Pure pacing (how
  often someone moves at once, how fast they recapture) barely separates in 2026 (0.55 to 0.56), where it did in 2019.
- **Most of Lichess's marked players don't play like engine users in the moves the check counts.** Their games give the check about 8
  counted moves each, against 12 for clean players: half of each player's moves past the opening come after the game is already decided
  (the judge reads a two-pawn edge as 0.97), and the rest are short games. Many marked accounts look like smurfs (a strong player on a fresh
  account) or sandbaggers (losing on purpose), which Lichess also marks and which no move check should catch.
- **(partial)** Today's level reviews about 6% of the marked-and-gone players within 10 games, and about 5% of those whose results were far
  above their rating. Planted on real positions, an engine user on every move is reviewed within 5 games 77% to 92% of the time (the sim
  said 99% to 100%), and a part-timer on 30% of moves almost never.
- **(partial)** No clean player has been reviewed or put at watch so far.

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
