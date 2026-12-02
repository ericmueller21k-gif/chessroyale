# AntiCheat, Fable at high: #1157's fix round, then the slow total (Fable 1.1). Full lane. About 3-4 h

Eric, Dec 2 evening: Fable reset, use it; "keep investing in the anti-cheat ... as long as it's continuing to find improvements".
Read CLAUDE.md, `docs/areas/fairplay.md`, your own whole look (`git fetch origin review/fable-anticheat-whole:refs/remotes/origin/review/fable-anticheat-whole
&& git show origin/review/fable-anticheat-whole:review.md`) and #1157's review (`git fetch origin
review/anticheat-anchored-review:refs/remotes/origin/review/anticheat-anchored-review && git show origin/review/anticheat-anchored-review:review.md`).

**Part A, #1157's fix round** (branch `claude/anticheat-anchor-review`, head f712fdc; merge origin/main first). No must. Do S1, S3, S5 and
N1-N5 as the review asks. S2: the director's call is to anchor pool games against the pooled record (`base`), as the sim does; add the
server test that a pooled player whose rating rose gets locked; say it in the decision and fairplay.md (fix the open item's wording). S4:
cut the 103 improvers by climb (350+ in 50), add the steep kind to the pool sim (one batch run on Actions), name the costs the review lists
in the decision; mixed speeds under one rating as an open item unless it's one read. Push; update `notes/pr-body.md` (what each finding
became, checks changed old → new); a three-line report to the director, then go on to Part B.

**Part B, Fable 1.1: the third-of-moves cheater.** Your section 1.1 and "results as evidence" (section 3): a second, slow total over every
game since the last decision, with results as evidence, so engine help on 20-40% of moves is reviewed in reasonable time. Branch
`claude/anticheat-slow-total` from Part A's head. Design it simply (Eric: simple beats flashy; fewer routes to a level, not more: if it can
replace one of the existing routes, do). Measure on real games (the pipeline in `packages/sim/scripts/anticheat-real/`, #1155's privacy
rules: decision `2026-12-02-anticheat-real-games-fixes.md`; batches from a throwaway branch; nothing unsealed committed) and the sims on
GitHub Actions (batch.yml; `docs/areas/ops.md`, "Batch jobs"), never your box. Another helper is running real-games batches at scale
(`claude/anticheat-real-scale`): share the runners, don't take all 40. Report: honest false reviews per 1,000 (random, improvers, new,
prepared) and the catch rate at 20/30/40% of moves within 10/20/30 games, before and after. Ship only if honest players don't pay for it
(say the trade plainly). Tests that fail without it; fairplay.md; a decision note. Push at each real step; `notes/pr-body.md` (full
lane; numbers; checks changed old → new); four-line report. Don't open PRs or wait on CI.

Both: settings in `packages/core/src/settings.ts` only. Commits end only with `Claude-Session: <your session URL>` (no Co-Authored-By).
American English. Players see nothing new.
