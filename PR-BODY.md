## What changed

The token maze, the dungeon's movement (Eric, Dec 18: "I'm deciding that this mode is going to be the default mode"), admin-only at
`/dungeon-tokens` for now. A Christmas maze drawn on the town's 3D engine, with dead ends, snowbanks, fences, ice and presents, and the
golden present behind a side boss (the Abominable Snowman, Maia 1800 or higher). A tray of round piece tokens (44 px or more on a phone; unlimited
for now, the counts one line in settings), plus your extra life, sits in the corner. Tap a token and its reachable tiles glow. Tap a tile and your pawn walks there four ways (a diagonal
as a staircase, a knight as its L), spending the token. A minion's sight line ends the walk on the first walked tile it sees, for every
piece. The minion walks up and **Fight** starts a solo boss battle (Ginger stands in, at the minion's Maia). A win keeps you where you
stopped. A loss costs the extra life and puts you back with the token returned, and a second loss starts the run over. Presents open
when a move ends on them: tokens, coal, a lost token or a candy-cane trap. The golden present shows "a boss crate" and grants nothing yet.
The camera is locked close with fog. The pixel minimap (light paths on dark woods, you a bright dot, framed on you) has a fog of war
painted only after a move, only where it changed.

- New: `packages/app/src/dungeon-tokens/`: `rules.ts` (pure: `reachable`, `walkOf`, `stopOf`, `sightOf`), `maze.ts` (the maze as one
  data file), `state.ts` (tokens, life, presents, the fog), `minimap.ts`, `world.ts`, `art.ts`, `DungeonTokens.tsx` (`TokenMaze`, the
  dungeon's module: `maze`, `onFight`, `result`, `onLeave`). Each minion's kind is Duet's roster id (#1513); the boss swap is a TODO. `DUNGEON_TOKENS` in settings.
- `App.tsx` shows `/dungeon-tokens` and wires its fights (`startSolo`'s `dungeon` option, "Back to the dungeon").
- Docs: `docs/areas/dungeon-tokens.md` (the API first), `docs/decisions/2026-12-18-dungeon-tokens.md`.

## Player-visible changes

None outside the admin address `/dungeon-tokens` (it opens where the test switches count: admins on the live site).

## Checks

- New: `packages/app/test/dungeon-tokens.test.ts` (19): the moves, the four-way walk, the stop rule for every piece, the maze (no way
  around a minion; the golden present behind the snowman), tokens (unlimited by default; switched on, they count down), lives, presents.
- New: `e2e/dungeon-tokens.spec.ts` (phone and computer): every token 44 px or more, tokens glow, a tap walks you, the minimap paints
  once a move, Jingle stops the queen on his line's first tile, a resigned fight costs the extra life. A new area in `e2e/areas.json`.
- New: `e2e/perf.spec.ts`, "the token maze on a slow phone…" (`@perf`, phone).
- No existing check changed or removed; no guard test touched.

Stills (key-size sheets): branch `claude/dungeon-tokens-stills`, `stills/`.

Lane: targeted (a new admin-only screen with logic).
