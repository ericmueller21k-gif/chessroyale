## The token maze, Eric's playtest, part 2

Eric, Dec 19: "Need to be able to tap mini map to see where you've already been otherwise could get lost, also I think if you have pawn
selected keep it selected after you tap, some may wanna exhaust pawns and not keep tapping the token, another rule, pawns can move 2
spaces if it's in a direction you didn't just move in."

### What changed
- **The big map** (`BigMap.tsx`). The minimap is now a button; a tap opens the whole maze over the screen with the same fog. It shows you,
  your trail (every tile you've walked, kept with the run as `Run.trail`), the minions (beaten ones grey), the presents (opened ones an
  outline) and a key. A tap anywhere or Close (44 px) shuts it, and nothing under it takes a tap. It is one canvas, drawn as it opens and
  again only if the run or the window's size changes. The minimap keeps its size and place.
- **The pawn stays picked** after its move, its new tiles glowing at once, while it has a tile to go to. A move a minion stops puts it
  back. Other pieces work as before.
- **The pawn's two-step** (`rules.ts`, pure). A pawn moves one tile, or two in a straight line up or sideways, except the way your last
  move's last step went (`Run.last`, `lastDirOf`; a diagonal's or a knight's last step counts). At a run's start, two every way. Both tiles
  must be open, so it jumps nothing; the stop rule and ice work as before. A won fight's move sets your last way; a lost one leaves it as
  it was, since you go back. While the pawn is picked, the line reads "Your pawn can move two tiles in a line, but only one the way you
  last moved."
- Saves: `trail` and `last` are new fields with safe defaults; an old save loads with a trail where you stand and no last way (tested).
- Decision note `docs/decisions/2026-12-19-maze-playtest-2.md`; area page `docs/areas/dungeon-tokens.md`.

### Lane
Targeted (a rule and a screen). Local: typecheck; `packages/app/test/dungeon-tokens.test.ts` (26 passed) and
`dungeon-minion-sheets.test.ts` (10 passed); `e2e/dungeon-tokens.spec.ts`, phone and desktop (2 passed); the maze's `@perf` (passed: our
part 2.08 ms a frame, p95 3.60; the GPU ratio 0.54).

### Stills
Branch `claude/maze-playtest-2-stills`, `docs/maze-playtest-2/`: the big map, the pawn's two-step and the pawn staying picked, on phone and
computer, plus the key-sizes sheet with the big map open.

### Checks changed (old → new)
- Unit, "a pawn steps up or sideways, never down": called with no last way → called with last way `"N"`, same tiles (with no last way the
  pawn now also reaches two tiles). Added: the two-step every way, one tile the way you last moved, no jumping woods/fence/minion, the
  stop rule and ice on the walk, a move's way, the trail and last way kept with the run, an old save loading.
- e2e `dungeon-tokens.spec.ts`: the pawn in the corridor at the start glows `["10,2"]` → `["10,2", "10,3"]`. The crossing of the room
  was rook (14, 6) → (17, 6); it is now pawn (14, 6) → (15, 6) → (16, 6) (the second tap with no tap on the token), then rook → (17, 6).
  Added: the pawn's tiles after the rook moved east, the pawn staying picked, and the big map (on screen, Close 44 px, drawn once, a tap
  closes it and picks nothing, the minimap unmoved, the trail's count). Nothing removed.
- e2e `perf.spec.ts` (the maze, `@perf`): the walk tapped each token before each move and waited for `idle|fight` → taps a token only
  when it isn't already picked and waits for you to reach the tile. Same moves and budgets.

No Eric guard test changed.

### Note for claude/dungeon-save
The server save keeps only the fields it knows, so `trail` and `last` should be added to its run when it lands (`state.ts` also touches
the line in `loadRun` that branch moves into `runFrom`).
