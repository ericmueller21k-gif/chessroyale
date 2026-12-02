# Delta review: Rank Protection's fixes (#1143, `94d5f270..56d29f5f`), Dec 2

Read-only, full lane. Revert-probes ran in a detached worktree (none pushed). All ten findings are addressed, and each probed fix has a
test that fails without it: 1 (the slimming back to a delete: 2 tests fail), 2 (the share, the party filter, the key without the banned
player: 3, 1 and 1), 3 (the floor in `rankedGame`, in `modeMatch`: 2 and 1), 6 (the nonce gate, `paid_at IS NULL`, or both: the
stale-run test each time) and 4 (1). Every fair-play reader of `ranked_1v1_games` holds with slim rows: the case page filters
`moves != ''`, the level needs `checked`, the settle, wait and pricing queues are cleared, and `decisionTop` now reads the real first game
after a decision, as its comment says. The privacy line is true for a live account. The 50 v 50 share is the integer ceil it claims; in
a full lobby it pays 1 RP to each player behind (the pair's real cost is under half a point), so it can't be farmed. The party filter
compares the lobby's own party key. The sim's report reproduces byte for byte from `56d29f5f` (240 h, 13 s locally). Two things need work:

1. **Medium: a deleted account's side of its slim games is kept forever.** `rankedErase` renames the player "deleted" and nothing deletes
   a game any more, so the row keeps their hidden rating (`pre`), their rank points, the exact times and the opponent's id indefinitely
   (30 days before this PR). The results' erase strips exactly these (the rating, `rp`, the time to the day), and the policy says the
   ranks go. No give-back needs them: a deleted account is never paid, and a kept case lists its opponents at erase. Fix: when a game
   with a "deleted" side is slimmed, and in `rankedErase` for the account's games already slim, clear that side's points and its part of
   `pre` (or delete the row, as before).
2. **Low: the flat 50 can be farmed with a much stronger partner.** With core's `rankedGame`, five placements lost to a 2300 cheater
   place a 1500 newcomer 60 lower than scoring as expected, and give back 250: +190 (a 2100 partner: +110; a 1900: −15). New meets new
   pairs them within seconds (a 350-deviation newcomer's range is 750 plus 10 a second), and the sim bans a cheater after 15 games: up to
   three farm accounts each. The catch-up (at most −10 a game) wears it off, and on average 50 is right (the sim's busy run: median
   expected score 0.15 in a placement lost to a cheater), so the risk is the strong-partner tail. Fix: give back `round(4 × 50 × E)`, at
   most 100, with E from the game's `pre`. It tracks the measured cost: 101 at even, 45 at E 0.17, 4 at E 0.01. If D1 lacks `pow`, use
   bands of the rating gap.

Nits: the run-size note says about 160 statements a run; with the re-listing (up to 50 bans, 2 statements each) it's up to about 260,
still well under 1,000. The PR body's "No searches gave up more often" is off by a hair: in the quiet queue, new accounts 0.9% → 1.0%.
