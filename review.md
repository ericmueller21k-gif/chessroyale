# Accounts and security: an outsider's review

Dec 3, 2026, against `main` at `97b98d4`. Read: the Worker's routing, sign-in, sessions, admin gates, rate limits, account
deletion, `wrangler.jsonc`, the legal pages, and the history of `main` (7,601 commits). Not read: payments' internals, friends,
the other 252 branches, the notes branch's history. Nothing was tried against the live site.

Probes: `probes/accounts-probes.test.ts` (copy to `packages/server/test/zz-review-accounts-probes.test.ts`, then
`npx vitest run` it). Seven tests, each stating what an outsider expects. All seven fail on `main`.

## 1. The issues, worst first

1. **A session copied before sign-up becomes the account's (session fixation).** `packages/server/src/api.ts:413`: `signInAs`
   makes a new session only when the account changes. A guest who signs up keeps the guest's token. Trigger: on a shared
   computer (a school, a library, a sibling's laptop) open the site, copy `hc_session` from the browser's tools, leave. Whoever
   signs up there next, by code or Google, is yours for 365 days (`accounts.ts:525`). If that person is an admin, so are the
   admin pages. The owner has no way to throw you out: no "sign out everywhere", no list of sessions. Probe 1.
2. **A 6-digit code is the only lock on every account, admins included, and guessing never stops.** `accounts.ts:852-916`: 5 tries
   a code, 5 codes an hour, forever, from anyone: 600 guesses a day per address, about 1 in 1,700 a day. Against a list of 10,000
   players' addresses that is about 6 accounts a day. An admin is an email in `ADMIN_EMAILS` (`admin.ts:47`) on the same cookie,
   with no second factor, and the admin pages ban, erase accounts and refund money. Against one known admin address it is about
   20% a year, noisy (120 emails a day), and nothing alerts or locks. Probe 3.
3. **Anyone can lock a player out of email sign-in, and use the game to send mail to anyone.** `api.ts:480-505` takes any
   address from any caller. Five requests an hour for someone else's address use up their hour and overwrite their live code
   (`accounts.ts:876-879`): they can't sign in, for as long as you keep it up (probe 2). The same route emails a code to as
   many different addresses as you send (probe 4: 300 of 300). The only other guard is 10,000 requests a minute per address,
   counted per Worker instance (`settings.ts:4857`, `limits.ts`), and the `Origin` check is a header a script sets. Cost: the
   Resend bill, then `login@hunchess.com`'s reputation, then nobody signs in by email. There is no Turnstile and no kill switch
   for sign-in.
4. **Data that is never erased.** Every `GET /api/me` without a cookie makes an account (`api.ts:450`), and no job deletes an idle
   guest: a guest who clears cookies leaves a row, its results and its device links for good, with no way to ask for its
   deletion (probe 7). Expired sessions are never deleted either: no statement removes them (`index.ts:119-193` runs every purge
   there is). Probe 5.
5. **A malformed cookie is a 500 on every route.** `api.ts:136-139` (`decodeURIComponent` unguarded, called at `index.ts:216`
   before anything else), each one written to the error log. Self-inflicted, but it is free noise on `/admin/ops`. Probe 6.
6. **What the public repository gives away.** No secret value in `main`'s history or the tip of `claude/director-notes` (scanned
   for key shapes). What is there: fair play's every threshold and the silent pool's whole logic (`FAIRPLAY` in `settings.ts`,
   `packages/anticheat`, `docs/areas/fairplay.md`), the evasion studies (`notes/briefs/anticheat-evasion-*.md` on the notes
   branch), and in `wrangler.jsonc` the account id, the D1 id, the Access team, its AUD and both service tokens' client IDs
   (lines 11, 54, 70-88). A cheater reads the bar to stay under, and the pool is silent only to people who don't open GitHub.

I found no way into an admin page without an admin's session, the reviewer's token or an Access service token; the gates are
consistent (`admin.ts:685-688`, `test-accounts.ts:66-76`, `access.ts`). One pass over the admin pages' HTML found no unescaped
field.

## 2. Promised, not done

- **"We never keep your IP address" / "never store it"** (`Legal.tsx:278`, `331`). `wrangler.jsonc:65` turns Workers Logs on:
  Cloudflare keeps each request's URL and request details for up to 7 days. Its page doesn't say whether the client's address is
  among them. Open one invocation log in the dashboard. If it is, set `observability.logs.invocation_logs` to false or change the
  sentence. Those URLs also hold Google's `?code=&state=` and `/api/me?name=`.
- **"A sign-in for a year"** (`Legal.tsx:145`): the cookie, yes. The row stays after it expires (issue 4).
- **"Your account: until you delete your account"** (`Legal.tsx:139`) and `accounts.md:12` ("the device's stays until the
  purge"): only `guest_crowd` is purged. A guest account never is.
- **"You're signed out on every device"** (`AccountData.tsx:53`): the rows go, but another Worker instance still reads the token
  as that account for 10 minutes (`presence.ts:23`), and open game sockets play on.
- **"Codes are stored hashed"** (`accounts.md:21`): `sha256(email:code)` of a 6-digit code reverses in a million tries.
- **"Before launch: back to empty"** for the two service tokens (`wrangler.jsonc:72-79`): a comment. Nothing fails if it's
  forgotten. And the health view's token is the test accounts' token (lines 75 and 88): the script that reads a report can also
  make sessions for test accounts and residents and delete every test account.

## 3. What doesn't earn its place, and what's missing

Doesn't earn it:
- **The in-memory rate limiter** (`limits.ts`): five limiters per instance at limits no attacker reaches. Cloudflare's own rate
  limiting does this for real, per address, across instances.
- **The `Origin` check copied by hand** onto 9 of `api.ts`'s 39 writing routes and each admin file. The other 30 rest on
  `SameSite=Lax` alone. One check in `index.ts` `handle()` for every non-GET replaces them all.
- **GETs that write:** `/api/me?settle=1` records a loss and `/api/engine/ping` spends a daily call. A link from any site
  triggers both, because Lax sends the cookie on a top-level GET.
- **The age gate's three near-copies of one rule** (`signInIfAnswered`, `answeredSignIn`, `attachAnswered`, the kept-live code,
  two cookies: `api.ts:517-539`, `accounts.ts:739-773`). It is the most intricate path in sign-in, and it guards an answer that
  clearing cookies resets.

Missing:
- A new session at every sign-in, "sign out everywhere", and a list of sign-in methods with a way to remove one. Today a Google
  account attached on a shared browser stays for good, with no email to the owner (`accounts.ts:817-820`).
- Admin apart from the game: Cloudflare Access kept on `/admin/*` and `/api/admin/*` after launch (`access.ts` already checks
  its token), a short admin session, and a Content-Security-Policy (none is set anywhere; `admin.ts:867` has only
  `x-frame-options`).
- Turnstile on the code's start, a cap on sends per caller and on wrong codes per address per day, and `PAUSE_SIGNIN`.
- Purges for idle guests and expired sessions in the 15-minute schedule.
- A test that fails while the test tokens are set and a launch flag is on.

## 4. The one change first

`api.ts:413`: end the old session and issue a new one at every sign-in, whatever account it lands on. Three lines, and it closes
the only direct way into someone else's account that I could demonstrate. Next, in order: the caps and Turnstile on the code
(issues 2 and 3), then Access in front of the admin pages for good.
