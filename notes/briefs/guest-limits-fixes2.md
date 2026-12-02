# Guest limits (#1130): the delta review's two Lows, before merge. Opus, high. About 45 minutes

Read the delta review (`git fetch origin review/guest-limits-delta && git show FETCH_HEAD:review.md`). Branch `claude/guest-limits`
(the PR's; push there). CI is green at f2f8c24e; keep it so.
1. **Nothing shifts (eric.md, a standing rule):** when the server asks the age question on Sign in (a new email or Google account), the
   email boxes make the sign-in box taller and push the guest button down (+86 px at 390, +102 px at 320). Make this view keep Sign in's
   size and place, as Sign up's question already does: the boxes fit inside the same box (the age question's view lays out to fit, or
   the box is sized for its tallest view), no hidden content, no scroll inside unless Sign up's view already does. Extend landing's
   "nothing below moves" check to this view at 390 and 320 (both projects). Don't edit any guard test's existing assertions.
2. **Google's half of the boxes untested:** in `age-gate.test.ts:153`, answer with `{updates: false, offers: true}` and expect the
   href to end `&emails=01`; check it fails with `emails` dropped from `signInWithGoogle(p.next, emails)`, then put it back.
Typecheck; the app units you touched; `landing` and `age-gate` e2e locally, both projects, under the e2e lock. Add the changed checks
(old → new) to `notes/pr-body.md` (take the PR's current body: `gh api repos/ericmueller21k-gif/chessroyale/pulls/1130 --jq .body`).
One still per platform of the Sign in age-question view, on branch `stills/guest-limits-signin`. Don't open PRs or wait on CI.
Commits end with only `Claude-Session: <your session URL>`. American English. Report in 4 lines.
