# The engine server's daily searches: a launch plan (Dec 18, 2026)

The director asked for the daily search budget's launch plan, with numbers and no setting change: `reports/engine-budget-plan.md`.

**What it found:**

- Money doesn't limit us. Each 1,000 searches a day costs about $1.80 a month of CPU, and the instance's memory (about $41 a month) is
  paid whenever it's awake.
- `engine-1`'s one queue does, at about 1,200 searches an hour. At 1,000 daily players the audits' 1,000 arrive in the first hour of the
  US evening (the UTC day starts at 7 pm Eastern), so it runs at about 131% for about 50 minutes on today's settings.
- When `<day>` runs out, a lobby's close calls get no re-check at all (the host was told to leave them to the server), so strong players
  are cut unfairly about 4.6 times as often. The area page said the host re-checks; it's corrected.

**My calls, as proposals (the money ones are Eric's):**

1. Measure first: yesterday's total on each row and the hour it ran out, in the digest.
2. Pace live audits and lone checks to 70% of an engine in any 5 minutes and replay the rest (full lane). Mend the host's fallback.
3. Raise the cap to 6,000 at launch, after step 2, for about $5.40 a month more.
4. At about 2,000 to 3,000 daily players, move to `standard-3` with two single-thread engines for about $14 a month. Two threads in one
   engine would break the replays' exact match.
5. Raise ops.md's $20 billing alert to about $150 a month.
