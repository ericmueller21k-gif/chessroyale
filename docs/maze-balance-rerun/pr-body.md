Title: The maze balance sim, fixed for Dec 21's maze and re-run (the fights cap a 1200 player at 50%)

## What changed

The sim read 0% reaching Santa on today's maze. It had three causes, all in the sim and none in the game:
1. **Santa became a fight** (Maia 1800), and the sim counted a run only when it ended, which now means beating him (about 1% for a 1200
   player). A run now **reaches Santa** when his sight stops its walk. Beating him is its own column.
2. **The minimap went from 4 tiles to 1** (Dec 19). The bots planned from the minimap alone, so every path tile beside the woods looked
   unexplored. The careful bot paced two tiles of the first room for 400 moves, and the others wandered about 150 moves and ran out of
   tokens. The bots now know what the screen shows round every tile they walk (`viewBox`: 5 tiles ahead, the fog's clear edge; 4 to each
   side; 2 behind), as well as the minimap.
3. **The Snowman's wall of ice** (#1587) blocked moves but not the bots' own path-finding, so they headed through it for the golden
   present. The wall now blocks them (`openTile`, `deadEnds(p, wall)`, `wallAs` for a wall that's down). With it standing, the bots skip his
   side path, since breaking it spends boss tokens, which the sim doesn't model (the report says so).

Also in the sim:
- **The best line ends on the move that meets Santa**, since beating him ends the run. Before, it walked on to the door. Its sweeps
  never settled, because states behind a stage's minion grew forever, so every solve ran 5,000 sweeps (about 50 s). Those states are left
  out now, and a solve takes about 1 s. The whole report takes 2 minutes, down from about 15.
- **New stats:** Holly's gift in the income (`gifts`), tokens spent before Holly, fights lost by whom (`lostBy`: the pair as one fight),
  moves to Santa, beats Santa, and `fightCap` (model.ts), which works out exactly what the fights alone allow.
- **The report** (`reports/dungeon-balance.md`): the findings; the fights' cap (today's maze, without the pair, Holly at 900, two extra
  lives); the best line (20.7 tokens, 18.8 of them before Holly); 1,000 runs per bot and rating at the switch-on settings (the commented
  start line, read from settings.ts, with `stuck: "held"` and `outOfTokens: "over"`); today's live settings (unlimited tokens); the pair
  measured; and one small sweep over the start.
- docs/decisions/2026-12-21-maze-balance-rerun.md; docs/areas/dungeon-tokens.md ("Balance", "Tests") updated.

**No settings change.** No `DUNGEON_TOKENS` number brings the typical 1200 player to 60 to 70%: the fights cap every 1200 player at 50%.

## Headline numbers (a 1200 player, the switch-on settings)

| | Reaches Santa (95% CI) | Target |
|---|---|---|
| careful | 52% (49 to 55%) | 85 to 90% |
| typical | 47% (44 to 50%) | 60 to 70% |
| careless | 1% (0 to 2%) | 30 to 40% |
| the fights alone (exact) | 50% | |

- The pair at 900 costs a 1200 player 13 points (63% to 50%). With Holly at 900 it costs 88% to 73% (the director's 87% to 72% holds there).
- For Eric: Holly at 900 and a second extra life together give a cap of 89%; either one alone gives about 70%.
- Presents deep in pockets cost 5 to 8 tokens to reach on the best line and give 0.6, which drains the careless player. It needs about
  131 tokens at its pace, three times the start.

## Player-visible changes

None: this changes the sim, the report and the docs only.

## Checks changed (old → new)

- `packages/sim/test/dungeon.test.ts`, "takes the Holiday maze's minions in order": the best line's runs must reach Santa **and end
  there** (`end === "goal"`, no moves after meeting him). Before, they only had to reach him.
- New in the same file: every bot walks today's real maze from the start to Santa (8 seeds each, every fight won, under 100 moves, 250
  for the careless bot); the wall of ice keeps them from the Snowman while it stands, and with it down the careless bot meets him;
  Santa's sight counts as reaching him; `fightCap` matches a hand count and the runs (400 runs, within 8 points).
- Nothing removed.

## Lane

Targeted (sim, report and docs; no stored data, money or screens). Ran: `npm run typecheck` (sim), `npx vitest run
packages/sim/test/dungeon.test.ts` (12 pass), `npm run sim:dungeon` (119 s). e2e: the smoke set only (no app paths changed).
