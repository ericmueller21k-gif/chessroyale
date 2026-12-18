# The Weekly Cup's delta-review follow-ups (Dec 3, 2026)

The review's F1 to F4 (`REVIEW.md` on `review/events-audit-fixes-delta`), each fixed at its cause. The calls:

- **Rework's proof is its own `event_log` line** (`rework`, its token). `Sql.batch` returns no per-statement changes, and a column would
  be stored data for a marker. Two tests that list the log's lines now include it.
- **A payment no longer bumps the version.** Rework reads the paid rows inside its statements, and its writes to unpaid rows need them held
  or checked and unpaid, so a payment landing mid-rework changes nothing rework decides.
- **A finish a strike interrupted** writes nothing; the clock tries again a minute later.
- **Two strikes of one player at once** both answer OK; the strike and its log line are written once.
