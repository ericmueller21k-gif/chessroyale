# Delta 2 review: #1139 (HunChess AntiCheat) after the delta review's D1-D6. Read-only. Opus, xhigh. About 40 minutes

The delta review (`git fetch origin review/anticheat-unify-delta && git show FETCH_HEAD:review.md`) found D1-D6 at 0e6cf834. The fixes:
`git diff 0e6cf834..c6994276` on `claude/anticheat-unify` (main merged in after: 8d123d9e). The PR body's "Delta review" section
(`gh api repos/ericmueller21k-gif/chessroyale/pulls/1139 --jq .body`). Check each holds with a test that fails without it (revert-probe D1,
D2, D3, D4): D1 the release reads every pool game since pooling (and nothing else got the 30-day cut removed by mistake: the lock keeps
it); D2 the crowd looks once at the first 20 pool matches, a fixed set (no later window can free anyone; the batch numbers in
`reports/fairplay-release.md` follow from the code); D3 no wait and no tell left (any other per-ticket timing, any field that differs for
a pooled ticket in what a client can see); D4 the lock read first. New regressions from this round only. **Also say exactly what
#1143 (Rank Protection, `claude/rank-protection`) must change now** beyond the earlier list (drop `pooledThen` in the crowd's `listOwed`,
the merge conflicts, `closePool` whole): does the crowd's one-look release change who gets paid back?
≤ one page `review.md` on orphan branch `review/anticheat-unify-delta2`. Commits end only with `Claude-Session: <your session URL>`.
American English.
