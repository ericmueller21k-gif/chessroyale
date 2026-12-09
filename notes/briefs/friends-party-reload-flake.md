# Brief: the friends party-reload flake (Dec 9)

Eric's standing rule (Nov 13): "Fix the cause, not add a checker." CLAUDE.md: "a flake is fixed at its cause, never hidden."

**What happened.** On PR #1347's full run (run 48355685225, head f31c0f7f; that PR only moved room code in packages/app/src/town/shops),
`e2e/friends.spec.ts:399` ("50 v 50 Party reloads ... Leave hands the lead on", project phone) failed once and passed on its retry:

    friends.spec.ts:452  expect.poll(() => lobbyOf(bo.page)).toBe(lobby)   Expected: "3DJWJ"  Received: undefined

That's step (b): Bo reloads while inside the party's lobby and should come back in the same lobby. The first time it has shown in any
run the director has recorded. Main is at 7990144 (the #1347 merge); its full run may show it again.

**The job.** Find out why Bo's app sometimes isn't back in the lobby after that reload (or not within the poll's window), and fix the
cause: in the app or server if a real player could hit it (a reload in a party lobby that drops you out is a real bug), or in the test
if it is the test's own timing (e.g. the 70 s `partyfill` window, the 21 s wait, the poll's timeout). Prove it from evidence: the
run's trace (download the run's artifacts with `gh api`), the code path (`packages/app/src/net.ts`, the front door's party code,
`packages/server/src/*party*`/lobby), and a local repro if one is cheap. Never retry-wrap, lengthen a timeout without a measured reason,
skip or quarantine. Area page: `docs/areas/matchmaking.md` (and friends/social's). Run `node scripts/impact.mjs` before and `--diff`
before pushing.

**Lane:** targeted. Locally run only friends.spec.ts:399 (repeat it, e.g. `--repeat-each 10`, under the shared e2e lock) plus the
unit tests of packages you touch. A decision note of about five lines in `docs/decisions/` names the cause.

**Deliver.** Branch `claude/fix-friends-party-reload` from main, pushed. Then send_message the director (@parent): the cause in 2-3
lines, the head SHA, and a short PR body (what changed, player-visible changes, changed checks old -> new). Don't open the PR.
Commits end only with the Claude-Session line (no Co-Authored-By). American English.
