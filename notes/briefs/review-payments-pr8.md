# Review: PR #1382, payments PR 8 (Stripe in test mode). Read-only. Opus, xhigh (money, security). About 60 minutes; no fuzz marathons.

The PR: branch `claude/payments-pr8` (head 8c177706), body `notes/pr-body-payments-pr8.md`, brief `notes/briefs/payments-pr8.md`, the design
`docs/decisions/2026-11-17-payments-design.md` (section 1 and its Nov 26 box), the decision `docs/decisions/2026-12-13-stripe-test-mode.md`.
Review `git diff origin/main...origin/claude/payments-pr8`.

Look for real problems, each with file:line, the scenario, and how sure you are:
1. **The webhook** (`stripe.ts`, the route): signature check (every v1, constant time, 300 s tolerance, raw body before parsing), a
   replay, a forged or unsigned event, the route reachable without Cloudflare Access (it will be bypassed), a missing secret.
2. **Credit once:** two webhooks plus a return check racing; a session for another account; wrong currency or amount; an expired row;
   a session our server didn't create; coins never from the redirect's word.
3. **Refunds' money:** never sent twice (idempotency keys, the retry sweep, Dashboard refunds coming back as webhooks, disputes).
4. **Who may buy:** with `PAYMENTS.live` off, only ADMIN_EMAILS with an sk_test_ key; a live key with live off sells to nobody; a
   non-admin can't reach the checkout by calling the route directly.
5. **Secrets:** never logged, printed, sent to the client or committed; no email or account id in the repo.
6. The three changed checks the body lists: each justified?

Don't edit, commit or push code. Write findings to `notes/review-payments-pr8.md` on claude/director-notes (at most 40 lines; "no
findings" is a fine result), then report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Read
notes/briefs/rules-common.md first. Commit messages end only with your Claude-Session line. American English.
