# Santa, the holiday dungeon's boss

Lane: the director. This page is Santa himself: who he is on the roster, how his match plays today and where his art and lines
are. The maze and the moment his match starts are the token maze's (`docs/areas/dungeon-tokens.md`); the minions are
[dungeon-minions.md](dungeon-minions.md). What was decided:
[2026-12-18-dungeon-santa-character.md](../decisions/2026-12-18-dungeon-santa-character.md),
[2026-12-18-dungeon-santa-missing-piece.md](../decisions/2026-12-18-dungeon-santa-missing-piece.md) and
[2026-12-18-dungeon-santa-naughty-nice.md](../decisions/2026-12-18-dungeon-santa-naughty-nice.md).

## How it works today

- **On the roster he is his dungeon's own boss.** His entry (`packages/core/src/boss.ts`, id `santa`) has his two powers
  (`naughtynice`, `sleighride`) and `dungeon: true` in place of a minion's flag. `dungeonOnly` (a minion or a dungeon's boss) is
  what every list reads as "met only where a dungeon asks for him by id": no menu, no tile, no random pick, no tower floor, no
  token, no dice face. `chooseBoss` returns him when a match asks for him by id.
- **Naughty and nice** (Eric's brief, Dec 17). Two of his pawns wear hats from the first position: a black Santa cap on his
  naughty pawn, a red Santa hat on his nice pawn, each with a little face. They're on from his intro's first frame, through
  his card, his missing piece's scene and START! (`santaIntroDecor`, `screens/Boss.tsx` `introHats`), each following its pawn
  through an opening's replay (`hatSquareAt`). The rules pick the two at random from his pawns after
  his missing piece (`hatPick`, from the battle's seed), so the pawn that power took is never one. While his naughty pawn is on
  the board you can't capture his nice pawn: the capture is off your allowed moves (a board-layer mark from `hatMarks`, as Don
  Dough's gold is), and the dock says "Take the naughty pawn first." (`REFUSED.nice`). En passant counts as a capture. The rule
  lifts on a turn it would leave you no move at all, as every board-layer rule does. A hat follows its pawn (`hatsAfter`), is gone
  when the pawn is taken, and comes off a pawn that promotes (the director's call): a promoted naughty pawn counts as gone, and a
  promoted nice pawn can be captured.
- **How he plays the two pawns** (`hatSteer`, through `bossMoveFrom`'s `hats`). From the lines his search already scored: if his
  pick would leave the naughty pawn attacked and undefended, he plays the best line within `guardMargin` (1 pawn) that leaves it
  safe; otherwise he plays a move of his nice pawn when one is within `pushMargin` (0.4 pawn) of his best and doesn't cost the
  guard. Never a line that walks into a mate. The numbers are `BOSS_POWERS.santa` (`packages/core/src/settings.ts`). Solo, the
  runner passes `bossHats()`; online, the server's boss request carries the same hats (`hats`), so the host's move is steered the
  same way. An older app ignores the field and plays him unsteered.
- **His ultimate isn't built yet.** His opening sets `noUlt`, so his meter stays empty and dimmed and nothing fires. The Sleigh
  Ride takes that flag off in its own change.
- **The God King's Last Stand** sits out a turn on which his hats take a move of yours away, as for every boss that limits a
  turn (`boardAltered`), and comes as ever on any other turn.
- **His missing piece** (Eric's brief, Dec 17). His match starts from the first move with one of his own pawns gone, a random one,
  and a random knight or bishop of his on a random empty square. The rules pick all three before the first move
  (`packages/chess/src/bosses/santa.ts`, `missingPiece`, from his opening's `setUp`), from the battle's seed, so the server and a
  solo match agree. The square passes the guards a dropped piece passes (`landRefused`, `hoopsGuard`): neither king is in check,
  neither side has a mate in one, the engine plays the position. Nothing else limits it: the piece may land where you can take it
  or on his pawn's own square.
- **How it reaches the screen.** The pawn, the piece and the square travel as `NetBoss.missing`; his hats' two squares travel in
  the view's `powers.santa` (`NetBossPowers.santa`). The intro is longer by the scene (`openingSceneMs`, the fourth argument of `bossIntroTimeline`, on
  the solo clock, the server's and the screen's), 4.4 s.
- **The scene** (`dungeon/holiday/SantaMissing.tsx`, on `SANTA_MISSING`'s clock), after his card and before "START!": the board
  shows the piece's square empty; he asks where his piece went, swings his bag round, reaches in, holds the piece up and throws it;
  it flies to its square and the board shows it from then; he says it looks right to him. A match joined with no intro shows the
  position as it is.
- **The token maze starts his match** (Dec 19): he stands at the end of its last stretch as its boss, his arrival plays and he says
  three lines of his own before the fight (`docs/areas/dungeon-tokens.md`, "Santa's arrival"). That fight is the server's refereed
  match, with the Claus Crate as its prize, whenever the server answers with one ([santa-match.md](santa-match.md)); otherwise it
  is a boss battle on the device, which wins no crate. An admin's test link also meets him:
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
- `packages/app/src/dungeon/holiday/santa-lines.ts`: three lines a moment, how often a moment speaks, his goodbyes, the
  scene's own lines (`SANTA_MISSING_LINES`: four questions, four verdicts, one of them in two parts), and what he says in the maze
  before his fight (`SANTA_ARRIVAL`).
- `packages/chess/src/bosses/santa.ts`: his rules (the opening above, his hats and how he plays them) and the scene's clock.
- `packages/app/src/dungeon/holiday/SantaHats.tsx` and `santa-hats.css`: the two hats, a board decor joined into `battleDecor`
  (`components/BossPowers.tsx`), each hat one small drawing inside its pawn's own element.
- `packages/app/src/dungeon/holiday/SantaMissing.tsx` and `santa-missing.css`: the scene. His bag animations are
  `missingKnight` and `missingBishop` in `characters/santa.ts`, their frames cut on the same clock.
- `SANTA_MAZE` in `santa.ts`: the same drawing for the maze (his bag set down, rows idle, draw with both arms out, and speak), baked by
  `scripts/bake-dungeon-santa.ts` into `dungeon/holiday/santa-maze.png` with the snow's stream (`santa-swirl.png`) and their numbers
  (`santa-maze-sheet.ts`). Run the bake after changing him; `packages/app/test/dungeon-santa-arrival.test.ts` fails until you do.
- `packages/app/src/dungeon/holiday/santa-effects.ts`: `giftHit`, listed in `characters/effects.ts` and `characters/power-art.ts`.

## What a frame costs

Nothing new. Every animation of his is made the first time a frame of it is read (`lazyAnim`) and kept, and a match draws him
through the same `BossCharacter` every boss uses. Nothing here runs per frame, and nothing is built again while a match or the
dungeon runs (docs/rules/eric.md, "Keep the frame rate"). His attack reuses his figure's own parts, and the board draws it ahead
once a battle (`prewarmKingAttack`), as for every boss.

The missing piece adds no per-frame work. The rules run once, before the first move. The two bag animations are his kit's, so the
battle draws them ahead with the rest. The flying piece is one element with the board's own piece art, moved by one CSS animation.
The board's position changes once, as the piece lands.

Naughty and nice adds no per-frame work either. The hats are two small still drawings inside their pawns' own elements, with no
animation and no timer. The decor's key is the two squares, so the board draws its pieces again only when a hat moves or comes
off. The rule is worked out from the two squares when a turn's allowed moves are, as every board layer's is. His steered move
reads the lines his search already scored and asks the engine for nothing more.

## Tests

- `packages/app/test/dungeon-santa.test.ts`: his roster entry, every animation, the crown on his buckle in every frame, his
  portrait, his lines, and his attack (the shared beats, his frame's edges, only his presents reach the king, his effect).
- `packages/core/test/minions.test.ts`: in no list, never random, met by id. His battles run with every boss-kit invariant in
  `packages/chess/test/boss-kit.test.ts`, and solo against online in `packages/server/test/boss-kit-parity.test.ts`.
- `packages/chess/test/santa-hats.test.ts`: which pawns get the hats (300 seeds), the hats following their pawns, the rule
  (captures, en passant, promotion, the lift), how he plays the two pawns, and whole battles against a crowd that hunts them.
- `packages/app/test/santa-hats.test.ts`: the hats' decor on the right pawns alone, its key, and the dock's line.
- `packages/chess/test/santa.test.ts`: the missing piece's rules over 400 seeds and both colors (one pawn gone, one knight or
  bishop on an empty square, never a check or a mate in one, random as asked), his battle's view and the intro's time.
- `e2e/santa.spec.ts`: the scene on a phone and a computer, in order, the position after it, and the two hats on their pawns.
  `e2e/sawyer.spec.ts` measures the dock's line with every other refusal at 320 px.
- The roster-wide app tests cover his kit (lines' counts and widths, portraits, the bar's size, facing, his place at all 64
  squares), and `e2e/boss-side.spec.ts` stands him beside the board at every key size.

## Open

- The Ultimate Sleigh Ride, its own change (it takes `noUlt` off and gives him his moments on screen).
- A line of his for the refused capture and one for the naughty pawn falling: drafts go to Eric; the dock's line is the hint today.
- His sounds, and what's left of his server-refereed match ([santa-match.md](santa-match.md), "Open").
- His lines are drafts for Eric, the scene's fourth question and fourth verdict among them.
