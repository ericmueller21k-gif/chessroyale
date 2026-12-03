# Brief: #1216's red e2e: "Back to the event" lands on home

Model Opus, effort high (navigation logic shared by every screen; targeted lane). Read `notes/briefs/rules-common.md` first.
PR #1216 "One history step per page", branch `claude/history-steps`, head `8aeeec8c` (push there; merge main in if behind, never rebase
or force-push). Its brief: `notes/briefs/history-steps.md`. New: `packages/app/src/front-steps.ts`; App.tsx, PageLayer.tsx changed.

`e2e/events.spec.ts:37` (a small Weekly Cup) failed on phone and desktop, both tries:
https://github.com/ericmueller21k-gif/chessroyale/actions/runs/47182753738/job/144530919814. After the cup game, tapping
"Back to the event" (spec line 81) leaves the page at `/?nolanding&noevents&debug` instead of `/events/<id>`.
1. Find why: the results screen's "Back to the event" (and any other button that goes to a named page after a game: a lobby, a
   profile, the tower) must land on that page, while the new history steps hold for Back and the back gesture. Likely the new step
   logic treats the game as a page and pops past the event, or resets to home on leaving a match.
2. Sweep the other "Back to …" and after-game buttons for the same pattern (grep the app for them) and cover them in one fix.
3. Add the minimum checks: if no existing spec covers another such button, one focused check in an existing spec.
Prove it: events.spec.ts:37 and the history spec you added, phone and desktop; typecheck; app unit tests. Push, add a line to
`notes/pr-body-history-steps.md` on `claude/director-notes` (create it from the PR body if missing), report. Don't open PRs or wait on CI.
