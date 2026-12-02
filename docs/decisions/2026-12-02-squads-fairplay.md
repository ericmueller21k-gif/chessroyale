# Squads recorded for fair play (Dec 2, 2026)

Eric, Dec 2: "Is there a smart way we can run it on all game modes PvP". Every person's Squads pick is now a `FairMove`, written
with their result and read by 50 v 50's score. No schema change.

Calls made:
- **The judge** is Squads' own device work: the board's top moves (the half's bot work when it has them), then a pick outside
  them scored from the position after it. Only idle devices take it, so the bots never wait.
- **Trust:** the pickers' own parties' devices are never asked, and numbers resting on one of their devices never count, read
  as the job settled. When two other parties' devices are up, both answer. A board no other party could judge isn't asked.
- **No crowd:** teammates see each other's picks. An engine user's 20 counted picks score about 16 (review),
  10 about 7 (watch).
- **Skips:** a Stockfish token's lines (`engineToken`), blocks that took moves away (`power`), a teammate's same pick made first
  (new `teammate`), and admins, whose Cheat lines never reach the server. Squads has no premoves.
- A result waits up to `SQUADS_LOBBY.fairHoldMs` (12 s, three device answers' time) for its person's picks still with the judge,
  so a match's last half goes in with it. No sim: no signal changed.

The review's fixes (same day; `review/anticheat-squads`), with the calls they needed:
- **M1:** a pick outside the top moves with no score of its own is recorded at the top's lowest, a lower bound on its loss.
  When that bound is within `foundLoss` of the best (a flat or short top list), it can't tell a miss from a find, so it's left out.
- **M2:** the pickers on a board are all left out, together: one job serves the whole board. A board where only teammates'
  parties could judge each other is now not asked (two teammates in different parties no longer judge each other's board).
- **m1:** wrong answers to fair play's work count as `fairStrikes`. At `botWork.strikes` they stop only that device's fair work.
- **m2:** a device holding fair work is ranked after the rest *within its tier* (outside the match, in it, the token's squad).
  The tiers come first because they decide whose engine moves which bots, and fair play must never change that.
- **m5:** only accounts are recorded, and a person's picks leave the record once their result is written. Picks judged after
  that go nowhere.
- **The gap left:** someone who resigns before the half they're in is played has that half's pick asked only after their result
  is written, so it's lost: one of the 25 to 35 picks a person makes in a match, and only when they resign mid-half.
