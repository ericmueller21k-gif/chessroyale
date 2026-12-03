# Delta review of PR #1193: the accounts audit's review fixes

Dec 3, 2026. Independent, read-only, full lane. This covers what changed from `e0375fb` (the head the first review read) to `574c8ab5`:
three commits (`3ab3bf57`, `b031f320`, `574c8ab5`), with no merges from main in between. I read the first review, the PR body's "Review
fixes" section, CLAUDE.md, `docs/areas/accounts.md`, the two new decision notes and the whole diff.

**Verdict: ship.** Both Musts are closed, each one with a test that fails when its fix is undone. The long-code fix doesn't let a guess,
an email flood or a stranger's requests reach the owner. One Should: the owner's recovery after an attack ends in a greyed button unless
they find "Use a different email". It isn't a hole, so it can go in this PR or the next. Before merging, see the red e2e run under "What I
ran". It's outside this delta, but CLAUDE.md says never merge red.

Probes: `probes/zz-delta.test.ts` on this branch. Copy it to `packages/server/test/` and run
`npx vitest run packages/server/test/zz-delta.test.ts`. D1, D2, D4 and D5 pass on `574c8ab5`. D3 fails, and it's the Should below.

## What I ran on `574c8ab5`

- `npm run typecheck` passed. (It fails only on the first review's old probes if you copy them in, because `SIGN_IN.triesPerCode` is gone.)
- `accounts-audit.test.ts` passed: 31 tests.
- **The first review's probes, run again.** M2 passes. M1 and S2 used `SIGN_IN.triesPerCode`, so their loops now run zero times. S1
  hooked only `.run()`, but the attach is a batch now. So I re-ran them against the new rules:
  - D1 is M1 over three days. Each day a stranger sends 12 requests, and then the owner asks once and signs in with the long code.
  - The PR's own S1 test is the batch-aware version of the S1 probe, and it fails when the fix is undone (mutation L11 below).
  - The PR's own S2 test replaces S2.
- **Mutations.** For each one, I made the change and ran `accounts-audit`, `accounts`, `sign-in-races`, `age-gate`, `account-data` and
  the delta probes. All 25 were caught. One was caught only by my probe D5:

| Mutation | Caught by |
|---|---|
| `adminSession` made to accept a stale session at each of the 10 call sites: `admin.ts:706`, `payments-admin.ts:571`, `ops-admin.ts:57/66/99/118`, `events-api.ts:66`, `residents.ts:229`, `test-accounts.ts:72`, `friend-bots.ts:132` | the new table test, each of the 10 on its own |
| `/admin/events` without its stale check | table test |
| A wrong code against a long code is written (L1) | M1 and S2 tests |
| No forced send past the hour's count (L2) | M1 test |
| Codes never turn long (L3) | probe 3, M1, S2 |
| The 10th wrong code doesn't end a 6-digit code (L4) | probe 3, M1, S2, `sign-in-races` |
| `codeEnded` always false (L5) | M1 test |
| `codeHash` without `cleanCode` (a pasted dash or small letters fail) (L6) | M1 test |
| The keep answer drops `long` (L7) | M1 test |
| Turnstile's `hostname` ignored (L8) | Turnstile test |
| The Google-added email without `user.id === current.id` (L9) | **only D5** (Nit N1) |
| The Google-added email removed (L10) | S3 test |
| S1's `DELETE FROM sessions` left out of the batch (L11) | S1 test, `account-data` |
| N6's retry-a-day-later removed (L12) | N6 test |
| Delete account's `forgetUser` removed (L13) | session-cache test |
| `PAUSE_SIGNIN` off on Google's callback (L14) | S2 callback test |

- **CI on `574c8ab5`:** `check` and `unit` are green. The e2e `result` is red: on shard 15, `e2e/crowd-play.spec.ts:328` failed and
  failed again on its retry (line 370, `extraTimesLeft("you")` stayed 2, expected 1). It's main's Dec 3 50 v 50 mid-game vote test, solo,
  and nothing in this delta touches it. Main's latest e2e run (`1327cd4b`) is also red, with a test that passed only on its retry. The
  director should check whether that's the same test before merging.

## Each finding, checked

| # | Finding | Closed? |
|---|---|---|
| M1 | A stranger locks an address out with 12 requests | **Yes.** Past 10 wrong codes the address stays open, and its codes are 10 of 32 characters (`codeOf`, `b[i] & 31` of an HMAC byte: uniform). A wrong code against a long one matches no row (`accounts.ts`, `verifyEmailCode`'s WHERE), so nothing a stranger sends ends it. A long code lives at most about an hour, as before: the hour's fifth send pins it to the window's end. D1: three days of attack, and the owner gets in each day with one request. |
| M1, emails | Does the forced send open a flood? | **No.** The bypass `(past AND code_long = 0)` holds only until the long code is set, and nothing sets `code_long` back to 0 while the address is past its wrong codes. That's one extra send per day window. D2: a stranger asking every 31 s for 48 hours and spending every wrong code got 240 emails, at most 5 in any sliding hour. That's the same as before. |
| M1, guesses | Does a long code widen guessing? | **Not in practice, but it's unbounded** (Nit N2). A 6-digit code takes 10 guesses a day, and the 10th ends it. A long code takes any number of guesses, at about 1 in 1.1×10^15 each. Only the request rate limits them: `limits.ts` allows 10,000 a minute per IP address per Worker instance. Matching the 6-digit code's 1 in 100,000 a day would take about 1.1×10^10 requests a day (about 130,000 a second). D4: 5,000 wrong guesses leave the row unchanged, and the long code still works. |
| M1, the owner's live code | Can a stranger end the owner's code? | A long code, no. A 6-digit code, yes, once a day with 10 wrong codes. The decision note accepts this, and the owner's next request gets a long code whatever the hour's count. The recovery screen is the Should below. |
| S2 (old) | A code dies to 5 wrong guesses | Closed: a code has no tries of its own now. `attempts` is still written but nothing reads it (Nit N3). |
| M2 | `/admin/events` takes a stale admin session | **Yes.** `events-api.ts:64-70` checks `adminSession` before anything else, as the other admin pages do. |
| Table test | Does it cover every admin route? | **Yes, for every route the 12-hour rule covers.** It reads the page list from `index.ts`'s admin regex and every `/api/admin/` literal in `src/`, and fails if one is missing from the table. All 10 `adminSession` call sites are reached by a route in it, and each mutation above fails it. The admin powers on game routes are left out on purpose (town chat removal, test switches, the Squads test lobby): the admin-hardening note says "the game's own admin touches keep the ordinary session". |
| S1 | A copied guest token is the account's for a moment | **Yes.** The `UPDATE` and `DELETE FROM sessions` are one batch (`accounts.ts:851-855`). A signed-in account adding a way in keeps its other devices. |
| S3 | A Google account added on a shared computer | Minimum done: `GOOGLE_ADDED` goes to an email account's owner when Google is attached. It isn't sent on a switch to another account's Google (D5). The mirror case, an email added to a Google-only account that has no address, can't be told by email. Both wait for the deferred list of ways in. |
| N1 | Staging's `SIGNIN_LIMIT` | Said in `wrangler.jsonc`: staging has no sign-in. |
| N2 | The legal lines | Done: the Turnstile line, the Terms' 90 days, and the date. |
| N3 | Turnstile's `hostname` | Done, with a test (`url.hostname` against siteverify's). |
| N4, N5 | `SIGNIN_KEY`, service paths | Done in DEPLOY.md and the note. |
| N6 | A guest whose erase keeps failing | Done: it's tried again a day later (`last_seen` moved to the cutoff plus a day), with a test. |
| S4 | Guest creation | Deferred to the ops lane, with a reason. Fine. |

## Shoulds

### S1. After a stranger's attack, the owner's open code field can't take the long code, and the line points to a button that isn't there
`packages/app/src/components/SignIn.tsx:250-280` and `api.ts:594-595`. Probe D3.

Here is the scenario. The owner asks for a code, and the 6-digit field opens. Before they type it, a stranger sends 10 wrong codes and
asks once more. That's the forced send, so a long code reaches the owner's inbox.
- The owner pastes the newest email's code. `cleanCode(…, false)` keeps only its digits, so Sign in stays greyed and nothing says why.
- The owner types the older email's 6-digit code instead. The answer is "That code didn't work. Check it, or send a new one." It has no
  `long`, because `codeEnded` is false once `code_long` is 1. The app can't switch the field.
- The way out is "Use a different email", then "Email me a code", which answers `long: true`. Both lines ("Send a new one" in
  `CODE_LINES.wrongDay` and in the generic line) point to a send button that the code view doesn't have.

The attack this PR closes is exactly when owners will meet this screen. The fix is small:
- Let the field take either form. Switch it to long when what's typed or pasted has a letter, or more than 6 characters without the dash
  and spaces, and enable Sign in at 6 digits or `SIGN_IN.longLength` characters.
- Have the verify's refusal carry `long: true` when the row's live code is long. `codeEnded` already reads the row, so it can return
  both.
- Add a "Send a new code" link beside "Use a different email". Under the "nothing hidden" rule, it shows greyed during the resend gap.

## Nits

- **N1.** `api.ts:696`: no PR test covers the `user.id === current.id` term of the Google-added email. Without it, an email account's
  browser that switches to another account's Google sign-in would email the first account's owner that a Google account was added. My
  D5 catches it. Add it to `accounts-audit.test.ts` beside the S3 test.
- **N2.** `docs/decisions/2026-12-03-long-codes.md` and `accounts.md` say "a guess stays about 1 in 100,000 a day per address". That's
  true for 6-digit codes. A long code's wrong guesses have no cap and aren't recorded, so only the request rate bounds them, and ops can't
  see an attack. The risk is small (see M1, guesses, above). Write down the real bound in the note. Also count refused long-code checks
  somewhere ops reads (a `countRoute` key, or one log line per thousand). Don't add a cap that ends the code, because that would bring
  the lockout back.
- **N3.** `accounts.ts:978` and `:1027`: `attempts` is still reset and incremented on every check, but nothing reads it since
  `triesPerCode` went. Drop it from both statements, or say in the schema comment that nothing reads it.

**Secrets.** None printed or committed. The new code logs only "google added: the owner's email failed" and the error text, with no
address.
