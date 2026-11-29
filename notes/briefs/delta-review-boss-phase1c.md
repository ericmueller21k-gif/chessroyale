# Delta review: boss phase 1 job C fixes (#1086). Opus, xhigh, read-only. About 45 minutes.

xhigh: solo boss battles and the Battle Tower; this is the full lane's delta re-review.

Read `notes/briefs/rules-common.md`, the first review (`git show origin/claude/boss-phase1c-review:REVIEW.md`), the fix brief
(`notes/briefs/boss-phase1c-fixes.md`: the director's call that job C changes nothing players see) and the PR body (#1086). Review only
`git diff 9eb6461f origin/claude/boss-phase1c`. Hardest: `thinkHold` gives each step exactly `main`'s thinking (the bounce: every hold
but not Grex's burn; Alfil: his own landing; the rest `bossThinkMs(snap)`), on one boss and on floors of several; the solo trace now
runs each battle on fresh modules: is it still a fair before/after (does it still reach the floors that moved)?; nothing else in
the fix round changes play. Re-run the wide trace if in doubt. For S1, S2 and N1-N3: fixed, partly, or not, with file:line. Write
`DELTA.md` (blockers, should-fix, nits with file:line and a failing case; Checked) on a new branch `claude/boss-phase1c-delta` from
`origin/main`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. No code fixes, no PRs, no comments. Never name
the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link.
