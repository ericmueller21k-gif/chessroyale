# Guests play only the bosses, for a 15-minute trial, with nothing on our servers (Dec 14, 2026)

Replaces [2026-12-02-guest-limits.md](2026-12-02-guest-limits.md).

## Eric's words

"We don't care about guest accounts. Guests is wasting resources. Somebody can make a damn account and sign it... It takes 2 seconds to
sign in. They can make a fake email. It doesn't matter... You don't need to worry about keeping guest shit on the books for anything."
"I don't even want guests playing any mode with other players, because they could just cheat so much easier. So I would limit guests
to honestly just playing against the bosses." "After 15 minutes, it kicks them out, and then they can obviously like reset their cookies
to reset that. That's fine, but we'll give them a message that just says like, your guest trial has ended... please use an email to
sign up... we don't care if you use a fake email... it helps preserve the integrity of the game... That's why we have to limit guest
stuff, because we don't want cheaters." "When they're on guest mode, the end game screen should just be completely wiped and just be
like nothing here, sign in to view." "I don't want anything wasting our server resources for them. So like the solo boss mode is the
only thing that doesn't cost us anything."

(He first said 50 v 50 and solo bosses, then narrowed it to the bosses alone: the narrower one is the rule.)

## What it is (where sign-in is set up; elsewhere, locally, in the e2e and on staging, guests play as before)

- **A guest plays only solo boss battles**, the first `GUEST.bosses` (3) of the boss menu, on the device (Stockfish in the browser).
  Everything else is greyed in place with the sign-up prompt: every mode on home (50 v 50 with all its queues and Bots, 1 v 1, Squads,
  Classic), Play with friends and every party, Auto chess, Events, the ladder, quests, friends, chat (the phone's chat button, quick chat
  on the profile), Chess Town, the Battle Tower, the Colosseum, the shop, the locker, Purchases, Edit name & icon, Download my data and
  Delete account. An address for any of them goes home with the prompt.
- **Nothing on our servers.** A guest has no `users` row and no session. GET/POST `/api/me` answers an empty profile made without the
  database (server `guest-profile.ts`: core's `profile` over a store that holds nothing). The **guest gate** (server `guest-gate.ts`,
  before every `/api/*` route and WebSocket, after the ban gate) refuses a request without a signed-in session on every route but the
  few core's `guestMayCall` names: signing in and up (`/api/auth/…`), `/api/me`, `/api/status`, `/api/problems` (a guest's errors only:
  its reports need an account) and an invite link's GET `/api/lobby/CODE`; plus Stripe's webhook and `/api/admin/…`, which check their
  own callers. The app asks nothing else (`account.ts` `api` refuses the rest unsent; the live line's poll and the engine server are
  skipped; a boss battle's start, result and XP calls return as for no account). The one write a guest's device makes is "Play as a
  guest"'s day count on the ops page (`funnel.ts`), which is ours and names nobody.
- **Why no row at all** (the brief preferred none if clean): it is clean. Every route already refused a request with no account, and the
  gate makes that the rule in one place, read from the ban gate's cached session read (no extra query). The cost was the app's: its
  guest needs a profile shape, which the server builds with the same code as an account's, and its own profile page, made on the device.
- **Guests from before Dec 14** (a session and a row): the gate treats them as any guest; their next `/api/me` ends the session and clears
  the cookie; the idle guests' purge (`GUEST.idleDays`, 90) erases the rows. The table `guest_crowd` (Dec 2's daily 50 v 50) is dropped
  by the schema.
- **Nothing of a guest's carries to an account.** A sign-in never joins or becomes a guest session (`api.ts` `joining`: a signed-in
  account only); a new identity makes a new account, and a known one signs in to its own. **Not done here:** the guest-merge code in
  `accounts.ts` `signInOnce` (the moves of results, wallets, ranks, tower and the rest) can't be reached from the API any more, but it
  and its helpers stay for a follow-up: removing them touches about ten modules' `*Moves` helpers and the many unit tests that use
  "a guest signs up in place" as a fixture, and PR #1414 has `accounts.ts` open. A follow-up PR deletes them.
- **The trial** (`GUEST.trialMinutes`, 15; app `trial.ts`): counted on the device from the first time it plays as a guest (past the
  landing page, `brc.guestTrial`); clearing the browser's data starts it again (Eric: fine). At its end, mid-battle too (the battle is
  dropped), the trial-ended screen takes the whole screen: "Your guest trial has ended." / "To keep playing, sign up with an email address.
  Any address works, and a throwaway one is fine." / "Accounts help us keep cheaters out of HunChess, which is why guests can only try
  the bosses." with Sign up and Sign in (the landing's box at that view; "Play as a guest" there comes back to this screen). A device the
  age gate marked too young can't sign up: the title and "Playing on needs an account.", no buttons. `?trial=SECONDS` is its test switch.
- **The end screen** for a guest: no headline, rewards, standings or review; "Sign in to see your results." with Sign up and Sign in, and
  the screen's own Home and Play again where they always are. Since the end screen has the ways in, the Dec 2 prompt after a guest's first
  finished game is gone.

## Calls made here

- The trial counts from the first guest visit past the landing page, not from opening the landing: reading the landing isn't playing.
- Error reports from a guest's device are kept (`/api/problems`, errors only): a first impression's crashes are the ones we most need to
  see, they name nobody, and they're capped as everyone's are.
- Eric's rules in `docs/rules/eric.md` that named guests (the street town "everyone's (players and guests)"; the ban rule's "Guests and
  the engine pool are unchanged") are updated by his words above; their guard tests changed only where a guest's request is now the
  gate's 403 (listed in the PR).
