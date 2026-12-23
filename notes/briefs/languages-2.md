# Languages, part 2 (Eric, Dec 23: "fire all those back up again")

Eric, Dec 23: "do we need to continue with the languages from last week and have them keep working? Because I think those were paused at a certain time." Today only Settings and the side menu are in `t()` (docs/areas/languages.md). The rest of the game is English in every language.

**The rules that stay:** a translation may run longer, but no box grows, wraps, spills or pushes (`docs/rules/eric.md`; `e2e/languages.spec.ts`). Smaller letters before a bigger box. English doesn't change: moving a text to `t()` leaves the screen exactly as it was.

## Job 1, the base and the front door (branch `claude/languages-2-base`; targeted lane)
1. **First, alone, within the hour: words in a folder per area**, so several people can work without one shared file: `packages/app/src/i18n/<area>/<code>.json`, loaded with that area's screens and not in home's first load, typed keys, the same `t()` and `<Fit>`. The tutorials
   already work this way (`tutorial/words.ts`): make it one thing, not two. The unit test covers every folder (same keys, same placeholders). Plurals: decide it here, Russian has three forms. Push and send the sha: the other jobs start from it.
2. Then the front door: home and its options, the queue, parties, sign-in, friends, profiles, the ladder, notices.

## Jobs 2 to 4, after the base
- **2, the matches:** 50 v 50, Squads, 1 v 1, Auto Chess, the votes, the results.
- **3, the shop:** shop, locker, crates, champions, coins and purchases, trades, scoresheets.
- **4, boss battles and places:** Boss Battle's screens and buttons, the Battle Tower, the town's cards and doors, the dungeon, the Colosseum, the claw machine.

Not now: characters' speech and the tutorials (Eric is still changing them), the Handbook's sections, the legal pages, chat's preset messages if they're sent as text.
Each job extends the guard's `SCREENS` list with its screens, at every key size. Numbers and dates go through the browser's own formatting. A text the server sends is listed, not translated: the director decides.

## Then the translators
One session a language (Spanish, Brazilian Portuguese, French, German, Russian), area by area as each lands, with its glossary (`<code>.notes.md`).
