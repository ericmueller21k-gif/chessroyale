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

**After the review** (`notes/review-audit-accounts.md`; commit `35bc19bb`):
- **R1, fixed:** a browser signed in to another email account, choosing Google with a banned account's Gmail, went to `evasionAccount`,
  which signed in from no account, linked into the banned account and wrote its admin ban over as evasion. The evasion account now never
  links (`link: false`): it is its own account, banned by evasion, and the banned account's case and Google id stay as they were. The
  reviewer's scenario is a test in `ban-sign-in.test.ts`, failing before the fix.
- **R2, fixed:** a Google sign-in links by its verified address only when Google is the address's authority: a Gmail or Googlemail
  address, or one in the Workspace domain the ID token's `hd` names (`googleVouches`, carried as `extra.link`). A Google account made with
  any other address (a school's, Yahoo's) gets its own account, as on main. The address is still adopted as before when it's unused.
- **R3, fixed:** `email_verified` counts only as a real `true`.
- **R4, fixed:** a Google sign-in to an existing account keeps its Google id for fair play every time (`keepIdentities` writes nothing
  for a clean account), so the retry after a link that landed keeps it too. New test in `sign-in-races.test.ts`, failing without it.
- **R5, fixed:** `googleLink`'s comment and the area page say it also links from an account with a Google account of its own.
- **R6, fixed:** the retry logs the first try's error.

**What players see:** signing in with Google after signing up by email with a Gmail address (or a Workspace address) lands on the same
account, with an email telling them Google was added. A Google account made with another address still gets its own account.

**Checks changed (old → new):** none of main's changed or removed; `ban-sign-in.test.ts` only gains a test. This PR's own new tests,
after the review:
- `sign-in-races.test.ts`: the direct sign-ins that link now pass `link: true` (`{ email }` → `{ email, link: true }`), as the callback
  sets it when Google vouches. "No link without a verified address…" also checks a verified address Google doesn't vouch for (no `link`)
  gets its own account, and its other cases pass `link: true`, so they test the link's other limits.
- `accounts-audit.test.ts`, the guest's-browser link: Google's answer is a Workspace account of `example.com` (`hd`), which it wasn't.
  The fake Google can now send `hd` and any `email_verified`.

New after the review: `ban-sign-in.test.ts` (R1), `sign-in-races.test.ts` (R4), `accounts-audit.test.ts` (R2: an outside address,
another Workspace's `hd` and a subdomain don't link, the school's own `hd` does; R3: `"false"`, `"true"` and `1` aren't verified).

**Run here:** typecheck; server unit tests (140 files, 2,423 tests). No e2e spec drives a Google sign-in. Head 35bc19bb.
