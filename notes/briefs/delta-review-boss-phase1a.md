# Delta review: boss phase 1 job A fixes (#1081). Opus, xhigh, read-only. About 45 minutes.

xhigh: the match runner and the boss kit; this is the full lane's delta re-review.

Read `notes/briefs/rules-common.md`, the first review (`git show origin/claude/boss-phase1a-review:REVIEW.md`) and the PR body
(#1081). Review only `git diff bc82c314 origin/claude/boss-phase1a` (the fix round). For each should-fix 1-3 and each nit the
brief named (`notes/briefs/boss-phase1a-fixes.md`): fixed, partly, or not, with file:line. Hardest: the stuck-step check can't
fail a real battle that is fine (the Dodge's rounds, Lights out, the Rush, a step that changes the match each time it plays and
then clears); `PASS_KINDS` in `lobby.ts` sends `pass` for exactly what it did before (fusion, carrots, queen lock); the aliases'
new no-ops equal what the old methods did with another boss in focus; nothing the fix round added changes a match (the trace is
still identical; run it if in doubt). Write `DELTA.md` (blockers, should-fix, nits with file:line and a failing case; Checked) on
a new branch `claude/boss-phase1a-delta` from `origin/main`; commit AND push with `.done` (`git add -f`), check `git ls-remote`,
stop. No code fixes, no PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link.
