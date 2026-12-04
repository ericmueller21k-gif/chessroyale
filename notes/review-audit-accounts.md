# Review: #1244, claude/audit-accounts (374f6bab)

**Verdict: fix first: a Google sign-in from a browser signed in to another email account still turns a banned account's admin ban into an evasion ban (R1), and the link should be limited to addresses Google is authoritative for (R2).**

Independent review, full lane (sign-in, fair play). I read the diff before the decision note and the triage, then checked them against what I found.

## What I ran

- `npx tsc -p packages/server --noEmit`: clean.
- `npx vitest run packages/server` on the branch: 140 files, 2,419 tests, all pass.
- The fix reverted (`accounts.ts`, `api.ts` and `fairplay.ts` from main) with the branch's tests: 6 of the 7 new tests fail, as they should.
  The seventh ("no link without a verified address, …") checks that nothing links, which was already true on main, so it passes either way.
- A scratch test of my own for R1 (below), on the branch and on main. It isn't pushed anywhere.
- `ban-sign-in.test.ts` guards Eric's ban rule (`docs/rules/eric.md`). The PR only adds a test to it; no existing check changed.

## What holds

- The main scenario is fixed. Signed up by email code, then Google with the same verified address, signed out or as a guest, lands on the
  same account and links the Google id. A guest's games move with it, and the owner gets the `GOOGLE_ADDED` email.
- Case: `cleanEmail` lowercases both sides, so `Ann@Gmail.com` links to `ann@gmail.com` (tested).
- An unverified Google address never links: the callback passes `null` when `email_verified` is false.
- An account that already has a Google id is never relinked (`google_sub IS NULL` in the lookup and in the `UPDATE`). Another Google
  account with its address gets its own account, as before.
- A banned account is refused as itself when you are signed out or a guest, and its case is left as it was (tested). A closed account is
  refused by `closedSignIn`, which already matches the brought address.
- The age gate is checked before anything is written, so a device that hasn't answered links nothing (tested).
- Two tabs: the `stillSo` guard works. `meta.value` is `NOT NULL`, so the guard's insert fails the D1 batch and rolls it back. I walked the
  interleavings: two tabs adding two Google ids (the second gets its own account; the first stays), a guest signed up in one tab while
  the other merges it (the merge fails and the retry signs in to the account without deleting anything), the same guest merged twice
  (the second's guard fails, the retry signs in), and a link racing another tab's link of a different Google id (the retry finds no link
  and goes on as before). None loses data.

## Findings

### R1 (fix first). `evasionAccount` links into a banned account and rewrites its admin ban as evasion

`packages/server/src/fairplay.ts:323` (`evasionAccount` calls `signInWithIdentity(sql, null, …)`), with
`packages/server/src/accounts.ts:889` (`googleLink`) and `packages/server/src/fairplay.ts:287` (`signInBan`'s link, from `current`).

The decision note names this exact risk and guards it for the signed-out and guest paths: `signInBan` now checks the account a link
would reach. But `signInBan` computes the link from the browser's `current`, and `googleLink` returns null when `current` is an
email-only account. `evasionAccount` then signs in with `current = null`, where `googleLink` does find the banned account, and links into it.

Scenario (my scratch test, run through the whole Worker):
1. Account A2 (`a2@gmail.com`, by email code) is banned by an admin for "engine moves".
2. The same person signs in to another email account A1 in their browser.
3. They choose Google with a Google account whose verified email is `a2@gmail.com`.
4. `signInBan(current = A1)` finds no account (the link is skipped for an email-only `current`), and the address's hash belongs to banned A2,
   so it answers `evades`. The callback calls `evasionAccount`, which links the Google id to A2 and runs
   `setCase(A2, "banned", "evasion", "signed in with the email address of banned account A2")`.

On the branch, A2's case afterwards is `decided_by: "evasion"`, reason "signed in with the email address of banned account <A2 itself>".
The admin's decision and "engine moves" are gone from the case row; only the log keeps them. On main the same steps leave A2's case as the
admin set it and put the Google id on a new account banned by evasion. An evasion ban is the kind a person clears on a support email ("a
cousin sharing a mailbox"), and `identityOwner` treats an evasion ban differently after a clearing. So a cheater can turn their own
admin ban into one that reads as evasion.

Suggested fix: `evasionAccount` must always make its own account, as its comment promises. For example, pass `{ ...extra, link: false }`
and have `signInOnce` skip `googleLink` when `extra.link === false`, or give `signInWithIdentity` an option for it. Then add the case
above as a test in `ban-sign-in.test.ts`: A2's case keeps its `decided_by` and reason, and A2's `google_sub` stays null.

### R2 (fix first, one line). Link only when Google is authoritative for the address

`packages/server/src/api.ts:690` (where `extra.email` is set) and `packages/server/src/accounts.ts:889`.

The decision note says a verified Google address "proves the same mailbox an email code does". That holds for Gmail and for Google
Workspace accounts (the `hd` claim). It doesn't hold for a Google account made with an outside address (Yahoo, Outlook, a school or a
company): there `email_verified` means the address was confirmed when the Google account was made, and Google's own sign-in guidance
says ownership of a third-party address may have changed since. An email code proves the mailbox today; this flag doesn't.

Scenario: a university or a company gives `jo@uni.edu` to a new person, who signs up by email code. The previous holder still has a
Google account verified for `jo@uni.edu`, signs in with it, and gets the new holder's account, coins and purchases. The
`GOOGLE_ADDED` email tells the owner, but only after the fact. Before this PR, that sign-in made a separate account.

Suggested fix: add `hd?: string` to the claims type and link only when
`/@gmail\.com$/i.test(email) || (claims.hd && email.endsWith("@" + claims.hd.toLowerCase()))`. Pass that as a flag next to `extra.email`
(the email itself can still be adopted by `adoptGoogleEmail` as before). Every other address signs in as it did on main. The triage's
own wording was "same verified Gmail", so this keeps the fix to what the audit asked for.

### R3 (small). Accept only a real `true` for `email_verified`

`packages/server/src/api.ts:690`: `claims.email_verified ? … : null` treats any truthy value as verified, a string `"false"` included.
Google's ID token sends a boolean, so this is a hardening point, not a live hole, but the stakes went up: before, a wrong value could only
adopt an unused address; now it links to an existing account. Use `claims.email_verified === true`.

### R4 (low). A retry after a committed link skips `keptIdentities`

`packages/server/src/accounts.ts:915`, `:927`, `:962`. The link is its own batch, and the guest merge after it is another. If the merge's
guard fails (the guest was signed up in another tab), the retry finds the account by its new Google id, so `link` is null and
`keptIdentities` never runs for that Google id. `keepIdentities` writes only for a banned or pooled account, and a banned one is refused
earlier, so this matters only for a pooled account in a two-tab race. Suggested: call `keptIdentities` whenever the account signed in to is
pooled and its `google_sub` was set by this request, or simply run it on every Google sign-in that lands on an existing account (it's an
`INSERT OR IGNORE` that writes nothing for a clean account).

### R5 (nit). The comment and the area page say "signed out or as a guest"

`googleLink` also links when you're signed in to an account that has a Google id (only an email-only `current` is excluded). That is the
same as signing out first, so it's fine, but `accounts.ts:880-888` and `docs/areas/accounts.md` should say so.

### R6 (nit). The retry swallows the first error

`packages/server/src/accounts.ts:875`: when the first try fails for a reason other than a guard (D1 down, a constraint), the error is
dropped and only the second one is thrown, or nothing at all if the retry succeeds. A one-line `console.log` of the first error would keep
real failures visible in the logs.
