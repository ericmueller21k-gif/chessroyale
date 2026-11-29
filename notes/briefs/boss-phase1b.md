# Boss architecture, phase 1, job B: the lobby, the host and the protocol on the step API (branch `claude/boss-phase1b`).
# Opus, xhigh, ALONE. Full lane (the `full-e2e` label; an independent review and delta re-reviews). About 4 to 5 hours.

xhigh: the request between the server and the host device in every online boss battle; a bug stalls or breaks a live match.

Read CLAUDE.md, `.claude/LESSONS.md` (the boss stories), `notes/briefs/rules-common.md`, `docs/areas/bosses.md`, the design
(`git show origin/claude/boss-architecture:DESIGN.md`: section 2 (a) and section 3's phase 1, its second job), job A's decision note
(`docs/decisions/2026-11-29-boss-steps-as-data.md`), its PR (#1081, merged) and both reviews (`git show
origin/claude/boss-phase1a-review:REVIEW.md`, `origin/claude/boss-phase1a-delta:DELTA.md`). Branch from `origin/main`.
Build: the lobby (`packages/server/src/lobby.ts` and `src/bosses/*`) asks for and lands every boss step through `nextStep`, `stepAsk`,
`startStep`, `applyStep` and `stepShowMs`, with no step or boss named in its chain, its request builders or its landings; the protocol's
boss step request and answer become one generic shape (kind, the sheet's `ask`, `pass` from the sheet's `passGuard`); the host
(`packages/app/src/net.ts`) answers any step with the sheet's `answer`, naming no step. Keep the no-engine fallback, the pass guard's
wait and every timer exactly as now. Remove the runner aliases only the lobby and the host used; solo's stay for job C. A page left open
across a deploy is an old host: check how the protocol handles that today and keep it at least as safe (say what you found).
Carry in from job A's reviews: before moving the host, a parity check that each sheet's `answer` equals `net.ts`'s handler for every
request (commit it); `lobby.ts`'s `extraMoveKind()` read after the refocus (time by the step's own `moment`); `darkForcedDue` by
`sideOwner("dark")` with the dark's own `due`; the parity host's `pigTurn` seed with the `legs` `net.ts` sends; the kit's stuck check
compares whose step as well as its kind (`last.step === step.step`); one clause on the area page's steps line ("one play a turn per
kind; a step with rounds is `timed`").
Proven by: job A's trace (`boss-steps-trace.ts`, sha256 `cf67f2c3ccc33514…` on main) still identical, or each difference explained by a
carried-in fix; the server's lobby tests on every boss; typecheck; the chess, server and app unit suites; the boss e2e specs
`node e2e/ci-select.mjs files <paths>` names, phone and computer (two-player online battles included). Measure: `lobby.ts` lines and the
names of steps or bosses left in the lobby's chain and in `net.ts`'s boss handlers, before and after. A decision note of about five
lines; `docs/areas/bosses.md` updated. Push work in progress at each real step. PR body in `.pr-body.md` (at most 40 lines: what
changed, player-visible (none), changed checks old → new, the before/after comparison, lane: full). Commit AND push `.done`
(`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:`
and your link (no Co-Authored-By, no model names).
