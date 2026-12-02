# Guest limits: the review's fixes (PR #1130, branch claude/guest-limits). Opus, xhigh. FULL lane

Read `CLAUDE.md`, `docs/rules/writing.md`, the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1130 --jq .body`) and the review
(`git fetch origin review/guest-limits && git show origin/review/guest-limits:review.md`): every fix is in its table with file:line. Work on
`claude/guest-limits` (merge origin/main first). Fix all eight, each with a test where it can fail:
1 (High: deleting a guest account must not free the device's daily 50 v 50: erase only the account's own `u:` rows), 2 (the two boxes
shown with the age question so every new account sees them, sent with the pending sign-in), 3 (box 1 pre-ticked only where
`countryOf(request)` is the US, unticked elsewhere; Canada's CASL and CAN-SPAM's postal-address rule in the decision note), 4 (the
prompt's line: "…and we never email you offers or sponsors' news unless you say yes."), 5 (the privacy line about changing them in
Settings made true), 6 (a reconnect after the XP day turns doesn't claim the new day), 7 (the privacy line names what the table keeps
and "up to 3 days"), 8 (the Handbook's tag-on fragment; `guest-locked` on Open locker). Typecheck, the touched unit suites and e2e specs.
Update `notes/pr-body.md` (changed checks old → new). Push. Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your
session URL>`. American English. Report in 4 lines.
