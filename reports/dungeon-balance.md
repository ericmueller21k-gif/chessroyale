# The token maze's balance (Dec 23, easier minions)

`npm run sim:dungeon` (packages/sim/scripts/dungeon-balance.ts; the sim in packages/sim/src/dungeon/), 1000 runs per bot and rating. Briefs:
director-notes `notes/briefs/maze-balance.md` (Dec 19), `dungeon-balance-rerun.md` and `dungeon-easier.md` (Dec 21), `eric-dec23-easier.md`. Decisions:
docs/decisions/2026-12-19-maze-balance.md, 2026-12-21-maze-balance-rerun.md, 2026-12-21-dungeon-easier.md and 2026-12-23-easier-bosses.md.

Every move, roll, present, pickup, fight's result, stuck roll and gift goes through the game's own code (state.ts `startMove`, `endWalk`,
`land`, `settle`, `rollAfter`, `openPresent`, `grab`, `wallAs`; rules.ts `reachable`, `stopOf`, `sightOf`, `wallOn`); each run's settings are put on
the real `DUNGEON_TOKENS` for their runs. Only a fight's result and a match's challenges are modeled (below). **"Reaches Santa"** counts a
run whose walk Santa's sight stops, so his arrival plays and his fight starts; whether the player then beats him is its own column.

