# Brief: main is red on two flaky tests (run 47065436382, main 1327cd4b, after #1186)

Model Opus, effort high (timing work; main red is fixed forward before the next merge). New branch `claude/main-flakes-dec3` from main.
Read CLAUDE.md (e2e, "Fix the cause"), .claude/LESSONS.md, docs/areas/crowd.md, bosses.md. Each passed only on its retry (phone):
1. `e2e/crowd-play.spec.ts:328` (#1186's new test, "the 50 v 50's votes during the game"): line 370, `extraTimesLeft("you")` stayed 2 for
   20 s after submitting the engine's top move (expected 1). Find why Extra time sometimes isn't used on your move (a race between the
   mid-game vote's close and your submit? the move landing on the other team's turn?). If the game is wrong, fix the game; if the test
   reads too early or the wrong turn, fix the test to wait on the real event. Never loosen what it checks.
2. `e2e/grex.spec.ts:285` ("a raid's reveal draws the char marks..."): line 336, no piece left on the candle's fire was charred
   (found 0). Find why the fire sometimes chars nothing in the test's run (a seed, a timing, the candle's turn) and make the test set up
   a fire that must char (or wait for one), without weakening what it checks.
Get each trace from the shard artifacts (`gh api repos/ericmueller21k-gif/chessroyale/actions/runs/47065436382/artifacts`), reproduce
locally with `--repeat-each` under the shared e2e lock, fix at the cause, and show 20 passes in a row. One decision note (five lines),
a lesson in docs/history/lessons.md + .claude/LESSONS.md only if a new kind. Push; PR body to `notes/pr-body-main-flakes-dec3.md` on
claude/director-notes (targeted lane). Report in 5 lines.
