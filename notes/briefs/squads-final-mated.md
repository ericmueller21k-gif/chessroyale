# Brief: squads.spec.ts:105 flake, fixed at its cause (Opus, effort medium)

Effort medium: one e2e test's timing, with a clear cause.

**What failed.** PR #1324's e2e run (head d37d94e2, run 47923633111, shard 13, desktop) failed once and passed on its retry:
`e2e/squads.spec.ts:105` "a test lobby straight at the final (SQUADS_TEST)…", at :129
(`expect(tess.clocks.filter((c) => c.key === "r2m0"), why()).toHaveLength(2)`). The test's own diagnostic (added after the same
failure on Nov 26, d68874aa) said: `clocks [null ×8]; lobby results; final show at ply 4, {"winner":0,"points":[1,0],"how":"boards"};
closed false`.

**The likely cause (confirm it):** by the time the test saw board 0 at ply 4, the final had already ENDED: a board won at ply 4 and
the lobby on to its results, so no clock carries the final's key. Tess (`play: true`, no engine) plays random legal moves, so the
other side can mate her in 4 plies (the fool's mate). Check how a final ends on one board's mate (`how: "boards"`) and confirm
the sequence from the code or a reproduction.

**Fix the cause in the test, without weakening what it checks:** the team clocks while the final is live, then "Next round ends it"
with no rewards. Options to weigh: check the clocks as soon as the final's first half is live; make the halves before `nextRound`
unable to end the final (no position where a mate can come yet, for example waiting for fewer plies with the reason written, or Tess
playing moves that can't allow mate, the way H1's `?spare` switch keeps a boss from ending a game early: see
`docs/decisions/` for H1, Dec 7); or something better. Never accept "the final ended on its own" as a pass: the test must still
prove `nextRound` ends a live final. Update the diagnostic comment with the cause.

**Lane:** light (one spec). Run only that test, on desktop and phone, a few times (`--repeat-each 5`). Branch `claude/squads-final-mated`
from origin/main. Push, put the PR body (cause, fix, checks changed old → new) in `notes/pr-body.md` ON YOUR BRANCH, push, and stop.
Don't open a PR. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By. American English.
