# A ban stands whatever arrives at the same moment (Dec 24, 2026)

- **The rule:** only a person changes a banned case. Reports, detection, evasion, the pool, the schedule and the reviewer never do, and a ban's
  file is kept if the player deletes their account at the same moment. A ban works on the first press.
- **Raising never lowers:** a review stays a review when a watch arrives beside it.
- **A decision on an account that has just been deleted** answers "no such player" and sends no email.
- **Where:** `setCase` (fairplay.ts) asks in its own writes, so every caller has it; `deleteAccount` (account-data.ts) asks in its batch.
  `ban-stands.test.ts` plays each pair of writes in random orders.
