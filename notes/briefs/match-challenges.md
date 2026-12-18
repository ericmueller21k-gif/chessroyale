# Match challenges (a kit for the dungeons) — Eric, Dec 18

Eric's words (verbatim): "we will make the challenge come in the form of limited pieces and needed to defeat the mini dudes with certain
rules to obtain more of a piece, example, capture 6 pawns before winning to get 2x pawns, capture both rooks to get a rook, doesn't always
have to be captures, it can be you need to lose a piece or play the same piece 2 or 3 times in a row, or any creative thing, each game has 3
in a list, there's one mandatory one and 2 optional ones to get tokens, the optional ones are harder but yield more. The challenges can be
opened up in a little container that opens on the corner of the board in normal hunchess theme, but it also starts during each game and
shows one at a time in a cool animation showing one after another, when you achieve one it opens the container and marks it complete, then
closes the container on its own. you still have to win tho."

## Build (branch claude/match-challenges)
- **Core (pure, `packages/core/src/challenges.ts`):** a challenge is data: id, words (plain, docs/rules/writing.md), test over the match so
  far, reward (`{ piece, count }`), mandatory or optional. Its progress is computed from the move list (verbose moves: piece, captured,
  flags), never from screen state, so it's replayable and server-checkable later. A first set of 10 to 15: capture N pawns, capture both
  rooks / both bishops, lose a piece (or a specific one), move the same piece 2 or 3 times in a row, castle, promote a pawn, give check N
  times, win without moving your queen, capture with a pawn, win in under N moves, en passant. Settings (counts, rewards) in settings.ts.
- **A match's three:** one mandatory, two optional (harder, bigger rewards). Pick per match by a seed (deterministic). Director's call:
  you clear the match only by winning with the mandatory one done; optional ones pay out only on a win. (Setting; Eric can flip.)
- **On screen:** at the match's start the three show one at a time, an animation in the HunChess theme (each card slides in, holds,
  stacks into the corner), then collapse into a small container at the board's corner (it never covers a square; nothing shifts; on every
  key size). Tap it to open the list (✓ done, progress like "4/6"). When one completes, it opens by itself, marks it with a check and a
  short sound, and closes by itself. The result screen lists what you earned.
- **Wiring:** an optional `matchChallenges` on the solo boss match start (and on `startTwoBoardMatch` if simple); `onResult` gets
  `{ challenges: [{ id, done }], rewards }`. A test address (admin-only, e.g. `/?challenges=1`) plays a solo match with three.
- Reuse the dock's and banners' existing animations before writing new ones (Eric: simple beats flashy, least lag).

## Checks
typecheck; unit tests for every challenge's test (a short move list that does and doesn't meet it) and the pick; one e2e spec (new area,
paths into e2e/areas.json): the intro shows three, the container opens on a completion and closes, the result lists rewards. Key-size sheet
(`--scene` or the test address) on claude/match-challenges-stills.
