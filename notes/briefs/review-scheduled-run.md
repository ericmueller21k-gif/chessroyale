# Review: the scheduled run on one query count (read-only, Opus high, about 45 minutes)

Branch `claude/scheduled-run` at d5113165c410902908864750817e0e6fec491c83, against main. Body: `notes/pr-body-scheduled-run.md`; its brief:
`notes/briefs/scheduled-run.md`. Full lane: fair play. You are the only reader before it merges: look for what breaks, not for style.

Weigh at least these:
1. **Same answers.** Can any player be flagged, pooled, locked, released or refunded differently from main for the same games, beyond "a run later"?
   The order changed (points back now before fair play's jobs; idle guests after the short ones): does any job read what a later one writes?
2. **Nothing waits forever.** With every backlog full run after run, does each shared job still move, the oldest first? Can one job eat the count each time?
3. **The count is true.** Any query in the run that isn't counted (a batch, a helper with its own db handle, a Durable Object's)? What's left between 800 and 1,000 at the worst?
4. **A step that throws:** is anything half written, then counted as done or as a try? A deep re-check match that throws counts toward `deep.failTries`: can an outage of ours
   push honest matches to the back or past their 30 days?
5. A level that fails to be worked out right after the deep check is only logged, and not tried again until the player's next match: how likely, how bad, and what's the smallest cure?
6. `recountDeep` removed: is it really finished for every row?
7. The case page's change and the reports' query: same rows as before, and on an index?

(Rule changed Jan 1, Eric: everything found goes in a file on GitHub like all other work, numbers and weak spots included. Only passwords, keys and real people's names stay out.)
Send the director (session_01JuCWRvS8s1R844zXALBNfq) a verdict, MERGE or FIX FIRST, with each finding's file:line, how it fails, and its smallest fix.
Then read `notes/briefs/rules-common.md` on this branch and keep to it.
