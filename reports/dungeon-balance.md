# The token maze's balance (Dec 21, re-run on today's maze)

`npm run sim:dungeon` (packages/sim/scripts/dungeon-balance.ts; the sim in packages/sim/src/dungeon/), 1000 runs per bot and rating. Briefs:
director-notes `notes/briefs/maze-balance.md` (Dec 19) and `notes/briefs/dungeon-balance-rerun.md` (Dec 21). Decisions:
docs/decisions/2026-12-19-maze-balance.md and docs/decisions/2026-12-21-maze-balance-rerun.md.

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

**Why it read 0%.** Three changes to the maze since Dec 19, none of them a bug in the game:

1. **Santa became a fight** (Dec 19, after the first report). The sim counted a run as a success only when it ended, and a run now ends
   only by beating Santa at Maia 1800, which a 1200 player does about 1% of the time and an 800 player never. The sim now counts a run as
   reaching Santa when his sight stops it, and reports beating him on its own.
2. **The minimap went from 4 tiles to 1** (`reveal`, Dec 19: "the map shows only what's beside your walk"). The bots planned from the
   minimap alone, so every path tile beside the woods looked unexplored: the careful bot paced two tiles of the first room for its whole run
   (400 moves), and the others wandered about 150 moves and ran out of tokens. The bots now see what the screen shows (above).
3. **The Snowman's wall of ice** (#1587) blocks moves, but the bots' own path-finding walked through it toward the golden present and never
   got there. The wall now blocks their path-finding too, and with it standing the bots skip his side path.

A unit test now walks every bot and the best line from the start to Santa on the real map, so a map change that breaks the sim fails a test.

**The numbers** (a 1200 player, the switch-on settings):

- Careful reaches Santa 52% (49%-55%), typical 47% (44%-50%), careless 1% (0%-2%). Targets: 85 to 90%, 60 to 70%, 30 to 40%.
- **The fights cap it at 50%.** With Holly at 1200, the pair at 900 and one extra life, a 1200 player who never runs out of tokens reaches
  Santa 50% of the time. No token setting can bring the careful or the typical player into range. The careful bot sits at that cap: it
  meets Santa with 38.3 tokens in hand, 25 of them Holly's gift, having spent 36.8 before her against a start of 44.
- **The pair, measured:** taking it out raises the 1200 player's cap from 50% to 63% (careful bot 63%). The director's 87% to 72% was
  with Holly at 900, where the cap goes from 88% to 73% with the pair (careful bot 88% to 72%): the estimate holds there.
- **Tokens bind only the careless player.** The typical bot ran out in 4% of its runs; the careless one in 98%. The careless bot opens
  every present it sees, and since Dec 20 the pawn can step back south, so it walks into every pocket, one or two tiles a move. Without
  presents or pickups it needs about 70 moves to reach Santa (unlimited tokens); with them about 144, about 131 tokens, three times the
  start. A present gives 0.6 tokens on average; even twice the start (x2) brings the careless player to only 2%.
- **The best line costs 20.7 tokens** on average (17 to 25 over the rolls), 18.8 of them before Holly, so a perfect run keeps more
  than half the start. Holly's 25 pawns are far more than the last stretch needs (2.0 on the best line).

**What would fix it** (none of it is a plain number in `DUNGEON_TOKENS` that brings the typical 1200 player into range, so this PR changes
no settings):

- **The fights, for Eric.** Holly at 900 puts the 1200 player's cap at 73%, and a second extra life at 70%; both together at
  89%. The careful target (85 to 90%) needs both; with one of them, the targets would have to come down to about 73% for the
  careful player. Holly at 1200 and one extra life are both Eric's calls, so this PR changes neither.
- **The careless player, for Eric.** Its 30 to 40% can't be met with tokens: a start big enough for it would make the maze free for
  everyone else. The presents cost it the run, because the deep ones sit at the ends of long pockets: on the best line, the presents at
  (13, 29), (3, 10), (1, 8), (5, 1) cost 5 to 8 tokens each to visit and give 0.6. Moving those presents to the mouths of their pockets, or
  making presents give more, is the fix; both are map or present edits, which this run didn't sweep.
- **The gap between the careful and typical players.** At the switch-on start the typical one is close to the careful one (47% against
  52%). In the sweep, x0.9 (20/5/5/6/3) gives the typical player 40% against the careful one's 51%, about the targets' ratio.
  That's worth setting once the fights are settled, since it scales with the cap.
- **Santa himself** (Maia 1800) is almost never beaten by a 1200 player (1% a fight); a 1600 player who reaches him beats him in 35% of
  runs, the extra life included. Reaching him is what the targets count, so this is only a note.

## What the fights alone allow

Worked out exactly for a player who never runs out of tokens: each fight is played until it's won, and the second lost fight ends the run
(one extra life). The pair is one fight that needs both boards. This is the most any token setting can give.

