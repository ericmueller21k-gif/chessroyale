# #1202 review fixes (review/events-audit-fixes: FIX FIRST)

Effort xhigh, full lane (money). Branch `claude/events-audit-fixes`: commit on top, never rewrite. Read the review
(`git show origin/review/events-audit-fixes:review.md`) and its probes; each becomes a passing test.

## The director's calls
- **M1:** take the review's fix as written: "never pay a struck player" inside the statements (`payPrize`'s `still`, `rework`'s upsert
  and its `DO UPDATE`), `rework`'s batch guarded on a version bumped in the same batch and run again on a miss, and `signOff` refuses while
  a struck player has a row that isn't void.
- **S1:** the card's prizes go in a hidden field; `signOff` refuses when the `checked` rows differ ("The prizes changed since you opened
  the page. Look again.", writing.md).
- **S2:** a checked-in entrant of a scheduled event counts as in the Cup; the ticket path re-checks and drops the ticket as a lockout does.
- **N1:** a `signed_off_at` on the event (or `rework`'s `done` branch for every row but the reopened one): whichever is less code.
- **N2:** measure the hold from the row's first ask.
- **N3, N5, N7:** as the review says.
- **N4:** map `person` to `checked` in the migration (one statement); we can't query production from here.
- **N6:** an `event_log` line (which the alerts post) when a board still has no answer at `gameCheckMs`; a stuck board's double forfeit
  doesn't pause the two players.
Update the decision note, events.md, and the PR body file (`notes/pr-body-events-audit.md`, a "Review fixes" section). Push at each
step; report in 5 lines. Commits end only with a `Claude-Session:` line (no Co-Authored-By).
