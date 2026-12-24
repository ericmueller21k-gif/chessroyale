# A ban stands whatever arrives at the same moment

Follows #1815. **Full lane** (fair play, account deletion): a second reader before it merges.

**The rule now**
- Only a person changes a banned case. A ban stands whatever arrives at the same moment, with everything that goes with it: held results, kept identities, opponents' points owed, an open appeal.
- An admin's Ban works on the first press.
- A review stays a review when a watch arrives at the same moment.
- A ban's file is kept if the player deletes their account at the same moment.
- A decision on an account that has just been deleted answers "no such player" and sends no email.

**Where:** `setCase` asks in its own writes, so every caller has it, and now says whether it wrote. `raiseCase` and `decide` read that answer. `deleteAccount` asks in its batch.

**Player-visible changes:** none. No words changed.

**Checks**
- New: `ban-stands.test.ts` (16 tests): each pair of writes in 60 random orders, ending as the ban alone does. 14 of the 16 fail on #1815's code; the other two are pairs that were already right.
- Changed or removed checks: none.
- Ran: typecheck and all of `packages/server` (3,340); the new test also with 1,500 orders a pair. No e2e run locally.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsu6mD2mCozdCymw8S
