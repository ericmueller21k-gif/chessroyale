# Independent review: PR #1292, audit job A (rules and money)

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: coins, keys, prizes and the Weekly Cup's places. Time box about 45 minutes.
PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1292, branch `claude/audit-a-rules-money`, head 76354c92.
Its brief: `notes/briefs/audit-job-a.md`; the audit items: `notes/audit-pass3-triage.md`, section A; the PR body `notes/pr-body-audit-a.md`.

## Look hardest at
1. **Item 10, the day streak (core/streak.ts):** misses decided oldest first; `bestStreak` agrees; every day a prize is paid exactly once
   (a ship-day recount can't pay a day twice, can't pay one already paid, and "owed" days pay once); timezone and day-boundary cases.
2. **Item 11, Weekly Cup ties (core/weekly-cup.ts):** the comparator is transitive now; head-to-head only inside a group where all met;
   a shared place's coins split as the code says (rounded up: can the total paid exceed the prize pool, and is that intended?) and each
   tied player gets the secret chest once; the Handbook line matches the code.
3. **Item 8, spends (core/payments.ts and the server's spend guard):** one JSON parameter binds every purchase drawn on; the guard still
   re-checks inside the same statement; no spend can draw more than a purchase holds or go negative under two quick spends; the ledger
   and the static guard still hold; refunds and erase are unaffected.
4. **Item 17, Squads cutoffs:** a move inside a board's own free time is never cut; nothing else about the bank changes; Eric's replay guard
   unchanged.
5. **Item 6:** the helper says it's not real on main. Confirm or refute.

## Output
Write `notes/review-audit-a.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER FIXES /
BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a short
report. Commits end only with a `Claude-Session:` line (no Co-Authored-By).