**The settings.** Main has unlimited tokens with `stuck: "any"` and `outOfTokens: "play"`, so today tokens can't decide a run. The
headline runs use the switch-on settings instead: the commented start line beside `DUNGEON_TOKENS.start` (22/6/6/7/3: pawn, knight, bishop,
rook, queen), with `stuck: "held"` and `outOfTokens: "over"`, which go on together. The maze is main's: the minions'
Maia ratings are Jingle 600, Tinsel 600, Sprout 750, the pair Cocoa 750 and Nutmeg 750, Holly 1000 (with her gift of 25 pawns) and Santa 1600, and the Snowman's wall of ice stands.
Match rewards are paid as the challenges' table says, though the maze doesn't pay them yet (`TokenMaze`'s `matchChallenges` is waiting).

## What it found

**What changed since the last run** (Eric, Dec 23: "nerf the dungeon a little bit too. Just dial the numbers down"): Tinsel 700 to 600, Sprout,
Cocoa and Nutmeg 900 to 750, Holly 1200 to 1000, Santa 1800 to 1600. Before it the fights capped an 800 player at 1%, a 1200 player at 70%.

**The numbers** (a 1200 player, the switch-on settings):

- Careful reaches Santa 94% (92%-95%), typical 87% (84%-89%), careless 5% (4%-7%). Targets: 85 to 90%, 60 to 70%, 30 to 40%.
- **The fights cap it at 93%** (80% with one extra life). No token setting can take a 1200 player past that. The careful bot
  meets Santa with 38.5 tokens in hand, 25 of them Holly's gift, having spent 37.4 before her against a start of 44.
- **The pair, measured:** taking it out would raise the 1200 player's cap from 93% to 96% (careful bot 97%). With Holly at 900 it would
  be 96% with the pair and 98% without it (careful bot 96% and 99%).
- **The moved presents** now cost 1.7 to 3.3 tokens each to visit from the best line (5 to 8 before), and give 0.6 on average.
- **Tokens and the careless player.** The typical bot ran out in 7% of its runs; the careless one in 94%. The careless bot opens every
  present it sees, and picks at random among the moves that gain ground, one or two tiles a move. With tokens unlimited it needs about
  134 moves to reach Santa, about 122 tokens against the start's 44; at twice the start (x2) it reaches him 16% of the time.
- **The best line costs 20.7 tokens** on average (17 to 25 over the rolls), 18.8 of them before Holly. Holly's 25 pawns are far more than the last
  stretch needs (2.0 on the best line).
- **The gap between the careful and typical players.** At the switch-on start it's 94% against 87%. In the sweep, x0.9 (20/5/5/6/3) comes
  nearest the targets' ratio: 93% against 72%.
- **Santa himself** (Maia 1600) is beaten by a 1200 player in 7% of fights; a 1600 player who reaches him beats him in 85% of
  runs, the extra lives included. Reaching him is what the targets count, so this is only a note.

Tokens stay unlimited on main, so today only the fights decide a run ("Today's live settings" below). A unit test walks every bot and the
best line from the start to Santa on the real map, so a map change that breaks the sim fails a test.

## What the fights alone allow

Worked out exactly for a player who never runs out of tokens: each fight is played until it's won, and the lost fight after the last
extra life ends the run (two extra lives). The pair is one fight that needs both boards. This is the most any token setting can give.

| Maze | 800: reaches Santa / beats him | 1200: reaches Santa / beats him | 1600: reaches Santa / beats him |
|---|---|---|---|
| Today's maze | 14% / 0% | 93% / 14% | 100% / 84% |
| The pair taken out | 31% / 0% | 96% / 15% | 100% / 84% |
| Holly at 900 | 20% / 0% | 96% / 15% | 100% / 84% |
| Holly at 900, the pair taken out | 44% / 0% | 98% / 16% | 100% / 85% |
| Today's maze, one extra life (before Dec 21) | 7% / 0% | 80% / 8% | 99% / 69% |
| Holly at 900, one extra life | 10% / 0% | 85% / 9% | 99% / 70% |

Each fight's win chance and a won match's expected reward tokens:

| Fight (Maia) | 800: win / tokens | 1200: win / tokens | 1600: win / tokens |
|---|---|---|---|
| Jingle (600) | 73% / 1.89 | 94% / 2.26 | 99% / 2.56 |
| Tinsel (600) | 73% / 1.89 | 94% / 2.26 | 99% / 2.56 |
| Sprout (750) | 55% / 1.74 | 91% / 2.12 | 99% / 2.46 |
| Cocoa (750) and Nutmeg (750) | 30% / 1.74 | 82% / 2.12 | 97% / 2.46 |
| Holly (1000) | 22% / 1.52 | 73% / 1.89 | 94% / 2.26 |
| Santa Claus (1600) | 0% / ends the run | 7% / ends the run | 48% / ends the run |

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
| careful | 800 | 14% (12%-16%) | 0% (0%-0%) | 100% / 0% | 35.9 ± 1.1 (0%) | 61.5 | 0.36 / 0.34 / 0.66 / 0.94 / 0.49 / 0.22 | 2.6 | 0.14 (8%) |
| careful | 1200 | 94% (92%-95%) | 11% (9%-13%) | 89% / 0% | 38.5 ± 0.4 (0%) | 59.7 | 0.07 / 0.05 / 0.10 / 0.23 / 0.34 / 1.99 | 2.8 | 0.13 (7%) |
| careful | 1600 | 100% (100%-100%) | 85% (83%-87%) | 15% / 0% | 40.3 ± 0.4 (0%) | 58.9 | 0.00 / 0.00 / 0.02 / 0.04 / 0.06 / 0.91 | 2.8 | 0.12 (7%) |
| typical | 800 | 12% (10%-14%) | 0% (0%-0%) | 91% / 9% | 20.6 ± 1.7 (2%) | 76.6 | 0.37 / 0.30 / 0.61 / 0.84 / 0.48 / 0.19 | 2.8 | 2.03 (51%) |
| typical | 1200 | 87% (84%-89%) | 14% (12%-16%) | 79% / 7% | 24.1 ± 0.6 (1%) | 73.8 | 0.05 / 0.06 / 0.09 / 0.20 / 0.32 / 1.83 | 3.0 | 1.99 (54%) |
| typical | 1600 | 94% (92%-95%) | 81% (78%-83%) | 13% / 6% | 26.4 ± 0.5 (0%) | 72.7 | 0.01 / 0.01 / 0.02 / 0.02 / 0.06 / 0.84 | 3.0 | 1.84 (51%) |
| careless | 800 | 0% (0%-1%) | 0% (0%-0%) | 8% / 92% | 12.3 ± 10.5 (33%) | 89.7 | 0.36 / 0.04 / 0.06 / 0.05 / 0.03 / 0.00 | 2.3 | 6.50 (97%) |
| careless | 1200 | 5% (4%-7%) | 1% (0%-1%) | 5% / 94% | 7.0 ± 1.4 (33%) | 98.2 | 0.06 / 0.00 / 0.01 / 0.02 / 0.02 / 0.11 | 2.4 | 6.87 (100%) |
| careless | 1600 | 7% (6%-9%) | 6% (5%-8%) | 1% / 93% | 8.8 ± 1.6 (32%) | 95.2 | 0.01 / 0.00 / 0.00 / 0.00 / 0.00 / 0.08 | 2.5 | 6.96 (100%) |

"Ended by fights" counts a run's last lost fight, the one with no extra life left, Santa's included ("Beats him" is the rest of the runs that reach him). "Stuck rolls":
moves after which neither the pawn nor the lit piece could be used, so a piece you hold a token for was lit for free (`stuck: "held"`). No
run was ever left with no move; a run with no tokens left starts over (`outOfTokens: "over"`).

**Where the tokens came from and went** (averages a run, every run; spent before Holly, the runs that reach Santa):

| Bot | Rating | Start | Presents | Lost to presents | Pieces picked up | Matches | Holly's gift | Spent before Holly | Spent: pawn / knight / bishop / rook / queen | King moves (free) |
|---|---|---|---|---|---|---|---|---|---|---|
| careful | 800 | 44 | +2.9 | -0.6 | +3.6 | +5.9 | +3.5 | 38.0 | 22.7 / 3.2 / 3.0 / 4.6 / 2.8 | 8.3 |
| careful | 1200 | 44 | +3.5 | -0.7 | +3.8 | +10.8 | +23.4 | 37.4 | 29.6 / 3.7 / 3.5 / 6.1 / 3.6 | 10.8 |
| careful | 1600 | 44 | +3.6 | -0.7 | +3.8 | +13.8 | +25.0 | 37.4 | 30.1 / 3.7 / 3.5 / 6.5 / 3.8 | 11.0 |
| typical | 800 | 44 | +3.1 | -0.6 | +3.7 | +5.7 | +2.9 | 46.4 | 26.5 / 4.9 / 4.1 / 6.0 / 3.9 | 7.4 |
| typical | 1200 | 44 | +3.7 | -0.7 | +3.9 | +10.2 | +21.7 | 45.9 | 38.3 / 5.5 / 4.7 / 7.6 / 4.4 | 10.1 |
| typical | 1600 | 44 | +3.9 | -0.7 | +3.9 | +13.2 | +23.6 | 46.0 | 39.2 / 5.5 / 4.7 / 7.9 / 4.6 | 10.4 |
| careless | 800 | 44 | +2.9 | -0.5 | +3.0 | +2.2 | +0.1 | 50.0 | 24.3 / 8.3 / 6.6 / 7.5 / 4.0 | 7.5 |
| careless | 1200 | 44 | +3.0 | -0.5 | +3.1 | +3.0 | +1.5 | 53.8 | 26.2 / 8.7 / 6.9 / 7.8 / 4.2 | 8.2 |
| careless | 1600 | 44 | +3.0 | -0.5 | +3.2 | +3.6 | +2.2 | 53.7 | 26.9 / 8.7 / 7.0 / 7.9 / 4.2 | 8.3 |

## Today's live settings

Today exactly: unlimited tokens, `stuck: "any"`, `outOfTokens: "play"`: tokens never run out, so only the fights (and a bot lost in the maze) end a run.

| Bot | 800: reaches Santa / beats him / moves to Santa | 1200: reaches Santa / beats him / moves to Santa | 1600: reaches Santa / beats him / moves to Santa |
|---|---|---|---|
| careful | 12% (10%-15%) / 0% / 58.2 | 94% (92%-95%) / 15% / 57.0 | 100% (100%-100%) / 82% / 56.5 |
| typical | 14% (12%-16%) / 0% / 64.4 | 93% (91%-94%) / 13% / 63.4 | 100% (99%-100%) / 84% / 62.9 |
| careless | 11% (9%-13%) / 0% / 135.4 | 93% (91%-94%) / 15% / 134.3 | 100% (99%-100%) / 83% / 133.6 |
| the fights alone | 14% / 0% / - | 93% / 14% / - | 100% / 84% / - |

## The pair, measured (a 1200 player)

Cocoa and Nutmeg at 750 each, against the same maze without them, at the switch-on settings; and the same with
Holly at 900.

| Maze | The fights alone | Careful | Typical | Careless |
|---|---|---|---|---|
| Today's maze (Holly 1000) | 93% | 94% (92%-95%) | 87% (84%-89%) | 5% (4%-7%) |
| Today's, the pair taken out | 96% | 97% (96%-98%) | 89% (87%-91%) | 5% (4%-6%) |
| Holly at 900 | 96% | 96% (95%-97%) | 90% (87%-91%) | 5% (4%-7%) |
| Holly at 900, the pair taken out | 98% | 99% (98%-99%) | 90% (88%-92%) | 5% (4%-7%) |

## The start, swept (a 1200 player)

Every piece's start scaled together from the switch-on line (rounded, at least 1), the rest as the switch-on settings. Reaches Santa (95% CI),
and the share of runs that ran out of tokens.

| Start | Careful | Typical | Careless | Careful's tokens left at Santa |
|---|---|---|---|---|
| x0.5 (11/3/3/4/2) | 42% (39%-45%), out 56% | 3% (2%-4%), out 97% | 0% (0%-1%), out 100% | 18.7 |
| x0.75 (17/5/5/5/2) | 90% (88%-91%), out 4% | 43% (40%-46%), out 55% | 1% (0%-2%), out 99% | 26.2 |
| x0.9 (20/5/5/6/3) | 93% (92%-95%), out 0% | 72% (69%-75%), out 22% | 5% (3%-6%), out 95% | 32.8 |
| x1 (22/6/6/7/3) | 94% (92%-95%), out 0% | 87% (84%-89%), out 7% | 5% (4%-7%), out 94% | 38.5 |
| x1.5 (33/9/9/11/5) | 94% (93%-96%), out 0% | 93% (91%-94%), out 0% | 2% (1%-3%), out 98% | 63.0 |
| x2 (44/12/12/14/6) | 94% (93%-95%), out 0% | 93% (91%-94%), out 0% | 16% (13%-18%), out 83% | 84.2 |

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

Run time: 225 s.
