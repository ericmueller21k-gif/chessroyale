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
   - **Wrong codes:** an address gets 10 a day across codes, then its codes are long for the rest of the day (changed by the review: see
     "Review fixes"). That caps a guess at 1 in 100,000 a day per address; before, it was about 1 in 1,700.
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
  - "Too many wrong codes were tried for this address today, so this code stopped working. Send a new one and we'll email you a longer
    code." (Review fixes.)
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
- **Sign-in methods:** a list of the account's sign-in methods with a way to remove one (the audit's "Missing"; the email to the owner
  when a Google account is attached is in: Review fixes).
- **Sign-outs and running games:** a game already under way on another device plays on after a sign-out or delete, because the match
  room doesn't hear of it.
- **Query budgets:** several settings budget D1's 1,000 queries an invocation as if each statement in a batch counted. D1's docs say a
  batch counts once, so `PAYMENTS.closed.erasePerRun` and `RANK_PROTECTION.payBatch` could be raised.
- **The rate limit binding's price:** its docs don't list one, and the account is on Workers Paid. Check the bill after a month.

### Review fixes (the review of Dec 3: `review/accounts-audit-fixes`)

Two decision notes: `2026-12-03-long-codes.md` and `2026-12-03-accounts-review-fixes.md`. The review's four probes are real tests in
`accounts-audit.test.ts`, and each fix was undone once to see its test fail.

- **M1, no lockout by wrong codes:** past 10 wrong codes in a day the address stays open, and every code emailed to it that day is long:
  10 characters of 32 (Crockford's, no I, L, O or U), emailed as `ABCDE-FGHJK`. The app's field asks for a "10-character code" then and
  takes it typed or pasted, dash, spaces and small letters too. A code has no tries of its own now, because any count a stranger can reach
  also ends the owner's code (S2's part). A 6-digit code is limited by the address's 10 a day, and the 10th ends it. A wrong code never
  ends a long one and isn't even written. The code the 10th ended is replaced at the next request whatever the hour's count (once a day at
  most). A guess stays about 1 in 100,000 a day per address. The long code's email says why it's longer.
- **M2:** `/admin/events` uses the 12-hour admin session, as the other admin pages do. A table test sends a fresh and a stale admin
  session through the Worker to every admin page and `/api/admin/` route. It fails when `index.ts` or the server's code has one that
  isn't in the table, so the next admin page can't miss it.
