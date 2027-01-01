# HunChess anti-cheat, version 1 (Eric, Jan 1, 08:50Z)

**STAMPED Jan 1, 2027, 15:20Z: version 1 is main 7d40bb853bfee682c78092ac66182ec42f68fbcc.** All five below are in it, it's live (0 errors), our host's
program runs it. Main's whole run 53151946747: 2,629 passed, 0 failed, 1 retry (the languages guard in Chess Town: a boss spoke in the town chat while
the page was measured; its fix waits for Eric's OK on claude/test-retries-guards). The page: docs/areas/anticheat-v1.md.

His words: "I want something like that's implemented in the game, that is like actually all wired together, that's working, that's combined all of these ideas, that we can kind of put a stamp on it and be like, this is version 1 of our anti-cheat." "We're also just like losing scope." "I don't think we need to worry about weaker engines." "the top 3 strongest moves probably need to be treated the same. I don't want you to like go back and change a bunch of shit."

**What version 1 must do:** a deliberate cheater in 1 v 1 is caught within a few games and moved to the cheater queue with nobody touching anything; an honest player isn't, and gets out by playing if we're wrong.

## In version 1 (the whole list; nothing is added to it)
1. LIVE: one file per player, the 50 v 50 room record, the 1 v 1 review's rules, the way out of the cheater queue (#2015); fair device scores (#2014); the Weekly Cup holds a suspected winner's prize (#2016); reports buy checks; the cheater queue itself.
2. LIVE: the two-game rule with J1's six follow-ups (#2018).
3. LIVE: cheating without an engine (#2017).
3b. **Cheaters who mix the top 3** (added Jan 1, 10:00Z: the proof and the measurement showed the two-game rule catches about half as many by game 2, and hardly any who play only 2nd and 3rd choices; Eric expects exactly these): a second reading beside the rule.
4. **The proof:** the real server, started locally, with made-up accounts that play ranked games from sign-up on: cheaters (best move every time; any of the top 3; only 2nd and 3rd choices) and honest ones. It shows each step happen by itself: noticed after game 1, moved before game 3, paired only with others in the cheater queue, a wrongly moved person getting out, leaderboards without them, nothing a player can read giving it away. It stays as a test.
5. One page, docs/areas/anticheat-v1.md: what it does, step by step, with its numbers and limits.

Stamp: all five in main, main's whole run green, and the numbers told to Eric. Then it's version 1, and its settings are named so.

## Not in version 1 (version 2's list; no work on these before the stamp, except what is already finished)
Squads' second reading (J7) and the 1 v 1 re-score (reviewed and merged right after the stamp, as 1.1); the 3-minute wait for a device that left; weak old engines (dropped: Eric); spikes and part-time engine use; the careful actor's readers, the exam, the practice-game batch; new accounts' full check; the lock's new look ("after caught"); the graph page; the opening check's wider use; the Control Room.

## Right after the stamp (1.1), in this order
1. The review's two leftovers (reports/reviews/2027-01-01-two-game-rule.md on review/duel-pool-rules): the Weekly Cup's sign-off card gives the rule the winner's results from before the Cup (**before the next Cup is signed off**: today it can say "Over the bar" when the live rule doesn't); games played while locked don't raise the bar.
2. The 1 v 1 re-score (claude/anticheat-judges 29e7ca524): a fresh reviewer, then its PR.
3. The 3-minute wait for a device that left.
4. Squads' second reading (J7), by its final table.

(Jan 1, 14:55Z: measured, even games barely help; the work is now a release that reads more of each game, claude/way-out.)
**1.1, first (Jan 1, 12:00Z): a faster way out for honest players.** 22 of 97 are out within 10 pool games, 35 of 86 within 20. Lopsided games give too few counted moves, so pooled players should meet residents near their own rating.
