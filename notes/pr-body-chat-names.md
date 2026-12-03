## Chat and names (2): one list for names and chat, staff words, invisible characters, a reset that holds

**Lane: full** (stored data: an additive column; what every player may be named). **Label: `full-e2e`.** Branch `claude/chat-names`.
Brief: `notes/briefs/chat-audit-fixes.md`, Eric's merged PR (2). Review: `review/fable-chat`, items 2-4; its name, filter and reset probes
are now passing tests (`text-filter.test.ts`, "the list for names and chat (Dec 3)"; `chat-mod.test.ts`, "a moderator's reset holds").

**What changed**
- **One list** (`text-filter-list.ts`, by kind): the slurs, plus hate phrases, self-harm, threats, sexual words and asks, grooming
  questions (age, boy or girl, where you live, secrecy, meeting), contact handles ("my snap", "dm me", "ig: joey"), and pretending to be
  staff. Read through the filter's look-alike handling, plus words written together split apart (KysLoser, Staff_Bob), phrases on the
  words as typed, v for u in swearing, l for i in the long slurs, a slur across a short word and the next (re tard), digit words.
- **Names get all of it** (slurs only before), but the mixed-alphabet rule. **Staff words** for admins only: HunChess, Moderator, Admin,
  Mod, Staff, Support, System. **Invisible, filler and direction characters** refused (emoji joiners, Persian non-joiners, flag tags
  kept; a wide space becomes a space). One check, `accounts.ts` `checkName`, for the profile, a new guest and a lobby seat.
- **A reset holds:** `users.name_held` (additive column). A name or icon PATCH is a 403 that says why (other settings save);
  `updateProfile` leaves them underneath the route; "Let them change name and icon" (`chat:release`) frees them.

**What players see:** "That name is kept for HunChess staff. Pick another one." / "That name has an invisible character in it. Please
type it again." / "Type a name first." Held: the edit sheet's field, Save and Draw greyed with "A moderator reset your name and icon, so
you can't change them." (nothing hidden). More chat is refused; old names the list now refuses show as "Player" in the town and global chat.

**False positives found, and how they were avoided.** Kept as a guard: 8,298 names (Census 1990 first names, top 3,000 surnames, modern
US and international names, chess players, handles) and 9,000 usernames made from them, none refused. Checked once: 30,000 Census
surnames, 46,110 names from a world name dictionary, 173 ordinary chat lines.
- Allow-list: Craghead, Dildora (Uzbek), Kshitij/Kshitiz/Shitij, Harshit, Shital, Shitole, Reshit/Rushit (Albanian), Yoshito,
  Pissarides, Slutsky. Whole word instead of inside one: "porn" (Pornchai, Pornthip), "penis" (Penniston, Pennisi, "penisola").
- Dropped: "Official" from staff words (StevenOfficial and 127 more handles); "on youtube/twitch/twitter/xbox", "my email",
  "my number", "password", "login code" alone ("I saw it on YouTube", "I didn't get my login code"). "where are you from" passes.
- Kept passing by the matching rules: Kyson, Rapee, Raper, Sexton, Cumming, Analise, Titus, Thoth, Pedro, Modric, Model, Mood,
  Badminton, Staffan, Stafford, Supporter, Ecosystem, König Gábor, Tran Ny (a short word joins only the word after it), OrlandoTTV
  ("dot" + an ending only after a space or bracket).
- **Blocked by design** (one entry each to drop): Dick/Dicks, Cock (Dutch surname), Heil (German surname), Kunt (Turkish name; Dutch
  "je kunt"), Anal (Indian name), Fuk (Cantonese), Rape and Staff (rare surnames), Kyss (Swedish), "He Il".

**Not here:** "555", "123", "4567" across messages needs per-player state: PR 1's shared path. Rename cooldown dropped (not one line).
"X has entered the town" to young devices: PR 5. A hold doesn't survive Delete account (PR 3's hashed record could carry it). Terms
and Handbook wording: PR 5.

**Checks changed (old → new), none guards a rule in eric.md:** `account-data.test.ts` pinned users columns + `name_held`;
`chat-mod.test.ts` the review page's Chat line also shows "Name and icon: …", and a reset now holds; test players with a staff word
renamed: `residents.test.ts` "Admin Made" → "Made On Site", `e2e/public-profile.spec.ts` "Rank Admin" → "Rank Tester",
`e2e/ranked-tiers.spec.ts` "Ada Admin" → "Ada Tiers"; `e2e/chat-mod.spec.ts` + the reset's greyed sheet, 403 and release.

**Tests:** `npm run typecheck` green. Unit: server, app and core, 397 files, 6,006 tests green (after the residents rename); the chat,
names and lobby files again after the last filter change, 661 green. e2e (phone and computer): chat-mod, profile, chat, global-chat,
town-chat, lobby-chat, public-profile: 103 passed, 12 skipped, 1 failed ("Rank Admin", renamed, then passed). Every e2e line and name
string checked against main's filter: no line's outcome changed. accounts.ts and admin.ts run every spec on CI anyway.
