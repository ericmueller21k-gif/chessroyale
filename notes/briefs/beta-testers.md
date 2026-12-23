# Brief: beta testers (an admin page that marks an account and gives it starting coins)

Eric, Dec 23: "What's the best way to send this to someone to play test with their own account and 50,000 tokens to start marked
internally as a beta play tester". (Tokens here = coins. If a boss's tokens turn out to be meant, he'll say so.)

Read first: CLAUDE.md, `git show origin/claude/director-notes:notes/briefs/rules-common.md`, docs/areas/accounts.md, docs/areas/shop.md
(the ledger), docs/decisions/2026-12-22-admin-coins.md, 2026-12-03-admin-hardening.md. `node scripts/impact.mjs <files>` before starting.
Branch: `claude/beta-testers`. Lane: FULL (money, stored data, sign-in): label full-e2e, an independent review, then a delta re-review.

## What to build (the least code that does it)
1. **A "Testers" tab on the admin pages** (`ADMIN_TABS`, `adminPage`, `adminSession`; server-rendered like Events). One form: email,
   coins (50,000 filled in, a setting in settings.ts, with a most), a short private note. A list: email, note, "Waiting" or "Joined" with the
   account's name, the date, coins given, and Remove (asks first).
2. **Works before or after they sign up.** An email with an account: marked and paid at once. With none yet: it waits, and the account made
   with that verified email is marked and paid at its first sign-in (code by email, or Google with a verified address). Follow the rules
   accounts.ts already has for which address counts as whose.
3. **Paid once, ever**, through the ledger, one op with a fixed key per tester entry (never a plain UPDATE of a balance): not twice for a second sign-in,
   two devices at once, a Remove and re-add of the same email, or an account deleted and made again. Reason "beta tester". Earned coins, so never refundable for money.
4. **The mark is internal.** Never in any answer a player's page gets, their own included, and never on a profile. Remove takes the mark off and leaves
   the coins. A tester gets nothing else: no admin switches, no test tools, and fair play treats them as anyone.
5. A failed grant never blocks a sign-in: it's tried again at the next one.
6. **Emails are private**: never in the repo, a log line, an error or a test's fixture (use example.com). Deleting the account removes the entry's
   email too, keeping only what stops a second payout (a hash, as accounts.ts hashes elsewhere). Check that the privacy policy's words cover it;
   if not, propose the line in the PR body.

## Checks
Unit tests for every case in 2 to 5, each seen failing with its rule taken out. One e2e: an admin adds an email, that person signs up, has the coins,
and their own page's answers hold no mark; a player opening the tab gets what other admin pages give. New files go in e2e/areas.json. A picture of the
tab, phone and computer, light and dark, on `stills/beta-testers`. Update docs/areas/accounts.md; one decision note (at most 250 words).
Never touch the live database, Cloudflare or Zero Trust.

## Hand back
Push, then message the director: the full sha, what was reviewed and by whom, `pr-body.md` on the stills branch (at most 40 lines, "# title" first).
Don't open the PR.
