# Preview pictures go 2 days after their work merges; Ginger's Freeze test (Dec 28, 2026)

Asked whether the helpers' preview pictures can go 2 days after their work merges instead of 7 (his Nov 23 rule), and whether five tests
that guard his rules can be fixed, Eric said yes ("yea do whatever you gotta do").

**Pictures.** `branch-cleanup.yml` deletes a `stills/*` or `claude/*-stills` branch 2 days after the last merged PR that names it, was 7. Why:
the repo is 3.1 GB on GitHub, and each job adds pictures to it. Unchanged: never while an open PR names it, and 30 days for one no PR names.

**Ginger's Freeze** (`e2e/boss-powers.spec.ts`, one of the five; the other four have their own note). No check changed.
- The cause: it needs the freeze on turn 7, so the test's sixth move is one after which it can come. Now and then the boss's answer to the fifth
  left the crowd in check with three moves, none of which would do.
- Now the fifth move is also chosen so that, whatever he answers, such a sixth move exists. In 240 sharp random positions one always did, and finding
  it took under 2 s (the test's clock is 40 s).
- Eric was told it would start from a fixed position. It already starts from the normal one, so the fix is in how the test picks its move; the game has no new switch.
