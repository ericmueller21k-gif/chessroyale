# Quick review: the Stranger's farewell (#1079, `claude/stranger-farewell`). Opus, high, read-only. About 30 minutes (boss lane).

Read `notes/briefs/rules-common.md`, the brief (`notes/briefs/stranger-farewell.md`), the PR body and decision note. Review
`git diff origin/main...origin/claude/stranger-farewell`. Hardest: the pending flag (a `farewell:stranger` marker row in `boss_unlocks`):
nothing that reads that table counts the marker as a boss (unlocks, picks, the Boss Battle picker, account merge, the data download,
admin pages); set only on the first win, cleared only once it played to its end; a POST that can't be abused (another boss, another
account). The scene: never blocks the player, never two at once with a floor's walk-in, a reload mid-scene plays it again; the result
sent at once (no GET before settle). Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not
reached) on a new branch `claude/stranger-farewell-review` from `origin/main`; commit AND push with `.done` (`git add -f`), check
`git ls-remote`, stop. No code fixes, no PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
