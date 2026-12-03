# Sign-in codes: guessing, spam and lockout (Dec 3, 2026)

The accounts audit's issues 2 and 3: guessing never stopped (5 tries a code, 5 codes an hour, forever), a stranger could lock an owner out
by asking for their code, and one caller could have codes mailed to any number of addresses. Now (`accounts.ts`, numbers in `SIGN_IN`):
- **Wrong codes per address** (since the review the same day, the address no longer waits: its codes turn long,
  [2026-12-03-long-codes.md](2026-12-03-long-codes.md)): 10 a day across codes, then the address waits until its day is over ("Too many wrong codes for this address.
  Try again tomorrow."). A stranger can still make an address wait a day by guessing; that is the price of capping guesses at all (the
  brief's "then the address waits"). It bounds a guess at 1 in 100,000 a day per address, where it was about 1 in 1,700.
- **No lockout by sends (the call):** of the brief's two ways, "a new code never voids the owner's live one" is the simpler that holds for
  every device the owner has, a new phone included; "the owner's own device keeps a path in" needed a remembered-device cookie and still
  left a new device locked out. While a code is live, a request emails that same code again (the row keeps a seed, and the code comes from
  it only with the Worker's key), so a stranger's request only mails the owner the owner's code. The hour's fifth send keeps its code
  working until the hour is up; asked again then, nothing is emailed and the app asks for the code already sent.
- **Per caller:** 5 code requests a minute per caller's address, counted by Cloudflare's rate limit binding at the edge (`SIGNIN_LIMIT`
  in wrangler.jsonc), never stored by us. Per location and a minute at a time, so a loose filter, not a wall: Turnstile is the wall.
- **Turnstile:** built, off until Eric adds `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (DEPLOY.md, "Turnstile"; free).
- **`PAUSE_SIGNIN`:** the kill switch for every way a player signs in (the test-account and resident routes, service paths, still make
  sessions while it's on: the review's N5).
- **Codes hashed with HMAC** under `SIGNIN_KEY`, else `RESEND_API_KEY` (the secret every code's email needs already, so nothing for Eric
  to add). The e2e's local server gets its own key each run.
