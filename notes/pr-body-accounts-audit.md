## The accounts and security audit's fixes

**Lane: full** (sign-in and security, stored data). **Label: `full-e2e`.** Branch `claude/accounts-audit-fixes`, from main at `e3806d8`.

The outsider's review (`review.md` and `probes/accounts-probes.test.ts` on branch `review/fable-accounts`) found six issues and a list of
promises the code didn't keep. This PR fixes the brief's eight items in order, one commit each. The seven probes are real tests in
`packages/server/test/accounts-audit.test.ts`, beside what each fix adds. Five pass as written; probes 4 and 7 were adapted (below).
Each call has its own note in `docs/decisions/2026-12-03-*.md`, and `docs/areas/accounts.md`, `ops.md`, `engine.md`, `DEPLOY.md` and the
privacy page follow.

1. **A new session at every sign-in, and Sign out everywhere** (`2026-12-03-new-session-at-sign-in.md`). `signInAs` ends the browser's old
   session and sets a new one whatever account it lands on, so a guest cookie copied off a shared computer is worth nothing after someone
   signs up there. Settings → ACCOUNT gets **Sign out everywhere** (POST `/api/auth/logout/everywhere`): every session of the account ends,
   and this browser becomes a new guest. A guest sees the row greyed and can't tap it.
2. **Guessing and spam** (`2026-12-03-signin-codes.md`, numbers in `SIGN_IN`):
   - **Wrong codes:** an address gets 10 a day across codes, then it waits out the day with "Too many wrong codes for this address. Try
     again tomorrow." That caps a guess at 1 in 100,000 a day per address; before, it was about 1 in 1,700.
   - **Stranger lockout:** a stranger's requests can't lock the owner out. While a code is live, a request emails the same code again and
     never makes a new one. The row keeps a seed, and only the Worker's key turns it back into the code. The hour's fifth send keeps its
     code working until the hour is up, so asking again then sends no email, and the app asks for the code already sent. Of the brief's
     two ways, this one holds for every device the owner has. The remembered-device way still locked out a new phone.
   - **Per caller:** 5 code requests a minute per caller's address. Cloudflare's rate limit binding counts them at the edge
     (`SIGNIN_LIMIT` in wrangler.jsonc), and nothing is stored.
   - **Turnstile:** built, and off until Eric adds its two keys.
   - **`PAUSE_SIGNIN`:** a kill switch for every way to sign in.
   - **Hashing:** codes are an HMAC under `SIGNIN_KEY`, else `RESEND_API_KEY`, so Eric has nothing to add.
3. **Purges** (`2026-12-03-purges.md`). The 15-minute schedule deletes expired sessions. It also erases guests (no email, no Google)
   unused for `GUEST.idleDays` (90) days, the same way Delete account erases an account: its sessions and device links go, and its results
   stay under `deleted`. That's at most `GUEST.purgePerRun` (100) a run. Each erase's batch starts with a guard that writes nothing and
   fails if the guest came back meanwhile. Per D1's docs, a batch counts as one query against the 1,000 an invocation allows, so a run
   costs about 200.
4. **A malformed cookie reads as no cookie** (`2026-12-03-malformed-cookie.md`), never a 500.
5. **One Origin check** (`2026-12-03-one-origin-check.md`). `index.ts` `handle()` refuses any request that isn't a GET to `/api/*` or the
   admin pages when its Origin is present and isn't the site's own, before any route runs. The hand copies are gone from `api.ts` (9),
   `admin.ts`, `payments-admin.ts`, `ops-admin.ts` (2), `test-accounts.ts`, `residents.ts` and `friend-bots.ts`. The call: a request with
   no Origin goes on to its route, because every browser sends Origin on a non-GET, so a request without one comes from a script. Two GETs
   wrote, and both are POSTs now. The app's load settles with `POST /api/me?settle=1`, where a GET with that only reads, and
   `/api/engine/ping` is POST-only.
6. **The IP promise** (`2026-12-03-no-invocation-logs.md`). Cloudflare's docs don't say whether Workers' invocation logs hold the client
   IP, and their URLs hold Google's `?code=`. So they're off (`observability.logs.invocation_logs: false`, production and staging), and the
   sentence on the privacy page stays. Our own log lines, which ops reads, stay on, and they never name an address or a query.
7. **"Signed out on every device"** (`2026-12-03-session-cache-minute.md`). The session cache behind presence, the town, the hidden
   room's door and friends online lasts a minute now (`CAPACITY.presence.sessionCacheMs`, 10 minutes before). The instance that signs out
   everywhere, or deletes the account, forgets every cached session of it at once. Every action as the account already read D1 and ended
   at once. The delete confirmation says what's true. I chose this over a revocation list broadcast through the live hub, because that
   adds code and a new way to break (a hub restart forgets the list) to close a minute that only ever shows the account online.
