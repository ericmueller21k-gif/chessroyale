## Sign-in: Google after an email sign-up, and two tabs at once

**Lane: full** (sign-in, stored data). **Label: `full-e2e`.** Branch `claude/audit-accounts`, from main at `ec334540`. The outside audit
of Dec 4, finding 4; the triage is `notes/audit-pass1-triage.md` on `claude/director-notes`.

- **Google after an email sign-up:** someone who signed up with an email code and later chose Google on a signed-out device got a second
  account. Now a Google account new to us whose verified email is an account's with no Google account yet signs in to that account and is
  linked (`googleLink`), and the owner gets the "A Google account can now sign in" email. Signed in, adding Google still attaches it to
  the account you're on; an account that has a Google account keeps it.
- **Bans:** `signInBan` checks the account a link would reach as the one signing in. Without this, a Google account with a banned
  account's exact address would have linked into it and rewritten its ban as evasion.
- **Two tabs:** a guest's merge now fails as a whole if another tab signed the guest up meanwhile, and adding an email or Google account
  only fills an empty one (`AND col IS NULL`). Each batch starts with a guard on the row (`stillSo`, the idle-guest purge's meta trick);
  a failed batch runs once more on the row as it is now, as if it came second.
- Docs: `docs/decisions/2026-12-04-audit-accounts.md`, `docs/areas/accounts.md`.

**What players see:** signing in with Google after signing up by email lands on the same account, with its email telling them Google
was added.

**Checks changed (old → new):** none changed or removed. New: `sign-in-races.test.ts` (five tests; four fail on main),
`ban-sign-in.test.ts` (Google with a banned account's address), `accounts-audit.test.ts` (the owner's email on a link).

**Run here:** typecheck; server unit tests (140 files, 2,419 tests). No e2e spec drives a Google sign-in.
