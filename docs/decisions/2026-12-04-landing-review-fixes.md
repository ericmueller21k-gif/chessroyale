# The landing's review fixes (Dec 4, 2026)

The review of #1225 (`review/pr-1225`, `review.md`): M1 to M3 and the Shoulds the director listed. M4 (the sound credit) is not here: the
sounds PR merges first and its wording is Eric's.

## The age question before a way in is used (S5)

The landing has one box since Dec 3, so every newcomer typed an email (and was sent a code) before the question, and after a too-young
answer the code's record stayed until the purge (an hour, or a day with wrong codes).

- **A tap on "Continue with Google" or "Email me a code" on a device that hasn't answered asks the question first.** Nothing is sent
  until the answer: too young, the email never leaves the device and no code record is made. Old enough, the code is sent (or Google
  opens) at once, and the email typed is still there.
- **"I already have an account" under the question goes on without it.** Eric, Nov 12: "You should be able to go to the site on a fresh
  browser and log in without having to select an age if you already have an account". That rule is his, so it stays: the link is Sign
  in's path of Nov 12, and the server still asks once it knows the email or Google account has no account
  ([2026-11-12-signin-without-age.md](2026-11-12-signin-without-age.md)). The director can drop the link in one line if Eric would
  rather every fresh browser answered.
- **A too-young answer to that later question deletes the code's record at once.** The app sends the waiting address and its code with
  the answer; the server deletes the `email_codes` row only when the code is that address's live code (`forgetEmailCode`, one
  statement), so nobody can delete a record that isn't theirs, and the answer says the same whatever it finds. An "old enough" answer
  is sent alone, as before.
- **The legal reasoning (ours to decide, Nov 30).** We are a general-audience game, so COPPA's duties start when we know a visitor is
  under 13. After a too-young answer we now hold nothing typed on that device: no account was made, the address was never sent (the
  usual path) or its record is deleted with the answer (the "I already have an account" path), and the device keeps only the answer.
  The email service's own log of a code it delivered is the one copy outside our database; the privacy page's "If we learn we have
  personal information from a child under 13, we delete it" already covers it, and it only exists on the path a child reaches by
  saying they have an account. The privacy page needed no change.
- The email boxes show with the question; after it they aren't shown again under the code (the choice is kept and sent).

## The rest

- **M1:** below the height the page needs (about 706 px at 1280 wide, 760 at 1024), the computer page scrolls, laid out as at that
  height. `fitComputer` reads the height once with the page's height let go and sets `--lp-h`. Windows that fit are unchanged
  (1440 × 900, 1920 × 1080 and 1280 × 720 measured against the old build: every box the same).
- **M2:** `--lp-lift` stops 12 px under the links and credit as well as 24 px under the caption; `--lp-top` never pushes the right
  column past its rows.
- **M3:** a device that answered before shows the email boxes under the ways in, and the kept room now has them in the code's step. On
  a computer that box is 357 px, so 1280 × 720 scrolls by 54 px for that visitor.
- **S1, S2:** the question has "Back" (or "Use a different email"), the guest link stays under every step, and a too-young answer keeps
  the box's height. Google's "Then pick your Google account again." moved into the links' row, so the box is the size Eric approved
  (289 px on a computer, 307 at 390); at 320 it is 14 px taller.
- **S6, S7 (words):** "Everything you can buy is cosmetic." (Mercenary's coins are earned and change a match; the Handbook's point says
  the same now); "A real person reviews the case before anyone is banned." (the Handbook's sentence: the silent pool and the lock act
  with no person); "1 v 1 is plain chess on a real clock for a real rating."; the 1 v 1 slide, "Ranked 1 v 1 is a full game of true
  chess against one opponent on a real clock." (the review's line dropped Eric's "emphasizing 1v1 is a full fledged true chess", so
  that stays, as one plain sentence); the code's button says "Continue" under "Sign in or sign up".
- **S8:** light theme only: Chess first's Read more `#8a5f05` (5.0:1), the credit `--fd-sub` (6.0:1), an idle dot `#80868f` (3.3:1).
  The badges keep Eric's colors, the white pawn on gold in the dark theme too (1.68:1, decorative; his pick of the icons).
- **S4:** not a double count. One POST counts one (30 POSTs count 30, `funnel.test.ts`; one tap sends one POST, `landing.spec.ts`).
  The number is taps, and anyone can still run it up: left as the review's S4 describes for the director to weigh.
- **S3:** a clip asked to play that hasn't started when its slide's 5 s are up is dropped (its download stops) and the slides after it
  show stills; a tap on a dot or a swipe asks for that slide's clip again.

Not done: M4, S9 and the Nits.
