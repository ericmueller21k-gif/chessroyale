# Brief: #1195's review findings (ranked audit fixes, round 2)

Model Opus, effort xhigh (ranks, fair play, stored data: full lane). Work on `claude/ranked-audit-fixes` (pull first). Push at each real
step; don't open PRs or wait on CI. The review: `git show origin/review/ranked-audit-fixes:review.md`, probes in `probes/` there.
- **M1 (the director's call, Dec 3; record it in docs/decisions/):** the review's option 1. Revert the `residentMeetsPerson` half of
  f47f9c74: resident games stay rated for everyone, as the residents design said, so neither a result card nor a resident's profile tells a
  resident from a person or shows who is pooled. Keep residents out of the ladder and the top tiers' counts (LEFT_OUT). Make the promise
  true by what it says: the area page's rule, the Handbook and the terms' line on bots say that the ranked 1 v 1 queue includes practice
  players we run, which can move your rank like any opponent. Follow docs/rules/writing.md. Why: it's the least code, and it closes every
  tell; the audit's real complaint was the undisclosed part. The probe `resident-profile` becomes a test that mixed opponents show.
- **S1:** store the account's open game in the matchmaker's storage (put on set, read on a miss, delete in forgetPlaying); test the
  eviction probe and the other phases (waiting, versus, vote).
- **S2:** `townSeated(told)`: only town tickets count as told (the narrow fix).
- **S3:** a throwing `townSeated` frees the table; one test, and one for the false branch.
- **S4:** set the socket's hello flag before the first await; the area page and the decision say the per-socket limits arrive with #1194
  (it merges first).
- **S5:** add a daily cap on rank points from all new accounts together (`newAccounts.pointsPerDay` in settings, with the math for the
  number you pick from the PR's table); finding 3 is then closed or say exactly what's left.
- **S6:** adopt `unrated-owed.probe` as a test and add tests that catch the other six survivors. Nit 1 (the replay reads `unrated` from the
  row) and the others where they are a line or two.
Tests: typecheck, server/core unit tests, the probes as tests, the touched e2e. Decision notes about five lines. Append a "Review fixes"
section to `notes/pr-body-ranked-audit.md` on claude/director-notes. Report in 5 lines.
