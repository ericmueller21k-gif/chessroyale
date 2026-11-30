# Follow-ups: fair play's boss guard (after #1088). Opus, xhigh, alone. About 1.5 hours. Full lane (fair play).

xhigh: fair play.

Read `notes/briefs/rules-common.md`, `.claude/agents/fairplay.md`, the delta review (`git show origin/claude/fairplay-boss-guard-delta:DELTA.md`),
#1088's PR body and its decision note. Branch `claude/fairplay-guard-followups` from `origin/main` (#1088 merged). Do:
1. SF1's option (the director's call: adopt): a thin strength (1 to 4 judged matches, no 1 v 1 rating) weighs at `min(1,800, reading + 400)`,
   not 1,800. Paired sim before/after in the PR (the delta's table).
2. N-a: the purge runs first (or in `finally`) and each player's weigh is caught; a test where one weigh throws.
3. N-b: assert the mark's `bossLevel` where a spec already passes move 10 of a Boss alone game.
4. N-c: the policy's line names when each battle was played and, for an unchecked online one, why.
5. N-d: an overturned appeal that takes a case out of the pool starts the closer watch.
6. N-g: the guard's capacity (50 players a run, about 4,800 a day) on `docs/areas/fairplay.md`'s budget line.
7. The pre-existing one: a person's Watch on a pooled case isn't undone by the old pooled evidence (`setCase` and `decided_at`).
Proven by: typecheck; the fair-play, server and core unit tests; `e2e/fairplay.spec.ts`; the sim re-run. A decision note of about five lines.
PR body in `.pr-body.md` (at most 40 lines). Commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments.
Commits end ONLY with `Claude-Session:` and your link.
