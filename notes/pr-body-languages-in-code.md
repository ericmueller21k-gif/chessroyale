# Languages: the last English words in the code

With German picked, a boss battle in play still showed English. Those words now come from the languages' files.

**English players see one change:** the claw machine says "Insert one boss token" (was "coin"), and "couldn't take your boss token" when it fails. Everything else reads and sits as before.

**In another language**
- Now translated: the boss dock's lines, the score bar, the two-board match, match challenges, Settings' sound names, the icon drawing tools, the shop's and crates' last lines, "TOWN" / "DUNGEON", Squads' vote countdown, labels for screen readers.
- Each language marks which words a narrow boss dock may drop, and has its own forms for him and her: `{champion|He|She}`.
- Scores use the language's decimal mark ("1,6"). French can say "1er". "3." keeps the room of "3rd" on the 50 v 50's end page. An end page's title box is as wide as the page, so a longer title never grows it.
- 182 new keys. `boss.kingTap` changed from `{him}` to `{champion|him|her}`: **each language branch must update that line, or its placeholder test fails.**

**Left in English:** names, characters' speech, opening names, item descriptions, legal pages, testers' controls.

**So it doesn't come back:** `no-english.test.ts` fails on English words written straight into a screen; what stays is in its lists. It can't see a text kept in a variable first.

**Removed:** two pieces of `Crowd.tsx` that could never be drawn. `TowerScreen` in `Tower.tsx` is opened from nowhere and can go too (not touched).

**Changed checks (old → new)**
- `i18n.test.ts`: a translation has exactly English's placeholders → it may also count a word where English doesn't, and may leave out him/her. Every counted word has the language's number of forms → the same, but `{champion|…}` always has two. New: brackets come in pairs.
- `i18n-vars.test.ts`: also reads `marked(…)`.
- `claw.spec.ts`: "Insert one boss coin" → "Insert one boss token".
- `two-boards.spec.ts`: the same texts, read from `en.json`.
- New: `no-english`, `dock-words`; more in `i18n-told` and `shop-words`. No guard of Eric's was edited.

**Tests**
- Typecheck; app and core units: 5,591 passed (before the last commit, one CSS rule). `boss-dock`, `two-boards`, `claw` e2e: 63 passed (before the last three small commits).
- English before and after at 440 x 786 and 1886 x 959: a boss battle solo and online, and 83 menus and end pages: running animations aside, no box moved. Only the title's own unseen box got wider.
- German in a throwaway copy, made-up words for the new keys: boss battles run solo and online, no box moves. The languages guard (`languages-coins` not run) still fails 5 of 59 screens there: four end pages on German's own titles ("Niederlage"), Settings on my overlong sound names. Chess Town timed out once under load and passed alone.

**Lane:** targeted. Stills: branch `stills/languages-in-code`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsYpNBKRkUssxUL881
