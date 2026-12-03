# Delta review of #1211 "Chat and names (2)" (branch `claude/chat-names`, head `40dbbdbe`)

Read-only, effort high. Against the first review (`review/chat-names`, head `0274ec84`: M1, M2, S1-S6). Probes for the new findings are in
`delta-probes.test.ts` beside this file: copy it into `packages/server/test/` and run `npx vitest run packages/server/test/delta-probes.test.ts`.
On the PR's head all 4 of its tests fail, each where this review says. The first review's 7 probes all pass on the head, and so do
`text-filter.test.ts` (46), `chat-mod.test.ts` (11) and `accounts.test.ts` (35).

**Verdict: SHIP.** Both Musts are fixed at their cause, with tests. Every Should is fixed or skipped with a stated reason. The new
contact rule refuses what it should in its plain form, but it refuses a few ordinary lines ("dc T_T", "ig move20") and a dash beats it
("snap - joey_2011"). Both are a few lines in one function (a checked fix is below). They can go in this PR or a follow-up, so they don't block the merge.

## The first review's items

- **M1 fixed, at the cause.** `base` maps look-alike capitals by shape before it lowercases (`CAPS`, `text-filter.ts:67`, `:109`), so Greek
  Μ/Ν/Η/Υ, Lisu and Cherokee capitals read as the Latin letter they show as. The n-word with a Greek Nu and in Lisu, and the Lisu swear, are
  refused in chat and names, and "ΗunChess", "ΜOD", "ADMIΝ", "SΥSTEM" are staff's. `mixedScript` keeps lowering as typed (`:264`), so Greek
  written in capitals is still one script. I probed 17 everyday Greek words and phrases in capitals ("ΚΑΛΗΜΕΡΑ", "ΚΑΛΟ ΠΑΙΧΝΙΔΙ", "ΣΑΧ ΜΑΤ",
  "ΒΑΣΙΛΙΣΣΑ" and others) and all pass. Small L for capital I is read only in staff's words (`staffLetters`, `:432`): "ADMlN" and "Admln"
  are refused. Tests: `text-filter.test.ts` "the review of #1211", first two cases.
- **M2 fixed, at the cause, names only.** `splitName` (`:163`) parts a name at any run of marks between two characters: "[MOD]Joe",
  "(Staff)Bob", "Mod|Joe", "Mod·Joe", "[KKK]Bob" and "Ma'Admin" are refused. These still pass: "[TTV]Joe", "(JP)Kenji", "O'Neil", "D'Arcy",
  "Ka'iulani", "Ra'ed", "Shi'a", "Mo'Dupe", "Jean-Luc", "A.J. Styles", "Tom&Jerry". Chat isn't parted ("she's hit the rook" passes).
- **S1 fixed.** `AGE_RE` (`:345`) reads 10 to 19 straight after a letter and 8 or 9 only when no letter comes before. "Lily13f" and
  "im13f" are refused; "#b2ac9f", "B9F", "gr8 f", "R8f7" and "Nf8" pass.
- **S2 fixed.** `chatModMoves` (`chat-mod.ts:119`) puts the guest's hold on the account in the same batch, before the guest row is deleted.
  It uses the older time if both rows were held and resets the account's name and icon. A guest that was never held leaves the account
  alone. `signInTo` re-reads the account after the batch (`accounts.ts:895`), so the reply already shows "Player". Tested
  (`chat-mod.test.ts`, "a held guest signing in…"). Resetting an innocent account's name is a design choice, and it is stated.
- **S3 fixed.** For names `NAME_LINK_RE` (`:307`) reads only "://", "www.", a .com/.net/.org ending (typed or spelled out) and a path.
  "P.de Jong", "Jo.Ly" and "A.Co" pass; "Joe.com", "joe.tv/x" and "discord.gg/abc" are refused. "xxx" is off the list for chat too, which
  the PR body says. "Hentall" and "Molestina" are allowed.
