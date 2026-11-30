# Bosses: retire the 37 step aliases (Opus, xhigh, alone; boss lane; about 1.5 hours)

**Why.** Phase 1 (jobs A, B, C; `docs/decisions/2026-11-29-boss-steps-as-data.md`, `-boss-steps-solo.md`) put each boss's turn steps
on his sheet (`BossRules.steps`), played by the runner's `nextStep` / `playStep` / `applyStep` (+ `stepAsk`, `startStep`, `begunStep`).
The game, the kit, the parity battles and the sims use them. 37 old per-boss methods stay as **aliases** for rules unit tests and
`boss-sim`: they skip the sheet's order, `asBoss`, `stepDone` and the due check, so those tests and sims exercise a path no player
takes. Read `CLAUDE.md`, `.claude/LESSONS.md`, `docs/areas/bosses.md` (the step API), both decisions above, and the runner
(`packages/chess/src/runner.ts`) where the aliases live.

**The job.** Move every caller of an alias (packages/chess/test, packages/server/test, packages/sim, scripts) onto the step API, so
each test reaches its step the way a match does (its sheet's order, `asBoss`, the due check). Then delete the aliases. Where a test
relied on calling a step out of order or when it isn't due, set the position up so the step is due (the test still checks the same
thing); if a check can only be made out of order, say so and keep that one test on a test-only helper, named as such. Keep
`finishRush`'s `only` behavior. Nothing a player sees changes.

**Prove it.** The typecheck; packages/chess's and packages/server's unit tests; the boss kit (`boss-kit.test.ts`, `boss-kit-side`,
the parity battles: `KIT_PAIR_SHARE` unset, all battles, once); `boss-steps-trace.ts` replayed before and after: identical; one
`boss-sim` run at one setting, before and after, the same numbers. No fuzz, no e2e beyond what CI runs.

**Lane:** boss lane (targeted + the kit), xhigh. The PR body lists every test whose setup changed (old → new) and confirms no
expectation was loosened; no guard test in `docs/rules/eric.md` may change (stop and report if one would). Decision note
`docs/decisions/2026-11-30-boss-aliases.md` (under about 150 words); `docs/areas/bosses.md` loses its alias lines.

**Finish.** Push to `claude/boss-aliases` at each real step. PR body to `notes/pr-body.md` on your branch (under 40 lines). Don't
open the PR or wait on CI. Commits end with only `Claude-Session: <your session URL>`, no model name. American English. Never name
the Hidden Boss in anything you write.
