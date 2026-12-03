# The judges after #1194's review (Dec 3, 2026)

- **M1:** when the engine server can't check a lone answer, the partner keeps its whole window (15 s) to match. Only an answer it never
  matches is used alone, and that board's round then keeps no fair-play evidence. The match stays vouched.
- **Budget:** audits and lone checks get their own third of `ENGINE_DAILY_SEARCHES` (`checksCap`), so solo can't starve them.
- **S1:** every job of a pair of accounts after its first together in a public match is audited (`pairAudits` 2), so a colluding pair's
  lie can stand once a match at most (80% of the time). This needs no calibration. The cost is audits per 80 rounds by honest devices
  judging: 2: 79, 4: 75, 6: 68, 10: 49, 30: 21, 60: 17, 5 computers and 35 phones: 41 (`auditShare` alone: 15). That's up to 2.4 cents and
  a 2 to 3 s wait most rounds in a small lobby.
- **S3:** after no answer, the engine server rests for the judges for 5 minutes (`serverRestMs`). An audit it can't make fails closed:
  the match is `unaudited`, so it pays as a solo game and is unranked, and it keeps its fair-play evidence. Counters: `judges.auditRefused`
  and `lobby.unaudited`.
- **For Eric:** 3,000 (1,000 checks) is fine for playtests. Before launch, set `ENGINE_DAILY_SEARCHES` to about 240 times the public 50 v 50s
  expected a day (100 a day: 24,000, at most about $7 a day). Have the `ops` load test run first, because one `standard-2` serves every
  lobby and its timeouts now make matches pay as solo games.
