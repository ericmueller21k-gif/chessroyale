Weekly Cup: the delta review's follow-ups F1 to F4

The four minor findings of #1202's delta review (`REVIEW.md` on `review/events-audit-fixes-delta`), each fixed at its cause:

- **F1, a ban during the finish.** A strike and its undo now bump `events.version` in one batch with the change and its log line.
  `finishEvent` writes only on the version it read (and its prize INSERT refuses a struck player too); interrupted, it writes nothing and
  the clock finishes it on its next step. Backstop: a sign-off also reworks when a struck player still has a place.
- **F2, a check that throws.** `asked_at` is written before the deep check, so the hold counts from the first try, not the event's end.
- **F3, rework's false misses.** Rework proves its batch applied by its own `event_log` line (`rework`, its token) instead of
  `version === token`. `disqualifyBanned` goes on to the next event when one throws, then throws for the ban's log. A payment no longer
  bumps the version: rework now reads paid rows inside its statements, and changes unpaid rows only while held or checked and unpaid.
- **F4, the sign-off card.** A reopened event's paid prizes read "paid <date> New York" in Checks, and the pill counts only the prizes
  to pay ("1 prize to pay, 24,000 coins").

Player-visible: nothing. Admin only: the two lines above on `/admin/events`.

Changed checks (old → new), all in `packages/server/test/events.test.ts`; none guards a rule in `docs/rules/eric.md`:
- "disqualified before the sign-off…": the log's actions `[disqualify, undo disqualify]` → `[disqualify, rework, undo disqualify, rework]`.
- "the admin page…": `[disqualify, undo disqualify, sign off]` → the same with `rework` after each strike and undo.
- "the checks: one that fails…": checked at the end + 72 h → held 1 ms before the first try + 72 h, checked at it.
- "M1a: a disqualification during a sign-off": the sign-off now runs after the strike's batch (was after its `UPDATE … RETURNING`).
- The review block's `played` helper now expects `finishEvent` to answer true.

Added: the delta review's 8 probes as tests (F1's "limit" probe is now "the next finish pays as if the ban came first"); F1's backstop;
a payment between rework's read and its writes keeping its place in step; a ban past an event that throws; a payment leaving the version
alone; and in `events-do.test.ts`, the clock finishing an event a disqualification interrupted.

No events e2e check: no e2e covers `/admin/events`, the card is server HTML the unit tests render through the real route, and the table's
columns are unchanged. Not done (nits outside the brief): N-a, N-b, N-c.

Tests: `npm run typecheck` passes; `events.test.ts` and `events-do.test.ts` 57 passed; account-data, alerts, fairplay, fairplay-admin and
ban-sign-in 76 passed. Docs: `docs/areas/events.md`, `docs/decisions/2026-12-03-cup-followups.md`.

Lane: full (`full-e2e` label: coins), with a short review after.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01EKH5j59nMnRVnekEcuZbim
