# Beta testers: an admin page that marks a tester and gives their starting coins once

**What changed**
- A Testers tab on the admin pages. An admin adds an email, an amount (50,000 filled in, at most 100,000) and a private note.
- An account with that email gets the coins at once. Otherwise the entry waits, and pays at that person's first sign-in, by emailed code or by Google with a verified address.
- An address is paid once, ever, through the ledger. A second sign-in, two devices at once, a Remove and re-add, or a deleted account made again doesn't pay again. The coins are earned coins.
- Remove asks first, takes the mark off and leaves the coins.
- A payment that fails never stops a sign-in. The next sign-in tries again.
- Removing a tester or deleting the account erases the address and the note. A paid entry keeps only a hash of the address and that it was paid.

**What players see:** nothing says they're a tester. Their data download calls the coins an "admin grant". Everyone's download also says our notes on testing the game aren't included.

**All admin pages on a phone:** the tabs have a little less padding so four fit on one line, and a long address wraps inside its card.

**For the privacy policy (not in this PR).** It doesn't cover this today. Proposed line:
> If we've invited you to test the game, we keep your email address and a short note until we remove you from testing or you delete your account. After that we keep only a hash of the address, so the starting coins are given once.

"See it or get a copy" should also list our notes on testing among what the download leaves out.

**Changed checks, old → new** (none guards a rule in `docs/rules/eric.md`)
- `payments-admin.test.ts`, the tab bar on two pages: Fair play, Payments, Events → the same plus Testers.
- `accounts-audit.test.ts`, the admin routes that refuse a player: gains `/admin/testers`, `/add` and `/remove`.
- `account-data.test.ts`, the pinned table columns: gains `testers`.

**Tests**
- Unit tests cover each rule about paying, the mark and erasing the address. Each was seen failing with its rule taken out, except `t.paid = 0` in the ledger guard, a second lock behind the op's fixed key.
- The new `e2e/testers.spec.ts` passes on phone and desktop. The full suites are CI's to run.
- Two fresh read-only reviewers, the code and then the fixes, found no blockers. The last small wording and test fixes came after the second and weren't reviewed again.

**Left as is:** no record of which admin added a tester, and adding a banned or closed account's email uses up that address's one payment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsVEKBPU2Ec4fRkL5e
