# Weekly Cup follow-ups F1-F4 (Dec 3)

#1202 merged (75dc75ca) with the delta review's SHIP; its four minor findings are on orphan branch review/events-audit-fixes-delta,
REVIEW.md and probes/events-delta-probes.test.ts (F1-F4 fail on b8c895ac; copy into packages/server/test/). They cause no money harm,
but land before the first sign-off (after Saturday Dec 5's Cup). Effort xhigh (coins), full lane (`full-e2e` label; a short review after).
Branch `claude/cup-followups` from main. Read notes/briefs/rules-common.md (PR body at most 40 lines; decision note at most 10 lines).

Fix each at its cause, as the review lays out:
- F1: a strike and its undo bump `events.version`; `finishEvent` guards its writes on the version it read; backstop in `signOff`.
- F2: write `asked_at = COALESCE(asked_at, now)` before `deep()`; the catch counts the hold from it.
- F3: rework proves its batch applied with a marker it alone writes (or per-statement changes), not `version === token`;
  `disqualifyBanned` goes on to the next event when one throws; drop `payPrize`'s bump if it isn't needed (say why).
- F4: the sign-off card shows "paid <date>" for paid rows and counts only rows to pay.
The probes become tests. Update docs/areas/events.md where its sentences change. Proof: typecheck, the events unit tests, one events
e2e check if the card's table changed. Push at each real step; write `notes/pr-body-cup-followups.md` on your branch; report in 5 lines.
Don't open the PR. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By.
