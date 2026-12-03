# #1216 fix round: reloads on a page's own address (Dec 3)

Read `notes/briefs/rules-common.md` first. Agent: hub. Effort high. Branch `claude/history-steps` (PR #1216, head 6db42842).
Merge origin/main in first if behind (never rebase or force-push).

#1216 gives each page its own address after a game (so Back returns to the page before). Its e2e run shows the cost: a reload
now happens on `/boss?...` instead of `/`, and the reload paths break.

Failing (phone, both retries), run 47190686658:
1. `e2e/xp.spec.ts:561` "a solo battle left mid-game: the reload's card, 'You have a game in progress', Resume or Forfeit":
   `Home's Boss Battle never came: {"at":"/boss?debug&boss=gingerbread","headings":["Boss Battle"],"cards":[],"phase":null,"loads":2}`.
   After the reload the Boss Battle page shows but without its cards, and the in-progress card never comes.
2. `e2e/xp.spec.ts:663` "a file dropped with no deploy, and its try again too ... the page loads again once, back on Boss Battle,
   and START plays": expected "Defeat", element not found.
3. `e2e/town-leave.spec.ts:243` expects `/`, gets `/boss`. That one is the PR working as designed, but the test guards an Eric rule:
   the director is asking Eric. **Don't edit it** unless the director tells you Eric said yes.

Find the cause: what in the app's first load reads the address (deep links like `?mode=raid`, `/boss`, the resume check, the
dropped-file reload's return) and now takes the page's own address as a deep link, or skips the step that fills Boss Battle's cards
and the resume card. Fix it at the cause, so a reload on any page's own address behaves as a reload on `/` did, apart from the page
shown. Check the other pages that now get their own address (Ladder, Settings, events, the computer's side menu) reload cleanly too.

Checks: run the two xp.spec tests (phone), events.spec:37, home-layout's history check and ranked-1v1.spec:564; a unit test in
front-steps.test.ts for the cause. Push, update notes/pr-body-history-steps.md (pull --rebase first), report to the director
(send_message session_01JuCWRuPpvjpkJLcU3sM3cR). Never commit notes/ on the work branch. Don't wait on CI.
