# The token maze (the dungeon's movement; `/dungeon-tokens`, admins only for now)

Eric, Dec 18: "I'm deciding that this mode is going to be the default mode." You move through the dungeon's maze by spending piece
tokens; a minion who sees you stops your move and you fight it. The walking map won't be built. Why it's built this way:
[2026-12-18-dungeon-tokens.md](../decisions/2026-12-18-dungeon-tokens.md).

## The API (for the dungeon's screen)

One component, `TokenMaze` in `packages/app/src/dungeon-tokens/DungeonTokens.tsx`:

```tsx
<TokenMaze maze={HOLIDAY_MAZE} result={result} onFight={(ask) => …} onLeave={() => …} />
```

- `maze: MazeData` (`rules.ts`): a maze as data, one file each (`maze.ts` `HOLIDAY_MAZE`). Rows of characters, north first, and the
  minions by letter.
- `onFight(ask: FightAsk)`: a minion stopped you and you tapped Fight. `ask.minion` is the minion (`id`, `name`, `maia`, `sheet`, `side`);
  `ask.bossId` the roster boss to fight (the minion's own kind, see below) and `ask.maia` the Maia rating to play at (a side boss is raised to `DUNGEON_TOKENS.sideMaiaMin`);
  `ask.matchChallenges` is left for claude/match-challenges. Start the match; the maze's screen can leave the page meanwhile.
- `result: FightResult | null`: the match's result handed back in, `{ won, n }`, with a new `n` for each result. The maze settles it
  as it mounts or as `n` changes: a win leaves you where the move stopped and the minion is gone; a loss costs the extra life and puts
  you back where the move started, token returned; a loss with no life left starts the run over.
- `onLeave()`: the Back button.

The run (your tile, tokens, life, beaten minions, opened presents, the tiles seen, a fight waiting) is kept on the device under
`hunchess.tokenMaze.<maze id>.v1`, so the maze can unmount during the match and pick up where it was. Today App.tsx is the host:
`DungeonTokensScreen` at `/dungeon-tokens` (where the test switches count: admins live), `startSolo("raid", { dungeon: ask })`, and the
result's "Back to the dungeon" (also Leave and "again") hands `result` back.

A minion's kind: `MinionDef.sheet` is its kind's roster id (`gingerbread-man`, `little-snowman`, `little-reindeer`,
`abominable-snowman`; `docs/areas/dungeon-minions.md`). The maze decides which kind stands where (Maia 600 to 1200, the snowman 1800).

- **Its art** is that kind's sheet in `world.ts` `MINION_SHEETS`: one small picture a kind, baked from the minion's own drawing
  (`scripts/bake-dungeon-minions.ts`), rows idle, walk and "it saw you", a frame a column, each frame's time beside it
  (`bakedSheet`, `frameAt`). A kind with no sheet there plays the elf's. A figure drawn facing east is mirrored when it looks or
  walks west. The "it saw you" row plays once, in the `spotMs` before the minion walks up.
- **Its match** is `state.ts` `bossOf(minion)`: the kind itself when the roster calls it a minion and it has its own attack on a
  king (`hasKingAttack`), and `DUNGEON_TOKENS.standIn` otherwise. So the Abominable Snowman fights as the stand-in until his kit is
  on main, and as himself from then on with no change here.

## How it works

- **The maze** (`maze.ts`): `#` woods, `.` path, `S` start, `G` goal, `b` snowbank, `f` fence, `i` ice, `p` present, `g` the golden
  present, a capital letter a minion. Dead ends hold a present, nothing, or a trap. The way to the goal passes all four minions and the
  golden present sits behind the Abominable Snowman (`A`, a side boss at 1800): a unit test walks the maze to check both.
- **Tokens.** The tray (bottom left) holds a round token per piece (44 px or more on a phone) with its count, unlimited (∞) for now, and your
  extra life (a heart, greyed once used). Tap
  a token: the tiles it can reach glow. Tap one: your pawn walks there and the token is used. Tap the token again, or anywhere else, to
  put it back. A token with no count or no tile shows greyed. The king is always free.
- **The moves** (`rules.ts`, pure). `reachable(piece, from, place, board)`: a pawn one tile up the screen or sideways, never down; a king
  one tile any way; a knight to the end of an L it can walk; a rook, bishop or queen slides until woods, a snowbank, a fence or a minion.
  `walkOf` is the walk, four ways only: a diagonal is a staircase (up first, across first where up is blocked), a knight its L (the long
  side first). A slider that stops on ice slides on until something stops it.
- **The stop rule.** `stopOf` ends the walk on the first walked tile a minion not yet beaten sees, for every piece. The minion shows a
  "!", walks up beside you, and the card offers **Fight**.
- **Presents** (`state.ts` `openPresent`) open when a move ends on them: tokens of a piece, or coal, a lost token, or a candy-cane trap
  (back two tiles along the way you came), by the weights in settings. The golden present shows "Inside is a boss crate." and grants
  nothing yet (the decision note says how it will).
- **The camera** is locked close on your pawn (the town's street zoom step 3), and fog ends the view a few tiles away. There's no zoom.
- **The minimap** (`minimap.ts`): one canvas pixel a tile, scaled up with `image-rendering: pixelated`, in a window 9 tiles across
  framed on you, stopping at the maze's edges (the canvas moved by a CSS transform after a move). Seen paths are light on dark woods, you a bright cyan dot. Tiles
  within 4 of every tile you walk are revealed. It paints only after a move, and only the tiles that changed; never in the frame loop.
- **Drawing** (`world.ts`): the town's 3D engine (`world/engine.ts`, unchanged) with the maze as a world (snow, path, ice, goal; the
  woods only within two tiles of a path; snowbanks and fences as sprites), presents as figures so an opened one goes, glowing tiles and
  sight lines as ground marks. Your pawn and the minions are the town's sizes. Nothing is made a frame.

## Settings

`DUNGEON_TOKENS` in `packages/core/src/settings.ts`: starting tokens (null is unlimited, every piece's default for now; the limited
counts are the commented line beside it, one change to switch on), lives, the presents' weights, the side boss's
lowest Maia, the walk's and the minion's timings, the stand-in boss, the camera's zoom step, the fog and the minimap's reveal. Each
minion's Maia and sight are in the maze.

## Tests

- `packages/app/test/dungeon-tokens.test.ts`: every piece's tiles, the four-way walk (staircase, L, ice), the stop rule for every piece,
  the Holiday maze (the goal reachable; no way around a minion; the golden present behind the snowman), tokens (unlimited by default;
  switched on, they count down), lives, presents.
- `e2e/dungeon-tokens.spec.ts` (phone and computer): every token 44 px or more and the tray on screen, tokens glow, a tap walks you
  (the token stays ∞), the minimap paints once a move,
  Jingle stops the queen on his line's first tile, and a resigned fight costs the extra life and puts you back.
- `e2e/perf.spec.ts`, "the token maze on a slow phone…" (`@perf`): our part of a frame on a 4x slowed phone, the minimap on.
- `packages/app/test/dungeon-minion-sheets.test.ts`: each baked sheet is its minion's drawing today (a changed sprite fails until
  the bake is run again), every kind in the maze but the side boss has its own sheet, the frame clock, and which boss each minion fights.
- Hooks: `__dungeonTokens()`, `__dungeonTile(c, r)`, `__dungeonMap()` (paints, tiles), `__dungeonFrames()`.

## Lessons

- A frame's time (`requestAnimationFrame`'s) can come a hair before a tap's `performance.now()`: an animation's progress is clamped at 0.
- With the camera locked close, a phone shows about four tiles to each side: a slide's far tiles glow off screen and can't be tapped.
