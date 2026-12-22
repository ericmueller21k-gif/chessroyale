# The token maze's balance (Dec 21, two extra lives and four presents moved)

`npm run sim:dungeon` (packages/sim/scripts/dungeon-balance.ts; the sim in packages/sim/src/dungeon/), 1000 runs per bot and rating. Briefs:
director-notes `notes/briefs/maze-balance.md` (Dec 19), `dungeon-balance-rerun.md` and `dungeon-easier.md` (Dec 21). Decisions:
docs/decisions/2026-12-19-maze-balance.md, 2026-12-21-maze-balance-rerun.md and 2026-12-21-dungeon-easier.md.

Every move, roll, present, pickup, fight's result, stuck roll and gift goes through the game's own code (state.ts `startMove`, `endWalk`,
`land`, `settle`, `rollAfter`, `openPresent`, `grab`, `wallAs`; rules.ts `reachable`, `stopOf`, `sightOf`, `wallOn`); each run's settings are put on
the real `DUNGEON_TOKENS` for their runs. Only a fight's result and a match's challenges are modeled (below). **"Reaches Santa"** counts a
run whose walk Santa's sight stops, so his arrival plays and his fight starts; whether the player then beats him is its own column.

**The settings.** Main has unlimited tokens with `stuck: "any"` and `outOfTokens: "play"`, so today tokens can't decide a run. The
headline runs use the switch-on settings instead: the commented start line beside `DUNGEON_TOKENS.start` (22/6/6/7/3: pawn, knight, bishop,
rook, queen), with `stuck: "held"` and `outOfTokens: "over"`, which go on together. The maze is main's: Jingle 600, Tinsel 700, Sprout 900, the
pair Cocoa and Nutmeg at 900 each (Eric, Dec 20), Holly 1200 with her gift of 25 pawns, Santa 1800, and the Snowman's wall of ice standing.
Match rewards are paid as the challenges' table says, though the maze doesn't pay them yet (`TokenMaze`'s `matchChallenges` is waiting).

## What it found

**What changed since the last run** (Eric, Dec 21): two extra lives, where there was one, and the four presents at the ends of long pockets
moved to the pockets' mouths: (13, 29) to (16, 27), (3, 10) to (9, 7), (1, 8) to (1, 13), (5, 1) to (8, 7). Holly stays at 1200 (Eric: "I would not").

**The numbers** (a 1200 player, the switch-on settings):

- Careful reaches Santa 70% (67%-73%), typical 65% (62%-68%), careless 3% (2%-4%). Targets: 85 to 90%, 60 to 70%, 30 to 40%.
- **The fights cap it at 70%** (50% with one extra life). No token setting can take a 1200 player past that. The careful bot
  meets Santa with 37.7 tokens in hand, 25 of them Holly's gift, having spent 37.5 before her against a start of 44.
- **The pair, measured:** taking it out would raise the 1200 player's cap from 70% to 80% (careful bot 79%). With Holly at 900 it would
  be 89% with the pair and 97% without it (careful bot 91% and 98%).
- **The moved presents** now cost 1.7 to 3.3 tokens each to visit from the best line (5 to 8 before), and give 0.6 on average.
- **Tokens and the careless player.** The typical bot ran out in 7% of its runs; the careless one in 95%. The careless bot opens every
  present it sees, and picks at random among the moves that gain ground, one or two tiles a move. With tokens unlimited it needs about
  135 moves to reach Santa, about 122 tokens against the start's 44; at twice the start (x2) it reaches him 11% of the time.
- **The best line costs 20.7 tokens** on average (17 to 25 over the rolls), 18.8 of them before Holly. Holly's 25 pawns are far more than the last
  stretch needs (2.0 on the best line).
- **The gap between the careful and typical players.** At the switch-on start it's 70% against 65%. In the sweep, x0.9 (20/5/5/6/3) comes
  nearest the targets' ratio: 69% against 51%.
- **Santa himself** (Maia 1800) is almost never beaten by a 1200 player (1% a fight); a 1600 player who reaches him beats him in 48% of
  runs, the extra lives included. Reaching him is what the targets count, so this is only a note.

Tokens stay unlimited on main, so today only the fights decide a run ("Today's live settings" below). A unit test walks every bot and the
best line from the start to Santa on the real map, so a map change that breaks the sim fails a test.

## What the fights alone allow

Worked out exactly for a player who never runs out of tokens: each fight is played until it's won, and the lost fight after the last
extra life ends the run (two extra lives). The pair is one fight that needs both boards. This is the most any token setting can give.

| Maze | 800: reaches Santa / beats him | 1200: reaches Santa / beats him | 1600: reaches Santa / beats him |
|---|---|---|---|
| Today's maze | 1% / 0% | 70% / 1% | 100% / 48% |
| The pair taken out | 7% / 0% | 80% / 1% | 100% / 49% |
| Holly at 900 | 5% / 0% | 89% / 1% | 100% / 49% |
| Holly at 900, the pair taken out | 28% / 0% | 97% / 1% | 100% / 50% |
| Today's maze, one extra life (before Dec 21) | 0% / 0% | 50% / 0% | 97% / 34% |
| Holly at 900, one extra life | 2% / 0% | 73% / 1% | 99% / 36% |

Each fight's win chance and a won match's expected reward tokens:

| Fight (Maia) | 800: win / tokens | 1200: win / tokens | 1600: win / tokens |
|---|---|---|---|
| Jingle (600) | 73% / 1.89 | 94% / 2.26 | 99% / 2.56 |
| Tinsel (700) | 62% / 1.79 | 92% / 2.17 | 99% / 2.50 |
| Sprout (900) | 33% / 1.60 | 82% / 1.98 | 97% / 2.35 |
| Cocoa (900) and Nutmeg (900) | 11% / 1.60 | 68% / 1.98 | 93% / 2.35 |
| Holly (1200) | 7% / 1.36 | 48% / 1.69 | 88% / 2.08 |
| Santa Claus (1800) | 0% / ends the run | 1% / ends the run | 22% / ends the run |

## The best line

An exact search (value iteration) over the tile, the last move's way, the lit piece and the minions beaten, with the map known, every fight
won, unlimited tokens, and the roll as chance by its weights (rolled again for free when neither the pawn nor the lit piece can move, as
`rollAfter` does). A king's move is free; any other spends a token. It ends on the move Santa's sight stops (his fight won ends the run).
The wall of ice stands, so the side boss is never met. Its policy then played through the game's own code 5000 times (presents and pickups
opened as they come):

