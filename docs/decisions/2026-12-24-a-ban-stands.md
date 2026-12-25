# A ban stands whatever arrives at the same moment (Dec 24, 2026)

- **The rule:** only a person changes a banned case. Reports, detection, evasion, the pool, the schedule and the reviewer never do, and a ban's
  file is kept if the player deletes their account at the same moment. A ban works on the first press.
- **One write:** a case and every row that goes with it (its log line, appeals, points owed, pool row, held results, identities) are written in
  one batch by `setCase`. The batch is refused if the case has changed since it was read, and worked out again from what it is now. Two writes
  at the same moment end as one after the other. This replaces a condition on each row, which had to be remembered for every new one.
- **A decision that holds only for the case as it was read** passes it (`seen`): a quiet watch closing, both automatic releases, a report or
  detection raising a case, the reviewer's decisions and a person's Release. If the case has changed, the reviewer and the person are told to
  read it again; an automatic release waits for the next match's read.
- **A decision on an account that has just been deleted** answers "no such player" and sends no email.
- **Tests:** `ban-stands.test.ts`, and one check each in `fairplay-bosses` and `fairplay-duel-detection`, play each pair in random orders
  (`at-once-lib.ts`).
