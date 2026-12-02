# Flake: e2e/crowd.spec.ts:7 ("you went through" false). Opus, high. About 1 h

On #1168's CI (run 46950742676, Dec 2 19:50, runners busy with batch jobs) `crowd.spec.ts:7` failed both tries on the iPhone SE (3rd gen)
context at `:64`: `match.phase.youOut` was true though the test plays the engine's best move every move; the re-run passed. #1168 only
added a CSS class on boss screens, so the cause is elsewhere. The test's own comment says it assumes "You play the engine's best move, so
you go through: nobody's pick scores better than yours". Find why that assumption failed (likely the engine under CPU load: `engineTop`
returning a shallow or partial line, the judge scoring at a different depth, a timeout, the bots' scores set just before; or the browsers'
nice +10 from #1158 slowing the in-page engine) and fix it at the cause: in the test if the test's assumption is wrong, in the game if a
player could really be cut for the best move. Never by widening a timeout or a retry (rules). Read CLAUDE.md, `.claude/LESSONS.md`,
`docs/areas/match.md` (or Crowd's page). Reproduce under load first (`--repeat-each` beside busy loops, the shared lock; or batch.yml on
the runners). Branch `claude/flake-crowd-cut` from main. Push at each real step; `notes/pr-body.md` (targeted; the cause; checks changed old
→ new); four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`. American English.