- **S1:** a guest signing up in place loses its session in the same batch that gives it the email or Google id.
- **S2:** tests for Delete account's forgetting, `PAUSE_SIGNIN` on Google's callback, and the stale admin session everywhere.
- **S3, the minimum:** a Google account added to an account that signs in by email emails its owner.
- **Nits:** N1, staging has no sign-in, so no `SIGNIN_LIMIT` (said in wrangler.jsonc). N2, the privacy page's Turnstile line says it sees
  the browser and the IP address and Cloudflare uses them only for the check; the Terms' guest bullet says the 90 days; the legal pages'
  date is Dec 3. N3, a Turnstile token must have been solved on this site (siteverify's `hostname`). N4, DEPLOY.md says why to set
  `SIGNIN_KEY`. N5, the service paths are named in the note. N6, a guest whose erase keeps failing is tried again a day later, behind the
  rest.
- **Deferred:** S3's real fix, a list of ways in with Remove in Settings (a new screen, the hub lane). S4, a per-caller cap on making
  guests: a second edge rate limit would also cap a school or the e2e behind one address, so it goes to the ops lane with numbers.

**What players see:** the code field reads "10-character code" when the code is long. A 6-digit code the day's wrong codes ended says "Too
many wrong codes were tried for this address today, so this code stopped working. Send a new one and we'll email you a longer code." An
account's owner gets an email when a Google account is added. The privacy and Terms lines above.

**Checks changed (old → new):**
- `accounts-audit` probe 3: "then the address waits, with its line" → "then every code is long, and the address stays open". Its API test
  "a right code checked while the address waits is refused with the wait's line" → the M1 test (the owner's 6-digit code refused with the
  new line, then a long code that works).
- `sign-in-races`: "ten wrong guesses together check five" → "fifteen together check `wrongPerDay`, the last ends the code".
- `age-gate`: "a code kept for the question … its tries" → no per-code tries; the answer's finish signs in, and the code can't again.
- `accounts.test` and `accounts-audit` probe 2: the keep answer has `long: false`.
- `account-data`'s pinned columns: + `code_long`.
- Five test helpers (`account-data`, `coin-screen`, `engine-server`, `refunds`, `who-buys`) give the account its own session after signing a
  guest up in place, as the API does (S1 ends the guest's).

**Tested:** `npm run typecheck` passed. The unit suites of core, server and app passed: 396 files, 5,958 tests. The probes pass as tests,
and undoing each fix (the events session, the guest's batch, Delete's forgetting, the once-a-day send, a long code's immunity) fails its
test. e2e `age-gate` and `landing` on the phone: 12 passed, 1 skipped (the computer's layout), with a new check in `landing` that the field
takes a long code pasted. (Locally the project's Playwright found no browser of its build, so it ran on the container's Chromium through a
scratch browsers folder; nothing in the repository changed for it.)

### Delta review fixes

The delta review (`review/accounts-audit-fixes-delta`) said ship, with one Should and three Nits. Main is merged in (it has #1197's fix for
`crowd-play.spec.ts:328`; one conflict in `playwright.config.ts` kept both `SALES_TEST` and `SIGNIN_KEY`).
- **S1, the owner's open code field after a stranger's attack.** The field takes either form: what's typed or pasted reads as long once it
  has a letter or more than 6 characters without the dash and spaces, and Sign in takes 6 digits or 10 characters. A refused check answers
  `long: true` while the address's live code is long (`codeState` replaces `codeEnded` and reads both), and the field switches. The code
  view has "Send a new code" beside "Use a different email", greyed for 30 seconds after a send (the server's resend gap), so the lines
  that say "send a new one" point to a real button. Turnstile's check now sits above both of the email's views, so the new send gets a
  token too.
- **N1.** A test for the `user.id === current.id` term: an email account's browser switching to another account's Google sign-in emails no
  one. It fails with the term removed.
- **N2.** The note and `accounts.md` state the real bound: a 6-digit code's guesses are 10 a day (about 1 in 100,000); a long code's are
  bounded only by the request rate (about 1 in 1.1×10^15 each; matching the 6-digit cap would take about 130,000 a second at one
  address). Every refused check against a live long code is counted (`signin.longWrong`) and logged on the first and every 1,000th per
  Worker instance (`{ops: "signin-long-wrong", n}`, no address). No cap, as one would bring the lockout back.
- **N3** (`attempts` unread) is left for later: dropping it touches the race-tested statements for no player-visible gain.

**What players see:** a "Send a new code" link beside "Use a different email" in the code view (greyed for 30 seconds after a send), and a
6-digit field that also takes a pasted long code.

**Checks changed (old → new):** none changed or removed. Added: `accounts-audit` "the delta review of #1193, S1" (refusal carries `long`,
counted), "N2" (the log line), "S3, the delta review's N1"; `landing` "the delta review of #1193, S1" (paste into the 6-digit field,
the refusal's switch, Send a new code's gap).

**Tested:** `npm run typecheck` passed. `accounts-audit` (34 tests), `accounts`, `sign-in-races`, `age-gate`, `account-data` and the app's
unit tests passed (237 files, 3,429 tests). Undoing N1's term or the refusal's `long` fails its test. e2e on the phone: the two long-code
checks in `landing` passed, and `age-gate`'s 4 passed (its first test failed once on a fresh local database, "no such table: users",
before any request had made the schema, and passed on the rerun).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvgtNtfBoBg8tZ34KW
