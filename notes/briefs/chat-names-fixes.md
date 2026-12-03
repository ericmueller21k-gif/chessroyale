# Brief: #1211 "Chat and names (2)": the review's fixes

Effort xhigh (what every player may be named; moderation; full lane). Read `notes/briefs/rules-common.md` first.
PR #1211, branch `claude/chat-names` (push there; merge main in if behind, never rebase or force-push). The review: orphan branch
`review/chat-names`, `review.md` (verdict "not yet") and `review-probes.test.ts` (7 tests, all failing on the PR's head).
- Fix **M1** (look-alike capitals beat the staff-word check, and the same hole lets a slur through chat and names) and **M2** (staff tags
  glued on with brackets, "[MOD]Joe") at their cause in `text-filter.ts`, as the review lays out. The probes become real tests.
- Take the **Shoulds** (S1-S6) that are a few lines each; for any you skip, say why in the PR body. Nits only where free.
- Prove it: typecheck, the server and core unit tests, the chat and accounts e2e you touch, locally. CI runs everything (`full-e2e`).
- Push, write the updated PR body to `notes/pr-body-chat-names.md` on `claude/director-notes` (≤ 40 lines), report. Don't open PRs
  or wait on CI. Keep notes/ and .done off your work branch.
