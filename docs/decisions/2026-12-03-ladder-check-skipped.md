# The nightly ladder check: not built (Dec 3, 2026)

The brief asked for a nightly check that each 1 v 1 ladder equals its placement plus its games' points, fees and give-backs, if it fit in
about 100 lines. It doesn't, without false alarms:
- Nothing stores the placement ladder (the placing game's row has no points), so the sum has no anchor.
- A dodge's fee lives only in its `ranked_conduct` mark, deleted after `LEAVES.keepDays`.
- A release from the engine pool sets the ladder back to a snapshot, and a guest's sign-in carries a row into an account.
What it needs first: one place that records every ladder move (the game, a dodge, a give-back, a release, a merge) with the ladder after it.
That is the audit's "six writers" clean-up, which the brief left out. A director's call for later.
