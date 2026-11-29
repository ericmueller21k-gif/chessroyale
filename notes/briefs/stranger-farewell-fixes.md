# The Stranger's farewell: the review's fixes (#1079, branch `claude/stranger-farewell`). Opus, high. One round, about 1 hour.

high: server-kept state and a scene's timing.

Read CLAUDE.md, `notes/briefs/rules-common.md` and the review (`git show origin/claude/stranger-farewell-review:REVIEW.md`). Work on
`claude/stranger-farewell` (pull; merge `origin/main` in). Fix at the cause, each with a focused check:
1. A hidden tab must never clear the farewell unseen: while `document.hidden` the scene doesn't end (no POST, no notice); when the tab
   shows again it plays from the start. A unit test where it can be; one check in the existing e2e otherwise (hide the page mid-scene).
2. The data download: `unlocked` without markers, the farewell as its own field (e.g. `farewellSeen: [{boss, at}]`); a few words in the
   privacy line (`Legal.tsx`) and the account-data comment. Server unit test.
3. Party floors: the notice never sits over a party's walk-in: close it as the floor room changes, or hold the party walk-in until it's
   closed, as solo does (your call, one line in the decision note).
Nits: the solo GET alongside the room's load (or the party path's last read reused); one clause on a failed POST in the area page; the
`?farewell=1` line in ops.md says the notice shows even unlocked. Typecheck, the unit tests you touched, `e2e/stranger.spec.ts`'s farewell
test (phone). Update `.pr-body.md` (at most 40 lines; changed checks old → new). Commit AND push `.done2` (`git add -f`), check `git
ls-remote`, stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
