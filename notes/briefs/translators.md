# Translators: one language each (es, de, fr, pt-BR, ru)

Read first: wave2-common.md, rules-common.md, `packages/app/src/i18n/README.md` (the rules), your `packages/app/src/i18n/<code>.notes.md` (the glossary), `docs/areas/languages.md`, and `docs/rules/eric.md`, "A translation may run longer". Branch `claude/lang-<code>` from main.

## The job
Every text in `packages/app/src/i18n/<area>/en.json` gets its translation in `<code>.json` beside it, same keys, one key a line. That's 38 folders, 4,938 texts, about 24,000 English words. About 150 are done (Settings, the queue, the side menu, the Handbook's frame, some of home; French and Russian also have most of `tutorials`). Keep those unless one reads wrong.

Five batches, in this order, a push after each:
1. Front door (1,336): common, menu, home, queue, party, friends, signin, landing, notices, tutorials, chat, quests, events, profile, ladder, settings, handbook
2. Matches (1,360): match, crowd, squads, duel, autochess, vote, results
3. Shop (624): shop, locker, crates, champions, coins, trades, scoresheets
4. Boss battles and places (1,311): boss, tower, town, dungeon, colosseum, claw
5. What the server says (307): server

## Only your own files
You change `i18n/<area>/<code>.json` and `i18n/<code>.notes.md`, nothing else, so five branches never meet. Not `en.json`, the README, any `.tsx` or `.css`, the tests, `areas.ts`, or the area page. Something there needs changing? Put it in your report:
- **Fit list:** a label that needs `<Fit>` (key, the word you want, the screen). Use a word that fits meanwhile. One helper adds the Fits for all five languages, then you put your word in.
- **English list:** an English text that's wrong, unclear or can't be translated as it's built (words joined from pieces, a missing plural).

## How to translate
- Write what a player in that country says, short. Look at where a text is used before you translate it: `grep -rn "area.key" packages/app/src`. Many are a button, a heading or a screen reader's label.
- **Glossary first.** Before each batch, add its repeated words to your notes: modes, ranks, rarities, slots, powers, chess words. One English word, one translation, everywhere. The README says which names of modes and places to translate.
- Keep the form of address your language's finished texts use (German: "du").
- **Stays English:** HunChess, Classic Gold, the God King, and the names of bosses, characters, champions, items, crates and boards. A name arrives in a `{name}` in English: word the sentence so it needs no case ending or gender. RP and Elo stay.
- **Not now:** `packages/app/src/tutorial/**/words` (the tutorials' lines), the Handbook's sections, the legal pages, characters' speech, the loading bar's lines, admin pages.
- Legal, money and age texts (coins, signin, trades): the exact meaning, nothing softened or added.

## `{names}`, plurals, numbers
- Keep every `{name}` as it is, and move it where your sentence needs it. The test fails on a missing or extra one, but not on two swapped, so read those twice.
- Counts: `{n} {n|player|players}`. Your forms after the name, always all: es, de, fr and pt-BR one and other; ru one, few, many (1 игрок, 2 игрока, 5 игроков). If the verb changes too, repeat the bars: `{n|juega|juegan} {n} {n|amigo|amigos}`. Where a count comes as `{shown} {n|…}`, `{shown}` is the number already written your way.
- Numbers, dates and prices come formatted. Percentages take no space before the sign, in every language.
- `[Your ]place`: brackets mark what a narrow board may drop. Mark your own; what's left must still make sense (match.statPlace, statPoints, statCutLine).
- Keep leading and trailing spaces, ` · `, `>`, and CAPITALS where the English has them. An empty text shows the English, so never use one to hide a word.
- `chat`: lines a player picks from a menu, so write them as spoken. `server`: why something was refused.

## Length
Longer is fine; a bigger box isn't. Nothing may grow its box, wrap onto a new line, spill out or push a neighbor.
- **The guard,** `e2e/languages-guard.ts`, 73 screens in five specs (`e2e/languages*.spec.ts`): one test a screen, at every key size it has, measured against English. The two live games measure no translation.
- A label fails: try another natural word first, else use a shorter one and add it to the Fit list. A sentence fails: reword it. Never shrink a sentence or cut its meaning.
- **What the guard doesn't show, look at yourself. The guard doesn't open these: the Colosseum; a match being played (its menus, messages and pop-ups); Squads in battle; chat panels; Chess Town's shops and the Hidden Boss's room; sign-in after the email (the code, Sign up); tutorials other than the Welcome Chest; notices that come and go; the server's lines (`i18n/server`).** Take a sheet of all key sizes: `node scripts/key-sizes.mjs <out.png> "/?scene=<id>&lang=<code>"` (scene ids: `packages/app/src/scenes.ts`; a plain page: `"/ladder?nolanding&lang=<code>"`). It needs a local server with the test switches on, so run it from a Playwright test, never `wrangler dev` by hand. Name in your report every area nobody has seen on screen.

## Tests
- After each folder: `npx vitest run packages/app/test/i18n.test.ts` (keys, placeholders, forms; it lists what's missing and what runs over a fifth longer).
- After each batch, only its screens, in your language: `E2E_LANGS=de npx playwright test e2e/languages --project phone --trace off -g "<screen>"`. Without `-g` it runs every screen. Your PR's CI measures only your language too, as long as it changes nothing but your own files.
- `npm run typecheck` before each push. CI runs the whole guard.
- Then read your batch once more as a player who never saw the English, and fix what sounds translated.

## Report
The sha; texts done and left, by area; the Fit list; the English list; what nobody has seen on screen; guesses a native speaker should check. PR text: what changed, no changed checks, the light lane (data only). No decision note: word choices go in your notes file.

## At the end (one helper, not a translator)
The Fits; keys added to English meanwhile; then "has every key" comes back as a failing check for all five languages (docs/areas/languages.md).
