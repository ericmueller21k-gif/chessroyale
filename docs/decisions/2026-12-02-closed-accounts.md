# Closed accounts' last pieces (Dec 2, 2026)

The payments design (Nov 17, call 5) says a closed account's data is "kept 90 days for a Reopen, then erased", and that others see it as
a deleted one. PR 10 left three pieces open; the director's brief (`notes/briefs/payments-closed-accounts.md`) asked for them. Built:
the erase after 90 days, Download and Erase for a closed or banned account, and others seeing a closed account as a deleted one.
The calls made, five lines each at most:

1. **When the erase runs.** From the closing's own minute on day 90 (`closed_at <= now − 90 days`), the moment Reopen's write stops
   accepting, so the two windows meet with no gap and no overlap. The Worker's 15-minute schedule runs it, oldest closing first, at most
   `PAYMENTS.closed.erasePerRun` (5) accounts a run, each in its own batch. Closings are rare (a 2nd chargeback), so 480 a day is far
   above need, and a run stays well inside D1's limits while one that fails never holds up the rest.

2. **One delete path, guarded.** The schedule's erase and an admin's Erase are `deleteAccount` itself, with an `EraseBy` whose first
   statement is its `payments_log` row, written only while the account still qualifies and its fair-play case is as read. Otherwise its
   `by` is NULL, the table refuses it, and the whole batch is refused (tower.ts's precedent). This stops a Reopen whose clock read just
   before day 90, a ban lifted, or a second run or press from erasing what it shouldn't. A case changed meanwhile is read again once.

3. **Download is logged, though it changes nothing.** `payments_log` was "only when it changed something". A download hands everything
   kept about a person to support, so who took it and when is worth keeping, and the owner's next download shows it. It's a POST from
   the page only, asked first, and its confirm says support emails the file only to the account's verified owner.

4. **Which accounts, and fair play's file.** Download and Erase apply only to a closed or banned account, which can't reach Settings; an
   open one is greyed with why ("downloads and deletes its own data in Settings"), as is a deleted one. A banned account's erase keeps
   fair play's file (case, log, hashed identities, device markers) while the ban stands, as the player's own delete does: the legal
   calls of Nov 30. Fair play's case page shows the same card on every player's page, greyed when it doesn't apply.

5. **"Seen as a deleted one" means the reads, not the rows.** The profile, friends' lists (friends, requests, invites, blocks, online),
   the player search, a request, invite or block's target, every ladder and its count (`LEFT_OUT`), and 1 v 1 games (and the opponent's
   download) read only an open account's. The rows stay, so a Reopen brings everything back. Left as they are: a friend's caps still
   count a closed friend for its 90 days (the cap's test fills friends with ids that have no account), and the profile's "Top N%" count.

6. **Chat lines.** Deleting has the live hub forget the account (its global and town chat lines, presence). The erase does the same.
   At the closing itself it has to be `chargeback()`'s caller, PR 8's webhook (nothing else closes an account), so it's written there as
   PR 8's to do (payments.md, Open items, and `chargeback`'s comment) rather than built against a caller that doesn't exist.

7. **What the log rows say.** Days only, as every `payments_log` detail. The schedule's erase says "90 days after its closing: erased as
   Delete account erases it"; an admin's names the closing's day and why, or "banned", as Reopen's names the closing's day. Like every
   row of an erased account, each becomes the shared deleted account's with only its day.

8. **The privacy page** says it in two sentences, under "Deleting your account": we keep a closed account's data for 90 days in case
   it's reopened, then delete it the same way, and until then other players see it as a deleted account. The rights section's
   closed-or-banned line adds that the copy goes only to the account's email address.
