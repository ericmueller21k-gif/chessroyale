# Flake: town chat's "a tap on a player's name …" test timed out on main (phone). Opus, high. Fix the cause

On main e293eae6 (run 46798952753, attempt 1, shard 2; job 143180759878:
`gh api repos/ericmueller21k-gif/chessroyale/actions/jobs/143180759878/logs`), `e2e/town-chat.spec.ts:1521` `[phone]` hit its 180 s test
timeout on both tries; a re-run of the shard passed. Try 1 failed at :1603 ("others still see Cy": Bo never saw Cy's second line within
10 s, after the test waited out `TOWN_CHAT.gapMs`); the retry ran out of time at :1589 (Profile). Both had the page answering (not a
hang). The test does a lot in one body (Profile, Mute, Report, a moderator's Remove, Mute's effect) with several players: find where its
time goes on CI (the trace is in the run's artifacts; compare with a passing run's timings) and why Cy's second line didn't reach Bo
(a rate limit, a gap rule, a dropped socket, Remove's side effect on Cy?). If the game can drop or delay a line, that's a product bug:
fix it with a unit test. If the test is just long, split it into focused tests (keeping every check) rather than raising its timeout.
Branch `claude/flake-town-chat-mute` from origin/main. Run the spec 5 times locally on phone under the e2e lock. Typecheck. PR body to
`notes/pr-body.md` (what was wrong, the cause, checks changed old → new; this test guards no eric.md rule unless the file says so).
Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 4 lines.
