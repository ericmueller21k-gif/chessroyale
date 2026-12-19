# The token maze's balance (Dec 19)

`npm run sim:dungeon` (packages/sim/scripts/dungeon-balance.ts; the sim in packages/sim/src/dungeon/), 1000 runs per bot, rating and setting. Brief:
director-notes `notes/briefs/maze-balance.md`. Decision: docs/decisions/2026-12-19-maze-balance.md.

Every move, roll, present, pickup, lost fight and stuck roll goes through the game's own code (state.ts `startMove`, `endWalk`, `land`,
`settle`, `rollAfter`, `openPresent`, `grab`; rules.ts `reachable`, `stopOf`); the settings swept are put on the real `DUNGEON_TOKENS` for
their runs. Only a fight's result and a match's challenges are modeled (below). The bots see only what the fog shows (`Run.seen`).

## What the sim found

1. **Today a run can't run out of tokens.** With no pawn token and no token for the lit piece, the roll is "stuck" and is rolled again for
   free until the king, who's always free. So an empty tray walks the king one tile a move forever, and a tray with no pawns but one other
   token does the same. Tokens only change how many moves a run takes; whether it reaches Santa is decided by the fights alone (the `today`
   rows: every bot the same). For tokens to matter, two rule changes (both settings, off by default in this PR):
   - `stuck: "held"`: a stuck roll lights one of the pieces you hold a token for that can move, else the king (the map's bad luck is still
     covered, but an empty pawn count no longer means free king moves).
   - `outOfTokens: "over"`: with no tokens left at all, the run starts over, as a second lost fight does.
2. **The fights cap the 1200 player at about 60%.** Holly (Maia 1200) is a coin flip for a 1200 player, and a draw counts as a loss. With
   one extra life no token setting can bring the careful 1200 player to 85%. Holly at 900 puts the cap near 88%. That's a maze edit for Eric
   (below); the recommendation assumes it.
3. **The best line is cheap**: 22.9 tokens on average from the start (20 to 27 over the rolls), about 28.7 moves,
   so a perfect run has more than half the recommended start to spare before any present or match reward.
4. **The careless bot can't be put at 30 to 40% while the typical one is at 60 to 70%.** Running out is a sharp edge: the careless bot
   makes about 10% more moves than the typical one, so a budget the typical bot clears 68% of the time leaves the careless one
   short most of the time (13% at 1200). Four more pawns bring the careless one to 29% and the typical one to 78%.
5. **Match rewards are the biggest source after the start**, and the maze doesn't pay them yet. Without them the typical 1200 player reaches
   Santa 28% of the time: switch the limits on together with the rewards, not before.
6. **Most presents don't repay their detour** (the table below): a present gives 0.6 tokens on average, and the pockets they sit in cost
   1 to 8 tokens to visit. Richer presents with two fewer starting pawns play about the same and make the near ones worth taking.

## The best line

An exact search (value iteration) over the tile, the last move's way, the lit piece and the minions beaten, with the map known, every fight
won, unlimited tokens, and the roll as chance by its weights (rolled again for free when neither the pawn nor the lit piece can move, as
`rollAfter` does). A king's move is free; any other spends a token. The side boss is never fought. Its policy then played through the game's
own code 5000 times (presents and pickups opened as they come):