| Maze | 800: reaches Santa / beats him | 1200: reaches Santa / beats him | 1600: reaches Santa / beats him |
|---|---|---|---|
| Today's maze | 0% / 0% | 50% / 0% | 97% / 34% |
| The pair taken out | 3% / 0% | 63% / 1% | 98% / 35% |
| Holly at 900 | 2% / 0% | 73% / 1% | 99% / 36% |
| Holly at 900, the pair taken out | 15% / 0% | 88% / 1% | 100% / 37% |
| Today's maze, two extra lives | 1% / 0% | 70% / 1% | 100% / 48% |
| Holly at 900, two extra lives | 5% / 0% | 89% / 1% | 100% / 49% |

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
#########..##p###@###  29
#########..##.###@###  28
#########........@###  27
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
#..+@@@@f.......+@###  13
#.###############J###  12
#n###############@p##  11
#.#p#############@.##  10
#.#.#############@.##   9
#p#x#############@.##   8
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
| present (13, 29) | 6.41 | 0.60 | no |
| present (13, 24) | 2.68 | 0.60 | no |
| present (18, 11) | 0.92 | 0.60 | no |
| present (3, 10) | 6.97 | 0.60 | no |
| present (1, 8) | 5.08 | 0.60 | no |
| present (5, 1) | 7.40 | 0.60 | no |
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
| careful | 800 | 0% (0%-1%) | 0% (0%-0%) | 100% / 0% | 36.5 ± 3.3 (0%) | 62.5 | 0.34 / 0.43 / 0.74 / 0.44 / 0.05 / 0.01 | 2.0 | 0.07 (5%) |
| careful | 1200 | 52% (49%-55%) | 0% (0%-1%) | 100% / 0% | 38.3 ± 0.5 (0%) | 57.8 | 0.06 / 0.07 / 0.21 / 0.39 / 0.50 / 0.76 | 2.7 | 0.13 (8%) |
| careful | 1600 | 97% (96%-98%) | 34% (31%-36%) | 67% / 0% | 40.0 ± 0.3 (0%) | 57.0 | 0.01 / 0.01 / 0.05 / 0.07 / 0.11 / 1.26 | 2.8 | 0.11 (8%) |
| typical | 800 | 0% (0%-1%) | 0% (0%-0%) | 97% / 3% | 20.3 ± 9.4 (0%) | 70.3 | 0.32 / 0.46 / 0.71 / 0.39 / 0.07 / 0.00 | 2.2 | 1.01 (34%) |
| typical | 1200 | 47% (44%-50%) | 0% (0%-1%) | 96% / 4% | 22.5 ± 0.9 (1%) | 73.4 | 0.06 / 0.07 / 0.22 / 0.35 / 0.52 / 0.69 | 3.1 | 1.71 (50%) |
| typical | 1600 | 93% (92%-95%) | 32% (29%-35%) | 65% / 3% | 25.6 ± 0.6 (1%) | 71.3 | 0.01 / 0.01 / 0.04 / 0.07 / 0.14 / 1.20 | 3.4 | 1.57 (48%) |
| careless | 800 | 0% (0%-0%) | 0% (0%-0%) | 10% / 90% | - ± 0.0 (0%) | - | 0.34 / 0.04 / 0.03 / 0.01 / 0.00 / 0.00 | 2.2 | 5.95 (93%) |
| careless | 1200 | 1% (0%-2%) | 0% (0%-0%) | 2% / 98% | 8.6 ± 4.9 (33%) | 87.2 | 0.06 / 0.01 / 0.01 / 0.01 / 0.00 / 0.02 | 2.4 | 6.54 (100%) |
| careless | 1600 | 2% (1%-3%) | 1% (0%-2%) | 1% / 98% | 9.8 ± 2.9 (15%) | 88.2 | 0.01 / 0.00 / 0.00 / 0.00 / 0.00 / 0.03 | 2.5 | 6.60 (100%) |

"Ended by fights" counts a run's second lost fight, Santa's included ("Beats him" is the rest of the runs that reach him). "Stuck rolls":
moves after which neither the pawn nor the lit piece could be used, so a piece you hold a token for was lit for free (`stuck: "held"`). No
run was ever left with no move; a run with no tokens left starts over (`outOfTokens: "over"`).

**Where the tokens came from and went** (averages a run, every run; spent before Holly, the runs that reach Santa):