- Expected tokens from the start: **20.69** (the search); played: 20.78, sd 2.9, 10th/50th/90th percentile 17 / 21 / 25, fewest 13, most 36.
- Before Holly's fight is won: 18.8; on the last stretch after it: 2.0 (her gift is 25 pawns).
- By piece (average uses): pawn 8.8, knight 2.3, bishop 1.2, rook 3.9, queen 4.5, king 5.1 (the king's are free).
- Moves 25.9; presents opened on the way 0.20, pieces picked up 0.28.

The tiles the best line walks: `#` woods, `@` walked in at least half the runs, `+` in 10 to 50%, `.` other path, letters as in maze.ts.

```
#####################  47
################www##  46
#################G###  45
#################C###  44
#################.###  43
#################@###  42
#################@###  41
#################@###  40
#################@###  39
#################@###  38
#################@###  37
#################@###  36
#################@###  35
#################@###  34
#################@###  33
#################@###  32
#################@###  31
#################@###  30
#########..##.###@###  29
#########..##.###@###  28
#########.......p@###  27
#########...iii..@###  26
#################H###  25
#######g#####p###@###  24
#######A#####.###@###  23
#######=#####x###KM##  22
###@@@@@@@@f+@@@P@.##  21
###@+b++++@@@@++++.##  20
###T#################  19
###@#################  18
###@######.##########  17
###@######q##########  16
###@######.##########  15
###@@+f@@@@@@@@@@@###  14
#p.+@@@@f.......+@###  13
#.###############J###  12
#n###############@p##  11
#.#.#############@.##  10
#.#.#############@.##   9
#.#x#############@.##   8
###.....pp..b+n++@.##   7
###......b@@@@@@@@.##   6
#####.####@###.######   5
#####.####@###.######   4
#####r####@###.######   3
#####.####@###.######   2
#####.####S###.######   1
#####################   0
```

**Detours:** the best line made to take each place first, against the best line (expected tokens). A present's worth is its expected
tokens less a lost token (0.60: 0.74 in, 0.14 lost; a trap, 14%, also sends you back two tiles). A
piece picked up is worth one token, and it lights itself next.

| Place | Detour (tokens) | Worth | Pays? |
|---|---|---|---|
| present (16, 27) | 3.26 | 0.60 | no |
| present (13, 24) | 2.68 | 0.60 | no |
| present (1, 13) | 1.76 | 0.60 | no |
| present (18, 11) | 0.92 | 0.60 | no |
| present (8, 7) | 2.36 | 0.60 | no |
| present (9, 7) | 1.72 | 0.60 | no |
| bishop to pick up (13, 22) | 1.50 | 1.00 | no |
| queen to pick up (10, 16) | 2.93 | 1.00 | no |
| knight to pick up (1, 11) | 3.33 | 1.00 | no |
| bishop to pick up (3, 8) | 5.98 | 1.00 | no |
| knight to pick up (14, 7) | 0.96 | 1.00 | yes |
| rook to pick up (5, 3) | 6.33 | 1.00 | no |
| standing by the Snowman's wall of ice (7, 21) | 0.99 | boss tokens, not maze tokens | not a token question |

The Snowman's side path is a detour the bots skip: breaking his wall spends 5 boss tokens from the account, which a maze run doesn't hold
and this sim doesn't model, and his fight is at 1800 (a 1200 player wins it about 1% of the time).

## The switch-on settings' runs

The switch-on settings: start 22/6/6/7/3, `stuck: "held"`, `outOfTokens: "over"`, the maze as on main. Targets (Dec 19): the careful 1200 player 85 to 90%, the typical 60 to 70%, the careless 30 to 40%.

| Bot | Rating | Reaches Santa (95% CI) | Beats him | Fights / tokens ended it | Tokens left at Santa (≤3 left) | Moves to Santa | Fights lost a run: Jingle / Tinsel / Sprout / the pair / Holly / Santa | Dead ends | Stuck rolls a run (runs with one) |
|---|---|---|---|---|---|---|---|---|---|
| careful | 800 | 1% (1%-2%) | 0% (0%-0%) | 100% / 0% | 37.3 ± 2.8 (0%) | 61.6 | 0.36 / 0.53 / 1.06 / 0.85 / 0.18 / 0.02 | 2.3 | 0.14 (7%) |
| careful | 1200 | 70% (67%-73%) | 1% (0%-2%) | 99% / 0% | 37.7 ± 0.4 (0%) | 60.3 | 0.07 / 0.08 / 0.21 / 0.44 / 0.82 / 1.37 | 2.8 | 0.14 (8%) |
| careful | 1600 | 99% (99%-100%) | 48% (45%-51%) | 52% / 0% | 39.7 ± 0.4 (0%) | 59.1 | 0.00 / 0.01 / 0.05 / 0.08 / 0.15 / 1.72 | 2.8 | 0.12 (7%) |
| typical | 800 | 1% (1%-2%) | 0% (0%-0%) | 92% / 8% | 19.2 ± 5.1 (7%) | 77.1 | 0.37 / 0.48 / 1.02 / 0.78 / 0.13 / 0.02 | 2.5 | 1.73 (45%) |
| typical | 1200 | 65% (62%-68%) | 0% (0%-1%) | 93% / 7% | 23.4 ± 0.7 (2%) | 74.5 | 0.05 / 0.08 / 0.21 / 0.38 / 0.73 / 1.35 | 3.0 | 2.05 (55%) |
| typical | 1600 | 93% (92%-95%) | 45% (42%-48%) | 48% / 6% | 25.8 ± 0.5 (1%) | 72.7 | 0.01 / 0.01 / 0.04 / 0.05 / 0.13 / 1.67 | 3.0 | 1.87 (52%) |
| careless | 800 | 0% (0%-1%) | 0% (0%-0%) | 9% / 91% | 1.0 ± 0.0 (100%) | 102.0 | 0.36 / 0.07 / 0.09 / 0.03 / 0.01 / 0.00 | 2.3 | 6.44 (97%) |
| careless | 1200 | 3% (2%-4%) | 0% (0%-0%) | 5% / 95% | 6.6 ± 2.0 (31%) | 99.4 | 0.06 / 0.01 / 0.02 / 0.03 / 0.05 / 0.06 | 2.4 | 6.80 (100%) |
| careless | 1600 | 7% (5%-9%) | 3% (2%-4%) | 4% / 93% | 8.2 ± 1.5 (30%) | 95.9 | 0.01 / 0.00 / 0.00 / 0.01 / 0.01 / 0.13 | 2.5 | 6.98 (100%) |

"Ended by fights" counts a run's last lost fight, the one with no extra life left, Santa's included ("Beats him" is the rest of the runs that reach him). "Stuck rolls":
moves after which neither the pawn nor the lit piece could be used, so a piece you hold a token for was lit for free (`stuck: "held"`). No
run was ever left with no move; a run with no tokens left starts over (`outOfTokens: "over"`).

**Where the tokens came from and went** (averages a run, every run; spent before Holly, the runs that reach Santa):

| Bot | Rating | Start | Presents | Lost to presents | Pieces picked up | Matches | Holly's gift | Spent before Holly | Spent: pawn / knight / bishop / rook / queen | King moves (free) |
|---|---|---|---|---|---|---|---|---|---|---|
| careful | 800 | 44 | +2.8 | -0.6 | +3.3 | +4.5 | +0.3 | 37.9 | 21.1 / 3.1 / 2.6 / 4.2 / 2.6 | 7.7 |
| careful | 1200 | 44 | +3.3 | -0.7 | +3.8 | +9.6 | +17.6 | 37.5 | 27.8 / 3.6 / 3.5 / 5.7 / 3.4 | 10.2 |
| careful | 1600 | 44 | +3.6 | -0.7 | +3.8 | +12.6 | +24.9 | 37.4 | 29.9 / 3.7 / 3.6 / 6.3 / 3.8 | 10.9 |
| typical | 800 | 44 | +3.0 | -0.6 | +3.5 | +4.4 | +0.3 | 47.8 | 24.1 / 4.6 / 3.7 / 5.5 / 3.8 | 6.8 |
| typical | 1200 | 44 | +3.6 | -0.7 | +3.9 | +9.0 | +16.2 | 45.9 | 35.3 / 5.4 / 4.6 / 7.2 / 4.3 | 9.5 |
| typical | 1600 | 44 | +3.8 | -0.7 | +3.9 | +12.0 | +23.5 | 45.9 | 39.1 / 5.5 / 4.7 / 7.8 / 4.6 | 10.3 |
| careless | 800 | 44 | +2.9 | -0.5 | +3.0 | +2.1 | +0.0 | 50.0 | 24.1 / 8.2 / 6.5 / 7.5 / 4.0 | 7.5 |
| careless | 1200 | 44 | +3.0 | -0.5 | +3.1 | +2.9 | +1.1 | 52.3 | 25.8 / 8.7 / 6.9 / 7.8 / 4.2 | 8.1 |
| careless | 1600 | 44 | +3.0 | -0.5 | +3.2 | +3.5 | +2.1 | 53.8 | 26.8 / 8.7 / 7.0 / 7.9 / 4.2 | 8.3 |

## Today's live settings

Today exactly: unlimited tokens, `stuck: "any"`, `outOfTokens: "play"`: tokens never run out, so only the fights (and a bot lost in the maze) end a run.

| Bot | 800: reaches Santa / beats him / moves to Santa | 1200: reaches Santa / beats him / moves to Santa | 1600: reaches Santa / beats him / moves to Santa |
|---|---|---|---|
| careful | 1% (0%-2%) / 0% / 58.9 | 71% (68%-73%) / 1% / 57.4 | 100% (99%-100%) / 49% / 56.7 |
| typical | 1% (1%-2%) / 0% / 64.8 | 70% (67%-73%) / 1% / 63.8 | 99% (98%-99%) / 47% / 63.1 |
| careless | 1% (0%-1%) / 0% / 141.0 | 69% (66%-72%) / 0% / 134.7 | 100% (99%-100%) / 47% / 133.8 |
| the fights alone | 1% / 0% / - | 70% / 1% / - | 100% / 48% / - |

## The pair, measured (a 1200 player)

Cocoa and Nutmeg at 900 each (Eric, Dec 20: "900 is good"), against the same maze without them, at the switch-on settings; and the same with
Holly at 900, the maze the director's estimate (87% down to about 72%) was made on.

| Maze | The fights alone | Careful | Typical | Careless |
|---|---|---|---|---|
| Today's maze (Holly 1200) | 70% | 70% (67%-73%) | 65% (62%-68%) | 3% (2%-4%) |
| Today's, the pair taken out | 80% | 79% (76%-81%) | 74% (71%-76%) | 4% (3%-5%) |
| Holly at 900 | 89% | 91% (89%-93%) | 83% (81%-85%) | 4% (3%-6%) |
| Holly at 900, the pair taken out | 97% | 98% (97%-98%) | 88% (86%-90%) | 5% (4%-6%) |

## The start, swept (a 1200 player)

Every piece's start scaled together from the switch-on line (rounded, at least 1), the rest as the switch-on settings. Reaches Santa (95% CI),
and the share of runs that ran out of tokens.

| Start | Careful | Typical | Careless | Careful's tokens left at Santa |
|---|---|---|---|---|
| x0.5 (11/3/3/4/2) | 31% (28%-34%), out 58% | 2% (1%-3%), out 97% | 0% (0%-0%), out 100% | 18.0 |
| x0.75 (17/5/5/5/2) | 69% (66%-71%), out 5% | 30% (27%-33%), out 56% | 0% (0%-1%), out 99% | 25.6 |
| x0.9 (20/5/5/6/3) | 69% (66%-72%), out 1% | 51% (48%-54%), out 23% | 3% (2%-4%), out 95% | 32.1 |
| x1 (22/6/6/7/3) | 70% (67%-73%), out 0% | 65% (62%-68%), out 7% | 3% (2%-4%), out 95% | 37.7 |
| x1.5 (33/9/9/11/5) | 71% (68%-73%), out 0% | 69% (66%-72%), out 0% | 1% (0%-2%), out 98% | 62.3 |
| x2 (44/12/12/14/6) | 71% (68%-74%), out 0% | 69% (66%-71%), out 0% | 11% (9%-13%), out 82% | 83.6 |

## How it's modeled

- **Fights:** won at the Elo expected score of the player's rating against the minion's Maia rating, less half of 5% draws (a draw costs a
  life in the maze). A pair's fight is won only if both boards are, so its chance is the two boards' multiplied. The bosses' powers, and how
  Maia's ratings compare with ours, aren't modeled; if the fights play harder than their Maia number, every reach rate here drops.
- **Santa:** his sight stops your walk and his fight starts; a run counts as reaching him there. His fight is played as a minion's (a loss
  costs an extra life and puts you back where the move started, so a run with lives left meets him again).
