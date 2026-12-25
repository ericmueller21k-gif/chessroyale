# Sign-up's last merge of main (#1762) and three small fixes

You take `claude/signup-password` (its author's work is done and reviewed) through its last merge. Read `CLAUDE.md`, `notes/briefs/rules-common.md`
on `claude/director-notes`, `docs/areas/accounts.md`, `docs/areas/shop.md` (trades) and #1762's text. Eric approved the screens: nothing in them
changes.

1. **Merge main** (with #1831, the trade rules) into the branch, once, with a merge commit. Known conflicts: `handbook/content.ts`, `Legal.tsx`,
   `packages/core/test/payments.test.ts`, `packages/server/src/purchases.ts`. Both sides stay. One `regionOf` in `api.ts` (sign-up's text and #1831's
   are the same). `region` is required in the four buying calls: every caller says it, and tests use `packages/server/test/buying.ts`.
2. **The trade lines for an email that's typed but not confirmed.** With sign-up, `users.email` is empty until the email is confirmed. Then "add an
   email address" isn't true: `trades.theyNeedEmail` and `TRADE_LINES.email` must be right in both cases (none added; added and not confirmed). One
   short line that covers both is best, "a confirmed email" for example. `docs/rules/writing.md`; nothing in the trade window grows
   at any key size.
3. **`typed-emails.ts`, `claimByName`'s catch:** a refused guard answers as "over" or "wrong" even when another account has the same typed address.
   Import `guardRefused` from `accounts.ts` and start the condition with it. Test: the account-gone "way back in" row with a second account on the same
   address.
4. **Leftovers of the old age question:** the line in `packages/server/test/account-hunt-lib.ts` that posts to `/api/auth/age`; the exception in
   `TESTING.md` about "when were you born?".

Checks: typecheck of every package and e2e, all server units, the app and core units, and on phone and computer `signup`, `account`, `trades` and
`languages-coins`. Push once. Update `notes/pr-body-signup-password.md` on `claude/director-notes` (40 lines at most). Report to the director: the sha, how each
conflict was settled, the new words. Don't open PRs or wait for CI.
