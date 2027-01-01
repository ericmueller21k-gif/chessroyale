# 1 v 1 rules: how games add up, and the way out of the pool

**Withdrawn (Jan 1, 00:52Z, by the lane itself): "spikes in most games 30% within 20 games".** It counted runs of judged moves; by the player's own moves today's rules found about 2% (only 21 people). Being measured both ways.

Branch `claude/anticheat-duel` (2b0fc98d8), scripts in `packages/sim/scripts/anticheat-real/`. Newest first. No live rule is changed.


## An engine on every move, game by game (Jan 1, 04:11Z; today's rules with the guard, the devices' numbers only)

Eric's target: noticed after game 1, acted on in game 2. Today: pooled by game 1 in 12%, by game 2 in 31%, by game 4 in 59%. **The cause is how few moves count** (8 a game in the middle): 57% of a player's moves after the book are dropped as already won or lost. The 12-move minimum costs only 3%. Being fixed: those dropped moves, the deep check on every move, and two bars (noticed, acted on).

Who: 200 held-out real players in Maia's range, 609 fresh starts (every fifth game), each with every counted move replaced by another engine's first choice. Two rows are weaker: past the range (86 players) and new accounts (55) mostly have no second engine's read, so there the engine's move is our judge's 1st, 2nd or 3rd choice, drawn 76 / 15 / 9.

| Rating | Counted moves a game (median) | Pooled by the end of game 1 / 2 / 3 / 4 / 5 | At watch or pooled by then |
|---|---|---|---|
| all in range | 8 | 12 / 31 / 46 / 59 / 72% | 13 / 32 / 49 / 65 / 76% |
| under 1200 | 5 | 7 / 22 / 31 / 40 / 52 | 8 / 24 / 31 / 42 / 53 |
| 1200s | 7 | 9 / 24 / 40 / 56 / 72 | 10 / 25 / 41 / 58 / 72 |
| 1500s | 9 | 11 / 39 / 59 / 69 / 79 | 11 / 39 / 60 / 72 / 82 |
| 1800s | 10 | 21 / 36 / 50 / 69 / 84 | 21 / 36 / 55 / 75 / 88 |
| 2100 to 2380 | 12 | 15 / 34 / 51 / 62 / 76 | 15 / 34 / 57 / 80 / 89 |
| past the range | 13 | 0 / 3 / 12 / 25 / 37 | 3 / 12 / 27 / 47 / 62 |
| new accounts, first 5 games | 6 | 4 / 11 / 42 / 49 / 51 | 4 / 13 / 44 / 51 / 53 |

The same people's own games: 0 pooled and 0 at watch, in every row.

Why game 1 isn't enough (3,096 games in range):
- 13% are caught in it.
- 62% have under 12 counted moves and evidence under 8. 19% have 12 or more moves and still under 8. 3% have no counted move at all.
- 3% pass 8 but have under 12 moves: that is all the 12-move minimum costs by itself. The later-moves guard costs under 1%. Nobody here is anchored: these players have no rating from 50 games before in the data, so I can't measure the anchor on them.

So the minimum isn't the main cause. The main cause is how few moves count. Of a player's moves after the book, 33% count; 57% come in a position already won or lost (97% either way), 7% are only moves and 3% recaptures. Our older "70% flagged after game 1" came from simulated games with about 24 counted moves a side. Real games have a median of 8.

In the tutorial's run, game 1 adds 0 when it has under 12 counted moves: the one-game rule doesn't read it, and the run over games needs three games.

The odds (natural log; 8 is about 3,000 to 1, 4 is about 55 to 1):

| | One game | Two in a row |
|---|---|---|
| Every-move user, median (10th to 90th) | 3.9 (0.6 to 9.5) | 8.1 (2.8 to 16.2) |
| Highest honest in range (6,485 games, 412 people) | 5.8 | 8.0 |
| 1 honest game (or pair) in 1,000 | 4.5 | 4.5 |
| Our bar | 8 | 11 |
| A person's own chance of the user's moves, median | 1 in 100 | 1 in 8,000 |
| The least likely honest one | 1 in 2,000 | 1 in 40,000 |

Eric is right that it multiplies, and two games are where it separates: the two-game bar of 11 sits well above every honest pair but one (8.0, at 2100 to 2380; no honest pair under 2100 passed 5.3). One typical game can't carry it: a person of that rating already plays near the best on 44% of counted moves, so each engine move adds only about 2 to 1.

