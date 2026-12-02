# Delta review: PR #1130's fixes (`82bcf7c0..f2f8c24e`)

Read-only, full lane. **All eight fixes hold. Nothing is High or Medium; there are two Lows.** Locally: `guest-limits.test.ts` 18/18,
server and app typecheck clean, landing's "the email boxes" e2e passes (phone). CI was still running at review time; chess passed.
`f2f8c24e` (the director's) changes only the test: `front-door.spec.ts`'s signed-in Settings sections now include EMAIL before TESTING. That
matches `Settings.tsx`, guards no eric.md rule, and is listed in the PR body.

**Revert probes.** Each one fails the new test. **1:** with the old erase back, "deleting the guest's account doesn't give the day back"
fails. **6:** without `!holds`, "a seated guest back after the XP day turns" fails. **2, server:** with the check's boxes ignored, 3 email
tests fail. **2, app:** with `answerAge` not passing the boxes on, the e2e fails at `landing.spec.ts:345` (the second check has no `emails`).

**What else holds.**
- **US default:** `countryOf` reads `request.cf.country`, which Cloudflare sets, and `index.ts` passes the same request. The `no-store`
  header keeps the config out of any cache. A client can change only its own box.
- **No way around a lock:** `holds` needs a seat that is still in `humans`, and leaving before or during the match removes it, so a
  guest who left can't skip a claim. PATCH `emails` needs `isSignedIn`, and a guest's change is ignored (tested).
- **Stored data:** the schema didn't change. Deleting an account and merging a guest both erase only `u:` rows. NULL reads as no in
  `profile`, the only reader. `setEmailChoices(…, first)` fills only an account with both choices NULL.
- **Words:** the privacy policy's "up to 3 days" (`keepDays` 2, plus 1) matches the purge (`day < xpDayStart − keepDays`, run every 15 min). Items 4, 5, 7 and 8
  read as the review asked.

| Sev | Where | The failing case | Fix |
|-----|-------|------------------|-----|
| Low | `account.ts:498` (Google's half of 2) | No test covers it. `age-gate.test.ts:153` answers without boxes, so with `emails` dropped from `signInWithGoogle(p.next, emails)` every test still passes. No e2e opens `?signin=age-google`. | In that test, call `answerAge(m, y, {updates: false, offers: true})` and expect `href` to end `&emails=01`. |
| Low | `SignIn.tsx:160, 215`; eric.md "nothing shifts" | New this round. When the server asks the age question, the boxes make the sign-in box taller and push the guest button down: +86 px at 390 wide, +102 px at 320 (scratch spec; without the boxes this view matches Sign in at 390). "Nothing below moves" checks only Sign up's question. | Eric names exceptions, so put this one to him in the review note; or keep the box's height for this view. |
