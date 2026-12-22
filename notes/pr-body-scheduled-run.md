The 15-minute scheduled run: every job counts on one count of D1's queries, and no job stops the next. Full lane: fair play.

**Measured first** (`test/scheduled-run.test.ts`: the real `scheduled()` with every job at its most, queries counted as D1 counts them, a batch as one). D1 answers 1,000 an invocation.

| Job | Before | After | | Job | Before | After |
|---|---|---|---|---|---|---|
| alerts | 10 | 10 | | idle guests | 201 | 85 |
| Weekly Cup | 121 | 121 | | boss results guard | 252 | 87 |
| ledger check (once a day) | 421 | 21 | | deep re-check | 219 | 57 |
| refunds, checkouts | 243 | 243 | | 1 v 1 settling | 413 | 141 |
| other cleanups, points back | 69 | 68 | | **the whole run** | **1,949** | **833** |

**What changed**
- One counter (`query-count.ts`). Short jobs first; idle guests, the boss guard, the deep re-check and 1 v 1's settling share what's left of `OPS.schedule.queries` (800) and go on at the next run. In the test nothing waits after a few runs. `settleQueries` is gone.
- The ledger check reads each account in one trip. The points back now come before the shared jobs.
- Each job is a step of its own: one that throws is logged and the rest still run. The tables' check (`ensureSchema`) still stops the run's main chain, as every job there needs it. One failing match, level, 1 v 1 game, refund or Cup clock no longer stops the others.
- A match that throws in the deep re-check counts as a try, so after `failTries` it waits behind the others. Our database being down (overloaded, connection lost) counts against no match.
- `recountDeep` removed: it read only matches from before Nov 15, all past the 30 days a level reads since Dec 15.
- A match's reports are read by its own players (`reports_target`, no new index). The case page reads twice as many of the newest games as before and still shows 30, and its cleared games are bounded by `slow.days`, so its level is detection's.
- The log has one `"ops":"schedule"` line a run, with each job's count.

**The same answers:** two tests check the same players and games with a full and a small count, and get the same flags, pools, levels and stored numbers. One thing can differ: a case's sentence quotes the moves read when it was decided, so it can say 48 where a full count says 60, as `perRun` could already cause.

**No second cron:** fair play's jobs alone can pass 1,000, so it would need the same counter. No D1 schema change.

**Player-visible changes:** none.

**Changed checks, old → new:** two `recountDeep` tests in `fairplay-deep.test.ts` → removed with it. No other check changed. New: 6 in `scheduled-run.test.ts`, 3 in `fairplay-duel-detection.test.ts`. No guard of `docs/rules/eric.md` touched.

**Tests:** the whole server test folder (169 files, 3,049 tests) and the server typecheck pass locally. Each of the 122 server modules loads first without error, the Worker's dry-run build passes, and `e2e/problems.spec.ts` and `e2e/account.spec.ts` pass on the phone (one test is skipped there). The first CI run failed on a circular import between `ledger.ts` and `reads.ts`, now removed. `index.ts` is a shared foundation, so the PR runs the whole e2e suite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvjiHiMvsbQuGMGWer
