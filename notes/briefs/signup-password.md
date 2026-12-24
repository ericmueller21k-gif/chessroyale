# Sign-up: Google or a username and password (Eric, Dec 24)

Branch `claude/signup-password`, from main. **Full lane** (stored data, sign-in, legal pages): an independent reviewer reads it.
Read first: `CLAUDE.md`, `rules-common.md`, `wave2-common.md` (this folder), `docs/areas/accounts.md`, `docs/areas/payments.md` ("Who may buy"),
`.claude/LESSONS.md`, `docs/rules/writing.md`, `docs/rules/eric.md`. Pictures Eric approved: `assets/signup-phone.png`, `assets/signup-computer.png`.

Eric: "I want it as easy as possible for players to sign up, like legally speaking"; "I don't like how it asks for your birthday first"; and on the
pictures: "In password field put the password requirement in gray light text that removes itself once you start typing, other than that looks good,
we should not allow username swaps after an account is made, or if we do it's just one per account".

## What he approved
1. **Create your account:** Continue with Google; or Username, Password, Email (optional), "An email gets you back in if you forget your password.", Play.
   Under it "I already have an account", "By playing, you're 13 or older and agree to our Terms and Privacy Policy.", then Play as a guest.
2. **The password rule is the field's gray placeholder**, gone at the first letter: "Password (8 or more characters)". Say it to screen readers too, and
   when Play is pressed with a shorter one, say so in plain words.
3. **No birthday at sign-up.** The coin shop's own question at the first Buy stays.
4. **Ranked 1 v 1 needs a confirmed email.** Google's verified email counts. Nothing else needs one.
5. **On a phone the board at the top gets smaller** so Play fits without scrolling, at every key size that can hold it.

## The director's calls (tell me if the code argues against one)
- **The username is the player's name**, up to today's length and through today's filters (`checkName`, reserved words). Names aren't unique today: make
  them so, whatever the case, for new accounts and for changes. Look-alike letters count as the same if the filter's folding makes that cheap. A small table
  keyed by the folded name (key, user) is one way. Accounts that already share a name keep it; the oldest holds the key.
- **One name change per account**, enforced on the server. The edit sheet says so before you use it, and shows the field greyed with the reason after. The icon
  stays free to change. A moderator's reset doesn't use it up; neither does the pick after it. Your old name stays yours, so nobody can pose as you.
- **Google:** a new account picks a username on one small step before it goes in ("Pick your username", one field, Play). Not counted as the change.
  Existing accounts keep their names and get their one change.
- **"I already have an account":** username or email, password, Continue with Google, and "Email me a code". The emailed code that exists today **is** the
  forgotten-password path: sign in with it, then set a new password. No separate reset link. Setting or changing a password ends the other sessions.
- **Existing accounts** (Google, email code) sign in exactly as today and may add a password in Settings.
- **The optional email** isn't tied to the account until it's confirmed by a code: never block sign-up on it, never let someone claim another
  person's address, never say whether an address has an account. Settings and the greyed ranked 1 v 1 say how to confirm it.
- **The two email boxes** (updates, offers) leave the sign-up; both start off and live in Settings.
- **Passwords:** 8 or more characters, up to at least 64, any characters, no other composition rule; refuse the commonest ones and the username itself. Store
  only a slow, salted hash with its settings beside it, so it can be raised later. Look up what Cloudflare Workers supports today and its limits (WebCrypto's
  PBKDF2 has an iteration cap; `node:crypto` scrypt) and OWASP's current numbers, **measure** the time locally, and write the choice down. Never log a password.
- **Guessing:** limits per account name and per caller that can't lock the owner out (accounts.md's code rules are the model), the same answer and about the
  same time for a wrong name and a wrong password. Turnstile on sign-up when its keys are set, as on the code's start; say in the launch checklist that
  the keys must be set before launch. The ban gate, ban evasion and the throwaway-address list apply to the new way in as to the others.

## Legal (our call, written down, with sources you've read)
A new decision note supersedes `2026-10-16-age-gate-and-real-money.md` (its age gate) and `2026-11-12-signin-without-age.md`. Update Terms and Privacy
(`Legal.tsx`): the 13+ rule, what we store (a password's hash), no birth date at sign-up, accounts we learn are under 13 are deleted.
**One thing to solve:** the Buy question can tell us someone is under 13. Read COPPA's "actual knowledge" (FTC's COPPA FAQ) and propose what the app
does then; my starting point is that the purchase stops and the account is closed as "Delete account" does, saying why. Send me that proposal before you build it.
Check the EU, UK and Canada for anything that changes the plan. What goes in a public file never says how to get around a rule.

## Also
- Delete the old age step and its code rather than leaving it unused, with its device flags read once and cleared.
- Export and Delete account cover the new data. Test accounts, residents, beta testers and the e2e's sign-in keep working.
- New words go through `t()` where the screen already does; tell me the list, since the languages branch touches these files.
- Every key size, light and dark, with a 16-letter name and with each error showing. Nothing shifts when an error appears.
- **Before the wide work, send me within about 45 minutes:** pictures of the sign-up, the "I already have an account" view, the Google username step and the
  name-change sheet, at the small phone, 390 x 844 and 1366 x 768. I look at them before you go on with the screens; the server part doesn't wait.
- Push as you go. Finish with the sha and `notes/pr-body-signup-password.md` (40 lines or fewer; every changed or removed test check, old → new).
