## Chat and names (2): one list for names and chat, staff words, invisible characters, a reset that holds

**Lane: full** (stored data: an additive column; what every player may be named). **Label: `full-e2e`.** Main merged in. Briefs: `notes/briefs/chat-audit-fixes.md` (PR 2), then `chat-names-fixes.md` for the review (`review/chat-names`: M1, M2, S1-S6; its 7 probes are tests now).

**What changed**
- **One list** (`text-filter-list.ts`, by kind): slurs and hate phrases, self-harm, threats, sexual words, grooming questions, contact handles
  ("my snap", "dm me", "ig: joey"), pretending to be staff; read through the look-alike handling, words written together split apart, phrases.
- **Names get all of it** but the mixed-alphabet rule. **Staff words** for admins only (HunChess, Moderator, Admin, Mod, Staff, Support, System).
  **Invisible, filler and direction characters** refused (emoji, Persian and Indic joiners and flag tags kept). One check: `accounts.ts` `checkName`.
- **A reset holds:** `users.name_held` (additive). A name or icon PATCH is a 403 saying why (other settings save); `updateProfile` refuses underneath;
  "Let them change name and icon" (`chat:release`) frees them.
- **The review's fixes:** M1 capitals read by their shape before lower case (`CAPS`: Greek, Armenian, Coptic, Cherokee, Lisu): "ΗunChess", "ΜOD"
  and the n-word with a Greek Nu or in Lisu are caught (the slur hole was on main too); l for I in staff words ("ADMlN"). M2 a name parts at any
  mark between two characters ("[MOD]Joe", "Mod|Joe", "[KKK]Bob"); chat doesn't ("she's hit"). S1 an age right after a letter, 10 to 19
  ("Lily13f", "im13f"; "B9F", "#b2ac9f" pass). S2 a held guest signing in holds the account, its name and icon reset (`chatModMoves`). S3 a name
  reads only unambiguous links ("P.de Jong", "Jo.Ly" pass); "xxx" off the list ("xXx_Joe_xXx"); Hentall, Molestina allowed. S5 a joiner between
  letters (Sinhala "Sri", Marathi). S6 CI traces `text-filter*.ts` (in `full` too): a filter change runs every spec, as names reach `lobby.ts`. N4: a cut name never ends in a joiner.
- **Eric, Dec 3 (the list on every typed line):** global, lobby, duel and town chat already ran it (`typedText`, `chatRefusal`); the fresh review's
  lines ("kys", "send nudes", "add my snap", "d1scord", digits in words…) are refused, now in tests. New: an app's short name then a handle-shaped
  word with no colon ("ig joey_2011", "snap @joey", "dc joey#1234", "sc bob99"); "snap decision", "ig Nf3", "ig 1500 is fine" pass.
- **Skipped:** S4 (count live names now refused): before launch those are Eric's and test accounts. N2, N3, N5-N7: trade-offs or optional copy;
  N1: Nazi (a Georgian given name) listed as blocked by design. Not here: l for I outside staff words ("SHlT"); chat parted at marks; digits across messages (PR 1); the
  entrance line, Terms and Handbook (PR 5); a hold surviving Delete account (PR 3). Rename cooldown dropped.

**What players see:** "That name is kept for HunChess staff. Pick another one." / "That name has an invisible character in it. Please type it
again." / "Type a name first." Held: the sheet's field, Save and Draw greyed with "A moderator reset your name and icon, so you can't change them."
This round adds no text: more look-alike and tagged names refused; initials with dots, "xXx" handles, Sinhala and Marathi names with a joiner pass.

**Checks changed (old → new), none guards a rule in eric.md:** earlier: `account-data.test.ts` users columns + `name_held`; `chat-mod.test.ts`
the review page's "Name and icon" line, a reset holds; test players off staff words (`residents.test.ts` "Admin Made" → "Made On Site",
`public-profile.spec.ts` "Rank Admin" → "Rank Tester", `ranked-tiers.spec.ts` "Ada Admin" → "Ada Tiers"); `chat-mod.spec.ts` + greyed sheet,
403, release. This round only adds: `text-filter.test.ts` "the review of #1211" (7), `chat-mod.test.ts` a held guest's sign-in, the 34 names;
`e2e/areas.json` moves `text-filter*.ts` from the chat area to `traced` and `full`.

**Tests (this round):** typecheck green; unit (server, core) 164 files, 2,697 green; e2e local (phone) chat-mod, account passed; cost
unchanged. False positives: the guard's 8,332 names (+34) and 9,000 usernames never refused; none of the 10,837 e2e strings newly refused.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRseWBQeC5SnwvKQT6V
