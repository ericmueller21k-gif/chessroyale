# Boss architecture, phase 1, job C: solo on the step API; the runner's aliases go (branch `claude/boss-phase1c`).
# Opus, xhigh, ALONE. Full lane (the `full-e2e` label; an independent review and delta re-reviews). About 4 to 5 hours.

xhigh: solo boss battles and the Battle Tower on every boss; a bug breaks a solo match or splits solo from online.

Read CLAUDE.md, `.claude/LESSONS.md` (the boss stories), `notes/briefs/rules-common.md`, `docs/areas/bosses.md`, the design
(`git show origin/claude/boss-architecture:DESIGN.md`: section 2 (a) and section 3's phase 1, its last job), jobs A's and B's decision
notes (`docs/decisions/2026-11-29-boss-steps-as-data.md` and B's), their PRs (#1081, #1083, merged) and B's reviews (`git show
origin/claude/boss-phase1b-review:REVIEW.md`, `origin/claude/boss-phase1b-delta:DELTA.md`). Branch from `origin/main`.
Build: solo (`packages/app/src/solo.ts` and whatever it calls for boss steps) plays every boss step through `nextStep`, `startStep`,
`playStep`/`applyStep` and `stepShowMs`, naming no step or boss in its chain, its step turns or its played-out rest; then remove every
runner alias no caller uses (job A kept them for B and C). Keep solo's pacing, its moments, Lights out's taps, the Rush's placements, the
Dodge's vote, the dark, Battle Tower floors of several bosses and the kept game (a reload mid-battle) exactly as now.
Carry in: B's review N5 (`playStep` ignores `timed.begun`: land a started timed step's verdict with `applyStep`, or make `playStep`
land it, one way for every driver); B's delta d1 (`bossMissedAll` counts only devices `canAnswer`; `connect` re-picks when the host
can't answer; a lobby test each) and d3 (`scripts/load/record-size.ts` people say `steps: true`).
Proven by: job A's trace (`boss-steps-trace.ts`, sha256 `cf67f2c3ccc33514…` on main) still identical; a before/after of solo itself
(the same idea: record every boss's solo battle on main through the app's solo driver, compare after: a script, its output in the PR);
typecheck; the chess, server and app unit suites; the boss e2e specs `node e2e/ci-select.mjs files <paths>` names, phone and computer,
and the Battle Tower's. Big Boy's bounce and Birdie's train frame by frame before and after (`npm run frames:boss`). Measure: `solo.ts`
lines and the step and boss names left in its chain; `runner.ts` lines after the aliases go. A decision note of about five lines;
`docs/areas/bosses.md` updated. Push work in progress at each real step. PR body in `.pr-body.md` (at most 40 lines: what changed,
player-visible (none), changed checks old → new, the before/after comparisons, lane: full). Commit AND push `.done` (`git add -f`),
check `git ls-remote`, stop. No PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link
(no Co-Authored-By, no model names).
