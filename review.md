# Review of #1211 "Chat and names (2)" (branch `claude/chat-names`, head `0274ec84`)

Independent review, read-only, effort xhigh (brief: `notes/briefs/review-chat-names.md`). Every claim has a probe in
`review-probes.test.ts` beside this file: drop it into `packages/server/test/` and run
`npx vitest run packages/server/test/review-probes.test.ts`. On the PR's head all 7 of its tests fail, each where this review says.
Offensive probe strings are written as escapes or ROT13, as the list is.

**Verdict: not yet.** The stored data is safe and the hold works where the PR says it does. Two Musts in the new staff-word check
(look-alike capitals, and tags glued on with brackets) let a non-admin show as "MODERATOR", "HunChess" or "[MOD]Joe". The look-alike
fix also closes an older hole that lets the n-word through chat and names. Both fixes are a few lines in `text-filter.ts`.

## What holds (checked, no action)

- **Stored data.** `users.name_held INTEGER` goes in through `COLUMNS` (`accounts.ts:368`), so the schema version changes and
  `schemaRun` runs `ALTER TABLE users ADD COLUMN` once, with no default and no backfill. Old rows read NULL, which means free.
  `getUser`, `userFromToken` and `signInTo` select the column the same way they already select `resident` (an earlier added column).
  The download is `SELECT *` (`account-data.ts:441`), so the hold is in it. Deleting the account deletes it with the row.
- **Nobody is locked out.** The app sends name and icon on their own PATCHes (`account.ts:589`, `PlayerProfile.tsx:188,231`); pawn,
  chat and emails go separately, so the 403 (`api.ts:738`) never blocks other settings. `updateProfile` re-checks underneath with
  `AND name_held IS NULL` (`accounts.ts:718,724`), so a stale `current` can't slip a change past the route.
- **The hold works for a rename, a new request and another device.** PATCH name or icon is a 403 with `NAME_HELD`. A lobby, Squads,
  ranked or event seat takes the account's name ("Player"). A new device that signs in to the held account stays held (probe (b) in
  the notes below). An admin's `chat:release` frees it, and the page shows "held since" or "theirs to change".
- **Blank and invisible names.** Empty, spaces only, U+3164, U+2800, U+115F, ZWSP, U+202E, LRM, word joiner, soft hyphen, combining marks
  alone, VS16 alone, tag characters and private use are all refused. Emoji ZWJ sequences, skin tones, the England flag, keycaps and
  Persian ZWNJ pass.
- **False positives on real names.** All of these pass: Modi, Modric, Modupe, Staffan, Stafford, Admiral, Badminton, Supporter, Sexton,
  Essex, Analise, Cumberbatch, Titus, Raper, Nigel, Niger, Spicer, Heilman, Kunta, Fukuda, Kyson, Yamashita, Shitara, Pissarro, Kshitiz,
  and names in Arabic, Hebrew, Greek, Cyrillic, CJK and Vietnamese. None of the 533 name literals in `e2e/` is refused. The ones the
  probe flagged are button labels and viewport names, plus the admin-only "HunChess" tests.
- **Eric's rules on the changed screen.** The edit sheet keeps the field, Save and Draw in place, greyed, with the reason under them.
  The note shows from the moment the sheet opens, so nothing shifts while it's open. Home's icon opens the sheet, not the picker, while
  held. The admin's release button shows greyed while nothing is held. No guard test in `docs/rules/eric.md` was changed.
- **Cost.** `isBlockedText` is about 20 µs per name and `chatRefusal` about 46 µs per line on this container. Both run once per
  message or seat, never per frame.

## Musts

### M1. Look-alike capitals are read as the wrong letter: staff words pass, and so does the n-word (`text-filter.ts:71`, `:34`)

