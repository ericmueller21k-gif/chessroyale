# Title: Room for the translators' words: matches, end pages, bosses, dungeon and town

Eric, Dec 18: a translation may run longer, but no box grows and the words stay inside their box. The translators had to use short, odd
words where the right one is longer than the English. This gives those labels room on the match side. The shop side is
`claude/languages-fits-shop`, and the two share the same `Fit` commits.

**What changed**
- The labels of the 1 v 1, 50 v 50, Squads, Auto chess, the end pages, the boss pick, the dungeon, the scoreboard's columns and the
  town's first hint are now a `Fit`: the box keeps its English size and a longer word is drawn smaller.
- Titles, lines and names that sized their own box take the width of the room they're in, so nothing beside them moves.
- A 50 v 50's rows over and under a phone's board fit their words: in French the board moved down 14 px, in Russian a row ran off the page.
- The chat's Team, All and Send give a longer word their padding before it shrinks.
- An end page's title and the line under it stand where the English ones do. A longer line takes the size that fits beside the gear.
- `Fit` (part A's commits): `hold` keeps a label at its own English width, and `asEnglish()` gives a function's words in English.

**What a player sees**
- In English: nothing changes. Compared as drawn on 37 screens at all eight key sizes, before and after: the same.
- In another language: the same boxes in the same places. The translators can now put the full words back (the list is in
  `notes/languages-fits-match-list.md`).

**Still open**
- The languages' files aren't changed here.

**Checks**
- Typecheck, the six unit test files that cover it and `no-english`. `crowd-play` and `match-screen` pass on a phone. Stills: `stills/languages-fits-match`.
- A private copy of the languages guard with the full words in, in German, Spanish, French, Portuguese and Russian: every match screen passes but two
  cases where nothing on the page moves (Russian "Уровень 1", Spanish "¡Victoria!"). The guard needs to allow those before the words go in.
- `i18n.test.ts` adds the checks of `asEnglish` (part A's commit). No check was changed or removed.

Targeted lane: shared components and screens. A shared foundation (`Hud.tsx`) makes the e2e run every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu8BqtMnSwXdqXnCRy