8. **Admin hardening** (`2026-12-03-admin-hardening.md`):
   - Every admin page sends a Content-Security-Policy: `default-src 'none'`, its own style and script by a nonce, `form-action 'self'`
     and `frame-ancestors 'none'`.
   - An admin's session counts on the admin pages and APIs only for 12 hours after its sign-in (`ADMIN.sessionHours`). After that the
     page says "Sign in again" and the APIs answer 401.
   - `LAUNCH.launched` (settings.ts) turns on `launch-flags.test.ts`, which fails while wrangler.jsonc still lets a test token in, has the
     test switches on, or gives the health view a test token.
   - The app gets no CSP yet: it runs WebAssembly engines in workers, a service worker, the WebGL town and inline styles. Eric's steps
     for Access on `/admin/*` are in DEPLOY.md.

**Where I disagreed with a probe:**

- **Probe 4** called the route with no caller address and no rate-limit binding. The cap lives in Cloudflare's binding, keyed by the
  address it gives us, which we never store. So the test passes a stand-in of the binding and an address. One caller's burst of 300 sends
  5 emails, and another caller is counted on its own.
- **Probe 7** expected fewer guest accounts. A first visit still makes a guest, because guests are accounts with their own solo games and
  name; what was missing was their end. The test makes 200 guests, runs the purge 90 days later, and checks that every row under their
  ids is gone.
- **Probe 3** passes as written. Its test pins exactly 10 wrong codes in 23 hours: the probe's run lasts a little over 24 hours, and a day
  after the first wrong code the address may try again.
- **Probe 2** passes as written. Its `ok` now means "no new email: the code already sent still works."

### What players see

- **Settings → ACCOUNT:** a new row, "Sign out everywhere: every device signed in to this account ›", under the sign-in box. A guest sees
  it greyed and can't tap it.
- **Delete account's confirmation:** "You're signed out on every device within a minute, though a game already under way on another
  device plays to its end. This device's settings reset." Before, it said "You're signed out on every device, and this device's settings
  reset."
- **The sign-in box:**
  - When the hour's codes are used, the code field shows with "We've already emailed this address a code. Enter the code from the newest
    email; it still works."
  - "Too many wrong codes for this address. Try again tomorrow."
  - "Too many codes asked for from here. Wait a minute and try again."
  - While `PAUSE_SIGNIN` is on, the ways in are greyed with "Signing in is paused for a moment. You can keep playing as a guest."
  - Once Eric adds its keys, Turnstile's check shows above "Email me a code". Its room is reserved, so nothing moves.
- **Privacy page:**
  - A code is kept "about an hour, or a day after a wrong code is tried for your address".
  - "A guest account, one you never signed in to, is deleted the same way once it goes 90 days without being used."
  - Cloudflare "may also check that you're a person (Turnstile)" when you ask for a code.
- **Guests** unused for 90 days are erased.
- **Admins:** after 12 hours the admin pages ask them to sign in again.

### Checks changed (old → new)

**Rules guard:** `e2e/fairplay.spec.ts` guards Eric's ban rule ("a ban means you can't sign in"). Only its `codeFor` helper changed,
from a sha256 hash to this run's HMAC key with a seed. No assertion changed. Every other change below guards no rule in eric.md.

- **`accounts.test.ts`** ("email codes"): calls pass the key. Old: the hour's sixth start answers `ok: false`. New: it answers
  `{ ok: true, code: null, again: true }`, meaning no email and the hour's code still works.
- **`sign-in-races.test.ts`** ("starts at once send one code"): calls pass the key. Old: at the hour's limit all four answered the hour's
  line. New: all four answer "keep".
- **`account-data.test.ts`:** the pinned `email_codes` columns gain `code_seed`, `wrong_at` and `wrong_n`. Its "no origin → 403" and
  "`www` origin → 403" lines on `/api/me/delete` are gone.
- **Per-route Origin assertions removed:**
  - From `age-gate`, `chat-mod`, `closed-accounts`, `coin-screen` (2), `fairplay-admin`, `ledger`, `payments-admin`, `refunds` (2) and
    `who-buys` (2: the band from another site, and a tap with no origin).
  - Old: "a route answers 403 or 404 to another site". New: one test in `accounts-audit.test.ts` sends 27 routes, the API's and the
    admin pages', to the Worker from another site, `www` and `"null"`, and each gets 403. A request with no Origin, or this site's,
    goes on to its route.
  - `friend-bots`, `residents` and `test-accounts`: old, an admin's change with no origin, or from elsewhere, is 404. New: from
    elsewhere it's the Worker's 403, and with no origin it goes on.
