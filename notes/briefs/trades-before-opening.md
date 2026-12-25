# Trades before the opening: are the rules right for the first weeks?

**Why.** Eric, Dec 25: trading and coin sales are both ON when HunChess opens to the public. `TRADES.enabled` is false today (admins only), so
no player has used it. Before the switch: does the coin and item economy hold when anyone can make an account and trade?

**Read first:** `notes/briefs/rules-common.md`, `docs/decisions/2026-12-16-friend-trades.md`, `docs/decisions/2026-12-17-trade-reversal.md`,
`docs/decisions/2026-12-18-locker-not-tradeable.md`, the trades part of `docs/areas/payments.md`, core `trades.ts`, server `trades.ts`,
`trades-api.ts`, `trade-reversal.ts`. The rules in them that are Eric's stay: propose, don't change.

**The job** (reading, sums and unit tests against a local database; nothing live, no load)
1. A table: every way an item gets into a locker (daily crate, level-up crate, quests, coins earned, coins bought, boss prizes, gifts, trades)
   and whether that copy can be traded, from which day, by which rule. Each row checked against the code, not the notes.
2. What one free account can hand over in its first 3, 7, 14 and 30 days of ordinary play, in items and in what they'd cost in coins. Then the
   same for a person with several accounts. Compare it with what the same items earn us when bought.
3. The holds (`sessionHours`, `wayInDays`, `boughtDays`, `receivedDays`): does each still do what its comment says, for every way of signing up?
   Sign-up is changing (branch `claude/signup-password`, PR #1762): read its account rules and check them too.
4. A bought item that is traded and then its payment is disputed or refunded: what happens to the copy, both players and the coins?
5. What the player sees: every refusal says in plain words why, and when it can be traded.

**Hand in**
- By message to the director ONLY: anything that a player could use against the game today or on opening day, with numbers and a proposed
  setting or rule. None of it goes in a file, a commit, a test name or a PR.
- Clear faults that leave Eric's rules as they are: fix on your branch with a test, neutral words, one PR-body file as rules-common says.
- At most 3 questions for Eric, each one plain sentence with your recommendation.
Full lane if anything changes stored data, money or trades.
