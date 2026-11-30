# The boss parity files run in chess half 2 (Nov 30, 2026)

Eric, Nov 30: "Yes to all" (the pipeline audit's Q1, a gate edit). `unit` (median 423 s) had become `check`'s long pole; chess half 2
was the shortest (283 s). `boss-kit-parity.test.ts` and `boss-step-answers.test.ts` (about 75 s at the median) move from `unit` to
half 2 (`PARITY` in check.yml; `unit` excludes the same two). Every test still runs on every PR, exactly once. Expected: `check`
about 1 minute faster.
