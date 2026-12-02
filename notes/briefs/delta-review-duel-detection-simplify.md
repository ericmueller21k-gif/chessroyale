# Delta review: #1127 after its review fixes. Read-only. Opus, xhigh. About 45 minutes

The review (`git show origin/review/duel-detection-simplify:review.md`) found M1, S1-S5, N1-N3 at `e18a186d`. The fixes are on #1127 now
(`git diff e18a186d..origin/claude/duel-detection-simplify`; PR body: `gh api repos/ericmueller21k-gif/chessroyale/pulls/1127 --jq .body`;
decision `docs/decisions/2026-12-01-duel-detection-simplify-review.md`). Check: each finding really fixed with a test that fails without it
(revert-probe M1 and S2); new regressions from this round only; stored data safe; the pooled numbers in the body follow from the report.
Don't reopen settled calls. ≤ half a page `review.md` on orphan branch `review/duel-detection-simplify-delta`. Commits end with only
`Claude-Session: <your session URL>`. American English.
