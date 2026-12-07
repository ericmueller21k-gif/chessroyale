# Fix round: PR #1319, tower shop v2 phase C

The brief is `notes/briefs/tower-shop-v2-c-fixes.md` and the review is `notes/review-tower-shop-v2-c.md`, both on `claude/director-notes`.
Head before this round: 494bd180. Commits: fe898fb8 (m1, m2), 493c4579 (m3, m4, the solo "no"), 289d8255 (the nits, the decision note),
and this file.

## Each finding and its fix

- **m1. A move Folio's Revision crossed out earned a ticket.** The runner now finds a turn's best moves where the count was, before the
  move lands (`bestMovesNow`: `lastCapture` still needs the board before the move). It counts them inside the board loop once the move has
  landed and only when the board isn't in `crossed` (`countBestMoves`, still capped at 3 each). This is `packages/chess/src/runner.ts`
  `finishRound`. A turn the Last Stand took back or that ran out of time is skipped by the same loop, as its move never landed.
- **m2. A teammate who copied the helped pick earned a ticket.** On a turn where anyone's move was helped, no best move counts for anyone.
  The new `helpedTurn(items, crowdMoves)` in `tower-uses.ts` is checked first in `bestMovesNow`. `helpedOn` is unchanged for the drivers'
  lines and the ball's "used" refusal.
- **m3. The Crystal Ball row stayed live after your pick.** `UseNow` has `picked`. BossDock passes `match.myPick !== null` (solo has no
  `myPick`, so it's always false there). `useNote` greys the ball with "Your move is in." once your pick is in.
- **m4. The result line read as part of your balance.** `bestMovesLine(n, earned)` now reads "2 of the 7 you won came from best moves."
  and, for one, "1 of the 7 you won came from a best move.". At 360 x 640 it's still one line (17 px) and the button still ends at 576, as
  before, so `crystal-result-sheet.png` holds and only its words changed (`fixes-1319-result-360.png`).
- **Nits:**
  - `battle-tower.md`: the doubled Dice Block heading and the lost indent are fixed. Its best-moves, helped-move, result-line and checks
    bullets now say what's built. `fairplay.md`'s Crystal Ball clause says no move that turn earns a ticket.
  - `boss-guard.ts:39` and its twin in `fairplay-bosses.ts` now call `item` the first tower item the floor used, of any kind.
  - `lobby.ts`: `noteFair`'s comment names the Crystal Ball's helped picks for anyone who records parties later. `useItem`'s comment says
    `helpedTurn`.
  - The Handbook says "From your ninth move on, a best move is a move that's clearly better than every other one." It also now says
    "no move made on that turn earns a best-move ticket" (m2).
  - A solo ask that answers no, gets no answer, or is refused on the device has the God King say "The Crystal Ball can't be used now."
    (new cue `ballNo` in `godKing.ts`: always spoken, and through a power tip's hold). The ask also gets `.catch(() => false)`, so a thrown
    ask can't leave `ballAsking` stuck.
  - Decision note: `docs/decisions/2026-12-07-tower-shop-v2-c-fixes.md`, 246 words. It records that the review page's row is enough for
    helps and that solo's count is the device's word, capped at 3.
  - The `tower.ts:834` retry nit is left, as the brief says.

## New tests (each fails without its fix; checked by reverting the source)

- `packages/chess/test/tower-best.test.ts`, "a turn the Crystal Ball helped anyone counts no best move for anyone: Ann uses it, Bo plays
  the same move, and neither earns one". It has two people on a tower floor. On Ann's ball turn both pick the shown move, which the rules
  call a best move, and neither earns one. The later turns count for both alike. Without the fix: `expected { h1: 1 } to be undefined`.
- Same file, "a best move that Folio's Revision crosses out earns nothing". It's a Folio floor with `?power=revision`, and
  `BOSS_POWERS.revisionFrom` is set to 9 for the test (restored after), so Revision follows your 9th move. That move qualifies by the
  rules, the turn reports `power`, and no ticket counts. Without the fix: `expected { h0: 1 } to be undefined`.

## Changed checks, old → new

- `packages/app/test/tower-item.test.ts`: `itemRows`' `now` gains `picked: false` in the existing cases (a type change only). The new case
  `picked: true` expects `[["Your move is in.", true]]`.
- Same file, the line's words: `bestMovesLine(1)` → "1 of them came from a best move." and `bestMovesLine(3)` → "3 of them came from best
  moves." become `bestMovesLine(1, 7)` → "1 of the 7 you won came from a best move." and `bestMovesLine(2, 7)` → "2 of the 7 you won came
  from best moves.".
- `tower-best.test.ts`'s `runner` and `bestTurn` helpers take a boss, a test switch, entrants and the ids that pick. The existing tests
  call them as before and are unchanged.
- No guard test of Eric's rules is touched. No test draws from a random counter.

## Run locally

Typecheck (all packages). The unit tests: chess `tower-best`, `tower-uses`, `folio`; server `tower-crystal`, `tower-shop`; anticheat
`boss-guard`; app `tower-item`, `god-king`, `chandy-wired`, `recluse-phase2`, `handbook`, `internal-handbook`, and the six `solo-*` tests.
All passed.

## Stills (on `claude/director-notes`, `notes/assets/tower-shop-v2/`, README there)

- `fixes-1319-menu-360.png`, `fixes-1319-menu-laptop.png`: the menu with your pick in, the Crystal Ball greyed "Your move is in." This is
  staged on the solo floor by setting the match's `myPick` as a party's has it. Its script is `notes/tools/fixes-1319.spec.ts`.
- `fixes-1319-result-360.png`: the new line, whole on one line, with the button on screen.
