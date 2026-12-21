# The maze balance sim, re-run on Dec 21's maze

The director's brief (Dec 21): the sim read 0% reaching Santa; find why, fix it in the sim, re-run (`reports/dungeon-balance.md`).

- **Why 0%:** Santa became a fight at Maia 1800 and the sim counted only a beaten Santa; the bots planned from the one-tile minimap
  alone (the careful one paced two tiles for 400 moves); their path-finding walked through the Snowman's wall. Now a run reaches Santa
  when his sight stops it, the bots know what the screen shows (5 tiles ahead, 4 aside, 2 behind), and the wall blocks them, so they
  skip his side path (boss tokens aren't modeled). A unit test walks every bot to Santa on the real map.
- **Numbers** (1200, the switch-on start 22/6/6/7/3 with `stuck: "held"` and `outOfTokens: "over"`, both off on main): careful 52%,
  typical 47%, careless 1%. The fights alone cap a 1200 player at 50%. The pair costs 13 points (63% to 50%); with Holly at 900, 88% to
  73%, as the director estimated.
- **No settings changed:** no `DUNGEON_TOKENS` number brings the typical player to 60 to 70%. For Eric: Holly at 900 and a second extra
  life together cap it at 89% (each alone about 70%); presents deep in pockets drain the careless player (5 to 8 tokens to reach, 0.6
  given). Once the fights are settled, a start of 20/5/5/6/3 puts the typical player at about the targets' share of the careful one.