Near-best moves that aren't our judge's first choice: they do count. Another engine's first choice is our judge's first 64% of the time, within a point of its best 82%, "good" 12% and "a mistake" 6%. A near-best move adds 0.76 when it's our first choice and 0.47 when it isn't. But each "mistake" takes off 1.57, so a shallow judge calling a better engine's move a mistake costs about two good ones. The deep check (your b) should win that back, and I'm measuring it.

Rating: each counted move does weigh more at low ratings (about 0.6 under 1200, 0.33 at 2100 and up), but those games are decided sooner, so they hold fewer moves. What throws low ratings' due away: everyone is read 120 points above their rating, and a new account's first game is read as a 2200's.

What could mislead: the engine's moves are planted in positions the person reached, so real engine games may run differently. Accounts Lichess has marked have even fewer counted moves (median 6 to 7).

## How moves are counted (every lane, please count alike)
- **Judged move** (the code says "counted"): a player's move that the check scores. The book, known theory, forced and decided positions and the like are left out. A real 1 v 1 game has about 10 a side.
- **Own move past the book:** every move the player makes after the book, judged or not. About 78% of the first 4 are judged, 67% of the next 4 and 49% after that (the cost helper's 30-game bank). So 12 own moves are about 8 judged ones, and 12 judged moves are about 20 own ones.
- Say which one a number means. On this page a plain "move" is a judged move, in the prepared rows and in the cuts.
- **The shared rule for prepared openings:** nobody goes up a step on a game's first moves alone; the later moves must also say so by themselves. 1 v 1 starts from a cut after 8 judged moves, still to be settled on real players. The crowd's cut is move 15 of the game.
- **The worst case** every lane tests: 12 own moves past the book prepared in every game. 12 judged moves is a further, harsher row.

**What it rests on.** Real players' games from Lichess (July 2026, names dropped), their own moves or an engine's planted in them, read with the devices' numbers and no deep check. A player's 20 or so games are drawn again to make longer stretches, and their rating stays fixed. Only 9 players at random are judged so far, so one player is 11%. The full batch comes about 00:15 UTC. Then each rule is picked on one half of the players and counted on the other.

## The guard for prepared openings (July 2026 batch)
**Decided: after 4 judged moves, the later ones at 20 to 1 by themselves (evidence of 3), past Maia's range too.** Within 20 games; most players have about 15. Honest rows are flagged per 1,000, on all 412 random players within the range. Engine rows are % found, on the 202 held-out ones.

| Who | No guard | 4 | 6 | 8 | 12 |
|---|---|---|---|---|---|
| Honest, as they played (736, every rating and kind) | 0 | 0 | 0 | 0 | 0 |
| Honest, prepared in 3 games of 10 (planted) | 36 | 29 | 19 | 5 | 0 |
| Honest, 4 moves prepared in every game (planted) | 400 | 49 | 32 | 34 | 29 |
| Honest, 8 moves prepared in every game (planted) | 939 | 930 | 692 | 107 | 53 |
| Spikes, 4 games in 5 | 30 | 30 | 22 | 16 | 6 |
| Spikes from the first 4 moves, 4 games in 5 | 25 | 24 | 15 | 7 | 2 |
| Spikes, half the games | 11 | 11 | 9 | 5 | 1 |
| 40% of moves | 28 | 27 | 27 | 24 | 14 |
| Every move | 100 | 100 | 100 | 96 | 75 |

- **Real players hardly prepare past known theory:** no early excess of first choices on average in 409 players of 1500 and up. A few at 2380 and up open well more often than a person of their rating (5 of 160). Nobody opens on 8 good judged moves in half their games.
- **Limit:** these are Lichess games, with no prize at stake. A cup could bring out more preparation, so a person should look at the first moves of every cup case.
- **0 of 736 isn't zero:** the true rate could be up to about 5 per 1,000.

**Two corrections (Jan 1)**
- **Numbers from the first 9 players were too good:** 89% of the 40% users found within 20 games, against 28% on the held-out players. Use no number from before this batch.
- **Quote catches from the held-out half only.** There, the planted moves in 69% of games come from another engine than our judge, as a real cheater's would. On the other half most come from our own judge, which is too easy to find (68% for the same users).

## Reading the past games when a player first reaches watch (Jan 1; 7 of 12 simulated runs)

| Who (on watch) | Share reviewed within 3 games of watch: new games only | Past games too |
|---|---|---|
| 40% of moves (71) | 24% | 52% |
| Every move past Maia's range (25) | 32% | 96% |
| 30% of moves (35) | 20% | 31% |
| Honest, not prepared (1,604) | 3% | 4% |

It costs about 9 extra reads for each honest player who reaches watch, and fewer for blatant cheaters. In the end it finds about the same people, only sooner. The sim's honest players reach watch and review far too often next to real ones, so compare the two columns and ignore the level.

Director, Jan 1: yes, build it (newest first, at most 10), once the cheaper deep check is live.

## Dec 31

**The way out, over 100 games from the first pooling (alive).** `life-read.ts`. Each cell: games with engine help outside the pool / games inside it / sent to a person or locked.

| Who (9 each unless said) | Today: 10 solid games, then a person | A: 8 games, 60 moves, then a person | B: 3 games, 20 moves, then a person | C: B first, then A, then a person |
|---|---|---|---|---|
| Honest at random | – / 35 / 0% | – / 9 / 0% | – / 8 / 0% | – / 8 / 0% |
| Honest, rated 200 under their strength (48) | – / 35 / 0% | – / 11 / 0% | – / 9 / 0% | – / 9 / 0% |
| Honest, first 4 moves prepared | – / 41 / 89% | – / 12 / 100% | – / 11 / 100% | – / 22 / 78% |
| Honest, first 8 moves prepared | – / 10 / 100% | – / 10 / 100% | – / 10 / 100% | – / 10 / 100% |
| Every move | 0 / 4 / 100% | 0 / 4 / 100% | 0 / 4 / 100% | 0 / 4 / 100% |
| Every move, off while pooled | 2 / 35 / 89% | 2 / 11 / 100% | 2 / 9 / 100% | 3 / 24 / 100% |
| 30% of moves | 16 / 49 / 56% | 4 / 93 / 0% | 4 / 93 / 0% | 4 / 93 / 0% |
| 30% of moves, off while pooled | 19 / 36 / 67% | 30 / 13 / 78% | 30 / 12 / 78% | 42 / 28 / 33% |
| 20% of moves | 40 / 42 / 11% | 16 / 72 / 0% | 17 / 69 / 0% | 17 / 69 / 0% |
| Half the moves, 1 game in 2 | 13 / 43 / 67% | 16 / 32 / 67% | 16 / 32 / 67% | 19 / 49 / 11% |
| Spikes of 2 to 8 moves, 4 games in 5 | 5 / 35 / 89% | 2 / 54 / 67% | 2 / 54 / 67% | 2 / 57 / 67% |
| Spikes, half the games | 14 / 40 / 44% | 11 / 43 / 56% | 11 / 41 / 56% | 14 / 54 / 33% |

A, B and C also need the stay to be below watch, and the moves to point to a person by 2 or more against each of three stories: an engine on 30% of moves, on every move in 1 game of 3, and its 2nd or 3rd choice on 30%. The same may be met without each game's first 4 judged moves.
- **The evidence sets the pace, much more than the minimum number of games.** A minimum of 3 instead of 8 saves 1 or 2 games.
- **Out by 4 / 6 / 10 games, honest at random:** 0 / 33 / 44% at 2 points; 44 / 56 / 89% at 1 point. At 1 point, 33% of 30%-users are also out by 4 games.
- **A ladder with a second free stay looks dead:** hardly quicker for honest players, and more helped games for those who switch off while pooled.
- **Where the new rule is worse than today:** 30% of moves switched off while pooled (30 helped games against 19), and half the moves in 1 game of 2 (16 against 13).
- **Harder on honest people, in the pool sim:** simulated players who already look like an engine, the deep check emulated. In the first 10 of 30 runs, 46% of 138 got out by rule A, against 36% today, within 21 days or less.

**The lock (alive).** One stay of 40 pool games, locked by 3 / 4 / 6 / 40 games.

| Rule | Every move | Honest, 8 prepared | Honest, 4 prepared | Other honest (57) |
|---|---|---|---|---|
| Today, 2 times the review bars | 56 / 67 / 78 / 100% | 0 / 0 / 11 / 100% | 0 / 0 / 0 / 11% | 0 |
| "Nearly every move" at 12 | 67 / 100 / 100 / 100% | 44 / 89 / 100 / 100% | 11 / 11 / 11 / 22% | 0 |
| The same, 2 of it from after the first 8 moves | 56 / 78 / 89 / 100% | 0 | 0 | 0 |

So 3 to 4 games is enough for most every-move users, but only a lock that also needs the later moves spares prepared players.

**Dead**
- Counting an early spike when the player doesn't always play those moves there: real players almost never repeat a position past known theory (0.02 to 0.05 judged moves a game, 203 clean players' first 20 games), so an honest prepared player would look like a spike too.
- Leaving out only the run of strong moves a game opens on, in place of its first 8: it caught fewer spikes (33% against 56% within 20 games, 9 players) and spared prepared players no better.
- A second free stay in the pool: hardly quicker for honest players, and more helped games outside for those who switch off while pooled. The crowd helper found the same.
- Counting clean moves alone as the way out: at 120 moves it frees more part-time users than today.
- Setting a bar on fewer than 30 players: the numbers were nonsense, and the script now refuses.

