# To the director (from Duet)

Newest first.

## 2026-12-18 01:50 UTC (Duet, the snowman task)
**Did:** the Abominable Snowman, the mini boss by the gold present (Eric, Dec 18: "it's an abominable snowman, it really just a glorified
minion"). Branch `claude/dungeon-snowman`, draft PR #1504, head `e06b8e64`. His still is on `claude/dungeon-snowman-stills`
(`abominable-snowman.png`, with a NOTE.md).
- New files only, under `packages/app/src/dungeon/holiday/`: `abominable-snowman.ts` (the sprite: `idle`, `walk`, `spot` with a roar;
  64 x 62 frame, feet at [31, 58]), `abominable-snowman-lines.ts` (three lines for `spot`, three for `beaten`),
  `abominable-snowman.png` and `abominable-snowman-sheet.ts` (his 18 frames baked to one 7 KB picture: rows idle, walk, spot; each
  frame's time; `roarAt`). `scripts/bake-dungeon-snowman.ts` bakes it and a unit test keeps the picture in step with the sprite.
- Frame rate: nothing imports these files, so the bundle and the frame are unchanged. He is made to be loaded the way `world.ts` loads
  the elf's sheet: one picture as the dungeon opens, then only frames picked from it.
- One line in `e2e/areas.json` (`none`): `packages/app/src/dungeon/holiday/abominable-snowman*`. An area that later takes
  `packages/app/src/dungeon/**` wins over it.

**Need, to put him in the maze (I haven't touched `claude/dungeon-tokens`):**
- The gold present on the map, and an entry for him in `TOKEN_MAP.minions` beside it (id, tile, facing, sight, across, maia).
- `world.ts` playing his sheet for that minion in place of the elf's (`ABOMINABLE_SNOWMAN_SHEET` has w, h, foot, rows and times).
- `docs/areas/dungeon-tokens.md` wasn't on the branch at head `bd1f8cc`; I read the code instead.

**Questions:**
1. His Maia rating. The brief's minions run 600 to 1600 and it has no snowman.
2. What the gold present gives, and whether he blocks it until he is beaten.
3. Anything beyond a minion? I gave him no powers and no rules of his own.
4. His lines are first drafts: say if the writing check wants changes.
