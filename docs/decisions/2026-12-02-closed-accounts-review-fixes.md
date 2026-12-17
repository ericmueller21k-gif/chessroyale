# Closed accounts: the review's fixes (Dec 2, 2026)

The review of #1154 (`review/payments-closed`) found two shoulds and seven nits. The calls made fixing them:

- **S1, a Tower party's mates.** `GET /api/tower` names only open mates (tower.ts `namesOf`), and a mate it can't find (deleted or
  closed) isn't listed. The closed mate's id stays in the copy's `members`, so a Reopen brings it back. The answers to a floor's start
  or stop never read the mates' names, so they no longer list mates at all; before, they listed every mate as "Player", a closed one
  too. The app doesn't draw `mates` yet.
- **S2, erases that keep failing.** A failed scheduled erase leaves one mark in `payments_log` ("erase failed", by `schedule`, `op_id`
  `erasefail:<id>`, its time the last failure), and the schedule tries unmarked accounts first, then the oldest failure. So a few
  failing accounts never hold up the rest, and they're still retried every run when nothing else is due. The mark lives in
  `payments_log` because no new table or column is needed, the account's page already shows that log, and the erase that finally
  succeeds keeps it with the account's other log rows (the deleted account's, its day only, no `op_id`). Each failure is also counted on
  /admin/ops, and the morning digest says how many accounts are marked. It isn't a page, because nobody's play is affected.
- **Nit 3, a lost answer.** When the batch fails and the account is gone, the live hub forgets it anyway (in the schedule and in an
  admin's Erase). It isn't counted, since the run can't tell its own batch from another run's or an admin's.
- **Nit 4.** An admin's Erase refused twice no longer throws: it says the account changed, or that it was deleted, or that the erase
  failed twice (`PAY_LINES.eraseFailed`, the error in the Worker's logs).
- **Nit 5, one rule for downloads.** Another player's download never gives a closed account's name, as ranked's games already didn't.
  Its rows (friends, requests, blocks, invites) stay in the download, because they're still kept and they're the downloader's own data.
  A deleted account's rows are gone, so a deleted friend isn't listed at all.
- **The sweep** of every read of another player's name or profile found one more: the profile's "Top N%" counted closed accounts'
  ratings. It now leaves them out, as the ladders' count does. The rest checked out (the list is in the PR body).
- **Nits 1, 2 and 6** were done as the review asked. **Nit 7** (a hashed identity outliving a closed account's erase, so the same email
  can't come back and buy again) is a product call for the director and Eric. It isn't built here.
