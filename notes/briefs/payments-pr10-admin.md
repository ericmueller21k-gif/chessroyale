# Payments PR 10: the admin Payments tab and its actions. Opus, xhigh (money, admin; full lane). About 1.5 h

Branch: `claude/payments-pr10` FROM `origin/claude/payments-pr9` (PR 9 = #1142, refunds/holds/chargebacks/closing; built on PR 7 #1136;
both green, merging soon): `git fetch origin claude/payments-pr9 main && git checkout -b claude/payments-pr10 origin/claude/payments-pr9
&& git merge origin/main`. When #1142 lands on main, merge main in again before your last push.

Read: CLAUDE.md, `docs/areas/payments.md`, `docs/decisions/2026-11-17-payments-design.md` ("5. Admin: a Payments tab" is the spec;
"13. The build" row 10), `docs/decisions/2026-11-09-admin-abilities.md`, `packages/server/src/admin.ts` (how /admin/fairplay is built:
server-rendered, admin emails only), `docs/rules/eric.md`.

Build `/admin/payments`, a tab **beside** Fair play (a shared tab bar on both admin pages), admins only (same gate as /admin/fairplay;
not the reviewer's bearer token):
- Lists, newest first, paged: **Refunds** (when, account, pack, $ and coins, the comment), **Chargebacks** (when, account, $, 1st/2nd,
  open/closed), **Holds** (account, refund count, held until, Buy taps while held `held_taps`), **Closures** (account, when, why).
- **Find an account** (account id, email, or a Stripe payment id): its purchases, refunds, chargebacks, hold, closure.
- Actions, each a POST with a confirm, CSRF-safe the way fair play's actions are, and **logged with the acting admin** (who, what, when,
  the account): **Refund everything** (claims: every purchase refunded in full via PR 9's refund path against the fake Stripe; counts as
  one refund toward the hold, per the design's call 4), **Lift hold**, **Reopen** (a closed account within its 90 days; after that the
  button shows greyed with the reason: nothing hidden). Idempotent: a double POST refunds once.
- Add them to the admin-abilities list. Update `docs/areas/payments.md` (and `accounts.md` if Reopen touches sign-in).
- Tests: unit tests for each action (including: non-admin refused, double submit, Reopen at day 89 vs 91, Refund everything on an
  account with spent bought coins follows PR 9's rule, the log row written) and one e2e check in an existing admin spec if one exists
  (otherwise unit tests only; say so). Typecheck + the touched packages' tests. No sims.
- Decision note `docs/decisions/2026-12-02-payments-admin.md` for any call you make (five lines each).
- One still: the tab on a computer (admin pages are computer-first), on `stills/payments-pr10` (never docs/).

Push work in progress at each real step. When done push `notes/pr-body.md` (what changed, the checks changed old → new, lane: full),
then end with a four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
American English.
