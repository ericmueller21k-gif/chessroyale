# Long codes past the day's wrong codes, so no lockout (Dec 3, 2026)

The review of #1193 (M1): the day cap on wrong codes let a stranger lock any address out of email sign-in with 12 requests. The brief took
the review's recommended fix. Past `SIGN_IN.wrongPerDay` (10) wrong codes the address stays open and every code emailed to it that day is
long: 10 of Crockford's 32 letters (core `sign-in-code.ts`; about 1 in 10^15 a guess), emailed as `ABCDE-FGHJK`, typed or pasted into the
same field. **The call:** a code has no tries of its own (they were 5), because any count a stranger can reach also ends the owner's code
(the review's S2). A 6-digit code is limited by the address's 10 a day, and the 10th ends it (it can't take more guesses); no wrong code
ends a long one, or is even written. The code the 10th ended is replaced at the next request whatever the hour's count (once a day at
most), so the owner always holds a code that works. A guess stays about 1 in 100,000 a day per address.
