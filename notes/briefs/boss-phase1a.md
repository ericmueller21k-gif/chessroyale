# Boss architecture, phase 1, job A: steps as data in the runner, the kit, the parity test and the sims (branch `claude/boss-phase1a`).
# Opus, xhigh, ALONE. Full lane (the `full-e2e` label; an independent review and delta re-reviews). About 4 to 5 hours.

xhigh: the runner every boss battle plays on, solo and online; a bug breaks a match or makes solo and online disagree.

Read CLAUDE.md, `.claude/LESSONS.md` (the boss stories), `notes/briefs/rules-common.md`, `docs/areas/bosses.md`, the design
(`git show origin/claude/boss-architecture:DESIGN.md`: all of it; this job is section 2 (a) and section 3's phase 1, its first job), and
phase 0's decision note (`docs/decisions/2026-11-29-boss-phase0-hooks.md`, merged). Branch from `origin/main` once phase 0 (#1077) is
merged (check `git log origin/main`).
Build (a) for the runner side only: `BossRules.steps` (when a step comes, whether it's due, `ask`, `answer`, `apply`, whole turn or not,
the pass guard, how long it shows; the three timed ones declare their timeline, inputs and verdict the same way); the runner's
`nextStep()`, `playStep(engines)`, `applyStep(answer)`; every boss's special turn step moved onto it (Big Boy's bounce, Smudgy's repaint,
Chandy's queen lock, and every other the runner, the kit or the sims name by boss today). The kit's driver, `boss-kit-parity.test.ts` and
the sims each get one branch over steps and name no boss. Old runner methods stay as aliases (the lobby, host, protocol and solo move in
jobs B and C). Every step keeps its no-engine fallback.
Proven by: the kit's and the parity test's battles for every boss and seed give the same positions, events and results as before
(record them on main first, compare after: a script, its output in the PR); typecheck; the chess and core unit suites; the boss specs
`node e2e/ci-select.mjs files <paths>` names, phone and computer. Measure what the design measured (a step's wiring: files touched,
`runner.ts` lines). A decision note of about five lines; `docs/areas/bosses.md` updated. Push work in progress at each real step. PR body
in `.pr-body.md` (at most 40 lines: what changed, player-visible (none), changed checks old → new, the before/after battle comparison,
lane: full). Commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Never name the Hidden Boss.
Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
