# Three tests that needed a second try (Dec 30)

Read `rules-common.md` first. Branch `claude/retries-dec30` off main. For each: read the cause from the run itself (the report artifact
`e2e-report-shard-N`, its `r/data/*.md` = the page at the first failure, the trace of the retry), force it here so the old test or the old
game fails every time, and fix the cause. Say for each whether a player could ever meet it. **Send the director each cause as soon as you
have it** (two pull requests wait for the answer), before writing the fix.

1. `e2e/friends.spec.ts:718`, computer, "50 v 50 Party: Leave while the party you were in is still connecting…": PR #1927's run (head
   2c9408a046dbf1af0d1538973b5435c44580d5db, check run 163228747438). After the second `goto("/?nolanding")` (line 740, the party remembered,
   its socket silent) home's RANKED row never came for minutes. The question that matters: can a player whose remembered party doesn't
   answer be left without home? It may also be the test's own page load. #1927 changes the tower's party, not this one, but shares code.
2. `e2e/landing.spec.ts:982`, line 1034, phone, "Turnstile's check beside a code or a password…": PR #1935's run (head of
   `claude/small-fixes-dec30-2`, check run 163228714321). After the code's refusal the check was asked for, and stayed at opacity 0 for 5 s.
   The page's clock is installed (`page.clock`), so a timer that never ran is one lead; the order of "error-callback", the refusal and
   "before-interactive-callback" another.
3. `e2e/signup.spec.ts:104`, line 160, phone: PR #1935's run (check run 163228714308). `page.reload: net::ERR_ABORTED` right after "Save
   name". Our lead: since #1928 the name window's close calls `history.back()`, which cancels a reload under way (a known lesson). If so the
   test waits until the window has closed and its step is gone; look for the same pattern (close a window, then reload or goto at once) in
   the other specs and give them one shared helper in `e2e/helpers.ts`.

No waits made longer, no test skipped or loosened. `friends`, `landing` and `signup` specs aren't guard files; check any other against
`docs/rules/eric.md` first. Both projects. PR body to `notes/pr-body-retries-dec30.md`, checks old → new.
