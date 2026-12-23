# Beta testers: an admin page that marks a tester and gives their starting coins once

**What changed**
- A Testers tab on the admin pages. An admin adds an email, an amount (50,000 filled in, at most 100,000) and a private note. The page asks for the exact email they sign in with.
- An account with that email gets the coins at once. Otherwise the entry waits, and pays at that person's first sign-in, by emailed code or by Google with a verified address.
- An address is paid once, ever, through the ledger. A second sign-in, two devices at once, a Remove and re-add, or a deleted account made again doesn't pay again. The coins are earned coins.
- Remove asks first, takes the mark off and leaves the coins.
- A payment that fails never stops a sign-in. The next sign-in tries again.
- Removing a tester or deleting the account erases the address and the note. A paid entry keeps only a hash of the address and that it was paid.

**What players see:** nothing says they're a tester. Their data download calls the coins an "admin grant". Everyone's download also says our notes on testing the game aren't included.

**All admin pages on a phone:** the tabs have a little less padding so four fit on one line, and a long address wraps inside its card.

**Privacy policy** (dated December 23)
- A new "Beta testing" item: what we keep about a tester, why, and for how long. The hash of a paid tester's email stays for as long as we run the game.
- "See it or get a copy" says our beta testing records aren't in the download, and "Deleting your account" says the hash stays.
- "Testing the game" joins the legitimate interests under "Why we're allowed to".

**Changed checks, old → new** (none guards a rule in `docs/rules/eric.md`)
- `payments-admin.test.ts`, the tab bar on two pages: Fair play, Payments, Events → the same plus Testers.
- `accounts-audit.test.ts`, the admin routes that refuse a player: gains `/admin/testers`, `/add` and `/remove`.
- `account-data.test.ts`, the pinned table columns: gains `testers`.

**Tests**
- Unit tests cover each rule about paying, the mark and erasing the address. Each was seen failing with its rule taken out, except `t.paid = 0` in the ledger guard, a second lock behind the op's fixed key.
- The new `e2e/testers.spec.ts` and the Handbook's spec pass on phone and desktop. The full suites are CI's to run.
- Three fresh read-only reviewers read the code, the fixes, and the policy lines, and found no blockers. The policy uses the third one's wording. A few small wording and test fixes after the second review weren't reviewed again.

**Left as is:** no record of which admin added a tester, and adding a banned or closed account's email uses up that address's one payment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsVEKBPU2Ec4fRkL5e
