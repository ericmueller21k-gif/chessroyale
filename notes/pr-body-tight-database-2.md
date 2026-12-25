# A ban stands whatever arrives at the same moment

Follows #1815. **Full lane** (fair play, account deletion): a second reader before it merges.

**The rules now**
- Only a person changes a banned case, and an admin's Ban works on the first press.
- Two writes to one case at the same moment end as one after the other, with every row that goes with the case: its log, held results, kept identities, points owed, appeal and pool row.
- A review isn't lowered or closed by a watch, a closing or an automatic release that arrives at the same moment.
- A ban's file is kept if the player deletes their account at the same moment.
- A decision on an account that has just been deleted answers "no such player" and sends no email.

**How:** `setCase` writes the case and its rows in one batch, refused if the case has changed since it was read, then worked out again. A decision that holds only for the case as it was read passes that case. `deleteAccount` asks in its batch too.

**Player-visible changes:** none. Admins and the reviewer get one new answer when a case changes as they decide: "this case has just changed: read it again, then decide".

**Merge note:** Sign-up (#1762) conflicts in the import lines of `fairplay.ts`: keep both changes (`pooledAgain`, `ratingAgain` and `guardRefused` in, `markAgeOk` and `refreshRating` out).

**Checks**
- New: `ban-stands.test.ts` (24 tests), and one test each in `fairplay-bosses` and `fairplay-duel-detection`: each pair of writes in 60 random orders. 14 of the first 16 fail on #1815's code, the six added with the single batch fail without it, and so do the last four without the commit on sign-ins.
- Changed or removed checks: none.
- Ran: typecheck, all of `packages/server` (3,758) on the current main. `app`, `core`, `anticheat` and `sim` (5,748) and 120 account hunt seeds passed before the last two commits and before main was merged in. No e2e run locally.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsu6mD2mCozdCymw8S
