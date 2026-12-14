# Counting sign-ups after a guest trial (Dec 14, 2026)

**Eric:** "the guest thing I guess yea so we can see if guests are signing up or not."

**The call:** "Play as a guest" already asks the server to count the tap, so that answer sets the mark (`hc_guest`, HttpOnly, 30 days)
instead of the app writing a cookie. Every other cookie of ours is set by the server, and no app code changes. A new account made with
the mark counts `signupAfterGuest` in the same batch as `signup`; every sign-in clears it. It is unverified and only feeds the count.

**Privacy:** a first-party mark that feeds a daily number naming nobody, so it rests on legitimate interest without consent. The privacy
page lists it.
