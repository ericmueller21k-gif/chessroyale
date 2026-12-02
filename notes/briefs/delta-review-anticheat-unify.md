# Delta review: #1139 (HunChess AntiCheat) after its review fixes. Read-only. Opus, xhigh. About 75 minutes

The review (`git fetch origin review/anticheat-unify && git show FETCH_HEAD:review.md`) found M1-M3, m1-m6, nits and the design gap at
ae8f0694. The fixes are `git diff ae8f0694..0e6cf834` on `claude/anticheat-unify` (main merged in on the way; PR body:
`gh api repos/ericmueller21k-gif/chessroyale/pulls/1139 --jq .body`; brief `notes/briefs/anticheat-unify-fixes.md` on
`claude/director-notes`). Check: each finding fixed with a test that fails without it (revert-probe M1, M2, M3 and m1); the pool's `mode`
column (migration, download, deleting, rows from before Dec 2 going to a person); the crowd's automatic release (`looksHuman`) can't free
an engine user the 50 v 50 sim says it shouldn't; the 2-8 s resident wait leaves no tell (compare with the normal queue's waits); a locked
player's device still asked, its answer dropped, nothing else visible; **Rank Protection (#1143, `claude/rank-protection`, not merged):
the PR now writes no `confirmed` event at a ban. Does #1143 still pay a banned pooled player's victims (pool games and normal games)?
Name exactly what #1143 must change, if anything.** The new pool numbers (`reports/anticheat-pool.md`, "Rerun with real games' length";
`reports/duel-short-games.md`) follow from the code. New regressions from this round only. ≤ one page `review.md` on orphan branch
`review/anticheat-unify-delta`. Commits end with only `Claude-Session: <your session URL>`. American English.
