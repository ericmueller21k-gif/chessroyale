# Delta re-review: PR #1413 fix round (Opus, xhigh, read-only, about 30-40 minutes)

Full lane's delta re-review: check only what the fix round changed, and that each finding is really closed. Branch `claude/boingo-stack`,
fix round = 75342415..8de9119c (git diff 75342415 origin/claude/boingo-stack). Findings and fixes: the PR body's "Independent review and
fix round" section (gh api repos/ericmueller21k-gif/chessroyale/pulls/1413 --jq .body); decision docs/decisions/2026-12-14-boingo-stack-fix-round.md.

Check:
1. H1 closed: can a forged solo result still collect more tower tickets than real play could in the same server time? Try the edges: the
   minGapMs values against the real fastest path (are [3300, 30000] truly lower bounds, so a real fast player is never short-paid?);
   the admin/test-switch lift (who counts as admin: server-side only?); elapsedMs from the server's own fight.startedAt, never a client
   value; retries and resultAgain paying once.
2. M1 closed: a watcher's [] can't be used to drop a real run or to stall; the disconnect path can't judge before a connected player has
   sent; the resend can't double-count.
3. L1/L2/L3 and nits as described; no new regressions in the touched code; American English in new lines.
Report with send_message to the director: "clean" or findings ranked with file:line, a failing case and a fix. Don't push or comment.