- Expected tokens from the start: **22.90** (the search); played: 22.99, sd 2.8, 10th/50th/90th percentile 20 / 23 / 27, fewest 15, most 34.
- By piece (average uses): pawn 9.3, knight 2.8, bishop 1.4, rook 4.6, queen 5.0, king 5.7 (the king's are free).
- Moves 28.7; presents opened on the way 0.20, pieces picked up 0.28.
- With limited tokens the same line works from fewer of the rarer pieces: it uses whatever the roll lights, and the pawn otherwise.

The tiles the best line walks: `#` woods, `@` walked in at least half the runs, `+` in 10 to 50%, `.` other path, letters as in maze.ts.

```
#####################  30
#########GG##p#######  29
#########.@##.#######  28
#########.@@@@@@@@###  27
#########.+++++.+@###  26
#################H###  25
#######p#####p###@###  24
#######.#####.###@###  23
#######n#####x###@###  22
###@@@@@@@@f+++@P@###  21
###@+b++++@@@@@@@@###  20
###T#################  19
###@#################  18
###@######.##########  17
###@######q##########  16
###@######.##########  15
###@@+f@@@@@@@@@@@###  14
#..+@@@@f.......+@###  13
#.###############J###  12
#A###############@p##  11
#.#p#############@.##  10
#.#.#############@.##   9
#g#x#############@.##   8
###.........b+n++@.##   7
###......b@@@@@@@@.##   6
#####.####@###.######   5
#####.####@###.######   4
#####r####@###.######   3
#####.####@###.######   2
#####p####S###.######   1
#####################   0
```

**Detours:** the best line made to take each place first, against the best line (expected tokens). A present's worth is its expected
tokens less a lost token (0.60: 0.74 in, 0.14 lost; a trap, 14%, also sends you back two tiles). A
piece picked up is worth one token, and it lights itself next.

| Place | Detour (tokens) | Worth | Pays? |
|---|---|---|---|
| present (13, 29) | 2.46 | 0.60 | no |
| present (7, 24) | 2.63 | 0.60 | no |
| present (13, 24) | 2.41 | 0.60 | no |
| present (18, 11) | 0.92 | 0.60 | no |
| present (3, 10) | 6.70 | 0.60 | no |
| present (5, 1) | 7.88 | 0.60 | no |
| knight to pick up (7, 22) | 1.76 | 1.00 | no |
| bishop to pick up (13, 22) | 1.03 | 1.00 | no |
| queen to pick up (10, 16) | 2.93 | 1.00 | no |
| bishop to pick up (3, 8) | 5.99 | 1.00 | no |
| knight to pick up (14, 7) | 0.96 | 1.00 | yes |
| rook to pick up (5, 3) | 7.07 | 1.00 | no |
| the golden present (1, 8) | behind the side boss | nothing yet | no: the boss at 1800 beats a 1200 player 99% of the time |

**Fights:** a won match pays its challenges' rewards (below). The main four can't be skipped. Expected match tokens a won fight, by rating:

| Minion (Maia) | 800: win / tokens | 1200: win / tokens | 1600: win / tokens |
|---|---|---|---|
| Jingle (600) | 73% / 1.89 | 94% / 2.26 | 99% / 2.56 |
| Tinsel (700) | 62% / 1.79 | 92% / 2.17 | 99% / 2.50 |
| Sprout (900) | 33% / 1.60 | 82% / 1.98 | 97% / 2.35 |
| Holly (1200) | 7% / 1.36 | 48% / 1.69 | 88% / 2.08 |
| Holly, recommended (900) | 33% / 1.60 | 82% / 1.98 | 97% / 2.35 |
| The Abominable Snowman (1800) | 0% / 1.01 | 1% / 1.22 | 22% / 1.52 |

## The recommendation's runs

**Recommended**: start 22/6/6/7/3, presents and rewards as today, the two rule changes, Holly at 900. Target (the director): the careful 1200 player 85 to 90% with few tokens to spare, the typical 60 to 70%, the careless 30 to 40%.

| Bot | Rating | Reaches Santa (95% CI) | Fights / tokens ended it | Tokens left at Santa (≤3 left) | Moves | Fights lost | Dead ends | Stuck rolls (runs) | Moves with none left |
|---|---|---|---|---|---|---|---|---|---|
| careful | 800 | 14% (12%-17%) | 85% / 0% | 14.9 ± 0.8 (2%) | 35.6 | 1.80 | 1.9 | 0.65 (43%) | 0.0 |
| careful | 1200 | 87% (84%-89%) | 13% / 0% | 16.1 ± 0.3 (1%) | 50.6 | 0.56 | 3.5 | 1.51 (78%) | 0.0 |
| careful | 1600 | 99% (98%-100%) | 1% / 0% | 17.6 ± 0.3 (1%) | 52.0 | 0.09 | 3.7 | 1.54 (81%) | 0.0 |
| typical | 800 | 11% (9%-13%) | 84% / 5% | 8.8 ± 0.9 (14%) | 41.0 | 1.77 | 2.3 | 1.35 (52%) | 0.0 |
| typical | 1200 | 68% (65%-71%) | 14% / 18% | 9.9 ± 0.4 (13%) | 57.2 | 0.57 | 3.8 | 3.68 (88%) | 0.0 |
| typical | 1600 | 85% (82%-87%) | 1% / 14% | 11.3 ± 0.3 (8%) | 59.0 | 0.13 | 4.0 | 3.62 (91%) | 0.0 |
| careless | 800 | 2% (1%-3%) | 67% / 31% | 4.7 ± 1.0 (37%) | 48.4 | 1.52 | 2.2 | 3.46 (67%) | 0.0 |
| careless | 1200 | 13% (11%-15%) | 10% / 77% | 4.1 ± 0.5 (50%) | 63.2 | 0.48 | 3.2 | 7.28 (96%) | 0.0 |
| careless | 1600 | 19% (17%-22%) | 1% / 80% | 4.7 ± 0.5 (39%) | 66.2 | 0.15 | 3.4 | 8.13 (100%) | 0.0 |

"Stuck rolls": moves after which neither the pawn nor the lit piece could be used, so a piece you hold was lit for free (`stuck: "held"`);
no run is ever left with no move while it holds a token. A run with none left ends (`outOfTokens: "over"`).

**Where the tokens came from and went** (averages a run, every run, the recommendation):

| Bot | Rating | Start | Presents | Lost to presents | Pieces picked up | Matches | Spent: pawn / knight / bishop / rook / queen | King moves (free) |
|---|---|---|---|---|---|---|---|---|
| careful | 800 | 44 | +1.6 | -0.3 | +2.8 | +3.8 | 16.5 / 2.5 / 1.7 / 3.9 / 2.9 | 6.3 |
| careful | 1200 | 44 | +2.8 | -0.5 | +3.7 | +7.9 | 24.0 / 4.2 / 2.6 / 6.2 / 3.8 | 9.3 |
| careful | 1600 | 44 | +3.0 | -0.5 | +3.7 | +9.7 | 24.9 / 4.3 / 2.7 / 6.4 / 4.0 | 9.6 |
| typical | 800 | 44 | +1.5 | -0.3 | +3.0 | +3.9 | 18.7 / 3.7 / 2.8 / 4.8 / 3.7 | 5.6 |
| typical | 1200 | 44 | +2.3 | -0.4 | +3.9 | +7.8 | 25.4 / 6.4 / 4.9 / 7.0 / 4.3 | 8.5 |
| typical | 1600 | 44 | +2.5 | -0.5 | +4.0 | +9.7 | 26.5 / 6.6 / 4.9 / 7.4 / 4.6 | 8.8 |
| careless | 800 | 44 | +1.3 | -0.3 | +2.9 | +3.5 | 21.8 / 5.4 / 4.1 / 5.9 / 3.8 | 5.9 |
| careless | 1200 | 44 | +1.9 | -0.4 | +3.8 | +6.6 | 26.1 / 8.7 / 7.3 / 7.6 / 4.3 | 8.7 |
| careless | 1600 | 44 | +2.1 | -0.4 | +3.9 | +8.2 | 27.0 / 9.3 / 8.0 / 8.0 / 4.4 | 9.3 |

## The sweeps

Each row changes one thing from the recommendation (or shows today). Reaches Santa (95% CI), and the share ended by running out of tokens.

**Rating 800**

| Setting | Careful | Typical | Careless | Careful left at Santa |
|---|---|---|---|---|
| **Recommended**: start 22/6/6/7/3, presents and rewards as today, the two rule changes, Holly at 900 | 14% (12%-17%), out 0% | 11% (9%-13%), out 5% | 2% (1%-3%), out 31% | 14.9 |
| Today's rules (an empty tray walks the free king) with the recommended start, Holly at 1200 | 3% (2%-4%), out 0% | 4% (3%-6%), out 0% | 3% (2%-4%), out 0% | 14.8 |
| Today exactly: unlimited tokens, today's rules, Holly at 1200 | 2% (2%-4%), out 0% | 4% (3%-5%), out 0% | 3% (2%-5%), out 0% | 0.0 |
| Recommended, but Holly at 1200 (today's maze) | 3% (2%-4%), out 0% | 4% (3%-5%), out 2% | 1% (0%-1%), out 28% | 15.4 |
| Recommended, but a stuck roll rolls again from every piece (today's stuck rule) | 16% (14%-18%), out 0% | 13% (11%-15%), out 3% | 4% (3%-6%), out 24% | 14.4 |
| Start 4 pawns fewer (18/6/6/7/3) | 12% (10%-14%), out 1% | 8% (7%-10%), out 8% | 0% (0%-1%), out 36% | 11.4 |
| Start 4 pawns more (26/6/6/7/3) | 14% (12%-16%), out 0% | 13% (11%-16%), out 2% | 4% (3%-5%), out 21% | 19.1 |
| Start as the commented line today (8/2/2/3/1) | 0% (0%-0%), out 87% | 0% (0%-0%), out 91% | 0% (0%-0%), out 91% | - |
| No match rewards | 12% (10%-14%), out 2% | 6% (4%-7%), out 12% | 0% (0%-0%), out 39% | 8.4 |
| Match rewards doubled | 14% (12%-17%), out 0% | 14% (12%-17%), out 1% | 6% (5%-7%), out 20% | 22.1 |
| Challenges half as likely (odds x0.5) | 14% (12%-16%), out 0% | 11% (9%-13%), out 6% | 1% (1%-2%), out 33% | 13.5 |
| Presents never bad (no coal, lost token or trap) | 14% (12%-16%), out 0% | 14% (12%-17%), out 2% | 3% (2%-4%), out 27% | 17.5 |
| Presents' bad outcomes twice as likely | 13% (11%-15%), out 0% | 10% (8%-12%), out 5% | 2% (1%-2%), out 32% | 13.5 |
| The roll lights the king twice as often | 17% (15%-20%), out 0% | 14% (12%-16%), out 1% | 4% (3%-6%), out 21% | 19.7 |
| The roll lights the king half as often | 14% (12%-16%), out 1% | 9% (7%-11%), out 6% | 0% (0%-1%), out 37% | 12.2 |
| No pieces to pick up | 16% (13%-18%), out 1% | 8% (6%-10%), out 10% | 1% (0%-2%), out 46% | 14.0 |
| Start 2 pawns more (24/6/6/7/3) | 14% (12%-16%), out 0% | 13% (11%-15%), out 3% | 3% (2%-4%), out 26% | 17.0 |
| Richer presents (3 pawns, or 2 of a knight, bishop or rook, or a queen; the bad ones as today) and 2 pawns fewer (20/6/6/7/3) | 14% (12%-16%), out 0% | 10% (9%-12%), out 5% | 2% (1%-3%), out 34% | 15.0 |

**Rating 1200**

| Setting | Careful | Typical | Careless | Careful left at Santa |
|---|---|---|---|---|
| **Recommended**: start 22/6/6/7/3, presents and rewards as today, the two rule changes, Holly at 900 | 87% (84%-89%), out 0% | 68% (65%-71%), out 18% | 13% (11%-15%), out 77% | 16.1 |
| Today's rules (an empty tray walks the free king) with the recommended start, Holly at 1200 | 63% (60%-66%), out 0% | 61% (58%-64%), out 0% | 58% (55%-61%), out 0% | 15.8 |
| Today exactly: unlimited tokens, today's rules, Holly at 1200 | 63% (60%-66%), out 0% | 61% (58%-64%), out 0% | 57% (54%-60%), out 0% | 0.0 |
| Recommended, but Holly at 1200 (today's maze) | 62% (59%-65%), out 0% | 49% (46%-52%), out 13% | 9% (7%-10%), out 71% | 15.8 |
| Recommended, but a stuck roll rolls again from every piece (today's stuck rule) | 87% (85%-89%), out 0% | 76% (73%-78%), out 11% | 21% (19%-24%), out 65% | 16.2 |
| Start 4 pawns fewer (18/6/6/7/3) | 83% (80%-85%), out 4% | 56% (53%-60%), out 31% | 4% (3%-5%), out 83% | 12.0 |
| Start 4 pawns more (26/6/6/7/3) | 87% (85%-89%), out 0% | 78% (76%-81%), out 7% | 29% (27%-32%), out 60% | 20.1 |
| Start as the commented line today (8/2/2/3/1) | 0% (0%-0%), out 99% | 0% (0%-0%), out 99% | 0% (0%-0%), out 99% | - |
| No match rewards | 76% (73%-78%), out 11% | 28% (26%-31%), out 59% | 0% (0%-1%), out 90% | 7.8 |
| Match rewards doubled | 86% (84%-88%), out 0% | 83% (80%-85%), out 4% | 49% (46%-52%), out 40% | 24.7 |
| Challenges half as likely (odds x0.5) | 86% (84%-88%), out 1% | 63% (60%-66%), out 23% | 9% (8%-11%), out 80% | 14.3 |
| Presents never bad (no coal, lost token or trap) | 87% (85%-89%), out 0% | 76% (73%-78%), out 12% | 21% (18%-23%), out 69% | 18.8 |
| Presents' bad outcomes twice as likely | 86% (84%-88%), out 1% | 66% (63%-69%), out 20% | 13% (11%-15%), out 77% | 14.9 |
| The roll lights the king twice as often | 87% (85%-89%), out 0% | 82% (80%-84%), out 4% | 31% (28%-34%), out 57% | 20.6 |
| The roll lights the king half as often | 84% (82%-86%), out 4% | 57% (54%-61%), out 30% | 6% (5%-8%), out 86% | 13.1 |
| No pieces to pick up | 85% (82%-87%), out 2% | 55% (52%-58%), out 31% | 9% (7%-11%), out 77% | 15.9 |
| Start 2 pawns more (24/6/6/7/3) | 87% (85%-89%), out 0% | 76% (73%-78%), out 11% | 20% (17%-22%), out 70% | 18.1 |
| Richer presents (3 pawns, or 2 of a knight, bishop or rook, or a queen; the bad ones as today) and 2 pawns fewer (20/6/6/7/3) | 86% (83%-88%), out 1% | 66% (63%-69%), out 20% | 11% (9%-13%), out 79% | 16.2 |

**Rating 1600**

| Setting | Careful | Typical | Careless | Careful left at Santa |
|---|---|---|---|---|
| **Recommended**: start 22/6/6/7/3, presents and rewards as today, the two rule changes, Holly at 900 | 99% (98%-100%), out 0% | 85% (82%-87%), out 14% | 19% (17%-22%), out 80% | 17.6 |
| Today's rules (an empty tray walks the free king) with the recommended start, Holly at 1200 | 98% (97%-99%), out 0% | 97% (96%-98%), out 0% | 97% (95%-97%), out 0% | 17.3 |
| Today exactly: unlimited tokens, today's rules, Holly at 1200 | 98% (97%-99%), out 0% | 98% (96%-98%), out 0% | 96% (94%-97%), out 0% | 0.0 |
| Recommended, but Holly at 1200 (today's maze) | 98% (97%-99%), out 0% | 83% (81%-85%), out 14% | 18% (16%-21%), out 80% | 17.3 |
| Recommended, but a stuck roll rolls again from every piece (today's stuck rule) | 100% (99%-100%), out 0% | 89% (87%-91%), out 10% | 33% (30%-36%), out 66% | 17.6 |
| Start 4 pawns fewer (18/6/6/7/3) | 96% (95%-97%), out 3% | 72% (69%-75%), out 27% | 6% (5%-8%), out 91% | 13.4 |
| Start 4 pawns more (26/6/6/7/3) | 99% (99%-100%), out 0% | 93% (91%-95%), out 6% | 40% (37%-43%), out 59% | 21.7 |
| Start as the commented line today (8/2/2/3/1) | 0% (0%-1%), out 100% | 0% (0%-0%), out 100% | 0% (0%-0%), out 100% | 0.0 |
| No match rewards | 86% (83%-88%), out 14% | 32% (30%-35%), out 67% | 0% (0%-1%), out 98% | 7.9 |
| Match rewards doubled | 99% (99%-100%), out 0% | 97% (96%-98%), out 2% | 65% (62%-68%), out 34% | 27.8 |
| Challenges half as likely (odds x0.5) | 99% (98%-100%), out 0% | 79% (76%-81%), out 21% | 14% (12%-16%), out 86% | 15.8 |
| Presents never bad (no coal, lost token or trap) | 99% (98%-100%), out 0% | 91% (89%-92%), out 9% | 29% (27%-32%), out 70% | 20.3 |
| Presents' bad outcomes twice as likely | 99% (98%-99%), out 1% | 84% (82%-86%), out 15% | 18% (16%-21%), out 81% | 16.3 |
| The roll lights the king twice as often | 99% (98%-99%), out 0% | 96% (95%-97%), out 3% | 42% (39%-45%), out 56% | 22.1 |
| The roll lights the king half as often | 96% (95%-97%), out 3% | 74% (71%-76%), out 26% | 10% (9%-12%), out 89% | 14.9 |
| No pieces to pick up | 98% (97%-99%), out 1% | 65% (62%-68%), out 34% | 14% (12%-16%), out 83% | 17.3 |
| Start 2 pawns more (24/6/6/7/3) | 99% (99%-100%), out 0% | 90% (88%-92%), out 9% | 29% (26%-31%), out 71% | 19.7 |
| Richer presents (3 pawns, or 2 of a knight, bishop or rook, or a queen; the bad ones as today) and 2 pawns fewer (20/6/6/7/3) | 99% (98%-99%), out 1% | 82% (79%-84%), out 18% | 17% (14%-19%), out 82% | 17.6 |

## How it's modeled

- **Fights:** won at the Elo expected score of the player's rating against the minion's Maia rating, less half of 5% draws (a draw costs a
  life in the maze). The stand-in boss's own powers and how Maia's ratings compare with ours aren't modeled; if the fights play harder
  than their Maia number, every reach rate here drops, the careful one most.
- **Match challenges:** each match deals three by the real kit (`pickChallenges`), each done in a won match at an estimated chance by its
  kind and the rating gap (model.ts `CHALLENGE_ODDS`; there's no game data yet), paid by the real table (`MATCH_CHALLENGES`) only when the
  mandatory one is done (`clearNeedsMandatory`, `payOnlyWhenCleared`). A won match beats the minion whatever its challenges; a lost one pays
  nothing. The maze doesn't pay them yet (`FightAsk.matchChallenges` is waiting on its wiring). At an even match a won fight pays 1.69 tokens on average.
- **Bots:** the careful one heads for Santa once seen, else the edge of what it's seen (north first), takes a present or a piece only on a
  short detour, values its rarer tokens more, uses a free king when it's lit, and never goes for the golden present. The typical one heads
  for the unexplored, treats every token alike, takes presents within 7 tiles, picks one of its four best moves a quarter of the time, and
  goes for the golden present in 30% of runs. The careless one picks at random among moves that gain ground, opens every present it sees
  (the golden one too, until the side boss beats it once).
- **Dead ends:** the side corridors left when every path tile with one way out is taken away again and again (8 pockets).

## The map (for Eric)

- **Holly is the wall.** At Maia 1200 she beats a 1200 player about half the time; with the other three, a 1200 player keeps the extra
  life only 60% of the way. Holly at 900 (the same as Sprout) brings the careful 1200 player to the target. Two lives instead would do it too,
  but that's Eric's rule (one extra life).
- **The minions don't follow your rating.** A 800 player rarely gets past Sprout and Holly; a 1600 player is never troubled. If the maze
  should feel the same for everyone, the minions' Maia could be set from the player's rating (for example 400, 300, 200 and 100 below it).
- **Dead ends cost little.** The pawn can't go south, so the south-facing pockets (the two by the start, the golden present's and the one
  under the corridor) need a lit piece to enter and the pawn walks back out north; the north-facing ones (the rooms' pockets with a present and a
  piece) are cheap. None traps a run: with a token in hand a stuck roll lights one that can move.
- **The golden present** costs a life for anyone who goes for it below about 1700 and grants nothing yet, so only the careless and some
  typical runs go. That's as designed, but its prize should be worth the risk once it's granted.

Run time: 417 s.
