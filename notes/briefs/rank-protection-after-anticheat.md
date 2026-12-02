# Rank Protection (#1143): fit the final AntiCheat (#1139). Opus, xhigh (rank points, fair play; full lane). About 1 h

Branch `claude/rank-protection` (head e3ee7e8a). #1139 (`claude/anticheat-unify`, head 8d123d9e, main merged in) is in its last short
review and merges next; build on it: `git fetch origin claude/anticheat-unify main && git merge origin/claude/anticheat-unify` (then
origin/main). Read CLAUDE.md, `docs/areas/fairplay.md`, `docs/areas/ranked.md`, and the AntiCheat delta review's "Rank Protection" section:
`git fetch origin review/anticheat-unify-delta && git show FETCH_HEAD:review.md`. Do:
1. **The merge:** conflicts in `fairplay.ts`, `fairplay-pool.ts`, `fairplay-schema.ts` (the same `anticheat_events_user` index twice:
   keep one), two tests and two area pages. Take #1139's `closePool` whole (it already reads the snap inside the batch: your review's 9);
   keep `listOwed` in `setCase`'s update batch.
2. **50 v 50 victims who were pooled at the ban:** drop `pooledThen` from `listOwed`'s crowd statement (keep it for 1 v 1), so a pool
   match's victim released later (the crowd's release is now automatic: one look at their first 20 pool matches) is paid back. Say "a
   release puts their whole rank back" of 1 v 1 only, in the code and the area page. A test that fails without it.
3. **The 100 cap on the placement give-back** (the delta2 review's gap): a test that fails if the cap goes.
4. Re-check the numbers in the PR body still follow (no sim unless something changed; if one is needed, batch.yml on Actions).
Typecheck + the touched packages' tests. Push at each real step. Then update `notes/pr-body.md` (a section "Fitted to the final
AntiCheat", the checks changed old → new) and push; end with a four-line report. If the AntiCheat branch changes again while you work,
merge it again. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`. American English.
