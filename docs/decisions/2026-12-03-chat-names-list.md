# One list for names and chat; staff words; invisible characters; a reset that holds (Dec 3, 2026)

Eric, Dec 3 ("go cheap for chat"): "Names: a much bigger list of disallowed names and phrases (the slur list plus self-harm, sexual,
contact-handle and staff words, generated across the filter's look-alike spellings), the same list for chat and names; reserved staff
words; invisible and direction-override characters refused; a moderator's reset the player can't undo. Mind innocent names (a list
that's too broad blocks "Kyson"): test the list against a few thousand common names. Drop the rename cooldown unless it's one line."
The review that asked for it: branch `review/fable-chat`, `review.md` items 2 to 4. Brief: `notes/briefs/chat-audit-fixes.md`, PR (2).

## What changed

- **The list** moved to `packages/server/src/text-filter-list.ts`, by kind: hate (the Oct 16 list, plus hate phrases), self-harm,
  threats, sexual words and asks, the questions someone grooming a child asks (age, boy or girl, where you live, secrecy, meeting),
  contact (the apps' names, "my snap", "dm me", "add me on", a handle after "ig:"), and scams (pretending to be staff, asking for a
  sign-in code or a password). Each kind has `anywhere` (inside a word), `words` (whole word), `phrases` (words in a row) and `allow`.
  Offensive kinds stay ROT13. Swearing keeps its own rules for words split up in a sentence.
- **Names get the whole list** (they got slurs only), read the same way as chat: links, emails, handles, seven digits or more, an
  age with "f" or "years old" ("13f"). Not the mixed-alphabet rule (real names still work), and not the scam phrases: a name's own
  staff rule reads those, so an admin can still be "HunChess Support".
- **Reading:** a second pass splits words written together ("KysLoser", "Staff_Bob", "x.Mod.x"); phrases are read on the words as
  typed ("dm me on dc"); v for u in swearing ("slvt"); l for i in the long slurs ("nlgger"); a slur's long entry across a short word
  and the next ("re tard": the short word first, so "Tran Ny" stays a name); seven digits counts digits written as words.
- **Staff words** (names only, an admin keeps them): HunChess, Moderator, Administrator across the name; Admin inside a word (not
  "Badminton"); Mod, Staff, Support, System, Sysop as whole words or their plurals, also written together ("ModJoe").
- **Invisible characters:** a name with a direction override, embedding or isolate, a filler or blank braille cell, a private-use
  character, or any invisible format character is refused ("That name has an invisible character in it. Please type it again.").
  Kept: a joiner inside an emoji, a non-joiner between letters (Persian), a flag's tags. Other spaces become a plain space (a
  Japanese keyboard's wide space).
- **A reset holds:** `users.name_held` (an additive column: when). The player's PATCH of a name or icon is a 403 ("A moderator reset
  your name and icon, so you can't change them."), other settings still save, and `updateProfile` leaves them underneath the route
  too. A moderator's new "Let them change name and icon" (`chat:release`) clears it. The profile carries `nameHeld`, so the edit
  sheet shows its field and buttons greyed with that line (nothing hidden).

## Calls made

- **"Official" isn't a staff word.** 128 of 7,464 usernames made from common names were "StevenOfficial", "kenneth_official": an
  honest handle. With HunChess, Admin, Mod, Staff or Support it's caught anyway.
- **Kept off:** "on youtube", "on twitch", "on twitter", "on xbox", "my email", "my number", "your number", "password" and "login
  code" on their own ("I saw it on YouTube", "I didn't get my login code" are honest). "where are you from" passes: a friendly
  question, unlike "where do you live". "porn" is a whole word, not inside one: Thai names (Pornchai, Pornthip) start with it;
  "pornhub", "pornstar" are found inside words. "penis" is a whole word (Pennisi, the Italian "penisola").
- **Blocked by design** (real names that are also a listed word; reports and a reset are for anyone hit): Dick (and the surname),
  Cock (a Dutch surname), Heil (a German surname; Eric's list), Kunt (a Turkish name, and Dutch for "can": the review's near spelling,
  one entry to drop), Anal (an Indian name), Fuk (Cantonese), Rape and Staff (rare surnames), Kyss (Swedish "kiss").
- **Not in this PR:** a phone number sent a few digits a message (the review's probe) needs a per-player window, so it goes with the
  shared typed-chat path (PR 1), which keeps per-player state. The rename cooldown is dropped (Eric: unless it's one line; it needs a
  column and a message). "X has entered the town" for too-young devices goes with PR 5. A hold doesn't survive Delete account (PR 3's
  hashed email record can carry it if wanted). Terms and the Handbook are PR 5's.

## How it was tested

`packages/server/test/data/common-names.txt`: 8,298 names (the US Census's 1990 first names and its top 3,000 surnames, public
domain; modern US names; names from about 40 countries; chess players; gamer handles), and in the test three usernames made from each
of the first 3,000. None is refused. Checked once, not kept: 30,000 Census surnames, 46,110 names from a world name dictionary, and 173
ordinary chat lines. What they found and how it was avoided is in the PR body.
