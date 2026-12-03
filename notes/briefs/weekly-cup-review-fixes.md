# Brief: the Weekly Cup's review fixes (#1187)

Model Opus, effort xhigh (stored data, coin prizes, fair play). Work on branch `claude/weekly-tournament` (PR #1187); push at each
real step; don't open PRs or wait on CI. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md,
docs/areas/events.md, docs/decisions/2026-12-03-weekly-cup-build.md. The review: `git show origin/review/weekly-cup:review.md`, probes
under `probes/` on that branch (copy into the package's `test/` to run).

Fix all 5 Musts (M1 disqualifying 1st after others were paid; M2 a short admin prize table stops every payout; M3 a registered
player who missed check-in is never paired; M4 rematches and color rules with 8 players and 7 rounds; M5 the refusal line that tells
a pooled player they're flagged) and all 6 Shoulds (S1-S6; for S6, a ban after payout: build it if small, else say so plainly in
events.md and the PR body as a follow-up). Nits where they're one-liners. Each Must and Should gets a test that fails without its
fix (the probes are a start). M4: if a field of 8 can't hold 7 rounds without rematches, the round count follows the field
(record the rule in a decision note) rather than rematching.
Typecheck, the touched packages' unit tests, e2e/events.spec.ts on both projects. Update events.md and the Handbook text if a rule
changed. Append a "Review fixes" section to the PR body: write it to `notes/pr-body-weekly-cup-fixes.md` on branch
`claude/director-notes` (each finding → what changed; checks changed old → new). Report in 5 lines.