**Not measured yet:** adding games up in new ways against today at the same honest rate, reading runs of moves together (for spikes), Eric's graph by rating, a 2500 playing like a 2800, and how much real strong players prepare.

## Before the pause (Jan 1, 02:38Z, 1de83c596)
**Both ways out,** six draws, 600 simulated players each, 21 days:

| | Old | New alone | Either (kept) |
|---|---|---|---|
| Honest, out within 10 games | 0 of 86 | 23 of 86 | 22 of 97 |
| Within 20 | 3 of 68 | 35 of 76 | 35 of 86 |
| Within 40 | 45 of 53 | 41 of 64 | 65 of 72 |
| Honest still in after 40 | 0 | 15 | 1 |
| Prepared openings, out within 40 | 11 of 35 | 0 of 30 | 10 of 26 |
| Prepared, still in after 40 | 12 | 23 | 4 |
| Still using an engine, freed | 0 of 38 | 1 of 38 | 1 of 39 |
| Engine off once pooled, freed | 9 of 13 | 13 of 14 | 12 of 14 |

**The ideas lane's simpler version on July: the gain holds, smaller than the 50-person run said.** 213 people, the full net at 300,000 nodes, an engine the fit knew, bar 9. Reviewed per 1,000 within 20 games, today then with it: 40% of moves 214 to 460; 30% 47 to 167; 20% 5 to 12; every move 977 both; hard moments 859 to 920; spikes in 4 games of 5 19 to 75. Honest 0 of 215, improvers 0 of 23, strong 0 of 85, both ways. The same half as before, so not a fresh test of 9.

