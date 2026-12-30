# Signing out waits until the lobby has been told (Dec 30, 2026)

`e2e/signup.spec.ts`, "signing out on Settings loaded again…", failed once on #1925's run: the lobby was never told.

**Cause (the game's).** A page that only remembers its seat has no socket open, so its Leave needs a new one. The sign-out went to the server
right behind it. When the sign-out was done first, the lobby answered "That seat belongs to another account." and the seat stayed: the match
began with it, its player gone. Forced here by holding the Leave's socket, it happened every time.

**Now.** Signing out and deleting the account wait until every last word on its way has been said (`partingsSaid`, `link.ts`), at most
`LEAVING.confirmWaitMs` (4 s, the wait a resign has), and then end the session. A connected page's Leave was always in time.

**Calls made.** With no way through in 4 s the sign-out goes on, and the seat is kept as before: a sign-out is never blocked by a lobby.
Several seats share one wait. If another tab signed in to another account meanwhile, that one is neither signed out nor deleted. The e2e test
now holds that socket for a second, so it fails every time without the fix.

**The lesson.** What must be said as this account is waited for before its session ends. Sending it first isn't enough on two connections.
