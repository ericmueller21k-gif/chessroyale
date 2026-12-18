# The token dungeon (`/dungeon-tokens`, admins only)

A prototype beside the walking Holiday Dungeon (docs/decisions/2026-12-17-holiday-dungeon-plan.md), so Eric can compare the two (Eric,
Dec 18). Nothing changes for players or the town. Why it's built this way: [2026-12-18-dungeon-tokens.md](../decisions/2026-12-18-dungeon-tokens.md).

## How it works

- **Where:** `/dungeon-tokens`, shown by `App.tsx` (`dungeonTokens`) to anyone the test switches count for: an admin on the live site,
  everyone on the local and e2e servers (`testSwitchesAllowed`). Anyone else reads "This page is for admins only."
- **The map** (`dungeon-tokens/map.ts`): a winding path two tiles wide, made of straight stretches, each with the way you travel it; the
  start in the south, the goal (two gold tiles and a big tree) in the north, four minions along it, each with a facing, a sight length
  and the path's width across.
- **Moving = tokens.** The tray (bottom left) holds a round token for each piece with its count (`∞` for now). Tap one: the tiles that
  piece can reach glow, and the camera frames you and them. Tap a glowing tile: your pawn slides there (a knight hops), and the token
  is used. Tap the token again, or anywhere else, to put it back. A token with no tile to go to shows greyed.
- **The moves** (`rules.ts`, pure): `reachable(piece, from, place, board)`. A pawn steps one tile forward or sideways along the path,
  never back (the reverse of its tile's stretches); a king steps one tile any way and is never used up; a knight jumps (the tiles
  between don't count); a rook, bishop or queen slides until a tile off the path or a minion stops it.
- **The stop rule:** `stopOf` ends a move on the first tile of its route that a minion not yet beaten sees. A knight only lands, so it
  skips a fight when it lands outside the line. The minion shows a "!", walks up beside you, and the card offers **Fight**.
- **The fight:** a solo boss battle (`startSolo("raid", { dungeon })`) against the stand-in boss (`DUNGEON_TOKENS.standIn`, Ginger) at
  the minion's Maia rating (`bossAloneMaia`), until the minions are built. Its result's "Back to the dungeon" (and Leave, and its "again")
  bring you back: a win leaves you where the move stopped and the minion is gone; a loss, a draw or a leave puts you back where the move
  started with the token returned. The challenges hook is `FightAsk.matchChallenges` (claude/match-challenges), unused until that lands.
- **Saving:** on this device only (`state.ts`, localStorage `hunchess.dungeonTokens.v1`): your tile, the minions beaten, your tokens and
  a fight waiting for its result. **Start over** begins a new run.
- **Drawing** (`world.ts`): the town's 3D engine (`world/engine.ts`) with the map as a world (snow, the path, the goal; trees, presents,
  candy canes and snowbanks only within four tiles of the path), the town's camera numbers (`town/camera.ts setView`, the street's zoom
  step 3, facing north), one small page of pixel art painted as it opens (`art.ts`), the elf's sidekick sheet for every minion, and the
  glowing tiles and sight lines as the engine's ground marks. Your pawn and the elf are the town's sizes (`youSquares`,
  `sidekickSquares`). Nothing is made a frame.

## Settings

`DUNGEON_TOKENS` in `packages/core/src/settings.ts`: the starting tokens (null is unlimited), the slide and hop times, the "!" and the
walk up, the stand-in boss and the camera's zoom step. Each minion's Maia rating and sight are in the map.

## Tests

- `packages/app/test/dungeon-tokens.test.ts`: every piece's reachable tiles, the stop rule (a slide stops on the line's first tile; a
  knight's landing decides), the real map's minions and king moves, tokens and a fight's result.
- `e2e/dungeon-tokens.spec.ts` (phone and computer): a token's tiles glow, a tap moves you, Jingle stops a rook on the first tile of his
  line, and his fight (resigned) brings you back where the move started.
- `e2e/perf.spec.ts`, "the token dungeon on a slow phone…" (`@perf`): our part of a frame on a 4x slowed phone.
- Hooks: `__dungeonTokens()` (the run, the stage, the glowing tiles), `__dungeonTile(c, r)` (a tile on the page), `__dungeonFrames()`.

## Lessons

- The rows nearer the camera than its focus are drawn much bigger, so framing a long move centers on the glowing tiles but keeps the
  nearest within two rows of the focus; centered plainly, your pawn left the bottom of the screen at every size.
- A frame's time (`requestAnimationFrame`'s) can come a hair before a tap's `performance.now()`: an animation's progress is clamped at 0.