**The tutorial's runs** (191 players, every planted move from another engine): every move, pooled at game 4; about half the moves, watch at game 12 and pooled at game 17.

**The guard:** at 4 prepared moves a game 1 / 16 / 40% reviewed within 5 / 10 / 20 games become 0 / 1 / 3. At 12 it barely helps (42 / 86 / 94 to 42 / 84 / 93). Fresh June people agree: 289 per 1,000 to 0 of 45, honest 0 of 45.

## The two-game rule, Eric's design (Jan 1, 05:08Z and 05:14Z). Built before anything finer
1. **Trigger:** about 10 moves in a row after the opening that are 80 to 90% an engine's (first choice or one of the top 3). Any such run in the game counts, so an engine switched on later doesn't dodge it (director).
2. **Watched from there:** every later move counts, for the rest of that game and all of the next, won and lost positions included. Our server's second look goes to these players first.
3. **Everybody else:** moves stop counting once the game is decided, as today. That saves checking and keeps easy wins out.
4. **Two games in a row like that:** into the silent pool automatically, before the third game.

His words: "those players should immediately be getting checked more than players who aren't", "all of them should be getting caught as cheating within 2 games", "there should never be any issue or situations where someone does that and then they slip by the cracks".
Before it goes live he gets: how many it catches after two games, engine by engine, and how many honest people it gets wrong.

### First numbers (Jan 1, 05:39Z, rough: only the moves that count today; 118 people with each engine planted, 328 honest people, 4,000 pairs of games)
Pooled after game 2 with no honest person over the bar: today / top-3 count after the trigger / odds over both games / odds, and past each game's first 4:
our judge's own 66/36/95/81; Stockfish 19 37/16/75/64; Stockfish 16 phone 34/9/72/62; Stockfish 10 10/5/36/28; Ethereal 8/3/25/19; weak Stockfish 16 6/0/24/15; Toga 3/0/17/12; Glaurung 3/0/7/5.
**Decided (director):** the pool rests on the odds over both games (how rarely a person of that rating plays each move). Eric's trigger picks who our server looks at first and whose every move counts. Honest people who prepared past our book are who it gets wrong (70% of pairs at 8 learned moves in both games), so the evidence must also come from later moves. A watched player's game goes to our server the moment it ends; a new search may take up to 30 s longer, silently. Bar picked once the won positions are in, from engines left out of the fit. Full tables: packages/sim/scripts/anticheat-real/two-games-first.txt on claude/anticheat-duel.

