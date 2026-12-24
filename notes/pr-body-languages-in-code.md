# Languages: the last English words in the code

With German picked, a boss battle in play still showed English. Those words now come from the languages' files.

**English players see two changes.** Struck in a raid, the dock says "You played worst." instead of "You played worst. You finish th." while your place isn't known (online it comes with the results). And the claw machine says "Insert one boss token" (was "coin"), and "couldn't take your boss token" when it fails. Everything else reads and sits as before.

**In another language**
- Now translated: the boss dock's lines, the score bar, the two-board match, match challenges, Settings' sound names, the icon drawing tools, the shop's and crates' last lines, "TOWN" / "DUNGEON", Squads' vote countdown, labels for screen readers.
- Each language marks which words a narrow boss dock may drop, and has its own forms for him and her: `{champion|He|She}`.
- Scores use the language's decimal mark ("1,6"). French can say "1er". "3." keeps the room of "3rd" on the 50 v 50's end page. An end page's title box is as wide as the page, so a longer title never grows it.
- 184 new keys. **Each language branch must update two lines, or its placeholder test fails:** `boss.kingTap` (`{him}` is now `{champion|him|her}`) and `quests.streakDays` (its count now has forms, for "1 day" and "2 days").

**Left in English:** names, characters' speech, opening names, item descriptions, legal pages, testers' controls.

**So it doesn't come back:** `no-english.test.ts` fails on English words written straight into a screen; what stays is in its lists. It can't see a text kept in a variable first.

**Removed:** two pieces of `Crowd.tsx` that could never be drawn. `TowerScreen` stays: Eric had it kept for later (Nov 19).

**Changed checks (old → new)**
- `i18n-vars.test.ts`: also reads `marked(…)`.
- `claw.spec.ts`: "Insert one boss coin" → "Insert one boss token".
- `two-boards.spec.ts`: the same texts, read from `en.json`.
- New: `no-english`, `dock-words`, `i18n-forms`; more in `i18n-told` and `shop-words`. No guard of Eric's was edited.

**Tests**
- Typecheck; app and core units: 5,595 passed, and the app's 4,894 again with the newest main in. `boss-dock`, `two-boards`, `claw` e2e: 63 passed; 3 of them ran again on the final code and passed.
- English before and after at 440 x 786 and 1886 x 959: a boss battle solo and online, and 83 menus and end pages (measured before the last commits): running animations aside, no box moved. Only the title's own unseen box got wider.
- German in a throwaway copy (also before them), made-up words for the new keys: boss battles run solo and online, no box moves. The languages guard (`languages-coins` not run) still fails 5 of 59 screens there: four end pages on German's own titles ("Niederlage"), Settings on my overlong sound names. Chess Town timed out once under load and passed alone.

**Lane:** targeted. Stills: branch `stills/languages-in-code`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsYpNBKRkUssxUL881
