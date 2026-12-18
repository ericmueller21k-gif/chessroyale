# A new session at every sign-in, and Sign out everywhere (Dec 3, 2026)

The accounts audit (review/fable-accounts, issue 1): a guest who signed up kept the guest's session token, so a cookie copied off a shared
computer before someone signed up there became that account's for a year. Now every sign-in (an emailed code, Google) ends the browser's
old session and sets a new one, whatever account it lands on (`api.ts` `signInAs`). Settings → ACCOUNT gets **Sign out everywhere**
(POST `/api/auth/logout/everywhere`): every session of a signed-in account ends, this browser becomes a new guest. A guest sees the row
greyed and can't tap it (eric.md: nothing hidden). Tests: `server/test/accounts-audit.test.ts`, `e2e/age-gate.spec.ts`.
