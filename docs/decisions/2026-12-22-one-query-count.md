# The 15-minute run: one count of D1's queries (Dec 22, 2026)

The server hunt found that a run with every job full made 1,949 D1 queries, and D1 answers 1,000. Every job now counts on one counter,
and a run stops starting work at 800 (`OPS.schedule`). **Calls:**

- Short jobs first; idle guests and fair play's three share what's left, about a quarter or more each, and go on at the next run.
- No second cron: fair play's jobs alone can pass 1,000, so it would need the same counter.
- The deep re-check stops between matches, never inside one, so a small share changes when an answer comes and not the answer.
- One job's or player's failure is logged and the others go on. `recountDeep` is done and removed.
