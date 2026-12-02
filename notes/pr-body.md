Eric, Dec 2: "guests should be super limited, a few bosses unlocked, no ranked, 50v50 allowed but 1 game only per device per day, no
shop, no town", a sign-up pop-up, and two email boxes at sign-up. FULL lane (stored data, sign-in): label `full-e2e`.

**What changes (where sign-in is set up)**
- Guests play bots, the first 3 bosses (Ginger, Boingo, Grex) and one public 50 v 50 per device and guest per XP day (08:00 UTC).
- Locked and greyed in place, each tap opening the sign-up prompt: the other bosses (on the stage, START greyed, "Sign up to play this
  boss."), 50 v 50's Party, Squads, 1 v 1, the shop (and the profile's Open locker), Chess Town (and the Battle Tower in it). After
  today's game, Solo queue and PLAY grey with "Sign up to play more today".
- The prompt: "Sign up to play everything. It's free and takes a few seconds. We keep only what the game needs, and we never email you
  offers or sponsors' news unless you say yes." Sign up / Not now / "Have an account? Sign in". Also once on coming home after the first
  finished game. Never on a too-young device (it keeps bots and the 3 bosses only).
- Two email boxes (account, fair play and game updates; events, sponsors and offers) wherever the next step can make an account: under
  the ways in once the age question is answered (Sign up's), and with the age question a sign-in waits on (a new email or Google account
  from Sign in). The first starts ticked only in the US; the second never. Settings' EMAIL rows change them for a signed-in account
  (greyed for a guest); "We don't send these emails yet".
- Privacy and terms lines updated (email use and the US default, a guest's 50 v 50 record and what stays after deleting an account);
  the Handbook says what a guest can play.

**Server (each lock enforced)**: `guest-crowd.ts` (table `guest_crowd`, claimed in the 50 v 50 lobby's hello, one batch; a leave before
the start gives it back; a reconnect to a held seat claims nothing; deleting an account erases only its own rows), `mayPlay`'s crowd
path, 403 `{message, signUp}` for the shop's/locker's/buying's writes, `/api/town/here`, `/api/tower*`, a guest's result against a
locked boss. `users.email_updates`, `email_offers` (NULL reads as no), sent with the code's check (`emails` in its body) or Google's
start (`?emails=`); `/api/auth/config`'s `updatesTicked` (Cloudflare's country is the US); the protocol's `error` gets `signUp?`.

**Decisions**: `docs/decisions/2026-12-02-guest-limits.md`, `2026-12-02-email-choices.md` (the legal call: box 1 pre-ticked only in
the US under CAN-SPAM, with its postal-address and unsubscribe rules for the later emails; unticked in Canada under CASL, where the CRTC
says a pre-checked box isn't express consent; not offered in the EU/UK), `2026-12-02-guest-limits-review.md` (the review's fixes and
the calls in them). Ranked 50 v 50 is the same public queue: a guest's seat is never read into mode ranks.

**The review's fixes** (`review/guest-limits`): 1 deleting a guest no longer frees the device's day; 2 the boxes with the age question
a sign-in waits on, sent as it goes again; 3 box 1 ticked only in the US; 4 the prompt's line; 5 Settings' rows work; 6 a reconnect
after the XP day turns claims nothing; 7 the privacy item names the match, the guest account and "up to 3 days"; 8 the Handbook's
sentence and Open locker greyed. **The delta review's two** (`review/guest-limits-delta`): Sign in's age question with the boxes keeps
Sign in's box on the landing (Continue joins the month and year's row; the box keeps unseen room for its tallest view, so narrower than
390 px every view has some space under the ways in: +15 px at 375, +89 at 320; `2026-12-02-signin-question-steady.md`); the Google
half of the boxes is tested.

**Tests**: `server/test/guest-limits.test.ts` (each lock, the cap: a second game refused, the next XP day allowed, an account
unaffected, two tabs at once, the purge, deleting a guest keeps the device's day, a reconnect after the day turns; email choices by
code, Google and PATCH, a new account from Sign in, the US default); e2e `landing.spec.ts` (guest home's locks and the prompt, phone
and computer, Open locker included; the cap; the server's refusal; the email boxes in both places, the US and elsewhere; the prompt
once after a first game; Settings' email rows greyed for a guest, changed and kept for a signed-in account; Sign in's age question
with the boxes, by email and by Google, keeps Sign in's box at 390 and 320, both projects, 1280 on the computer's). Server, core and app units green;
locally `landing` and `age-gate`, both projects.

**Changed checks (old → new)**:
- `e2e/landing.spec.ts` "landing: … guests play bots only …": a guest's 50 v 50 hint was "Solo vs 99 bots" at once → Solo queue first,
  then Bots shows it; the hint's "Sign in to play online" opened the landing → opens the prompt, whose "Sign in" opens it.
- `e2e/landing.spec.ts` "Sign up's email boxes … sent with the email's code" → "the email boxes … the first ticked only in the US;
  sent with the code's check": the boxes went with the code's start → with its check; box 1 ticked for everyone → ticked with the US
  config, unticked without it; + the age question's boxes when Sign in meets a new email; + Settings' rows.
- `server/test/guest-limits.test.ts` "the account keeps the two boxes as ticked": the boxes went with the email start → with the code's
  check; no boxes sent read as `{updates: true, offers: false}` → `{updates: false, offers: false}`.
- `getByLabel("Email")` → `{ exact: true }` in `age-gate`, `landing` and `fairplay` specs (the boxes say "Email me…").
- `e2e/front-door.spec.ts` "settings: the sections in order …": the signed-in list … HELP, TESTING → … HELP, EMAIL, TESTING.
- `server/test/account-data.test.ts`: pinned columns (+`guest_crowd`, +`users.email_*`).
- `app/test/age-gate.test.ts` "Google: back with the server asking, the box asks; the answer goes to Google again, back to the same
  page" → "…, with the email boxes": answered with no boxes, the trip to Google `?next=%2Fsettings` → answered with
  `{updates: false, offers: true}`, it ends `&emails=01` (fails with `emails` dropped from `signInWithGoogle(p.next, emails)`).
- Added, none changed: `e2e/landing.spec.ts` "Sign in's age question with the email boxes … keeps Sign in's box: nothing below moves,
  at 390 and 320", phone and computer (fails with the landing's `steady` dropped).
- None guards an eric.md rule. Sign up's question view still matches Sign in's size (`landing` "nothing below moves"), unchanged.

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR

---
_Generated by [Claude Code](https://claude.ai/code)_
