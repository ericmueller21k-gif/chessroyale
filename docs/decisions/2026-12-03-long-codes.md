# Long codes past the day's wrong codes, so no lockout (Dec 3, 2026)

The review of #1193 (M1): the day cap on wrong codes let a stranger lock any address out of email sign-in with 12 requests. The brief took
the review's recommended fix. Past `SIGN_IN.wrongPerDay` (10) wrong codes the address stays open and every code emailed to it that day is
long: 10 of Crockford's 32 letters (core `sign-in-code.ts`; about 1 in 10^15 a guess), emailed as `ABCDE-FGHJK`, typed or pasted into the
same field. **The call:** a code has no tries of its own (they were 5), because any count a stranger can reach also ends the owner's code
(the review's S2). A 6-digit code is limited by the address's 10 a day, and the 10th ends it (it can't take more guesses); no wrong code
ends a long one, or is even written. The code the 10th ended is replaced at the next request whatever the hour's count (once a day at
most), so the owner always holds a code that works.

**The real bound on guessing** (the delta review's N2, Dec 3). A 6-digit code's guesses are capped: 10 a day, about 1 in 100,000 a day
per address. A long code's aren't: each wrong one is about 1 in 1.1×10^15, and only the request rate bounds them (`limits.ts`: 10,000 a
minute per IP address per Worker instance). Matching the 6-digit cap would take about 1.1×10^10 guesses a day, about 130,000 a second,
for one address. That's small enough to accept, and a cap that ended the long code would bring the lockout back, so there is none. What
ops gets instead: every refused check against a live long code is counted (`signin.longWrong` in the load-test counters) and logged on
the first and every 1,000th per Worker instance (`{ops: "signin-long-wrong", n}`, never the address; api.ts `longCodeRefused`).

**The code field** (the delta review's S1): a stranger can turn the owner's next code long while the owner's 6-digit field is open, so the
field takes either form. What's typed or pasted is read as long once it has a letter or more than 6 characters without the dash and
spaces, Sign in takes 6 digits or 10 characters, and a refused check says `long: true` when the live code is long. The code view has
"Send a new code" beside "Use a different email", greyed for the 30 seconds after a send.
