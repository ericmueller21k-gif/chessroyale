# H2: retire or sample the migration checks (Opus, high, about 1 hour)

Eric OK'd this gate edit on Nov 30 ("Yes to all" to the pipeline audit's asks). Read `CLAUDE.md`, `docs/areas/ops.md` ("CI e2e" and the
check lines), `docs/decisions/2026-11-27-kit-side-sample.md` and the audit (branch `claude/director-notes`, `notes/pipeline-audit-2026-11-30.md`,
N1 and H2) first.

**The checks.** Migration checks that compare an old path against its replacement, every battle, on every PR:
- the four layer twins in packages/chess/test: `square-`, `edge-`, `held-`, `shield-layer-twin.test.ts` (chess half 1, or half 2 for
  any not in check.yml's HALF1);
- the two boss parity files in packages/server/test: `boss-kit-parity.test.ts` (with `boss-kit-parity-lib.ts`) and
  `boss-step-answers.test.ts`. PR #1099 (branch `claude/parity-to-half2`) moves these two to chess half 2 (`PARITY` in check.yml).
  Base your branch on it. If it has merged by the time you start, use main instead.

**The job.** For each check, decide on evidence (git log, the code it compares, whether the old path still exists in the game):
1. **Retire** a twin or parity check whose migration is done: the old path it compares against is gone, or the new path is the only
   one the game runs and has its own tests. Delete the test (and its lib if nothing else uses it). Say what still covers that
   behavior.
2. **Sample** what's still mid-migration, the way Nov 27 did for boss-kit-side (`KIT_PAIR_SHARE` / `KIT_PAIR_ROTATE`): a PR plays
   1 in N battles, rotated by the PR number, so N PRs in a row play every one; main plays every battle; known breaks and seeds always
   play. Reuse the same env vars and helper; don't add a second mechanism.

Give the decision note (one file, `docs/decisions/2026-11-30-migration-checks.md`, under about 200 words) a line per file: retired
(and what covers it now) or sampled (N, and when it can retire). Update `docs/areas/ops.md`'s check lines. Measure each changed
job's local vitest time, before and after.

**Lane and budget.** A workflow and test change: `check` plus the PR's e2e run. No sims, no fuzz. Run only the test files you change.
This edits checks: the PR body lists every check removed or sampled (old → new). No guard test in `docs/rules/eric.md` may change; if
one would, stop and report.

**Finish.** Push to branch `claude/migration-checks` at each real step. Write the PR body to `notes/pr-body.md` on your branch (under
40 lines: what changed, player-visible: none, changed checks old → new, local times). Don't open the PR or wait on CI: the director
does. Commits end with only `Claude-Session: <your session URL>`, no model name. American English.
