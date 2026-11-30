# Flake at its cause: boss-powers.spec.ts:379, Boingo's pie (Opus, high, about 45 minutes; boss lane, test or app fix)

Main's full run on 62cdbf9e (Nov 30, run of the `e2e` workflow for that commit; shard job 141790643327, phone) had this test pass only
on its retry, which turns main red (`FLAKY_RED`). First attempt: line 397, `expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play")`
got "results": the match ended inside the test's loop (up to 8 of your quiet moves, `/?debug&clock=60&bossMoves=12&boss=clown&power=pie&laststand=0`)
before a second splat froze a piece.

Read `CLAUDE.md`, `.claude/LESSONS.md`, `docs/areas/bosses.md` (Boingo, the pie) and the test. Get the failing attempt's trace from that
run's `e2e-report` artifact for the shard (`gh api repos/ericmueller21k-gif/chessroyale/actions/runs/<run id>/artifacts`, then the zip's
`archive_download_url`; the run id from `gh api repos/ericmueller21k-gif/chessroyale/actions/jobs/141790643327 --jq .run_id`). Find
why the match ended: the boss mating, a result the debug options allow, `bossMoves=12` running out, a move of the plan that's
illegal or blunders after his throws, the clock. Fix the cause: in the test (its plan, its setup) if the test asked for a game that
can end there; in the app if the game ended when it shouldn't. Never loosen the checks or skip the test. Run it locally on phone
10 times (`--repeat-each 10`), green each time, under the shared e2e lock.

**Lane:** targeted; a test-only fix is light. Push to `claude/flake-pie` at each real step; a short decision note
(`docs/decisions/2026-11-30-flake-pie.md`, about five lines). Write the PR body to `notes/pr-body.md` on your branch (under 30 lines:
the cause, the fix, changed checks old → new, the 10 runs). Don't open the PR or wait on CI. Commits end with only
`Claude-Session: <your session URL>`, no model name. American English.
