# The 15-minute scheduled run: one query counter, and no step stops the next (Opus, high; full lane)

Read first: `notes/briefs/rules-common.md` (branch claude/director-notes), CLAUDE.md, `docs/areas/ops.md`, `docs/areas/fairplay.md`,
`.claude/LESSONS.md`, and `notes/hunt/RESULT.md` items 9, 10 and 11. Branch: `claude/scheduled-run`, from main (#1632 and #1637 are in).

One commit each, in this order:
1. **Measure first.** Count the D1 queries of one scheduled run at its worst, with the test database counting them, job by job. Counted from
   the code only, it is about 1,200 against the 1,000 allowed (boss guard 302, deep 323, 1 v 1 settling 440, cleanups 35, ledger 50, alerts 20,
   points back 7, cup 5; rare extras about 750). Put the measured table in the PR body.
2. **One counter for the whole run.** Every job of the run draws on one shared count, held well under the limit; the short jobs that must
   happen (ledger check, alerts, cleanups) run first or have their share kept; the batch jobs (boss guard, deep, 1 v 1 settling) take what's
   left and go on at the next run, the oldest first, so nothing waits forever. Reuse the counting that is there; the numbers go in
   `settings.ts`. If the measured worst case shows that a second cron for fair play is simpler and safer, say so to the director before building it.
3. **Item 9:** a step that throws is caught and logged, and the jobs after it still run; one player's failure doesn't stop the others.
4. **Item 10:** remove the finished catch-up (`recountDeep`), its tests and its line in the area page. If you can't tell from the code that nothing
   is left to catch up, leave it and say so.
5. **Item 11:** a match's reports are looked up by its own players. Plus two small points of #1632's review: `fairplay-duel.ts` about line 1443 takes
   60 rows and shows 30, and the half it keeps is bounded by `slow.days`.

Not in this job: item 12. No D1 schema change, no change to who is flagged, held, locked or released: a result that would differ from today's
for the same games is a bug, except that some work now comes a run later. Prove it with a test that settles the same games with a full and with a
small count and gets the same answers.
The repo is public: if you find a way to cheat that works today, tell the director by message only, never in a file, commit or PR.
Never touch Cloudflare, staging or production.

Deliver: push, then send the director the sha and `notes/pr-body-scheduled-run.md` (at most 40 lines) on claude/director-notes. No PR. A fresh
reviewer reads it before it merges.
