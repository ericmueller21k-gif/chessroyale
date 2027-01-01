# The opening day limits: today's values and the ranges we may move them in

Kept here at Eric's word (Jan 1, 2027: "I want you to put all that stuff in GitHub"). Written by the ideas helper, Jan 1. Nothing here is live: today's values are in `FAIRPLAY`.
The low end of a range is the risky one: below it honest players get flagged. (j) = judgment only, so a sim at both ends comes first.

**Start with five:** fast.one, fast.two, levels.review, second.review and the crowd's banEvidence.

**1 v 1 (`FAIRPLAY.duel`)**
- fast.one 8: 7 to 11. The highest clean game is 6.4 of 340 people; 11 was the value before December.
- fast.two 11: 9.5 to 15. 15 was the earlier value.
- fast.minCounted 12: 10 to 16 (j)
- levels.review 14: 12 to 20. 20 was the earlier value. One improver of 340 read 16.4 and is over today already.
- levels.watch 10: 8 to 13, always under review (j)
- second.watch 6: 4 to 10. 4 of 4,271 random clean players reached 6.
- second.review 20: 16 to 30. The highest real clean player read 12; at 10 a simulated strong honest model was nearly always reviewed.
- slow.step 0.3: 0.25 to 0.5. 0.15 reviewed one honest improver in 40; 0.5 gives most of the catch back.
- above.review 17 + 2.5: start 15 to 22, step 2 to 3.5 (j)
- above.deep 12 + 1.5: start 11 to 17, step 1.25 to 2.5 (j)
- above.watch 14 + 2: start 12 to 18, step 1.5 to 3, start under review's (j)
- above.drift 0.7 from 2600: 0.5 to 1.0, from 2500 to 2700 (j)

**The crowd (the crowd lane confirms all of these first)**
- levels.watch 3: 2.5 to 5; reviewOne 8: 7 to 12; reviewTwo 12: 11 to 18 (j)
- banEvidence 9: 8 to 14; banOneEvidence 11: 10 to 16; banDeep 0.8: 0.75 to 0.9; banOneDeep 0.9: 0.85 to 0.95; banPerf 2200: 2100 to 2600; banOnePerf 2400: 2300 to 2800; poolStrength 3000: 2900 to 3300 (j)
- score.perfFrom 2600: 2500 to 2800; evidenceMax 14: 12 to 20 (j)
- pool.newHits 2: 2 to 3

**The pool**
- anticheat.lockTimes 2: 1.75 to 2.5. 2 locked 0 of 18,000 simulated honest players; 2.5 is the written fallback.
- anticheat.release.games 10: 7 to 12. 7 sent 111 honest players to a person where 10 sent 59.
- release.maxPerf 2200: 2000 to 2300; release.maxEvidence 4: 2 to 5 (j)

**Bosses**
- edge 700: 600 to 900. The sim's honest players go up to 600.
- tailBar 8: 7 to 12 (j)
