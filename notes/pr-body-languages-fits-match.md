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
- An end page's sentence that takes one row where English takes two keeps two rows, so nothing under it moves up.
- `Fit` (part A's commits): `hold` keeps a label at its own English width, and `asEnglish()` gives a function's words in English.

**What a player sees**
- In English: nothing changes. 37 screens compared as drawn at all eight key sizes and at 320 px, before and after: the same.
- In another language: the same boxes in the same places. The translators can now put the full words back (the list is in
  `notes/languages-fits-match-list.md`).

**Still open**
- The languages' files aren't changed here.

**Fixed after the first run was red**
- A bot's or a town game's rank pill looked up a tier it doesn't have (`town.spec.ts`).
- The scoreboard header's labels had a span inside a span, which its styles and `crowd-scoring.spec.ts` count. They are fitted in place now.
- At 320 px the podium's points and the 1 v 1 search's buttons had moved in English (`crowd.spec.ts`). They are back.

**Checks**
- Typecheck, `i18n.test.ts` and `no-english.test.ts`. The town, crowd, match screen, ranked, resign, sizes and Squads specs on phone and computer: pass, but
  `town.spec.ts`:794's loading outline, which main's own build also fails in that container and CI passes.
- A private copy of the languages guard, unchanged, with the full words in, in German, Spanish, French, Portuguese and Russian: all 28 match screens pass, with
  Spanish "¡Piso {floor} superado!" for the tower's line (it's in the translators' list).
- Stills: `stills/languages-fits-match`.
- `i18n.test.ts` adds the checks of `asEnglish` (part A's commit). No check was changed or removed.

Targeted lane: shared components and screens. A shared foundation (`Hud.tsx`) makes the e2e run every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu8BqtMnSwXdqXnCRy