- **`engine-server.test.ts`:** the ping is a POST.
- **`solo-abandon.test.ts`:** the load's settle is a POST. Adds: a GET with `settle=1` only reads.
- **`capacity.test.ts`** ("the heartbeat's session lookup is cached"). Old: 5 reads 30 s apart made 1 D1 read. New: 5 reads 10 s apart
  make 1, and one past the minute makes 2.
- **`fairplay-bosses`, `health`, `problems`:** the admin's session is made now, not at the fixed test time a day or more back.
- **`app/test/solo-resume.test.ts`:** the load is `POST /api/me?settle=1…`, not GET, and the POST filters leave the load out.
- **e2e:**
  - `age-gate.spec.ts` and `fairplay.spec.ts`: a code is hashed with the run's `E2E_SIGNIN_KEY` (`playwright.config.ts` passes it as
    `SIGNIN_KEY`) and gets a seed.
  - `perf`, `test-switches` and `recluse`: the wait on the load's `/api/me` takes a POST too.
  - `e2e/helpers.ts` gains `readsProfile` (a GET, or the load's POST to `/api/me`). `asAdmin` and the fakes of the load's answer in
    `bigboy`, `boss-select`, `grex`, `hollow`, `maia`, `perf` (2), `landing`, `sawyer`, `town-chat`, `recluse`, `pig` and `ranked-tiers`
    answered GETs only and let every other method through, so they missed the load once it posted. Old: `method() !== "GET"` →
    continue. New: `!readsProfile(request)` → continue.
  - `age-gate.spec.ts`, the 13+ sign-up: adds one check that Sign out everywhere ends this browser's session and another device's, and
    leaves this one a greyed guest.
- **New:** `server/test/accounts-audit.test.ts` (23 tests), `server/test/launch-flags.test.ts`, `server/test/wrangler-config.ts`.
  `TurnstileCheck.tsx` is mapped in `e2e/areas.json` (sign-in's area).

### Tested

- Typecheck, and the unit suites of core, server and app, all passing.
- `wrangler deploy --dry-run` accepts the config: the `SIGNIN_LIMIT` binding and the logs setting.
- e2e locally, phone: `age-gate` (with the new Sign out everywhere check), `landing`, `account`, `account-delete` and `test-switches`
  all pass. The first run caught the `readsProfile` gap: landing's guest 50 v 50 test failed, and the rerun passed. The other specs that
  fake the load's answer (the admin flag, mostly) weren't run locally, so they're left to this PR's full run.
- The browser: the repository's Playwright wants headless shell 1194, but this container has 1243, so the local runs used a scratch
  `PLAYWRIGHT_BROWSERS_PATH` pointing at it. CI uses its own.

### What Eric must do

- **Nothing for this PR to work.**
- **Optional now, free:** turn Turnstile on by making a widget and adding `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (DEPLOY.md,
  "Turnstile on sign-in codes").
- **Optional:** a `SIGNIN_KEY` Worker secret, so codes aren't hashed with the email key.
- **At launch, free:** keep Cloudflare Access on `/admin/*` and `/api/admin/*` (DEPLOY.md, "The admin pages behind Cloudflare Access
  after launch"), and flip `LAUNCH.launched` in the launch PR.
- **After the deploy:** a glance at Observability → Logs to confirm per-request lines stopped and ours remain.
- **For Eric to decide (the audit's issue 6, left unchanged as the brief says):** fair play's thresholds and the silent pool's logic are
  public, because the repository is public (his choice, Nov 1). A cheater can read the bar to stay under. The options are to make the
  repository private sooner, or to move the thresholds to a Worker variable.

### Follow-ups (not in this PR)

- **The audit's section 3:**
  - The in-memory rate limiter (`limits.ts`) moved onto Cloudflare's rate limit binding.
  - The age gate's three near-copies of one rule (`signInIfAnswered`, `answeredSignIn`, `attachAnswered`) made one.
- **A Content-Security-Policy for the app,** with its own e2e pass.
- **Sign-in methods:** a list of the account's sign-in methods with a way to remove one, and an email to the owner when a Google
  account is attached (the audit's "Missing").
- **Sign-outs and running games:** a game already under way on another device plays on after a sign-out or delete, because the match
  room doesn't hear of it.
- **Query budgets:** several settings budget D1's 1,000 queries an invocation as if each statement in a batch counted. D1's docs say a
  batch counts once, so `PAYMENTS.closed.erasePerRun` and `RANK_PROTECTION.payBatch` could be raised.
- **The rate limit binding's price:** its docs don't list one, and the account is on Workers Paid. Check the bill after a month.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvgtNtfBoBg8tZ34KW