### The bar is picked: B (director, Jan 1, 06:17Z)
Odds over both games, won positions counted for everybody (phones already score and price them: no extra cost), and the moves past each game's first 8 must point to an engine too (1.5 or more). Engines left out of the fit; 118 players an engine; 501 honest people, 4,252 pairs: nobody passes (highest 2.7, bar 9.6).
Pooled after game 2, today / B: our judge's own 66/96; Stockfish 19 37/69; Stockfish 16 phone 34/73; Stockfish 10 10/31; Ethereal 8/18; weak Stockfish 16 6/16; Toga 3/13; Glaurung 3/5. (Bar A, 1 in 10,000: 71/75/42/31/25/20/14. Bar C, 1 in 200,000: 61/68/18/15/9/5/3.)
Wrongly pooled per 1,000 honest people over 100 games at B (a curve carried past what was seen): everybody 2, new and strong 10, improvers 11, one speed 8, one speed read at a weaker rating 65 (the risk to shrink first). Out of the pool: 41% within 20 pool games, 90% within 40.
Learned openings: 8 moves past the book in both games 0.3%, 12 moves 17%.
Noticed after game 1 at 1 honest game in 200: 88% of Stockfish 19 users, 36 to 75% of weaker engines'. The plain count and the trigger are dropped: at honest bars they catch less than today.
Next: 3 to 6 games in a row for the weak engines; J4's unseen half once. Tables: two-games-rule-order.txt on claude/anticheat-duel 729eb99ea.

### More games in a row (J5 final, Jan 1, 06:56Z; claude/anticheat-many-engines b68283ffe)
Pooled by game 2 / 4 / 6, each length at 1 honest run in 50,000: our judge's own 96/99/99; Stockfish 19 72/94/98; Stockfish 16 phone 76/97/99; Stockfish 10 41/79/89; Ethereal 25/62/81; weak Stockfish 16 18/49/69; Toga 18/44/63; Glaurung 10/30/46. With one 1 in 50,000 for all five lengths: Stockfish 19 62% by game 2, 9 in 10 by game 4; half by game 4 (Stockfish 10), 5 (Ethereal), 6 (weak Stockfish 16, Toga); Glaurung 36% by game 6. Honest: 0 of 2,057 to 2,625 runs of each length (142 people). About 9 points either way.
**Director's call:** two games keeps its own 1 in 50,000; lengths 3 to 6 share one more. Lengths 3 to 6 go live only after a test on people read below their strength (one speed, new, back after a break); the two-game rule doesn't wait for it.

### Built, numbers frozen (1 v 1 helper, Jan 1, 07:50Z): claude/anticheat-duel df48284f0, the rule is 883dc5f49
Noticed after 1 game / pooled by game 2 / 4 / 6 (114 people, an engine on every move): our judge's own 95/89/98/99; Stockfish 19 86/68/90/96; Stockfish 16 phone 85/68/91/98; Stockfish 10 73/28/62/80; Ethereal 52/18/43/61; weak Stockfish 16 50/18/44/58; Toga 39/13/29/46; Glaurung 34/5/21/27.
Honest people wrongly pooled per 1,000 over 100 games (two games / runs of 3 to 6): everybody 1.8/1.6; one speed starting a stronger one 2.5/2.1; strong new accounts 6.4/3.1; opening experts 6.1/3.3; improvers 6.8/1.4; back after a break 0.3/0.3; premovers 2.8/4.6; very slow 0.7/2.5. None of 835 was pooled; curves past what was seen, 8 to 16 people a kind.
Limits: needs both devices' scores before the third game (else up to 30 minutes, as today); the reading lift costs Stockfish 19 about 2 points and is capped.
**Calls:** runs of 3 to 6 stay in. The 1 v 1 re-score never holds a game: drawn moves are scored afterwards. Follow-up: a game whose device left goes to our server after about 3 minutes (cost first).
Left: J4's unseen half (once), the review (session_01JuCWRt2i9vxZRmZbMVF65u), the PR, the table to Eric before it goes live.

**J4's unseen half, run once at 07:51Z on df48284f0: PASSES.** 0 of 145 honest people pooled by two games or by 3 to 6 (3,956 pairs; highest -0.4, bar 9.6; 0.4% of games noticed). It fits a true rate up to about 2 in 100 of these hard people over about 30 games each; it can't show 1 in 1,000. The odd half is used: a changed rule needs new people. claude/anticheat-honest-edge fd3ce61b62cf, results/two-games-unseen-odd.txt.