- **S4 skipped, with a reason** (live names before launch are Eric's and test accounts). Fine before launch. It goes back on the
  list at launch.
- **S5 fixed.** A ZWJ between letters is allowed (`:404`). "Ad‍min" (with a ZWJ) is still staff's and the n-word with a ZWJ is still
  refused, because `strip` removes Cf characters before matching.
- **S6 fixed.** `text-filter*.ts` is in both foundation lists of `e2e/areas.json` and is no longer in the chat area only, so a filter change runs everything.
- **N4 fixed** in `checkName` (a trailing ZWJ is dropped after the cut). See D-N2 for `seatName`.

## The new contact rule (an app's short name, then a handle-shaped word)

It refuses what the brief names: "ig joey_2011", "snap @joey", "dc joey#1234", "sc bob99", "IG Joey_2011", "ig is joey_2011", and
look-alike app names ("ѕnар", Lisu "ꓢꓠꓮꓑ"). Chess talk passes: every move shape I tried after "ig" ("nbd7", "Bxf7+", "qxh7#", "e8=q",
"o-o-o", "0-0", "1.e4", "a1") and time controls ("3+2", "10+0"). "snap decision", "dc again sorry", "xbox 360" and "steam deck" pass too.

### Should

**D-S1. Ordinary lines refused as "No links or contact details in chat." (`handleShaped`, `text-filter.ts:335`).**
- Emoticons with an underscore: "dc T_T" (after a disconnect), "ig T_T", "ig o_o", "ig u_u", "ig x_x", "snap T_T". The rule reads an
  underscore beside a letter as a handle.
- Game words run into a number: "ig game10 was close", "ig top10 player", "ig round12", "ig move20 was bad", "ig elo1500", "ig im2400
  here", "ig mate10", "ig lvl50", "dc move30". The rule reads two or more letters followed by two or more digits as a handle. "ig" ("I guess") and "dc" (disconnect) are
  everyday words in game chat, which is why only the short names catch these.
- Fix (checked): an underscore handle needs at least 4 characters (`&& word.length >= 4`), and letters plus digits don't count when the
  letters are a game word (`GAME_WORD = /^(?:move|game|round|top|mate|elo|gm|im|fm|cm|nm|lvl|level|rank|rating|blitz|rapid|bullet|ply|depth|season|day|week|best)\d+$/`).

**D-S2. A mark between the app and the handle beats the rule (`HANDLE_AFTER_RE`, `:331`).** The rule needs whitespace and nothing
else between the two. These pass: "snap - joey_2011", "snap -> joey_2011", "ig→joey_2011", "ig@joey_2011", "ig - joey99",
"snap.joey_2011". The reverse order, "joey_2011 on ig", passes too. ("ig is: joey" also passes, which matters less.)
- Fix (checked): separator `(?:\s*[-–—>→.]+\s*|\s+|(?=@))`, plus `HANDLE_BEFORE_RE = (?:^|\s)(@?[\w#.]+)\s+on\s+(?:APPS)(?![a-z0-9])`,
  with both sets of matches going through `handleShaped`.

With both fixes applied in a scratch copy, D-S1 and D-S2's probes pass and so does all of `text-filter.test.ts`, including the 8,332-name and
9,000-username guard and the PR's own chess-talk list. "play it on steam", "gg on tt", "e4 on ig", "ig. nice", "dc. again" and
"snap -- what" still pass.

### Nits

- **D-N1.** Names that start with an app's name and end in a handle shape are refused: "Xbox Gamer99", "Steam Pro99", "Ig Sam_99". This
  matches "Roblox Fan" being refused already (S4), so it belongs under "blocked by design" if anyone asks. No change needed.
- **D-N2.** `seatName` (`text-filter.ts:463`) still cuts at 16 without the tidy `checkName` now does, so "Joanna Smith 👩‍💻" or
  "Joanna Smithers👍" typed for a seat becomes "Player 3" (a ZWJ or half a surrogate pair is left at the end). This is rare, because a seat
  usually takes the saved name, which is already 16 or shorter. Fix: move `checkName`'s tidy into `text-filter.ts` and have both use it.
- **D-N3.** The town and global chat show a sender's name through `isBlockedText` (`town-chat-api.ts:200`, `global-chat-api.ts:105`), which
  doesn't check staff's words. A name saved before Dec 3, such as "ModJoe", still shows there while seats show "Player". This is S4's case and
  is covered by its reason.

## 3. Every typed line and every name save uses the same list

Every typed line goes through `chatRefusal`. Global chat uses `typedText` (`global-chat.ts:166`). Lobby, match and Squads match chat use
`typedSay` → `typedText` (`lobby.ts:4971`), and so does the duel (`duel-room.ts:581`). The town calls `chatRefusal` directly
(`town-chat.ts:252`), after the same `tidyMessage`. The town's challenge notes are written by the server, and no player types them. Every
name that gets saved goes through `checkName` → `nameRefusal`: the profile PATCH (`api.ts:743`), a new guest, residents and test accounts
(`cleanName`). Lobby, Squads and event seats use `seatName` → `nameRefusal` with staff's words checked. Ranked and the ladder show the
saved name.

## 4. The added column and its migration

This round doesn't change it. `users.name_held INTEGER` is added through `COLUMNS` (`accounts.ts:368`) with `ALTER TABLE … ADD COLUMN`,
with no default and no backfill. Old rows read NULL, which means free, and every reader treats NULL that way (`updateProfile`'s
`AND name_held IS NULL`, the 403 at `api.ts:738`). The merge statement's params (`?1` = account, `?2` = guest) are in the right order,
and the statement runs before the guest row is deleted. It is safe on existing rows.
