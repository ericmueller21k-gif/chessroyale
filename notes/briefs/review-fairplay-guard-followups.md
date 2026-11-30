# Review: fair play's boss guard follow-ups (`claude/fairplay-guard-followups`). Opus, xhigh, read-only, full lane. About 45 minutes.

xhigh: fair play.

Read `notes/briefs/rules-common.md`, the brief it answered (`notes/briefs/fairplay-guard-followups.md`), #1088's delta review
(`git show origin/claude/fairplay-boss-guard-delta:DELTA.md`), the PR body (the PR for `claude/fairplay-guard-followups`) and its decision
note. Review `git diff origin/main...origin/claude/fairplay-guard-followups`. Hardest: `setCase`'s new rule (any move out of the pool but a
ban is a release and a decision, a person's Watch too) changes no other path (detection's and the reviewer's watches, a ban, a Clear of a
case never pooled, appeals); the thin-strength rule (reading + 400, up to 1,800) and its paired sim; the purge in `finally` and a
throwing weigh (no player starved, the failure counted once); the policy's new words true to what's stored. Write `REVIEW.md` (blockers,
should-fix, nits with file:line and a failing case; Checked; Not reached) on a new branch `claude/fairplay-guard-followups-review` from
`origin/main`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. No code fixes, no PRs, no comments. Commits end
ONLY with `Claude-Session:` and your link.
