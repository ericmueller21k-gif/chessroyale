# legalMoves from chess.js's internal generator: the duel-detection test 226 s to 30 s

**Title:** legalMoves from chess.js's internal generator (the duel-detection test's cost, at its cause)

## What was measured (the audit's N1)
- Detection doesn't re-score the window per game. Re-reading the player's window takes about 2.8 ms and their level 1.5 ms, the same before and after.
- The cost was chess rules. A device's post (`acceptJudging`) took **285 ms** of CPU, almost all in `legalMoves`. chess.js's public
  `moves({ verbose: true })` builds each move's SAN, which generates every legal move again, plus two FENs. The server asks it 3-4 times
  per position (`duelJudgePlies`, `judgedBoard`'s two, `duelMoveFromScores`), on every ranked 1 v 1 post in production too.

## What changed
- `legalMoves` (`packages/chess/src/rules.ts`) reads chess.js's internal generator, falling back to the public API. Squads' boards
  already did this; their helper moved into rules.ts, and `squads/board.ts` imports it. Chess960 is unchanged.
- A post now takes **30 ms** and a settle 19 ms, down from 75. The app's board, the bots and the sims get the same speed-up.
- There are no player-visible changes and no new text.

## Proof: same results, bit for bit
- New check `rules.test.ts` "legal moves from chess.js's internal generator": the same moves in the same order as the public API on
  10 random games (up to 100 plies each) and 7 positions with castling, castling through check, en passant, promotions and check.
- Every table of all 56 test databases in `fairplay-duel-detection.test.ts` (239 settled games: checks, levels, cases, pool rows,
  events) came out **identical** on the old and new `legalMoves`, with only the random `nonce` stripped.
- Typecheck passes, and all 16 fair-play test files pass (363 tests).

## Times (this container, 4 cores)
- `fairplay-duel-detection.test.ts`: **225.5 s → 30.1 s**. Its slowest test: 40.4 → 5.3 s. The audit's six slow tests: 152 → 20 s.
- The fair-play unit files together: 227.9 → 32.6 s. `squads-match.test.ts`: 10.8 → 5.5 s.

## Changed checks (old → new)
- `squads-match.test.ts`: its comparison with `legalMoves` stays, but it no longer guards chess.js's internals (both now use them).
  Its comment says so, and the guard is the new check in `rules.test.ts`. No check in `docs/rules/eric.md` is touched.

## Lane
`rules.ts` is a shared foundation, so CI runs the whole e2e suite on this PR. The output is identical, as proven above. I'd call it
targeted plus the full e2e run. The director decides whether it needs a review.
Docs: `docs/decisions/2026-12-03-duel-detection-cost.md`, and a line each in `docs/areas/` engine.md, fairplay.md and squads.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtKWChoESYVw2FRG7Y
