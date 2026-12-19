## The token maze, Eric's playtest, part 2

Eric, Dec 19: "Need to be able to tap mini map to see where you've already been otherwise could get lost, also I think if you have pawn
selected keep it selected after you tap, some may wanna exhaust pawns and not keep tapping the token, another rule, pawns can move 2
spaces if it's in a direction you didn't just move in." Then: "after each move. You are randomly given only one special piece to choose
from, pawns remain highlited ..." and "maybe add pieces little rotating 3d pieces ... if you grab it, it adds a knight and makes your
next move automatically highlight knight".

### What changed
- **The big map** (`BigMap.tsx`). The minimap is now a button. A tap opens the whole maze over the screen with the same fog, showing
  you, your trail (every tile walked, `Run.trail`), the minions (beaten ones grey), the presents (opened ones an outline), the pieces to
  pick up, and a key. A tap anywhere or Close (44 px) shuts it, and nothing under it takes a tap. It's one canvas, drawn when it opens and
  again only if the run or the window size changes. The minimap keeps its size and place.
- **The pawn stays picked** after its move, its new tiles glowing at once, while it has a tile to go to. A move a minion stops puts it
  back. Other pieces work as before.
- **The pawn's two-step** (`rules.ts`, pure). A pawn moves one tile, or two in a straight line up or sideways, except the way your last
  move's last step went (`Run.last`, `lastDirOf`). At a run's start it can go two every way. It never jumps woods, a fence or a minion;
  the stop rule and ice work as before. A won fight's move sets the last way; a lost one leaves it.
- **The roll** (`state.ts` `rollAfter`). After every move, and at a run's start, one of knight, bishop, rook, queen or king is lit,
  drawn by `DUNGEON_TOKENS.roll`'s weights (equal) from a seed kept with the run (`Run.seed`), whatever tokens you hold. Only the pawn
  and the lit piece can be used; the others show greyed in place. The lit token has a white ring and pops (the votes' `count-pop`) each
  time it's lit. A won fight's move counts as a move; a lost one doesn't, so the roll stays. If neither the pawn nor the lit piece can
  move, it's rolled again for free and the line says so (at most `rerollsMax`, then the king, who always can; `rollAfter` returns the
  count for the balance sim). The line explains the roll until your first move on the device.
- **Pieces to pick up.** Six in `maze.ts` (`n` `x` `r` `q`: two knights, two bishops, a rook and a queen) sit on side paths and in a
  nook. Each is the tray's own picture, turning slowly as one figure (squashed by its cosine, a darker copy shown edge-on). Walking over
  one at any step of a move gives +1 token of it, and the next roll lights it. It's kept with the run (`Run.grabbed`) and leaves the
  world, the minimap and the big map.
- Saves: `trail`, `last`, `roll`, `seed`, `next` and `grabbed` are new fields with safe defaults, so an old save loads (tested).
- Test switches: `?seed=<n>` (a new run's rolls) and `?allpieces` (any piece usable, for the tests' walks).
- Decision note `docs/decisions/2026-12-19-maze-playtest-2.md` (the calls only); area page `docs/areas/dungeon-tokens.md`.
- Merged main after part 1 (#1549): the roll, the pickups, staying picked and the two-step work with the no-card fight under the wipe,
  the filled tiles, your figure and the frame-sampled no-flash check. The pickups draw before your figure (`drawYou`).

### Lane
Targeted (rules and a screen). Local checks:
- typecheck passes.
- `dungeon-tokens`, `dungeon-minion-sheets` and `music` unit tests: 132 passed.
- `e2e/dungeon-tokens.spec.ts` after the merge, phone and desktop: 4 passed (both tests, with part 1's no-flash and music checks and the
  overdraw guards).
- The maze's `@perf` after the merge: passed. Our part is 2.15 ms a frame (p95 4.10), and the GPU ratio is 0.56.

### Stills
Branch `claude/maze-playtest-2-stills`, `docs/maze-playtest-2/`: the big map, the roll with a piece to pick up, the lit bishop picked,
the pawn's two-step and the pawn staying picked. The phone stills were retaken after the merge (filled tiles); the computer stills and
the key-sizes sheets (the big map, the roll) are from before it.

### Checks changed (old → new)
- Unit, "a pawn steps up or sideways, never down": it was called with no last way; it is now called with last way `"N"` and expects
  the same tiles. Added: the two-step, a move's way, the trail and last way, old saves, the roll (seeded replay, equal odds, only the pawn
  and the lit piece usable, the free reroll and its cap) and pieces to pick up (mid-walk, once, +1, the next roll lit).
- e2e `dungeon-tokens.spec.ts`:
  - It now opens with the roll from `?seed=6`: the rook is lit and enabled, the knight, bishop, queen and king are disabled, and after a
    pawn step the knight is lit. The first line is now the roll's explanation.
  - The walk then runs with `?allpieces`.
  - The pawn at the start glowed `["10,2"]`; it now glows `["10,2", "10,3"]`.
  - The room was crossed with rook (14, 6) → (17, 6). It is now crossed with the pawn: (14, 6), then (14, 7), picking up the little
    knight, then (15, 7) with no tap on the token; then rook → (17, 7). So Jingle's fight starts from, and a loss returns you to,
    (17, 7) instead of (17, 6).
  - Added: the big map checks (on screen, Close 44 px, drawn once, a tap closes it and picks nothing, the minimap unmoved, the trail's
    count).
  - Part 1's ride test now opens with `?ride=riding-chirp&allpieces`, so its rook can be used whatever the roll.
  - Nothing removed.
- e2e `perf.spec.ts` (the maze, `@perf`):
  - It opens with `?allpieces`.
  - The walk taps a token only when it isn't already picked, and waits for you to reach the tile instead of for `idle|fight`. The moves
    and budgets are the same.

No Eric guard test changed.

### Notes
- The server save on `claude/dungeon-save` keeps only the fields it knows. It should add `trail`, `last`, `roll`, `seed`, `next` and
  `grabbed` when it lands. That branch also moves the `loadRun` line touched here into `runFrom`, so expect a one-line conflict.
- `world.ts` changes are small: one `Scene.pickups` field, the pickups' page and their draw loop. They should merge cleanly with
  claude/maze-playtest-1.
