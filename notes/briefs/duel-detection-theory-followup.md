# Opening theory: the review's follow-ups (after #1131; Opus, high; targeted, fair play data)

The review of #1131 (`git fetch origin review/duel-detection-theory && git show origin/review/duel-detection-theory:review.md`) found no
blocker; #1131 merges as is and this job does its five findings. Read `CLAUDE.md`, `docs/areas/fairplay.md` and the review. Branch
`claude/duel-detection-theory-2` from `origin/claude/duel-detection-theory` (merge origin/main once #1131 is in).
1. **The hash collision:** the masters cache from #1131 may be gone (its helper's container is archived), so re-crawl the masters
   explorer with `until=<year-month>` pinned and recorded (within its limits: one request at a time, the pause, a minute after a 429;
   it's network-bound, fine on your box), commit the 10,187-ish masters keys gzipped beside the set so it rebuilds exactly, default
   `pack` to 500, and choose the FNV basis (stored in `THEORY_DATA`) so no reachable position outside the set collides (the review's
   closure walk). The review's example line (…6.O-O Nge7 7.Ne5) must come out as not theory.
2. Reproducibility nits (the header's rate, the `.gitignore` comment).
3. `const missing = wanted.size - add.length;` in `fairplay-duel.ts:449`, with a test; and say in the PR to run the admin relevel once
   after deploy (or do it automatically once, if simple).
4. Count the 160-ply cap from the book as before, theory plies left out of the list, with a test.
5. The sim's stream seeds (`Math.imul(seed, K1) ^ Math.imul(shape + 1, K3) ^ Math.imul(idx + 1, K2)`), with a check that no two
   (seed, shape) pairs share a stream. Any sim rerun goes on GitHub Actions (batch.yml if it's on main, else a temporary workflow on
   your branch), never your box.
Typecheck, the theory and duel suites. Push; PR body to `notes/pr-body.md`. Don't open PRs or wait on CI. Commits end with only
`Claude-Session: <your session URL>`. American English. Report in 4 lines.
