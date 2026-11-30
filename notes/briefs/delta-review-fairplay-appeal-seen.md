# Delta review: the appeal fix's review round (`claude/fairplay-appeal-seen`). Opus, xhigh, read-only. About 30 minutes.

xhigh: fair play, bans, a repair of stored rows; the full lane's delta re-review.

Read `notes/briefs/rules-common.md`, the first review (`git show origin/claude/fairplay-appeal-seen-review:REVIEW.md`), the fix brief
(`notes/briefs/fairplay-appeal-seen-fixes.md`) and the branch's `.pr-body.md`. Review only `git diff 584d553f origin/claude/fairplay-appeal-seen`.
For S1, N1, N2, N3, N4: fixed, partly, or not, with file:line. Hardest: the repair's new guard (the review's R3 stays open; nothing else
it used to close now stays open wrongly); the overturn through `setCase` (the reply stored and emailed exactly as before, once; a failed
batch leaves the appeal open and the ban standing; a retry works). Write `DELTA.md` (blockers, should-fix, nits with file:line and a
failing case; Checked) on a new branch `claude/fairplay-appeal-seen-delta` from `origin/main`; commit AND push with `.done` (`git add -f`),
check `git ls-remote`, stop. No code fixes, no PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
