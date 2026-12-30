# Title: Signing out waits until the lobby has been told, so the match never starts with the player missing

Signing out, and deleting the account, now wait until the lobby has been told the player is leaving. Full lane (sign-in).

**The cause** (the game's own): a page that only remembers its seat needs a new socket for its Leave, and the sign-out went right behind it.
Done first, the lobby refused the Leave: the match began with its player gone. The test had a gap too: it could load Settings before its seat
was kept, which fails the same way. Which of the two CI met isn't known.

- A sign-out or a delete first reads, once, which account is signed in: if it isn't the page's, or there's no connection, nothing is left or
  forgotten. If the servers can't say (a 5xx), it goes on: the request names its account.
- `partingsSaid` (`link.ts`) waits for every last word side by side, 4 s at most (`LEAVING.confirmWaitMs`), then leaves once more for a queue
  joined meanwhile, with 4 s of its own. A closed lobby, or a page hidden or closed, ends the wait. The Hidden Boss room's leave counts too.
- The parties and lobby the device goes back to are forgotten as the leaving starts, and put back if the sign-out fails.
- A request about the account (sign-out, delete, new password, added email, download) is for the account the page shows: it sends that id.

**What a player sees.** Signing out from Settings gives up the seat. A connected page, or one with no seat, doesn't wait. With no way through,
the button stays greyed up to 4 s, or 8 s with a second queue that can't be reached. The email and password cards stay up, greyed, until it's
done, and say why if it fails. A page open since before this is told "This page is out of date. Reload it and try again." for a new password
or an added email, and "Couldn't delete your account. Try again." for a delete; it can still sign out and download.

**Changed checks (old → new)**
- `parting-word`, "signing out, here or everywhere, and deleting the account…": two leaves before the session ends → three.
- `account-load`: signing out asks results, logout → results, `/api/me`, logout. "Another read is asked again…" counts every request → its own.
- `signup.spec.ts`: "signing out on Settings loaded again…" waits until its seat is kept, and the Leave's socket is held 1 s; "a username and
  a password make an account…" waits for the sign-out before it opens the next page.
- Test servers answer `/api/me` with the account signed in, and requests about the account send its id (`parting-word`, `hidden-fight`,
  `account-load`, `account-data`, `sign-up`, `typed-emails`, `password-leaks`, `account-hunt-lib`). `permissions-table`: a `user` row on all six routes.
- New: 16 in `parting-word`, one in `hidden-fight`, one in `accounts-audit` (all six routes), three in `signup.spec`.

**Run locally.** Typecheck. App, server and core unit tests: 10,367 passed, 3 failed (password tests in `sign-up` and `support-code`, at their 5 s
limit on this slow computer; they pass when their files run alone). `signup.spec.ts` on the phone: 17 passed, no retries. Its six sign-out and password tests also
passed on a computer, before the last change (the spec skips it, so that skip was lifted for one local run).

Why: `docs/decisions/2026-12-30-leave-before-sign-out.md`. Area pages: `accounts.md`, `hub.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtDxKvEDKjhbAnuWZd
