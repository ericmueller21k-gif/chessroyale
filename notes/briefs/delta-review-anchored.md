# Delta review: #1157's fix round (f712fdc..516ab5c). Opus, xhigh, read-only. About 30 min

Full lane (fair play). PR #1157, branch `claude/anticheat-anchor-review` (head now 4da7da3f: the fixes plus main merged). The first review:
`git fetch origin review/anticheat-anchored-review:refs/remotes/origin/review/anticheat-anchored-review && git show
origin/review/anticheat-anchored-review:review.md`. The fix round: `git diff f712fdc2..516ab5c4` (S1, S2 with the director's call: pool games
anchored against the pooled record, S3, S4's sim numbers, S5, N1-N5). The PR body says what each finding became.
Check: each finding is really closed (a test that fails without it), S2's new anchoring can't be gamed (climb into the pool, win there,
rating rises) and doesn't lock honest pooled players more (the pool sim's 36.2 per 1,000 pooled, none locked: is that read right?), and
nothing new broke. Probe with unit tests where you doubt; no sims. Write `review.md` on orphan branch `review/anticheat-anchored-delta`:
verdict, Must / Should / Nits with file:line and a failing case. Three-line report. Commits end only with `Claude-Session: <your session URL>`.
