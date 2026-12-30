# Signing out waits until the lobby has been told (Dec 30, 2026)

`e2e/signup.spec.ts`, "signing out on Settings loaded again…", failed once on #1925's run.

**Two causes give that failure.** The game's: a page that only remembers its seat needs a new socket for its Leave, and the sign-out went right
behind it. Done first, the lobby refused the Leave: the match began with its player gone. The test's: it could load Settings with no seat kept
yet. Which one CI met isn't known. Both are fixed.

**Now.** Signing out and deleting the account first read which account is signed in: not the page's, nothing is left. Then they leave, wait
until every last word is said (`partingsSaid`), at most `LEAVING.confirmWaitMs` (4 s), leave once more for a queue joined meanwhile (4 s
more), and end the session.

**Calls made.**
- No way through: the sign-out goes on, the seat kept as before. The account can't be read: it fails, nothing left.
- Hiding or closing the page ends the wait; the sign-out still goes.
- A request about the account is for the account the page shows. One that names none (an older page) can sign out and download, and is told to
  reload for the rest.
- The parties and lobby to go back to are forgotten as the leaving starts, and put back if the sign-out fails.

**Lessons.** What must be said as this account is waited for before its session ends. An e2e's `page.route` can drop
what a closing page sends.
