# #1276 fix round (tower shop step 1: Tickets)

Model Opus, effort **xhigh** (a wallet in D1). Branch `claude/tower-shop-tickets` (PR #1276): check it out from origin and push to it;
merge main in if needed (no rebase, no force-push). The review: `notes/review-tower-shop-1.md` on `claude/director-notes`. Read it first.

Fix, each with a test where it's code:
- **M1** (a solo floor's tickets lost when the pay fails and a later result lands first): make the pay part of the result's own batch (the
  reviewer's cleaner option), or pay the row's current won `last` before any write that overwrites it. Add the reviewer's scratch case as a
  test.
- **m1:** re-take the result screen at 360 x 640 and 390 x 844 with a real signed-in win that shows XP and coins. If "Back to the Battle
  Tower" falls below the fold, put the count beside the "Next: floor N" line or trim the row. Push the new sheet to
  `notes/assets/tower-shop-1/` (keep the old name so the PR body's link still works).
- **m2:** seed the counter with the account's ledger id, not the public account id, and correct the decision note.
- **m3:** a refused buy answers the item's real `itemNote`; "new items" only when the roll moved.
- **m4:** move the pause check after the `made` check now; the greyed Buy while paused goes into step 2 (note it in the decision note).
- **m5:** one line in the decision note and the area page: solo tickets are uncapped because they only buy tower help; revisit if tickets
  ever buy anything outside the tower.
- **m6:** the director's call: keep it (someone playing in a host's solo climb earns no tickets, as with crates and bests: no farming
  other people's climbs). Write it in the decision note as the director's call.
- **Nit 1:** shuffle the counter from a fixed order (ids sorted by id); sort by price only for display. Nits 2 and 3 go into the decision
  note as notes for step 2.

Tests: typecheck; core and server unit tests; `e2e/battle-tower.spec.ts` on phone. Report: the head, a short list of what changed, the
checks changed (old → new) as lines for the PR body. Commit messages end only with `Claude-Session: <your session URL>`.
