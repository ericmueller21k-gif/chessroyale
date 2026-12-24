# Brief: room for the translators' words (two helpers, one part each)

Read first: `rules-common.md`, `wave2-common.md`, `lang-length-rule.md` here; `docs/areas/languages.md`; and all of `../translators-de.md`, `-ru.md`, `-pt-br.md`, `-fr.md` (Spanish follows).
Start: `claude/languages-ready` (#1774, not in main yet). Never push there. Once #1774 is in main, merge main once.

**Why:** the five translators had to use short, odd words where the right one is longer than the English, and some screens still miss the length rule (Eric, Dec 18: words may run longer, no box grows, the words stay inside their box).

**The parts**
- **A, shop side** (`claude/languages-fits-shop`): shop, crates, odds columns, champions, locker, trades, scoresheets, item cards, Welcome Chest, forge, quests, profile.
- **B, match side** (`claude/languages-fits-match`): the vote, 1 v 1, 50 v 50, Squads, auto chess, every end page (XP and RP boxes, ranks like "Gold III", places like "7th", the rows of numbers), boss picks, tower, dungeon, town and Colosseum.
- Not now: home, landing, sign-in and settings (sign-up, #1762, changes them), and the words still in the code (`claude/languages-in-code` has them, and the place column on the 50 v 50 end page).

**The job, for your part**
1. From the reports' "Fit list" and "real" misses, list each label with its longest wanted word over the languages.
2. Give it room at the cause: the label's box keeps its **English** size, and a longer word shrinks to fit (`<Fit>`), as elsewhere in the app. Never a bigger box (Eric: smaller text over bigger boxes). Never under 8 px in the pixel font, about 11 px in normal text; where the wanted word would go under that, the short word stays, and you list it.
   A box that takes the room a **shorter** word leaves ("7e" beside "7th", "Niv. 1/5") gets the English width as its least width.
3. English doesn't move or change by a pixel: compare before and after.
4. Don't change the languages' own files: send me the list (key, wanted word per language, the size it's drawn at on the smallest phone), and the translators put the words back.
5. Measure with the guard from `claude/languages-guard-neighbor` as a private copy (never committed on your branch: it waits for Eric's yes). Merge the `claude/lang-*` branches in a throwaway copy with the wanted words put in. Look at the narrowest phone, the 440x786 phone and 1886x959 by eye, in German and Russian at least.

A guard of Eric's (docs/rules/eric.md) is never edited: tell me instead. PR body and decision note per rules-common; `docs/areas/languages.md` true. Report the full sha to me; don't open the PR.
