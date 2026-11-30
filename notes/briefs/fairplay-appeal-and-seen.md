# Fair play: a lifted ban closes its appeal; a weigh marks rows read only once its verdict is written (branch `claude/fairplay-appeal-seen`).
# Opus, xhigh, alone. Full lane (fair play: `full-e2e`, an independent review). About 1 hour.

xhigh: fair play and bans.

Read `notes/briefs/rules-common.md`, `.claude/agents/fairplay.md` and #1090's review (`git show origin/claude/fairplay-guard-followups-review:REVIEW.md`:
N1 and P1). Branch from `origin/main` (#1090 merged). Do:
1. P1, at the cause: a person's decision that lifts a ban (Clear, Watch, Review on a banned case) closes its open appeal, as decided with
   that reason. Then a new ban can be appealed, `purgeEvidence` lets the evidence go on time, and overturning an old appeal can't lift a
   new ban or email "lifted" twice. A test for each of the review's three failing cases.
2. N1: `weighPlayer` marks the rows read after the flag is written (or in one batch with it); a test where the flag's write fails once:
   the next healthy run weighs the player again and flags them.
Proven by: typecheck; the fair-play and server unit tests; `e2e/fairplay.spec.ts`. A decision note of about five lines; `docs/areas/fairplay.md`
if a rule changes. PR body in `.pr-body.md` (at most 40 lines). Commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No PRs,
no comments. Commits end ONLY with `Claude-Session:` and your link.
