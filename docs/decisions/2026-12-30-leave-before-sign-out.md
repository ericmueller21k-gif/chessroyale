# Signing out waits until the lobby has been told (Dec 30, 2026)

`e2e/signup.spec.ts`, "signing out on Settings loaded again…", failed once on #1925's run: the lobby was never told.

**Two causes give that failure.** The game's: a page that only remembers its seat has no socket open, so its Leave needs a new one, and the
sign-out went right behind it. Done first, the lobby refused the Leave and kept the seat: the match began with its player gone. Forced by
holding the Leave's socket, it happened every time. The test's: it could load Settings before the lobby's welcome, with no seat kept yet.
Which one CI met isn't known. Both are fixed.

**Now.** Signing out and deleting the account wait until every last word is said (`partingsSaid`, `link.ts`), at most `LEAVING.confirmWaitMs`
(4 s, a resign's wait), leave once more for a queue joined meanwhile, and then end the session. A connected page doesn't wait.

**Calls made.**
- With no way through the sign-out goes on, and the seat is kept as before. Several seats share one wait. A closed place has nobody to tell.
- Hiding or closing the page ends the wait, and the sign-out still goes.
- A sign-out or a delete is for the account the page shows. A page from before that said so can still sign out, and reloads to delete.
- The parties and lobby a device goes back to are forgotten as the leaving starts, and put back if the sign-out fails.

**The lesson.** What must be said as this account is waited for before its session ends. Sending it first isn't enough on two connections.
