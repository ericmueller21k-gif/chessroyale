# Review: fair play's boss and tower results guard (#1088, `claude/fairplay-boss-guard`). Opus, xhigh, read-only, full lane. About 1.5 hours.

xhigh: fair play and a D1 migration; a slip flags honest players, loses evidence, or breaks an account's data.

Read `notes/briefs/rules-common.md`, the brief it answered (`notes/briefs/fairplay-boss-results-guard.md`: Eric's design), the PR body
(#1088), its decision note, `docs/areas/fairplay.md`, `docs/areas/accounts.md` (deleting and merging an account's data) and the
reports (`reports/boss-guard.md`, `reports/fairplay-release.md`). Review `git diff origin/main...origin/claude/fairplay-boss-guard`.
Hardest, in order:
1. D1: the migration is additive and safe on today's database; every write is where the server takes the result (never the device's word
   for win or loss); a guest's rows move on sign-in, deleting an account removes them (and blanks it as a host); the download of a
   player's data includes them if the others do; indexes fit the schedule's queries; no write in a hot path that could slow a match.
2. The guard's math (`boss-guard.ts`, `FAIRPLAY.bosses`): the chance model, the "1 in 10^8" bar, the 1,800 default with no online
   strength; is the sim's honest model fair (is 0 per 1,000 for players with an online strength believable?); what a cheater who plays
   online at their true strength and uses the engine only in the tower gets past.
3. The way out of the pool: never automatic; "Release?" only from in-pool matches' averages, never after a second pooling; the 30-day
   closer watch re-pools on one match at the bar within one run; a Release by a person still works as before.
4. The digest and the review page: ids and links only (no emails, no player text outside a code block); the new tab's queries bounded.
5. No check weaker; the e2e test real.
Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on a new branch
`claude/fairplay-boss-guard-review` from `origin/main`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. Run any
test you need, but no code fixes, no PRs, no comments. Never name the Hidden Boss in player-facing text. Commits end ONLY with
`Claude-Session:` and your link.
