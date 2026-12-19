# Santa, the holiday dungeon's boss

Lane: the director. This page is Santa himself: who he is on the roster, how his match plays today and where his art and lines
are. The maze and the moment his match starts are the token maze's (`docs/areas/dungeon-tokens.md`); the minions are
[dungeon-minions.md](dungeon-minions.md). What was decided for this step:
[2026-12-18-dungeon-santa-character.md](../decisions/2026-12-18-dungeon-santa-character.md).

## How it works today

- **He is a plain boss for now** (Eric's brief, Dec 17: "until a power is described he plays without it"). His roster entry
  (`packages/core/src/boss.ts`, id `santa`) has `powers: null` and `minion: true`, which is what every list reads as "met only where
  a dungeon asks for him by id": no menu, no random pick, no tower deal, no dice face. When his first power is built he gets
  `powers` and a flag of his own in place of `minion`.
- **The token maze starts his match** (Dec 19): he stands at the end of its last stretch as its boss, his arrival plays and he says
  three lines of his own before the fight (`docs/areas/dungeon-tokens.md`, "Santa's arrival"). For now that fight is a plain boss
  battle; the server's refereed match with the Claus Crate replaces it in its own change. An admin's test link also meets him:
  `?boss=santa` on Boss alone (`chosenBoss`).
- **His look** (Eric's still, Dec 18): huge and round in his red suit, a wide black belt whose gold buckle bears a plain black
  crown (only the crown's top, short and wide), green mittens, his bag over his shoulder, three-quarters toward our right.
- **His attack on a king**: he drops in beside the king with his bag swung round to his front and throws a present from it on each
  of the ten beats (`KING_ATTACK`). Each bursts on the king's square (`giftHit`). He stands a square and a half off, and only the
  presents reach the king. His id is on `KING_ATTACKERS`, so the server waits for the attack at his mate.
- **Silent for now**: `sounds: {}`, no cue on any frame. His sound pack is its own change.

## Files

- `packages/app/src/characters/santa.ts`: his figure (`SANTA`: `idle`, `entrance`, `thinking`, `move`, `capture`, `hurt`, `check`,
  `smug`, `rattled`, `defeat`, `victory`), the part a portrait shows, and his attack (`SANTA_ATTACK`), all from one `draw(pose)`
  with the minions' small drawing kit (`dungeon/holiday/minions/kit.ts`).
- `packages/app/src/dungeon/holiday/santa-kit.ts`: his boss kit, spread into `BOSS_KITS` (`characters/kits.ts`).
- `packages/app/src/dungeon/holiday/santa-lines.ts`: three lines a moment, how often a moment speaks, his goodbyes, and what he says
  in the maze before his fight (`SANTA_ARRIVAL`).
- `SANTA_MAZE` in `santa.ts`: the same drawing for the maze (his bag set down, rows idle, draw with both arms out, and speak), baked by
  `scripts/bake-dungeon-santa.ts` into `dungeon/holiday/santa-maze.png` with the snow's stream (`santa-swirl.png`) and their numbers
  (`santa-maze-sheet.ts`). Run the bake after changing him; `packages/app/test/dungeon-santa-arrival.test.ts` fails until you do.
- `packages/app/src/dungeon/holiday/santa-effects.ts`: `giftHit`, listed in `characters/effects.ts` and `characters/power-art.ts`.

## What a frame costs

Nothing new. Every animation of his is made the first time a frame of it is read (`lazyAnim`) and kept, and a match draws him
through the same `BossCharacter` every boss uses. Nothing here runs per frame, and nothing is built again while a match or the
dungeon runs (docs/rules/eric.md, "Keep the frame rate"). His attack reuses his figure's own parts, and the board draws it ahead
once a battle (`prewarmKingAttack`), as for every boss.

## Tests

- `packages/app/test/dungeon-santa.test.ts`: his roster entry, every animation, the crown on his buckle in every frame, his
  portrait, his lines, and his attack (the shared beats, his frame's edges, only his presents reach the king, his effect).
- `packages/core/test/minions.test.ts` and `packages/chess/test/minion-kit.test.ts`: in no list, never random, met by id, and
  seeded battles with every boss-kit invariant and no power step.
- The roster-wide app tests cover his kit (lines' counts and widths, portraits, the bar's size, facing, his place at all 64
  squares), and `e2e/boss-side.spec.ts` stands him beside the board at every key size.

## Open

- His powers (the missing piece, naughty and nice, the Ultimate Sleigh Ride), each its own change.
- His sounds, his entrance in the maze (the thuds, the trees, the snow), and his server-refereed match with the Claus Crate.
- His lines are drafts for Eric.
