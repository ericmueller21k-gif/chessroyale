# Delta review: boss phase 1 job B fixes (#1083). Opus, xhigh, read-only. About 45 minutes.

xhigh: the request between the server and the host in every online boss battle; this is the full lane's delta re-review.

Read `notes/briefs/rules-common.md`, the first review (`git show origin/claude/boss-phase1b-review:REVIEW.md`) and the PR body (#1083).
Review only `git diff edf143c6 origin/claude/boss-phase1b` (the fix round). For S1, S2 and each nit the fix brief named
(`notes/briefs/boss-phase1b-fixes.md`): fixed, partly, or not, with file:line. Hardest: `canAnswer` in `pickHost`/`hostNow` changes no
host choice when no step is asked (his own move, a lobby with no boss, Squads or any other mode that shares the lobby code); a device
that reconnects mid-step with or without `steps`; the funhouse's `asked`/strikes; `connect`'s new `false` default reaches no real app
connection (every real hello says what it can). The S1 and S2 tests fail before the fix and pass after. Write `DELTA.md` (blockers,
should-fix, nits with file:line and a failing case; Checked) on a new branch `claude/boss-phase1b-delta` from `origin/main`; commit AND
push with `.done` (`git add -f`), check `git ls-remote`, stop. No code fixes, no PRs, no comments. Never name the Hidden Boss. Commits
end ONLY with `Claude-Session:` and your link.
