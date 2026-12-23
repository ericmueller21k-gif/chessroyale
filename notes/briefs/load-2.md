# Load, part 2: 1,000 people at once (Dec 23; branch `claude/load-2`)

The last test on staging (Dec 17, `reports/load/staging-1000-dec.md`): 1,000 people in a minute, 677 failed, the database overloaded. Since then #1505 and the Dec 21 and 22 read fixes (`arrival-reads`, `session-read-once`) are in. **Staging needs Eric's yes: this job is local only.**
1. Count again what one arrival costs today, statement by statement: a new player, a returning one, one coming back to a match. The new features added reads: champions, capsules, tutorials, tester marks, Auto Chess.
2. Fix the biggest, in order, on your branch: one read where there are several, nothing read that isn't shown, and an overload that answers "busy, trying again" and gets the player in rather than an error.
3. A guard: a test that counts the statements of an arrival and fails when a change adds one.
4. A script ready for the staging run, with its cost, for the day Eric says yes.
Accounts and stored data: the full lane, with a review. Say which screens could show older data because of a fix.