| Bot | Rating | Start | Presents | Lost to presents | Pieces picked up | Matches | Holly's gift | Spent before Holly | Spent: pawn / knight / bishop / rook / queen | King moves (free) |
|---|---|---|---|---|---|---|---|---|---|---|
| careful | 800 | 44 | +1.5 | -0.3 | +3.0 | +3.8 | +0.1 | 38.3 | 18.5 / 2.6 / 1.9 / 3.8 / 2.4 | 6.6 |
| careful | 1200 | 44 | +2.0 | -0.4 | +3.7 | +8.8 | +12.9 | 36.8 | 26.1 / 3.3 / 2.3 / 5.5 / 3.3 | 9.3 |
| careful | 1600 | 44 | +2.0 | -0.4 | +3.8 | +12.2 | +24.2 | 36.9 | 29.4 / 3.4 / 2.4 / 6.4 / 3.8 | 10.5 |
| typical | 800 | 44 | +1.5 | -0.3 | +3.2 | +3.7 | +0.1 | 45.0 | 21.4 / 3.5 / 2.6 / 4.7 / 3.6 | 5.6 |
| typical | 1200 | 44 | +2.0 | -0.4 | +3.9 | +8.5 | +11.8 | 44.4 | 32.3 / 4.8 / 3.8 / 6.7 / 4.2 | 8.4 |
| typical | 1600 | 44 | +2.2 | -0.4 | +3.9 | +12.1 | +23.4 | 44.3 | 38.8 / 5.0 / 3.9 / 7.6 / 4.6 | 9.8 |
| careless | 800 | 44 | +1.4 | -0.3 | +3.0 | +1.9 | +0.0 | - | 22.6 / 7.9 / 6.0 / 6.9 / 3.9 | 7.0 |
| careless | 1200 | 44 | +1.5 | -0.3 | +3.1 | +2.6 | +0.2 | 51.4 | 24.1 / 8.6 / 6.6 / 7.4 / 4.2 | 7.5 |
| careless | 1600 | 44 | +1.5 | -0.3 | +3.2 | +3.0 | +0.5 | 51.6 | 24.5 / 8.7 / 6.8 / 7.5 / 4.2 | 7.7 |

## Today's live settings

Today exactly: unlimited tokens, `stuck: "any"`, `outOfTokens: "play"`: tokens never run out, so only the fights (and a bot lost in the maze) end a run.

| Bot | 800: reaches Santa / beats him / moves to Santa | 1200: reaches Santa / beats him / moves to Santa | 1600: reaches Santa / beats him / moves to Santa |
|---|---|---|---|
| careful | 0% (0%-1%) / 0% / 69.0 | 49% (46%-52%) / 0% / 54.6 | 96% (95%-97%) / 33% / 54.2 |
| typical | 0% (0%-1%) / 0% / 63.3 | 51% (48%-54%) / 1% / 59.4 | 97% (96%-98%) / 35% / 58.8 |
| careless | 1% (0%-1%) / 0% / 146.0 | 51% (48%-54%) / 0% / 143.8 | 97% (95%-98%) / 30% / 143.1 |
| the fights alone | 0% / 0% / - | 50% / 0% / - | 97% / 34% / - |

## The pair, measured (a 1200 player)

Cocoa and Nutmeg at 900 each (Eric, Dec 20: "900 is good"), against the same maze without them, at the switch-on settings; and the same with
Holly at 900, the maze the director's estimate (87% down to about 72%) was made on.

| Maze | The fights alone | Careful | Typical | Careless |
|---|---|---|---|---|
| Today's maze (Holly 1200) | 50% | 52% (49%-55%) | 47% (44%-50%) | 1% (0%-2%) |
| Today's, the pair taken out | 63% | 63% (60%-66%) | 60% (57%-63%) | 1% (0%-1%) |
| Holly at 900 | 73% | 72% (70%-75%) | 68% (65%-70%) | 1% (1%-2%) |
| Holly at 900, the pair taken out | 88% | 88% (86%-90%) | 82% (80%-84%) | 1% (1%-2%) |

## The start, swept (a 1200 player)

Every piece's start scaled together from the switch-on line (rounded, at least 1), the rest as the switch-on settings. Reaches Santa (95% CI),
and the share of runs that ran out of tokens.

| Start | Careful | Typical | Careless | Careful's tokens left at Santa |
|---|---|---|---|---|
| x0.5 (11/3/3/4/2) | 28% (26%-31%), out 47% | 2% (1%-3%), out 95% | 0% (0%-0%), out 100% | 16.7 |
| x0.75 (17/5/5/5/2) | 47% (44%-50%), out 4% | 21% (19%-24%), out 54% | 1% (0%-2%), out 98% | 25.2 |
| x0.9 (20/5/5/6/3) | 51% (48%-54%), out 0% | 40% (37%-43%), out 17% | 1% (0%-1%), out 98% | 32.5 |
| x1 (22/6/6/7/3) | 52% (49%-55%), out 0% | 47% (44%-50%), out 4% | 1% (0%-2%), out 98% | 38.3 |
| x1.5 (33/9/9/11/5) | 50% (47%-53%), out 0% | 50% (47%-53%), out 0% | 0% (0%-0%), out 100% | 63.1 |
| x2 (44/12/12/14/6) | 50% (47%-53%), out 0% | 51% (48%-54%), out 0% | 2% (1%-3%), out 96% | 84.5 |

## How it's modeled

- **Fights:** won at the Elo expected score of the player's rating against the minion's Maia rating, less half of 5% draws (a draw costs a
  life in the maze). A pair's fight is won only if both boards are, so its chance is the two boards' multiplied. The bosses' powers, and how
  Maia's ratings compare with ours, aren't modeled; if the fights play harder than their Maia number, every reach rate here drops.
- **Santa:** his sight stops your walk and his fight starts; a run counts as reaching him there. His fight is played as a minion's (a loss
  costs the extra life and puts you back where the move started, so a run with its life left meets him twice).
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

Run time: 119 s.
