# Fix round: PR #1322 (the Hidden Boss's slow moves and strength cap)

Opus, effort **xhigh** (a boss's strength and the server: the xhigh lane). Branch `claude/recluse-slow-moves` (PR
https://github.com/ericmueller21k-gif/chessroyale/pull/1322, head abc763ee). The review: `notes/review-recluse-slow-moves.md` on
`claude/director-notes`. Read it whole; it has file:line, the failing cases and fixes for each item.

## Fix, each with a test that fails without its fix
- **M1:** in a decided position his window can't tell moves apart (the expected score saturates at the clamp), so he plays at random.
  Where the curve is flat, play the best alone, as `full` does. Put the clamp's bounds beside `cpFromExpected` in settings (one shared
  name, so the two can't drift) and use it in `hisChoices`. Tests: all-1.0 and all-0.0 scores give one choice (the first); a 0.6 case
  still gives the window. Correct the decision note's line that says a move that only still wins isn't counted as near one that wins
  more (`docs/decisions/2026-12-07-recluse-strength-cap.md`), keeping the note under 250 words. No sim re-run.
- **m1:** the three unguarded wiring points: the lobby test of his window must fail at window 0; the DO test asserts a boss request's
  nodes are `hisStrength().nodes`; the DO test proves one try while one is still out (a pending `serverAllMovesAt`, two alarms past
  `pauseMs`, one try; then resolve it and see his move).
- **m2:** in the sim's `hisScores`, map each score to `{ move, expected }` before `withMates`, as the engine server sends. No re-run
  needed; say in the report that the input now matches.
- **m3:** `at` returns the single choice without drawing (`list.length === 1`), so `full` is exactly the old code.
- **n1:** drop `fairplay-deep.ts`'s unused re-export and import `moveGroups` from `judges.ts` at the top.
- **n2** is a follow-up, not this round: add one line to the PR body's "Left" (a bot's lost server search still waits 20 s).

## How
Typecheck, then the server tests you touch plus `recluse-online.test.ts` whole. Check each new test fails with its fix taken out. Push
to the PR branch (no force-push, no rebase). Put a short fixes note (each finding: what changed and its test; checks changed old → new)
in `notes/fixes-1322.md` ON THE PR BRANCH, push it, and stop. Don't open or edit the PR. Commits end with only `Claude-Session: <your
session URL>`, no Co-Authored-By. American English.
