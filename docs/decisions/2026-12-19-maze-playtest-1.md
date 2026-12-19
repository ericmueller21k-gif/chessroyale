# The token maze after Eric's first playtest (Dec 19, 2026)

Eric played /dungeon-tokens on his iPhone: "when you get into minion matches keep the music running for the dungeon except for vs Santa
ofc", "the blocks on the board are not clear they need to look like they occupy the square", and "the pawn should run the same way they do
in the town or if you have a rider etc, that stays the same".

- **Music.** A fight's ask names its theme (`MinionDef.theme`, else the maze's `music`). The maze holds its theme as you go to fight, the
  battle carries it on through the result, and the maze takes it back when it shows again (music.ts `roomMusicHold`, `MUSIC.carryWaitMs`:
  a theme nobody takes within 4 s fades out as a room left does). Santa's fight names `santa`, so his theme takes over.
- **Tiles.** A reachable tile is a filled, translucent gold square with a pale edge, using two of the engine's existing marks. No engine change.
- **Your figure.** The maze draws you as the town does (town/you-figure.ts, moved out of Town.tsx): your dressed pawn or your ride, the
  town's hop or the ride's move cycle, one cycle a tile, at the town's size and with its shadows. The maze keeps its own pace (170 ms a
  tile, the town's is 90), so the camera keeps up on a long slide. It's one setting (`DUNGEON_TOKENS.stepMs`) if Eric wants the town's.