`base` lowercases before the look-alike map. Several Greek capitals look exactly like Latin ones, but lowercase to a letter the map
reads as something else: Μ→μ→"u", Ν→ν→"v", Η→η→"n", Υ→υ→"u". Lisu capitals (U+A4D0–A4FF, a whole Latin-capital look-alike
alphabet) aren't in the map at all, and a word wholly in Lisu also passes chat's mixed-alphabet rule because it is one script.
- Probe (names, all pass): `"ΗunChess"` (shows as "HunChess"; Eric's Nov 27 rule), `"ΜOD"`, `"Μoderator"`,
  `"ADMIΝ"`, `"SΥSTEM"`, and `"ADMlN"` (lowercase L for capital I, which looks the same in the app's sans-serif font).
- Probe (chat and names, all pass): `"Ν" + rot13("VTTRE")` (the n-word with a Greek capital Nu), the n-word in Lisu capitals
  `"ꓠꓲꓖꓖꓰꓣ"`, and a swear in Lisu `"ꓢꓧꓲꓔ"`. These also pass on main, so this part is
  pre-existing. It is the same fix as the staff words, in the file this PR rewrites.
- Fix: in `base`, before `toLowerCase`, map capitals by their shape. Use the Greek capitals (Α Β Ε Ζ Η Ι Κ Μ Ν Ο Ρ Τ Υ Χ), the Lisu
  block and the Cherokee capitals, taken from Unicode's confusables as `LIKE` was. For the staff words, read `i` as `[il]` the way
  `loose` does (STAFF uses `repeats` today, `text-filter.ts:362`). Add the probes to `text-filter.test.ts`.

### M2. Staff tags glued on with brackets or other marks pass (`text-filter.ts:120`, `isReservedName` `:354`)

`splitCase` splits only camelCase and `_ . -`. So "Mod Joe", "ModJoe" and "{Support}" are refused, but the commonest way to fake a
tag is not:
- Probe (all pass): `"[Mod]Joe"`, `"[MOD]Joe"`, `"(Staff)Bob"`, `"Mod·Joe"`, `"Mod/Joe"`, `"Mod:Joe"`, `"Mod|Joe"`.
- Fix: in `isReservedName`'s split reading, treat any run of other marks between two characters as a break:
  `.replace(/(?<=\S)[^\p{L}\p{N}\s]+(?=\S)/gu, " ")`. Checked: "[Mod]Joe" becomes "[Mod Joe" and is caught, and the first reading
  still keeps leetspeak symbols ("Adm!n"). Keep this to staff words if the wider split worries anyone for the list.

## Shoulds

### S1. An age glued to a word passes since `0274ec84` (`text-filter.ts:275`)
The new look-behind `(?<![\p{L}\p{Nd}#])` was added to stop the color "#b2ac9f". It also lets through every age typed straight after a
letter.
- Probe, names that pass: "Lily13f", "Emma12yo", "mia14yo", "Ava13F". Chat that passes: "im13f", "Im14yo", "iam12yo", "me13f lol",
  "u13f?". All of these were refused one commit earlier.
- Fix (checked): `(?<![\p{Nd}#])(?<!#[0-9a-f]+)`. It catches all of the above, and "#b2ac9f", "#9f", "color #a19f", "15m", "f8",
  "Nf8" and an opening line still pass.

### S2. A held guest's hold is lost when it signs in to the player's existing account (`accounts.ts:865`)
The merge moves the guest's chat log, so a chat ban follows the player. The hold is a `users` column, and it goes when the guest row
is deleted.
- Probe: reset a guest, then sign it in to an existing account. The account's `name_held` is NULL, a rename to "RudeAgain" saves,
  and the account's log shows "merged, reset" while its page says "theirs to change".
- Fix: add one statement to the merge batch, before the guest row is deleted:
  `UPDATE users SET name_held = COALESCE(name_held, (SELECT name_held FROM users WHERE id = ?guest)) WHERE id = ?owner`.
  Decide also whether the account's own name and icon are reset with it. I'd say yes: the moved "reset" row then matches the account.

### S3. New false positives on real names: the link rule and "xxx" (`text-filter.ts:244`, list `:68`)
Names now get the contact rules, and the bare "name.tld" link rule reads two-letter endings that are name particles or initials.
- Probe (all refused): "P.de Jong", "J.De Vries", "M.De Luca", "A.Co", "Ana.Ca", "Jo.Ly", "Lu.Io". Gamer handles "xXx_Joe_xXx" and
  "xXxSniperxXx" are refused too, because the decoration reads as the whole word "xxx". Rarer: "Hentall" (l for i in an entry),
  "Molestina".
- Fix: for a name, read only the unambiguous link shapes (`://`, `www.`, `.com/.net/.org`, a path). Either drop "xxx" from names, or
  accept that it blocks a common handle style and name it under "blocked by design". Add these to `common-names.txt`, which has no
  initials with dots.

### S4. Existing names the new list refuses turn into "Player N", and nobody tells the player
`seatName` now runs `nameRefusal`, so names saved before Dec 3 change in lobbies, Squads, events and ranked, while the profile and home
still show them.
- Probe (`seatName`, non-admin lobby → ranked): "Tech Support" → "Player 3" / kept; "Mod Squad" → "Player 3" / kept; "J.de Vries",
  "Sexy Sadie", "Kik", "Roblox Fan", "xXxNinjaxXx", "Bob 1234567" → "Player 3" / "Player".
- Suggest: before merging, count how many live names the new check refuses (a one-off read of `users.name` through `checkName`). If
  it's more than a handful, give the profile a flag, so the edit sheet can say "Your name isn't allowed any more. Pick another one."

### S5. A zero-width joiner inside an Indic name is refused (`text-filter.ts:328-332`)
- Probe (refused as "an invisible character"): Sinhala "ශ්‍රී" (`ශ්‍රී`, "Sri", common at the start of
  Sri Lankan names) and Marathi "र्‍य" (eyelash ra).
- Fix: allow U+200D between letters, as U+200C already is: `(?<=\p{L}\p{M}*)‍(?=\p{L})`. `base` strips Cf before matching, so
  a ZWJ can't hide a word from the list, and a name still needs a visible letter.

### S6. `e2e/areas.json:943` maps the filter and its list to the chat area only
Since this PR every name in every area goes through these two files (profile, lobby and Squads seats, ranked, events). This PR's
own "Rank Admin" and "Ada Admin" breaks were outside the chat area and were found by hand. Fix the cause in one of two ways: trace
`text-filter*.ts` to the areas whose specs name players, or add a unit test that runs every e2e name literal through `checkName`
(about 530 strings, a second of `check`). Director's call which.

### Known and stated (no action beyond keeping it listed)
Delete account, then signing up again with the same email, starts free: probe (c) below makes a new "Player", and "RudeThird" saves.
The PR body says so ("PR 3's hashed record could carry it"). A chat ban doesn't survive deletion either, so this matches today's rules.
Keep it on PR 3's list, and make sure PR 5's Terms and Handbook text doesn't promise more.

## Nits

- **N1.** "Nazi Paikidze" (a US women's chess champion) is refused by the whole word "nazi" (`text-filter-list.ts:42`, pre-existing).
  On a chess site that belongs in the decision note's "blocked by design" list.
- **N2.** After dropping "email:" and "phone:" (`:267`): "email: joey2011 yahoo" and "my email is joey2011 outlook" pass, because a
  mail service word without "at" or "@" isn't read. "phone: 555" then "1234" across two messages is PR 1's per-player state, as stated.
- **N3.** Chat lines refused that are honest: "never share your password", "go hunchess team", "my channel is chess stuff". Also,
  pre-existing: "white power play", "spic and span".
- **N4.** `checkName` cuts at 16 UTF-16 units (`accounts.ts:592-593`). It drops half a surrogate pair, but can leave an emoji
  sequence's trailing ZWJ. Example: "Joanna Smith 👩‍💻" is cut to "…👩" plus a ZWJ, and is then refused as "an invisible character" the
  player never typed. Drop a trailing U+200D or U+FE0F after the cut, as with the half pair. The doc comment says "never half of an
  emoji".
- **N5.** Pass, but could be refused: U+16FE4 (Khitan filler) beside a letter, and U+FFFC. Pass, and are fine to leave: "Sup port",
  "Sys tem", "Ad min", "MODJOE".
- **N6.** The server accepts `chat:release` with nothing held and logs "name and icon released". The button is greyed in that case,
  so this is harmless.
- **N7.** The held note doesn't say how to ask for a new name. One clause naming the support email would answer the player's next
  question. This is optional under `writing.md`.

## Probes used (outside the test file)
- (b) A held account signed in to from a new device: it stays "Player" and held, and a rename doesn't save.
- (c) Delete account, then sign up again with the same email: a new "Player", not held.
- The cost loop, the `seatName` table in S4, the AGE_RE and split fixes, and the e2e name scan: tsx scripts run in the reviewer's
  scratchpad against the PR's sources, with the results as quoted above.
- CI at the time of review: `unit` green, the e2e shards still running.
