# The Crystal Ball after a party reconnect (Opus, medium)

Effort medium: one small message and its client line. Targeted lane. Branch `claude/crystal-reconnect` from origin/main (phase C merged
at c57ba389). Time box about 45 minutes. The finding: the nit in `notes/delta-review-tower-shop-v2-c.md` on `claude/director-notes`.

## The problem
In a party floor, after you pick, a reconnect in the same turn resets `myPick` to null (`packages/app/src/net.ts` `round` message), so
the Crystal Ball row is live again ("Shows the 3 best moves."), but the room still has your pick and refuses the ball
(`packages/server/src/lobby.ts` `useItem`, `doneThisRound`) with no reply. A tap does nothing.

## Do
The review's least-code fix: when the room refuses a party member's Crystal Ball, it answers that player alone
`{ t: "crystal", key, used: false }`, and net.ts says the God King's `ballNo` line ("The Crystal Ball can't be used now."), as solo does.
That covers this case and any other party refusal. A server test (the refusal answered to that player alone, once) and an app test
(the line on `used: false`). Protocol: an optional field on an existing message, not the protocol's core. Update
`docs/areas/battle-tower.md` in a line.

## Rules
`node scripts/impact.mjs` before and `--diff` before pushing. A decision note of about five lines. PR body in `notes/pr-body.md` ON YOUR
BRANCH (at most 40 lines). Commits end only with `Claude-Session: <your session URL>`, no Co-Authored-By. American English. Push, then
stop: the director opens the PR.
