# Brief: fix the accounts and security audit's findings (Fable, Dec 3)

Model Opus, effort xhigh (sign-in and security: full lane). New branch `claude/accounts-audit-fixes` from main. Push at each real
step; don't open PRs or wait on CI. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md,
docs/areas/accounts.md, ops.md, docs/decisions/2026-11-30-legal-calls.md. The audit: `git show origin/review/fable-accounts:review.md`,
probes in `probes/accounts-probes.test.ts` (7 tests, all fail on main): each fix makes its probe pass (adapt into real tests; say
where you disagreed with a probe and why). Never print or commit a secret value.

Fix, in this order, committing each:
1. **A new session at every sign-in** (issue 1, `api.ts:413`): end the old session and issue a new one whatever account it lands on.
   Add "Sign out everywhere" (ends every session of the account) where the account screen's sign-out is; nothing hidden (eric.md).
2. **Code guessing and code spam** (issues 2 and 3): a cap on wrong codes per address per day (then the address waits, with a plain
   line), a cap on code sends per caller (by IP at the edge, not stored: the privacy page says we never keep IPs) and per address
   that a stranger can't use to lock the owner out (a new code never voids the owner's live one early, or the owner's own
   device keeps a path in: pick the simplest that holds, record why), and `PAUSE_SIGNIN` as a kill switch like the others.
   Turnstile: build it behind a setting that's off until Eric adds the site key and secret (Eric's account; say exactly what he
   must create, where, and the price, which is free). Codes hashed with a server secret (HMAC), not plain sha256.
3. **Purges** (issue 4): expired sessions and idle guest accounts (a guest with no sign-in method, untouched for a set time in
   settings.ts; their results and device links with them) in the 15-minute schedule, in batches. Update the privacy page and
   accounts.md to say exactly what's kept and for how long.
4. **A malformed cookie is not a 500** (issue 5).
5. **One Origin check for every non-GET in `handle()`** replacing the hand copies; and the GETs that write (`/api/me?settle=1`,
   `/api/engine/ping`) become POSTs or stop writing.
6. **The "never keep your IP" promise** (section 2): find whether Workers Logs keep the client IP; if they may, turn invocation logs
   off in wrangler.jsonc (and keep what ops needs another way), or make the sentence true. Record the call.
7. **"Signed out on every device" within the 10-minute presence cache**: make sign-out and deletion end the cached session at once
   (or the line says what's true).
8. **Admin hardening that needs no Eric:** a Content-Security-Policy on the admin pages (and the app if it's simple), a short admin
   session, and a test that fails if the test service tokens are set while a launch flag is on. Keeping Cloudflare Access on
   /admin/* after launch is Eric's to set up: write the steps.
Skip section 3's rate-limiter rewrite and the age-gate cleanup; list them as follow-ups in the PR body. Fair play's public
thresholds (issue 6): don't change; note it for Eric (the repo is public by his choice, Nov 1).

Tests: typecheck, the touched packages' unit tests, the probes as tests, the touched e2e (sign-in, account screens: one focused check
in an existing spec where a screen changed). Map new files in e2e/areas.json. Decision notes, about five lines each. Update
accounts.md and the legal pages where a promise changes (docs/rules/writing.md). PR body to `notes/pr-body-accounts-audit.md` on
`claude/director-notes` (lane full, label full-e2e; player-visible changes; checks changed old → new; what Eric must do). Report in 5 lines.
