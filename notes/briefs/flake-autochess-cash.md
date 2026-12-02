# Flake: autochess "a pawn reaching the far end cashes in" (phone). Opus, medium. Fix the cause

On main fdce9247 (shard job 143257923827: `gh api repos/ericmueller21k-gif/chessroyale/actions/jobs/143257923827/logs`),
`e2e/autochess.spec.ts:1633` `[phone]` failed once and passed on its retry (FLAKY_RED). It failed at :1661, `cash.pawnOnB8` false: the
page's recorder (`window.__cash`) never saw the white pawn standing on b8 before it left, though the "+2" float may have come. Find why
the pawn's moment on b8 can be missed: does the recorder sample on a timer or a frame that a slow CI frame skips, does the pawn's stay on
b8 depend on wall-clock time, or can the game remove it before it's drawn there? If the game can skip showing the pawn land (a player
on a slow phone would miss it too), fix the game so it always lands before it cashes in, with a test. Otherwise make the recorder
catch it every time (a MutationObserver on the board, not a sampled poll). Never loosen what the test checks.
#1140 (Auto Chess's first load) just merged: branch `claude/flake-autochess-cash` from origin/main after 7c332330. Run the test 5 times
locally on phone under the e2e lock, ideally with the CPU slowed (CDP `Emulation.setCPUThrottlingRate` 4). Typecheck. PR body to
`notes/pr-body.md` (the cause, the fix, checks changed old → new). Don't open PRs or wait on CI. Commits end with only
`Claude-Session: <your session URL>`. American English. Report in 3 lines.
