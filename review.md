# Review of PR #1193: the accounts audit's fixes

Dec 3, 2026. Independent, read-only, full lane. Head `e0375fb` of `claude/accounts-audit-fixes`, against `origin/main`. Read: the PR
body, CLAUDE.md, `docs/areas/accounts.md` and `ops.md`, the eight decision notes, the legal pages, the whole server diff, and the audit
(`review/fable-accounts`: `review.md` and its probes).

**Verdict: fix first.** Two Musts. The new wrong-code cap gives a stranger a cheaper lockout than the one it replaced, and the PR says the
lockout is closed. The new Weekly Cup admin page skips the 12-hour admin session. Everything else holds up. The rest of the work is careful,
and its probes are real tests.

Probes: `probes/zz-review-audit-fixes.test.ts` on this branch. Copy it to `packages/server/test/` and run
`npx vitest run packages/server/test/zz-review-audit-fixes.test.ts`. All four tests fail on `e0375fb`. Each one states the behavior the PR
promises.

What I ran on `e0375fb`: `npm run typecheck` passed. The unit suites of core, server and app passed: 396 files, 5,950 tests. The PR's
`check` is green, and its full e2e run was still going when I finished. I also mutated seven new behaviors and ran the touched tests after
each one. The results are under S2.

## Musts

### M1. A stranger can lock any address out of email sign-in for a day, using 12 requests
`packages/server/src/accounts.ts:994-1010` (`verifyEmailCode`'s `wrongPerDay` term), `accounts.ts:942` (`startEmailCode` refuses with
`wrongDay`), `api.ts:568-583` (the check needs no session or proof). Probe M1.

With no cookie and one IP address, a stranger asks for the owner's code, sends 5 wrong codes, waits 30 seconds, then asks and sends 5
more. That makes 12 requests and puts 2 emails in the owner's inbox. After that, both of the owner's requests are refused. Asking for a
code answers 429 "Too many wrong codes for this address. Try again tomorrow." The right code from the newest email answers 400. The
stranger can do it again every day, against every address on a list. The per-caller limit counts only starts, and 2 starts a day is far
below it. Turnstile is off. When it's on, it adds one solved check per address per day. An owner who signs in only by email has no other
way in.

Before this PR, a stranger needed 5 sends an hour (120 requests and 120 emails a day) to keep someone locked out. Now the lockout is ten
times cheaper and nearly silent. The PR body says "a stranger's requests can't lock the owner out". `docs/areas/accounts.md:28` says the
same, and so does the `SIGN_IN` comment at `settings.ts:4881` ("the owner always holds a code that works"). The decision note does admit
the day lock ("that is the price of capping guesses at all"). It isn't the only price, though. Some ways to cap guesses that never lock
the owner out:
- **Recommended:** once an address passes `wrongPerDay`, keep it open, but make every code emailed to it long. For example, 10 characters
  from a 32-character alphabet gives about 1e15 possibilities, with 5 tries a code. The owner pastes the long code. A guess still has
  almost no chance. This is one `CASE` in `codeOf` and one length rule in the app's field.
- Or put a one-time link in each email, with a 128-bit token that works whatever the count. This is more code.

Probe S2 shows a smaller part of the same problem. Five wrong codes from a stranger also kill the owner's live code, so "the hour's last
send keeps its code working until the hour is up" holds only until someone uses up its tries.

### M2. `/admin/events` still accepts a year-old admin session
`packages/server/src/events-api.ts:189` (`adminRoute`: `if (!isAdmin(env, me))`). Probe M2.

The Weekly Cup's admin page pays, holds and disqualifies prizes and cancels events. It arrived from main in the merge `e0375fb`, and it
never got `adminSession`. With an admin session made 12 hours and 1 minute ago, `GET /admin/events` shows the page where a "Sign in again"
page should be. The PR body says "An admin's session counts on the admin pages and APIs only for 12 hours". Fix: use
`adminSession`/`staleAdmin` there as `payments-admin.ts` does. Then add the table test from S2, which would have caught this.

## Shoulds

### S1. A copied guest token is the new account's for a moment during sign-up
`accounts.ts:847` (the guest row gets its email) runs several D1 calls before `api.ts:466` (`signInAs` ends the old token). These include
`keptIdentities`, `markAgeOk`, `setEmailChoices` and `forgetToken`. Probe S1 watches D1 and reads the copied token right after the email is
attached. It reads as `victim@example.com`. The window is tens of milliseconds, and the attacker can't see when it opens, so the risk in
practice is low. The fix is small. In `signIn`'s attach branch, when `current` is a guest, put `DELETE FROM sessions WHERE user_id = ?`
in one batch with the `UPDATE`. A guest has only the one session, and `signInAs` sets the new one anyway. Then the token is never the
account's.

### S2. Five new behaviors have no test that fails without them
For each mutation below, I made the change and ran `accounts-audit`, `account-data`, `fairplay-admin`, `fairplay-bosses`, `health`,
`residents`, `test-accounts`, `friend-bots`, `payments-admin`, `problems` and `accounts`. Every test still passed:
- The 12-hour admin session on fair play's admin (`admin.ts:706`), ops (`ops-admin.ts:57/66/99/118`) and residents (`residents.ts:229`).
  `test-accounts.ts:72` and `friend-bots.ts:132` have the same shape, and no test covers them either. Only the payments page is tested
  (`accounts-audit.test.ts:441`). A table test, with a stale admin session on every admin entry point (including `/admin/events`),
  would cover all of them.
- Delete account's `forgetUser` (`api.ts:743`). Only Sign out everywhere's is tested.
- `PAUSE_SIGNIN` on Google's callback (`api.ts:639`). Only the start is tested.

