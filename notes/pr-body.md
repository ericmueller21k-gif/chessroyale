## The migration checks: retired or sampled (the pipeline audit's H2; Eric's OK, Nov 30)

Based on #1099 (the parity files to chess half 2). Decision: `docs/decisions/2026-11-30-migration-checks.md`.

**What changed**
- The four layer twins are deleted: the old rules they froze inside the test left the game on Nov 18 (`crossesCut`, `sawStops`,
  `takesShield`, `pawnOnGold`, …), and the design gave each twin "its life only". `board-layer.test.ts`, each boss's own tests,
  the boss kit, `boss-kit-side` and `boss-smoke` cover the layer.
- `boss-step-answers.test.ts` is folded into `boss-kit-parity.test.ts`: it replayed the parity battles' online half; its step check
  now runs inside those battles (`stepCheck`), its "every step kind asked" on main's full run, its timed-steps test beside them.
- The parity battles are sampled on PRs with Nov 27's mechanism (`KIT_PAIR_SHARE=4`, `KIT_PAIR_ROTATE`; `pairInSample` moved to
  `boss-kit-lib.ts`, shared by both files). Main plays every battle; the four switched-on cases always play.
- `check.yml`: HALF1 loses the three twins; `PARITY` and the unit job's exclude name one file.
- `packages/server/src/bosses/index.ts`: a comment's pointer to the deleted file (this one line pulls the boss specs into the e2e run).
- Area pages: ops (check lines), bosses, battle tower.

**Player-visible:** none.

**Changed checks (old → new)**
- `square-layer-twin.test.ts` (5 tests), `edge-` (3), `held-` (5), `shield-` (2): every PR and main → removed.
- `boss-step-answers.test.ts` "every step asked in the parity battles": its own replay → `stepCheck` inside each parity battle;
  the kinds-seen assertion → `boss-kit-parity.test.ts`, main only (skipped on a sampled PR).
- `boss-step-answers.test.ts` "every timed step on a sheet starts from the server's list" → `boss-kit-parity.test.ts`, unchanged.
- `boss-kit-parity.test.ts` one-boss battles and sides: every battle on every PR → 1 in 4 on a PR (rotated), every one on main.
- No guard test in `docs/rules/eric.md` changed.

**Local vitest (this container, 4 cores)**
- The twins: 257 s of test time (102 s wall) → 0.
- Parity + step answers: 71 s test time (48 s wall) → 45 s on main (all checks kept), 14 s on a PR.
- `chess` as a PR runs it (`KIT_PAIR_SHARE=4`): half 1 260 s wall (713 s test time) → 229 s (489 s); half 2 272 s (744 s) → 243 s (665 s).
  Half 1's wall is now set by `boss-kit-side` alone; the halves stay about even, so HALF1 is not rebalanced.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrySfxzuRj2emgqMiz