- **Match challenges:** each won match deals three by the real kit (`pickChallenges`), each done at an estimated chance by its kind and the
  rating gap (model.ts `CHALLENGE_ODDS`; still no game data), paid by the real table (`MATCH_CHALLENGES`) only when the mandatory one is done.
  The pair's two-board match pays one set. A lost match pays nothing. At an even match a won fight pays 1.69 tokens on average.
- **What a bot sees:** what the screen shows round every tile it walks: 5 tiles ahead (the fog's clear edge, `fogNear`), 4 to each side
  and 2 behind (run.ts `viewBox`), plus the minimap. Since Dec 19 the minimap keeps only the tiles beside your walk (`reveal` 1), which
  is less than a player saw on the way.
- **Bots:** the careful one heads for Santa's door once seen, else the edge of what it's seen (north first), takes a present or a piece only
  on a short detour, values its rarer tokens more and uses a free king when it's lit. The typical one heads for the unexplored, treats every
  token alike, takes presents within 7 tiles and picks one of its four best moves a quarter of the time. The careless one picks at random
  among moves that gain ground and opens every present it sees. None breaks the Snowman's wall (boss tokens; see the detours).
- **Dead ends:** the side corridors left when every path tile with one way out is taken away again and again (8 pockets you can walk into).

Run time: 121 s.
