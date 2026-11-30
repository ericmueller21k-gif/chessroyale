# Review: a lifted ban closes its appeal; a weigh marks rows read with its verdict (`claude/fairplay-appeal-seen`). Opus, xhigh, read-only, full lane. About 45 minutes.

xhigh: fair play, bans and a one-off repair of stored rows.

Read `notes/briefs/rules-common.md`, the brief it answered (`notes/briefs/fairplay-appeal-and-seen.md`), #1090's review
(`git show origin/claude/fairplay-guard-followups-review:REVIEW.md`: N1, P1), the PR body and its decision note. Review
`git diff origin/main...origin/claude/fairplay-appeal-seen`. Hardest: the one-off repair of old appeal rows (`APPEALS_LIFTED`): which rows
it touches on today's D1, that it runs once and is safe to run twice, that it never closes an appeal of a ban still standing, and what a
player sees or gets emailed because of it (nothing?); `setCase` deciding the open appeal in one batch with the case (every person's
decision that lifts a ban, and only those); a weigh's rows marked read with its verdict (a failure anywhere leaves them unread; rows
that arrived during the weigh stay unread). Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked;
Not reached) on a new branch `claude/fairplay-appeal-seen-review` from `origin/main`; commit AND push with `.done` (`git add -f`), check
`git ls-remote`, stop. No code fixes, no PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
