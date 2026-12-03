# Signing up from a guest's /profile can leave the browser a new guest

Found by the hub lane, Dec 3, while moving the landing to one way in (branch `claude/landing-overhaul`, PR #1225). Not fixed there.
This is a handoff for the accounts lane.

## What happens

A guest opens /profile, taps Sign up, answers the age question and finishes with the emailed code (Google likely the same). The account is
made, but the browser can end up holding a fresh guest's session instead: the page shows "Player" and the sign-in prompt again, as if
the sign-up never happened. The new account exists, with the email on it; this browser just isn't signed in to it.

## How to see it

1. In a fresh browser, play as a guest, then open /profile.
2. Tap Sign up, answer the age question (13 or older), enter an email, then enter the code.
3. Look at the profile after it lands. If it shows the new account, try again with the network throttled. It's a race, so it doesn't
   happen every time.

In e2e: `age-gate.spec.ts`'s old "Sign up: question first" check, which signed up from a guest's /profile, ended as a guest. On the
landing branch that check now finishes the sign-up from the landing, where the race didn't show.

## Why (the suspected cause)

- `packages/server/src/accounts.ts`, line 916 (`signInTo`): a guest signing up in place deletes all of its sessions in the same batch that
  gives it the email: `DELETE FROM sessions WHERE user_id = ?` (the #1193 review's S1, so a guest token copied off a shared computer is
  never the account's). The verify answer then sets the new session's cookie.
- `packages/server/src/api.ts`, line 531 (`/api/me`): when the request's session cookie (read at line 353) matches no session, it calls
  `createGuest` and sets that new guest's cookie.
- So an `/api/me` still carrying the old guest cookie when the sign-up batch lands (the profile screen's own refresh, or a reload on an
  account change) makes a new guest. If its answer reaches the browser after the verify answer, its Set-Cookie replaces the account's.

## Suggested fix

- Server (preferred): `/api/me` makes a guest only when the request sent no session cookie at all. When it sent a token that has no
  session, it answers 401 with no new guest, and the app then asks again without the stale cookie or shows the signed-out state. That
  closes the race for every screen, not just /profile.
- Or, in the app: hold `/api/me` while a sign-in is in flight, and take the profile only from the verify answer.
- Test: sign up from a guest's /profile while an `/api/me` with the old cookie is held (`page.route` can delay it until after verify
  answers), then expect the browser signed in to the new account. Put the profile sign-up half back in `age-gate.spec.ts` once it passes.
