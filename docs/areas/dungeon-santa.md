# Santa, the holiday dungeon's boss

Lane: the director. This page is Santa himself: who he is on the roster, how his match plays today and where his art and lines
are. The maze and the moment his match starts are the token maze's (`docs/areas/dungeon-tokens.md`); the minions are
[dungeon-minions.md](dungeon-minions.md). What was decided:
[2026-12-18-dungeon-santa-character.md](../decisions/2026-12-18-dungeon-santa-character.md) and
[2026-12-18-dungeon-santa-missing-piece.md](../decisions/2026-12-18-dungeon-santa-missing-piece.md).

## How it works today

- **He has no powers on the roster yet.** His roster entry (`packages/core/src/boss.ts`, id `santa`) has `powers: null` and
  `minion: true`, which is what every list reads as "met only where a dungeon asks for him by id": no menu, no random pick, no tower
  deal, no dice face. With naughty and nice he gets `powers` and a flag of his own in place of `minion`.
- **His missing piece** (Eric's brief, Dec 17). His match starts from the first move with one of his own pawns gone, a random one,
  and a random knight or bishop of his on a random empty square. The rules pick all three before the first move
  (`packages/chess/src/bosses/santa.ts`, `missingPiece`, from his opening's `setUp`), from the battle's seed, so the server and a
  solo match agree. The square passes the guards a dropped piece passes (`landRefused`, `hoopsGuard`): neither king is in check,
  neither side has a mate in one, the engine plays the position. Nothing else limits it: the piece may land where you can take it
  or on his pawn's own square.
- **How it reaches the screen.** He has no roster powers, so the view's `powers` stay unsent; the pawn, the piece and the square
  travel as `NetBoss.missing`. The intro is longer by the scene (`openingSceneMs`, the fourth argument of `bossIntroTimeline`, on
  the solo clock, the server's and the screen's), 4.4 s.
- **The scene** (`dungeon/holiday/SantaMissing.tsx`, on `SANTA_MISSING`'s clock), after his card and before "START!": the board
  shows the piece's square empty; he asks where his piece went, swings his bag round, reaches in, holds the piece up and throws it;
  it flies to its square and the board shows it from then; he says it looks right to him. A match joined with no intro shows the
  position as it is. The thrown piece's animation is timed once, at its first draw (`Thrown`): the boss screen redraws every
  frame, and a delay worked out again each time would restart the lob (`e2e/santa.spec.ts` reads the delay every frame).
- **Nothing starts his match yet.** The maze will, at its exit, through its own call (the director, Dec 18: the server referees his
  match and grants the Claus Crate). Until then an admin's test link meets him: `?boss=santa` on Boss alone (`chosenBoss`).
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
- `packages/app/src/dungeon/holiday/santa-lines.ts`: three lines a moment, how often a moment speaks, his goodbyes, and the
  scene's own lines (`SANTA_MISSING_LINES`: four questions, four verdicts, one of them in two parts).
- `packages/chess/src/bosses/santa.ts`: his rules (the opening above, and no power) and the scene's clock.
- `packages/app/src/dungeon/holiday/SantaMissing.tsx` and `santa-missing.css`: the scene. His bag animations are
  `missingKnight` and `missingBishop` in `characters/santa.ts`, their frames cut on the same clock.
- `packages/app/src/dungeon/holiday/santa-effects.ts`: `giftHit`, listed in `characters/effects.ts` and `characters/power-art.ts`.

## What a frame costs

Nothing new. Every animation of his is made the first time a frame of it is read (`lazyAnim`) and kept, and a match draws him
through the same `BossCharacter` every boss uses. Nothing here runs per frame, and nothing is built again while a match or the
dungeon runs (docs/rules/eric.md, "Keep the frame rate"). His attack reuses his figure's own parts, and the board draws it ahead
once a battle (`prewarmKingAttack`), as for every boss.

The missing piece adds no per-frame work. The rules run once, before the first move. The two bag animations are his kit's, so the
battle draws them ahead with the rest. The flying piece is one element with the board's own piece art, moved by one CSS animation.
The board's position changes once, as the piece lands.

## Tests

- `packages/app/test/dungeon-santa.test.ts`: his roster entry, every animation, the crown on his buckle in every frame, his
  portrait, his lines, and his attack (the shared beats, his frame's edges, only his presents reach the king, his effect).
- `packages/core/test/minions.test.ts` and `packages/chess/test/minion-kit.test.ts`: in no list, never random, met by id, and
  seeded battles with every boss-kit invariant and no power step.
- `packages/chess/test/santa.test.ts`: the missing piece's rules over 400 seeds and both colors (one pawn gone, one knight or
  bishop on an empty square, never a check or a mate in one, random as asked), his battle's view and the intro's time.
- `e2e/santa.spec.ts`: the scene on a phone and a computer, in order, and the position after it.
- The roster-wide app tests cover his kit (lines' counts and widths, portraits, the bar's size, facing, his place at all 64
  squares), and `e2e/boss-side.spec.ts` stands him beside the board at every key size.

## Open

- Naughty and nice, then the Ultimate Sleigh Ride, each its own change.
- His sounds, his entrance in the maze (the thuds, the trees, the snow), and his server-refereed match with the Claus Crate.
- His lines are drafts for Eric, the scene's fourth question and fourth verdict among them.
