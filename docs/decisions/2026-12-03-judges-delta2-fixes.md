# The judges after #1194's delta review 2 (Dec 3, 2026)

The review: `review/online-audit-fixes-delta2` (`review.md`, its probes in `probes/`). The director's calls: `notes/briefs/online-fixes-round4.md`
on `claude/director-notes`.

## M1: a pair once unchecked judges no more (rule b)

A marked pair kept judging. While the checks were off (a rest, or a spent day), each later job scored on its numbers alone, and everyone
else's results stood on them. Both proposed rules were measured with the review's probe D1 and its marks bench (`judge-marks-bench.ts`, one
seed, 80 agreed jobs, before S1 below):

| Rule | D1: rounds scored on the pair's lie in one rest | Day spent: players marked, 30 / 60 phones | One blip: 30 / 60 phones |
| --- | --- | --- | --- |
| None (the PR's head) | 8 of 8 | 20 / 20 | 15 / 14 |
| (a) a marked device gets no more jobs | 0 | 30 / 32 | 14 / 14 |
| (b) out at its second unchecked job | 1 | 22 / 22 | 16 / 14 |

(b) passes D1, since the colluding pair is out after the one job, and its spent-day row stays near today's, so it's taken: `JUDGES.uncheckedJobs`
2, counted by account in `JudgesRecord.unchecked`. "Unchecked" means failed closed or owed (S1). An owed audit made takes one off, so an
honest device is out only until its audits are made. With fewer than two devices left, the host scores and the match is unvouched, as
the review said: nobody whose numbers can be checked is left. D1 is now a test, `judges-audit.test.ts`, "D1 (M1)".

## S1: a rest's audits are owed

The review's rest option, about 60 lines in `lobby.ts` with comments (about 40 of code). An audit drawn while the engine server rests, or the
audit that got no answer, is kept as owed (`JudgesRecord.owed`). Once the rest is over it is made (`owed:`, one at a time, on the audits'
row of the day), for blame only, since the job's numbers have already scored. A gross lie is still struck. An owed audit refused for the
day's budget fails closed at once, and one still unmade at the match's end fails closed then (`owedAtEnd`). One asked over a minute ago with
no answer is taken as lost and asked again.

**The claims, corrected.** Round 3's note and the PR body said a blip costs two players. By the review's sim, it marked every pair audited in
the next 5 minutes: about a third of a big lobby's players and all of a small one's. A spent day marks about a third of a big lobby and all
of a small one. With this round's changes, the review's marks sim (its `judge-marks.ts`, with the host answering when too few devices can
judge, then the match ended so owed audits fail closed; 2 seeds, 80 rounds) gives:

| Devices | Day spent (before → now) | One blip, now (a 5-minute rest of ~10 real rounds) |
| --- | --- | --- |
| 6 phones | 6 of 6 → 6 of 6, both matches unvouched | nobody marked; both matches unvouched |
| 10 phones | 10 of 10 → 9.5 of 10, both matches unvouched | nobody marked or unvouched |
| 30 phones | 20 of 30 → 23.5 of 30 | nobody |
| 60 phones | 21 of 60 → 23 of 60 | nobody |
| 5 computers, 35 phones | 18.5 of 40 → 25.5 of 40 | nobody |

(Delta review 3: these fakes answered any number of moves, and the engine container answers 400 to more than 8. Re-run with the shared
fake and that round's split, the spent-day column holds. A blip also unvouched both 10-phone matches, with 13 rounds host-scored, and still
marked nobody. Without the split, one audit over 8 moves cost a healthy server's match what a spent day does:
`2026-12-03-judges-delta3-fixes.md`.)

Before, one blip marked 6 of 6, 9.5 of 10, 14.5 of 30, 13 of 60 and 11 of 40 (the sim's rest spans about 30 of its short jobs; a real one
about 10). In a lobby of about 6 phones, pairs that meet again inside the rest are out until their audits are made, and the host scores a
few rounds, so the match is unvouched. That costs those players what the blip cost them before (all were marked); only a player without a
judging device loses more. (With the sim's longer rest, both 10-phone matches were unvouched too.) An engine server down for a whole
match rests again and again, so its audits stay owed and fail closed at the end: about what a spent day costs.

**For Eric's budget call (a day whose checks are spent):** about three quarters of a 30-phone lobby's players, two fifths of a 60-phone
lobby's, and all of a small lobby's are paid as a solo game and unranked. Nothing in the code fixes this cheaply. The fix is a bigger slice
of the day's searches: the audits' row is a third of `ENGINE_DAILY_SEARCHES` (1,000 of 3,000), a big public 50 v 50 makes 14 to 36 audits,
and each search costs about 0.03 cents, so each 1,000 more audits a day is about 30 cents a day (about $9 a month).

## S2: a dispute with no verdict fails closed for its devices

Where audits are due, `fallback` marks the two judges and the third device (`unaudit`) and the match stays vouched. A friends' lobby, or one
with no engine server set up, is still unvouched. D3 is now a test ("D3 (S2)"). The review's second idea is left as a note: asking the server
for a verdict during a rest whenever it's on, referee or not. Verdicts count on the match's row, so that would cost one 14 s wait a dispute.

## Nits

- **N1:** the S1 test goes through the lobby's own `ranked()` and `humanResults()` (the ranked share set to 0 for the test, never `ranked()`
  replaced), and a new test has a two-of-three job's missed audit mark the two that matched, not the struck one.
- **N2:** "3 to 5.3 for a ring of 5" in settings, the round-3 note and the PR body.
- **N3:** `judges-ring.ts` says it counts draws and marks, never a lie's points or anything timed.
- **N4:** engine.md says a dispute during a rest costs one 14 s wait, about 14 s a round in a 2-device lobby until the griefer is struck out.
- **N5, left:** the internal Handbook's list of what pays as a solo game online leaves out an unchecked judge's result. It's internal only.
- **N6, left:** a judge that resigns with a job open has its result written at once, before a lone-answer mark 15 s later. The same goes for
  an owed audit of a player who leaves. The result is a loss, so the cost is negligible.

## Mutations

17 mutations of this round's changes and the review's two N1 survivors, run on the six touched test files: all caught. Three survived the
first run (an owed audit asked again while one was out, an owed audit's gross lie never struck, a refused owed audit staying owed), and the
tests now cover them.
