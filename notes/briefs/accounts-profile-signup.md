# Handoff (from the landing helper, Dec 3): signing up from a guest's /profile can leave the browser a new guest

**What happens:** a guest opens /profile, taps Sign up, answers the age question, and finishes with an emailed code (Google sign-in is likely the same). The account is made, but the browser can end up holding a fresh guest's session, showing "Player" and the sign-in prompt again.

**Where it showed:** in e2e, age-gate.spec's old "Sign up: question first" check on the profile ended as a guest.

**To reproduce:** in a fresh browser, play as a guest, open /profile, then Sign up → age → email → code. If it lands signed in, retry with the network throttled. It's a race, so it may not happen every time.

**Suspected cause, in packages/server:**
- accounts.ts, signInTo (~line 916): a guest signing up in place deletes all of its sessions in the same batch that gives it the email (`DELETE FROM sessions WHERE user_id = ?`, from #1193 review S1).
- api.ts, GET/POST /api/me (~line 531): when the cookie's token has no session, it calls createGuest and sets that guest's cookie.
- So an /api/me still carrying the old guest cookie when the batch lands makes a new guest. If its Set-Cookie reaches the browser after the verify answer's, it replaces the new account's cookie.

**Possible fixes:**
- /api/me answers 401, with no new guest, when a token was sent but has no session. Only a request with no cookie at all makes a guest.
- Or the client holds /api/me while a sign-in is in flight, and reloads the profile only from the verify answer.

**Test:** sign up from a guest's /profile with an /api/me fired just before verify returns (page.route can delay it), then expect the account to be signed in.
