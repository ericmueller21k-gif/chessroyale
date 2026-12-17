# Judges two accounts can't steer: the audit, one answer never alone, strikes on the record (Dec 3, 2026)

The outside review of Dec 3 (`review/fable-online`, issues 2 and 3). Rule 1 of the computing priorities (never compromise the game) outranks
rule 2 (devices first), and rule 3 sends to our servers "a check that must be beyond any player's reach", so:

- **The audit.** In a public (matchmade) match, `JUDGES.auditShare` 0.2 of the jobs two devices settled together also goes to the engine
  server, and its numbers score the job. Agreed numbers `soloBlame` (50) points or more off it on any move are a failed audit, a strike on
  each (the honest worst measured is 47.5, `reports/judge-determinism.md`). Math: a 2M-node search is about 0.03 cents (engine.md's 1.5
  cents for about 150 searches of a third of that), a 50 v 50 of about 80 rounds makes about 16 audits, about half a cent a match; the audits
  get their own row of the day's budget (`ENGINE_SERVER.auditDailySearches` 1000, at most a third of `ENGINE_DAILY_SEARCHES`), so about 30
  cents a day at most, and verdicts and re-checks keep the rest. A pair lying on 10 jobs is audited at least once 89% of the time.
- **One answer alone** (its partner late or gone) goes to the engine server, and the late answer can still settle it first by matching. I
  picked this over "unvouched" because a lone answer settled 18% of honest jobs (`reports/many-judges.md`): unvouching each would make most
  matches pay as solo. With no engine server the answer stands and the match is unvouched, as engine.md promised. The after-the-fact spot
  check (`spotCheckShare`) is gone: every lone answer is now checked before it's used. The grace went from 150 ms to `graceMs` 1 s (or
  twice the first's time): at 150 ms the sim sent 46 lone checks a match that the late partner then beat, at 1 s none.
- **The sim** (`many-judges.ts`, honest devices, one seed, now a public match): 105 jobs all settled by two devices, 22 audits and 20
  re-checks (42 searches; the host way 30), lock to reveal median 774 ms and 95th 3.8 s (before: 287 ms and 3.3 s, the first answer used
  alone after 150 ms).
- **Strikes reach the account**: each goes on the fair-play record with the match's results (`recordJudgeStrikes`: a watch case by
  "judges", a person looks; never more).
- **Pairs and speed**: last round's partners aren't drawn together again while anyone else can judge, and the draw uses the lobby's own
  measure of each device's time on its jobs (`measuredNps`, the median of its last 7), never its claimed speed.

Where I part from the probe: a lie under 50 points (its 29.2) isn't a failed audit, since honest engines differ that much; it doesn't stand
on an audited job, but on the other 80% it still can, and `auditShare` is the lever. `MODE_RANKS_LIVE.crowd` stays false.
Tests: `judges-audit.test.ts`, `judges.test.ts` (the late judge), `match-end-save.test.ts` (the record).
