# Review: boss phase 1 job A (#1081, `claude/boss-phase1a`). Opus, xhigh, read-only, full lane. About 1.5 hours.

xhigh: the match runner and every boss's battle steps, online and solo; a bug here breaks a match.

Read `notes/briefs/rules-common.md`, the design (`git show origin/claude/boss-architecture:DESIGN.md`, section 2 a and the phase
1 plan), the PR body (GitHub #1081), `docs/decisions/2026-11-29-boss-steps-as-data.md` and `docs/rules/eric.md`. Review
`git diff origin/main...origin/claude/boss-phase1a`. Hardest, in order:
1. Every old runner method (now an alias of a step) does exactly what it did: same due test, same order of steps within a turn, same
   fallback when no engine answers, same events and moments, same pass guard. Walk each of the 14 step kinds (bounce, lightsout,
   extra, water, slam, hop, tusks, fuse, dodge, funhouse, carrots, repaint, queenlock, rush) old → new. Lobby (`packages/server`),
   host (`net.ts`) and solo still call the old names: check those callers see no change.
2. `nextStep`'s order when two steps are due at once (a boss pair or three on a Battle Tower floor, Hollow's extra move with the dark,
   Dash's Rush with his extra move): the same as the old hand-written order.
3. The trace (`boss-steps-trace.ts`): does it record enough to prove (1) and (2)? What would differ yet hash the same, and which
   steps or paths it never reaches (timed inputs, the no-engine fallback, a step skipped by the pass guard).
4. The tests: no check weaker. `KNOWN_STEPS` → `RUNNER_STEPS`: would it still fail on a step the runner plays but no sheet lists?
   `runBattle`'s one branch keeps every invariant the 14 did. The parity host's new answers match `net.ts` exactly.
5. The sims now play the Rush and every step: any change to their numbers is expected, not a bug, but say so.
Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on a new branch
`claude/boss-phase1a-review` from `origin/main`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. Run any
test you need, but no code fixes, no PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your
link.