One mutation was caught. `purgeEmailCodes` without its day term fails a test.

### S3. Sign out everywhere doesn't remove a Google account someone else attached
On a browser where someone was signed in (a shared computer, say), another person can attach their own Google account. They keep it as a
way in after "Sign out everywhere" (`accounts.ts:846-849`, the attach). The Settings row says "every device signed in to this account".
The PR lists the sign-in methods list as a follow-up. Do that follow-up next. At least email the owner when a Google account is attached,
which was the audit's ask.

### S4. Guests are still made without limit, faster than the purge erases them
Every cookieless `GET /api/me` makes a guest (`api.ts:505`). The purge erases at most `GUEST.purgePerRun` × 96 runs, which is 9,600 a day,
and only after 90 days. A script can make guests far faster than that, and the table grows for good. Count guest creation per caller at the
edge with a second rate limit binding, the same pattern as `SIGNIN_LIMIT`. Or record the call in a note.

## Nits
- **N1.** `wrangler.jsonc:111`: staging has no `SIGNIN_LIMIT`. `wrangler deploy --dry-run --env staging` warns that "ratelimits" is not
  inherited by environments. Copy it into `env.staging`, or say in the note that staging has no per-caller cap.
- **N2.** `Legal.tsx:334-335`: Turnstile "looks at your browser and doesn't track you" is a promise about Cloudflare's processing, which we
  can't check. Cloudflare also sees the IP address during the check. Something closer to its own terms would be: "Cloudflare uses what it
  sees only to run the check." Also, the guest's 90-day erase is on the privacy page but not in the Terms' guest bullet (`Legal.tsx:447`),
  and a guest never sees it in Settings.
- **N3.** `api.ts:208-219` `turnstilePassed` doesn't compare siteverify's `hostname` (or an `action`) with ours. Cloudflare recommends that
  check.
- **N4.** The HMAC key falls back to `RESEND_API_KEY`, so rotating the Resend key quietly voids every live code. One `SIGNIN_KEY` with one
  purpose is cleaner. That's Eric's optional step, so note it in DEPLOY.md.
- **N5.** `PAUSE_SIGNIN` is called "every way to sign in", but `test-accounts.ts:188` and `residents.ts:303` still make sessions while it's
  on. Those are service paths, and that's probably right, so name them as exceptions in the note.
- **N6.** `account-data.ts:527`: a guest whose erase always fails stays at the head of `ORDER BY last_seen LIMIT 100` and is tried again
  every run. A hundred of those would stall the purge for good, logging 100 errors every 15 minutes.

## Each fix, checked

| # | Fix | Closed? |
|---|-----|---------|
| 1 | New session at every sign-in; Sign out everywhere | Yes for codes and Google, every account it lands on, and a guest's merge (the batch deletes the guest's sessions). The only gap is S1's window. Reconnects are fine: lobbies key players by account id (`lobby-do.ts:658`, `squads-do.ts:86`), and other tabs share the cookie jar. |
| 2 | Limits on guessing and sends; PAUSE_SIGNIN | Guessing: yes, about 1 in 100,000 a day per address. Lockout: no (M1). Sends per caller: yes at the edge, but not on staging (N1). PAUSE_SIGNIN covers start, verify, Google's start and callback; the callback has no test (S2). |
| 3 | Turnstile behind a setting | Yes. It fails closed if siteverify fails, which is fine for email. Google isn't gated. |
| 4 | HMAC-hashed codes | Yes. A database copy alone can't reverse a code or seed. Nothing logs a code. |
| 5 | Purges | Expired sessions: yes. Idle guests: yes, guarded against a guest coming back. Guests can't buy (`purchases.ts:164`) and no path clears an email, so no paying account looks like a guest. A batch counts as one D1 query, per [D1's limits page](https://developers.cloudflare.com/d1/platform/limits/). Creation is still unbounded (S4). |
| 6 | Malformed cookie | Yes, with a test through the Worker. |
| 7 | One Origin check | Yes. Non-GET with a foreign Origin or `"null"` gets 403 on `/api/*` and every `/admin/*` page, including events. A missing Origin passes. No current browser sends a non-GET without Origin (it sends `"null"` when the referrer policy hides it), and SameSite=Lax still holds the cookie back. I found no GET left that writes something a link could abuse: `/api/me` without `settle` settles only stale games, as the next load would, and `/api/ops/stats?reset` needs a header. |
| 8 | Never keep the IP | Yes for Cloudflare's per-request lines (off in production and staging). Our own lines carry no address or query. The rate limit binding holds the address as a counter key for at most 60 s at the edge, which "only for a moment" covers. |
| 9 | Sign-out ends the cached session | Yes: a minute on other instances, at once on this one. The delete line now says what's true. Delete's own forgetting has no test (S2). |
| 10 | Admin hardening | CSP: yes, and no admin page has an inline `style=` or handler it would break. 12-hour session: yes except `/admin/events` (M2), and untested except payments (S2). Launch guard: yes, for wrangler.jsonc's variables. |

**Secrets.** None printed or committed. `E2E_SIGNIN_KEY` is random each run, wrangler.jsonc gains only a namespace id, and no new line
logs a code, an address or a key. `FAIRPLAY_REVIEW_TOKEN:e2e-review-token-…` in `playwright.config.ts` is older than this PR and works
only in the e2e.

**Legal pages.** They match the code except N2. A code is kept "about an hour, or a day after a wrong code" (`purgeEmailCodes`). A guest
is deleted after 90 days unused (`GUEST.idleDays`), and its results stay under `deleted`, as Delete account does.
