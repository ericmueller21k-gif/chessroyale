# Google after an email sign-up, and two tabs signing in (Dec 4, 2026)

The outside audit of Dec 4, finding 4 (`notes/audit-pass1-triage.md` on `claude/director-notes`).

**What was wrong.**
- Someone who signed up with an email code and later chose Google (the same verified address) on a signed-out device got a second
  account: `signInTo` looked up the Google id only, and `adoptGoogleEmail` quietly found the address taken. Refund and chargeback
  counts follow the email, so the second account also started clean.
- A guest's merge into an account deleted the guest without checking it was still one. Two tabs: one signs the guest up by email while
  the other's Google callback, which read it as a guest, merges it into another account and deletes the new account.
- Adding a way in ran `UPDATE users SET google_sub = ? WHERE id = ?`, so two tabs adding two different Google accounts left the second,
  and the first silently stopped signing in.

**What changed.**
- `googleLink`: a Google account new to us whose verified email is an account's with no Google account yet, signing in signed out or as
  a guest, signs in to that account and is linked to it. A verified address proves the same mailbox an email code does, so this opens
  nothing a code wouldn't. The owner is emailed as when Google is added in Settings. Signed in to an account without Google, adding one
  still attaches it to that account; an account that has a Google account keeps it.
- `signInBan` checks the account a link would reach as the account signing in, with the Google id among what it brings. Without this,
  a Google account carrying a banned account's exact address went to `evasionAccount`, which would now link into the banned account and
  rewrite its ban as evasion.
- The guest merge and the attach each start their batch with a guard on the row (`stillSo`, the idle-guest purge's meta trick): still a
  guest, or the column holding this value after an `AND col IS NULL` update. A failed batch writes nothing, and the sign-in runs once more
  on the row as it is now, as if it had come second.

Tests: `sign-in-races.test.ts` (five, four failing before), `ban-sign-in.test.ts` (the banned address), `accounts-audit.test.ts` (the
owner's email on a link).
