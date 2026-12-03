# Brief: #1204 "Solo pays little": the review's fixes

Effort xhigh (coins, crates, level rewards). Read `notes/briefs/rules-common.md` first (PR body ≤ 40 lines, decision note ≤ 10 lines, area pages ≤ +5 lines).

- PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1204, branch `claude/solo-pay-server-bosses-1` (push there; merge main in if it's behind, never rebase or force-push).
- The review: branch `review/solo-pay-1`, `review.md` (verdict SHIP), with its probes under `probes/`.
- Fix **S1** (a raid with a second account that leaves before move 1 counts as not alone; the PR's own changed test does exactly this, so fix the rule and the test) and **S2** (levels that waited pay out without a cap: one room game paid 20 crates; cap it as the review suggests, or make a call and record it).
- Also take **N1** and **N4** (the card's promise past 20 waiting levels; the Handbook's coins line). N2 is PR 3's; N3 (no e2e for a real coin grant): add one focused check to an existing spec only if it's cheap.
- Prove it: typecheck, the unit tests of the packages you touch, the review's probes turned into real tests where they test S1/S2, and the touched area's e2e locally. CI runs the full suite (the PR has `full-e2e`).
- Then push, update `notes/pr-body-solo-pay-1.md` on `claude/director-notes` (keep it ≤ 40 lines; note what changed since review) and report. Don't open PRs or wait on CI.
