# Merge on the PR's own green (Dec 5, 2026)

Eric, Dec 5, on merges waiting single file for main's full run (about 30 minutes each): "There's got to be a way that you don't have
to single file everything."

- Before: the director merged one PR, waited for main's full run on it to come back green, then merged the next.
- Now: a PR whose own CI run is green with no flaky test merges right away. Each PR's run already tests it against main (GitHub
  tests the PR merged with main), and the PRs run side by side on our runners. Main's run (one at a time; a waiting run replaces an
  older one and covers both) checks the batch. A red main is fixed forward at once or the PR is reverted; while main is red, only
  that fix merges.
- Why it's safe enough: the one case a PR's own run can't see is two PRs that pass alone and break together, which is rare and
  shows on main's next run. Pre-launch, main deploys to Eric alone, so a red main costs a playtest at most. At launch, revisit
  (a merge queue on GitHub does the same with a check before each merge).
