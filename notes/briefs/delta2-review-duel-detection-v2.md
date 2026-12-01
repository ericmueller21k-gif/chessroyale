# Final delta review: 1 v 1 detection (PR #1120 at 8b0f1020908c72e1d01bad4290e977bd690d729e). Read-only. Opus, xhigh

Full lane. The last delta review (`git show origin/review/duel-detection-v2-delta:review.md`, at `90c30388`) found N1-N4, nits, and proposed
the improver/returning change; the fix round's brief is `notes/briefs/duel-detection-v2-fixes2.md` (branch `claude/director-notes`). Read the
PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1120 --jq .body`), then `git diff 90c30388..origin/claude/duel-detection`.

1. N1-N4, the nits, the improver/returning change and the past-range rule: each really fixed, with a test that fails without it
   (revert-probe the two riskiest).
2. New regressions from this round only (the levels, holds, floors, bars; stored data; nothing a player can read).
3. The player-facing Handbook line: true to the code and plain.
Don't reopen settled design calls; note any you'd still question in one line each. Each finding: severity, file:line, the failing case,
a one-line fix. ≤ half a page `review.md`, pushed to orphan branch `review/duel-detection-v2-delta2`. Don't edit the PR's branch.
Commits end with only `Claude-Session: <your session URL>`. Aim for 30-45 minutes.
